import { DynamoDBClient, GetItemCommand, ScanCommand } from '@aws-sdk/client-dynamodb';
import { unmarshall } from '@aws-sdk/util-dynamodb';

const ddb = new DynamoDBClient({});
const TABLE = process.env.TABLE_NAME;

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type,Authorization,X-Requested-With',
};

export const handler = async (event) => {
  try {
    const documentId = event.pathParameters?.documentId;

    if (documentId) {
      const resp = await ddb.send(new GetItemCommand({
        TableName: TABLE,
        Key: { documentId: { S: documentId } },
      }));
      if (!resp.Item) {
        return { statusCode: 404, headers: CORS_HEADERS, body: JSON.stringify({ error: 'Document not found' }) };
      }
      const item = unmarshall(resp.Item);
      // Parse extractedData if stored as string
      if (typeof item.extractedData === 'string') {
        try { item.extractedData = JSON.parse(item.extractedData); } catch {}
      }
      return { statusCode: 200, headers: CORS_HEADERS, body: JSON.stringify(item) };
    }

    // List all documents
    const resp = await ddb.send(new ScanCommand({ TableName: TABLE }));
    const items = (resp.Items || []).map(i => {
      const item = unmarshall(i);
      if (typeof item.extractedData === 'string') {
        try { item.extractedData = JSON.parse(item.extractedData); } catch {}
      }
      return item;
    });
    // Sort by uploadTimestamp descending
    items.sort((a, b) => (b.uploadTimestamp || '').localeCompare(a.uploadTimestamp || ''));
    return { statusCode: 200, headers: CORS_HEADERS, body: JSON.stringify(items) };
  } catch (err) {
    console.error('GetResults error:', err);
    return { statusCode: 500, headers: CORS_HEADERS, body: JSON.stringify({ error: err.message }) };
  }
};
