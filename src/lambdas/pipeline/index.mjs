import { S3Client, GetObjectCommand } from '@aws-sdk/client-s3';
import { DynamoDBClient, UpdateItemCommand } from '@aws-sdk/client-dynamodb';
import { TextractClient, AnalyzeDocumentCommand } from '@aws-sdk/client-textract';
import { BedrockRuntimeClient, ConverseCommand } from '@aws-sdk/client-bedrock-runtime';

const s3 = new S3Client({});
const ddb = new DynamoDBClient({});
const textract = new TextractClient({});
const bedrock = new BedrockRuntimeClient({ region: 'us-east-1' });

const BUCKET = process.env.BUCKET_NAME;
const TABLE = process.env.TABLE_NAME;
const MODEL_ID = process.env.BEDROCK_MODEL_ID;

async function updateDoc(documentId, attrs) {
  const expParts = [];
  const names = {};
  const values = {};
  for (const [k, v] of Object.entries(attrs)) {
    const alias = `#${k}`;
    const valAlias = `:${k}`;
    expParts.push(`${alias} = ${valAlias}`);
    names[alias] = k;
    if (typeof v === 'string') values[valAlias] = { S: v };
    else if (typeof v === 'object') values[valAlias] = { S: JSON.stringify(v) };
  }
  await ddb.send(new UpdateItemCommand({
    TableName: TABLE,
    Key: { documentId: { S: documentId } },
    UpdateExpression: `SET ${expParts.join(', ')}`,
    ExpressionAttributeNames: names,
    ExpressionAttributeValues: values,
  }));
}

function extractKeyValuePairs(blocks) {
  const blockMap = {};
  const keyBlocks = [];
  const valueBlocks = {};

  for (const block of blocks) {
    blockMap[block.Id] = block;
    if (block.BlockType === 'KEY_VALUE_SET') {
      if (block.EntityTypes?.includes('KEY')) keyBlocks.push(block);
      else valueBlocks[block.Id] = block;
    }
  }

  const kvPairs = {};
  for (const keyBlock of keyBlocks) {
    const keyText = getTextFromRelationships(keyBlock, blockMap, 'CHILD');
    let valueText = '';
    const valueRels = keyBlock.Relationships?.find(r => r.Type === 'VALUE');
    if (valueRels) {
      for (const vid of valueRels.Ids) {
        const vBlock = blockMap[vid];
        if (vBlock) valueText += getTextFromRelationships(vBlock, blockMap, 'CHILD');
      }
    }
    if (keyText.trim()) kvPairs[keyText.trim()] = valueText.trim();
  }
  return kvPairs;
}

function getTextFromRelationships(block, blockMap, relType) {
  let text = '';
  const rel = block.Relationships?.find(r => r.Type === relType);
  if (rel) {
    for (const id of rel.Ids) {
      const child = blockMap[id];
      if (child?.BlockType === 'WORD') text += child.Text + ' ';
      else if (child?.BlockType === 'SELECTION_ELEMENT') text += child.SelectionStatus === 'SELECTED' ? '☑ ' : '☐ ';
    }
  }
  return text;
}

function stripMarkdown(text) {
  if (typeof text !== 'string') return text;
  return text.replace(/^```(?:json)?\s*\n?/gm, '').replace(/\n?```\s*$/gm, '').trim();
}

function getBedrockContentBlock(docBytes, contentType) {
  if (contentType === 'application/pdf') {
    return { document: { format: 'pdf', name: 'document', source: { bytes: docBytes } } };
  }
  const fmt = contentType === 'image/png' ? 'png' : 'jpeg';
  return { image: { format: fmt, source: { bytes: docBytes } } };
}

export const handler = async (event) => {
  for (const record of event.Records) {
    const bucket = record.s3.bucket.name;
    const key = decodeURIComponent(record.s3.object.key.replace(/\+/g, ' '));

    // Extract documentId from key: documents/{documentId}/{filename}
    const parts = key.split('/');
    if (parts.length < 3 || parts[0] !== 'documents') continue;
    const documentId = parts[1];
    const fileName = parts.slice(2).join('/');

    const ext = fileName.split('.').pop().toLowerCase();
    const mimeMap = { jpeg: 'image/jpeg', jpg: 'image/jpeg', png: 'image/png', pdf: 'application/pdf' };
    const contentType = mimeMap[ext] || 'application/octet-stream';

    try {
      // Get document from S3
      const s3Resp = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
      const docBytes = await s3Resp.Body.transformToByteArray();

      // Stage 1: OCR with Textract
      let extractedData = {};
      try {
        const textractResp = await textract.send(new AnalyzeDocumentCommand({
          Document: { S3Object: { Bucket: bucket, Name: key } },
          FeatureTypes: ['FORMS'],
        }));
        extractedData = extractKeyValuePairs(textractResp.Blocks || []);
      } catch (textractErr) {
        console.error('Textract error:', textractErr);
        // Fallback: use Bedrock for OCR
        const ocrResp = await bedrock.send(new ConverseCommand({
          modelId: MODEL_ID,
          messages: [{
            role: 'user',
            content: [
              getBedrockContentBlock(docBytes, contentType),
              { text: 'Extract all text and key-value pairs from this document. Return ONLY a JSON object with key-value pairs, no markdown wrapping.' },
            ],
          }],
          inferenceConfig: { maxTokens: 4096 },
        }));
        const ocrText = ocrResp.output?.message?.content?.[0]?.text || '{}';
        try {
          extractedData = JSON.parse(stripMarkdown(ocrText));
        } catch { extractedData = { rawText: stripMarkdown(ocrText) }; }
      }

      await updateDoc(documentId, { extractedData, status: 'OCR_COMPLETE' });

      // Stage 2: Classification with Bedrock
      const classifyResp = await bedrock.send(new ConverseCommand({
        modelId: MODEL_ID,
        system: [{ text: 'Classify the document into exactly one of these categories: Dietary Supplement, Stationery, Kitchen Supplies, Medicine, Driver License, Invoice, W2, Other. Return ONLY the category name, nothing else.' }],
        messages: [{
          role: 'user',
          content: [
            getBedrockContentBlock(docBytes, contentType),
            { text: 'Classify this document.' },
          ],
        }],
        inferenceConfig: { maxTokens: 100 },
      }));
      const classification = classifyResp.output?.message?.content?.[0]?.text?.trim() || 'Other';
      await updateDoc(documentId, { classification, status: 'CLASSIFIED' });

      // Stage 3: Summarization with Bedrock
      const summaryResp = await bedrock.send(new ConverseCommand({
        modelId: MODEL_ID,
        system: [{ text: 'Provide a concise summary of this document in 2-3 sentences.' }],
        messages: [{
          role: 'user',
          content: [
            getBedrockContentBlock(docBytes, contentType),
            { text: 'Summarize this document.' },
          ],
        }],
        inferenceConfig: { maxTokens: 500 },
      }));
      const summary = summaryResp.output?.message?.content?.[0]?.text?.trim() || '';
      await updateDoc(documentId, { summary, status: 'COMPLETED' });

      console.log(`Document ${documentId} processed successfully`);
    } catch (err) {
      console.error(`Pipeline error for ${documentId}:`, err);
      await updateDoc(documentId, { error: err.message, status: 'FAILED' });
    }
  }
};
