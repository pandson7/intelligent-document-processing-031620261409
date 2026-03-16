# Intelligent Document Processing (IDP) System

A serverless document processing pipeline built on AWS that performs OCR, classification, and summarization of uploaded documents.

## Architecture Overview

The system uses a serverless architecture on AWS:
- **Frontend**: React application for document upload and results viewing
- **Backend**: API Gateway + Lambda functions for processing
- **Storage**: S3 for documents, DynamoDB for metadata and results
- **AI Services**: Amazon Textract for OCR, Amazon Bedrock (Claude) for classification and summarization

## Features

- **Multi-format Support**: JPEG, PNG, and PDF documents
- **3-Stage Processing Pipeline**:
  1. **OCR/Data Extraction**: Amazon Textract with Bedrock fallback
  2. **Classification**: AI-powered document categorization
  3. **Summarization**: Intelligent document summarization
- **Real-time Results**: Polling-based status updates
- **Scalable Infrastructure**: Auto-scaling DynamoDB and serverless compute

## Document Categories

The system classifies documents into:
- Dietary Supplement
- Stationery
- Kitchen Supplies
- Medicine
- Driver License
- Invoice
- W2
- Other

## Project Structure

```
├── cdk-app/                 # AWS CDK infrastructure code
├── src/                     # Lambda function source code
├── frontend/                # React application
├── specs/                   # Technical specifications
├── generated-diagrams/      # Architecture diagrams
├── pricing/                 # Cost analysis
├── qr-code/                # QR code for easy access
└── jira-stories-summary.md  # Development stories
```

## Deployment

### Prerequisites
- AWS CLI configured
- Node.js and npm installed
- AWS CDK installed (`npm install -g aws-cdk`)

### Deploy Infrastructure
```bash
cd cdk-app
npm install
cdk deploy
```

### Run Frontend
```bash
cd frontend
npm install
npm start
```

## API Endpoints

- `POST /documents` - Upload document
- `GET /documents` - List all documents
- `GET /documents/{documentId}` - Get document results

## Testing

The system has been tested with:
- Driver's License (JPEG) ✅
- Invoice (PNG) ✅
- Receipt (PDF) ✅

All test documents successfully completed the full processing pipeline.

## Cost Optimization

- Provisioned DynamoDB with auto-scaling
- Efficient Lambda memory allocation
- S3 lifecycle policies for document storage

## Security

- CORS-enabled API Gateway
- IAM roles with least privilege access
- Secure S3 bucket configuration

## Monitoring

- CloudWatch logs for all Lambda functions
- DynamoDB metrics and alarms
- API Gateway request/response logging
