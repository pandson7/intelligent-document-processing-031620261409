import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { DynamoDBClient, PutItemCommand } from '@aws-sdk/client-dynamodb';

const s3 = new S3Client({});
const ddb = new DynamoDBClient({});
const BUCKET = process.env.BUCKET_NAME;
const TABLE = process.env.TABLE_NAME;

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type,Authorization,X-Requested-With',
};

export const handler = async (event) => {
  try {
    const body = JSON.parse(event.body);
    const { fileName, fileContent, contentType } = body;

    if (!fileName || !fileContent) {
      return { statusCode: 400, headers: CORS_HEADERS, body: JSON.stringify({ error: 'fileName and fileContent required' }) };
    }

    const ext = fileName.split('.').pop().toLowerCase();
    const allowedExts = ['jpeg', 'jpg', 'png', 'pdf'];
    if (!allowedExts.includes(ext)) {
      return { statusCode: 400, headers: CORS_HEADERS, body: JSON.stringify({ error: `Unsupported format. Supported: ${allowedExts.join(', ')}` }) };
    }

    const mimeMap = { jpeg: 'image/jpeg', jpg: 'image/jpeg', png: 'image/png', pdf: 'application/pdf' };
    const mime = contentType || mimeMap[ext];
    const documentId = crypto.randomUUID();
    const s3Key = `documents/${documentId}/${fileName}`;

    const fileBuffer = Buffer.from(fileContent, 'base64');
    await s3.send(new PutObjectCommand({
      Bucket: BUCKET,
      Key: s3Key,
      Body: fileBuffer,
      ContentType: mime,
    }));

    await ddb.send(new PutItemCommand({
      TableName: TABLE,
      Item: {
        documentId: { S: documentId },
        fileName: { S: fileName },
        contentType: { S: mime },
        s3Key: { S: s3Key },
        status: { S: 'PROCESSING' },
        uploadTimestamp: { S: new Date().toISOString() },
      },
    }));

    return {
      statusCode: 200,
      headers: CORS_HEADERS,
      body: JSON.stringify({ documentId, status: 'PROCESSING' }),
    };
  } catch (err) {
    console.error('Upload error:', err);
    return { statusCode: 500, headers: CORS_HEADERS, body: JSON.stringify({ error: err.message }) };
  }
};
