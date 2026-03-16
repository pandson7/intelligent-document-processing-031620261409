# Technical Design Document

## Introduction

This document describes the technical architecture and design for the Intelligent Document Processing (IDP) application. The system uses a serverless architecture on AWS to process uploaded documents through a three-stage pipeline: OCR/Data Extraction, Classification, and Summarization.

## Architecture Overview

```
┌─────────────┐     ┌─────────────┐     ┌──────────────┐     ┌─────────────────┐
│  React UI   │────▶│ API Gateway │────▶│  Lambda      │────▶│  S3 Bucket      │
│ (localhost) │◀────│  (REST)     │◀────│  (Upload)    │     │  (Documents)    │
└─────────────┘     └─────────────┘     └──────────────┘     └────────┬────────┘
                           │                                          │
                           │                                   S3 Event Trigger
                           │                                          │
                    ┌──────┴──────┐                          ┌────────▼────────┐
                    │  Lambda     │                          │  Lambda         │
                    │  (GetResult)│◀─────────────────────────│  (Pipeline)     │
                    └──────┬──────┘                          └────────┬────────┘
                           │                                         │
                           │                              ┌──────────┼──────────┐
                           │                              │          │          │
                    ┌──────▼──────┐               ┌───────▼──┐ ┌────▼─────┐ ┌──▼───────┐
                    │  DynamoDB   │◀──────────────│ Textract  │ │ Bedrock  │ │ Bedrock  │
                    │  (Results)  │               │ (OCR)     │ │(Classify)│ │(Summary) │
                    └─────────────┘               └──────────┘ └──────────┘ └──────────┘
```

## Components

### 1. Frontend (React Application)

- **Technology**: React (hosted locally on localhost)
- **Responsibilities**:
  - File upload interface supporting JPEG, PNG, PDF
  - File format validation on the client side
  - Display processing status (uploading, processing, completed, failed)
  - Display results: extracted key-value pairs, classification, summary
  - Poll or fetch results from the API
- **API Integration**: Communicates with API Gateway REST endpoints

### 2. API Gateway (REST API)

- **Type**: AWS API Gateway REST API
- **Endpoints**:
  - `POST /documents` — Upload a document (accepts multipart/form-data or base64-encoded body)
  - `GET /documents` — List all documents with statuses
  - `GET /documents/{documentId}` — Get processing results for a specific document
- **CORS**: Enabled for localhost origin

### 3. Lambda Functions

#### 3a. Upload Lambda
- **Runtime**: Node.js
- **Trigger**: API Gateway POST /documents
- **Responsibilities**:
  - Receive the uploaded document from API Gateway
  - Generate a unique document ID (UUID)
  - Upload the document to S3 with the document ID as key prefix
  - Create an initial record in DynamoDB with status "PROCESSING"
  - Return the document ID to the client

#### 3b. Pipeline Lambda
- **Runtime**: Node.js
- **Trigger**: S3 PutObject event on the documents bucket
- **Timeout**: 120 seconds (Textract + Bedrock calls)
- **Memory**: 512 MB
- **Responsibilities**:
  - Execute the three-stage IDP pipeline sequentially:
    1. **OCR/Data Extraction**: Call Textract AnalyzeDocument API
    2. **Classification**: Call Bedrock Converse API with Claude
    3. **Summarization**: Call Bedrock Converse API with Claude
  - Store results of each stage in DynamoDB
  - Update document status to "COMPLETED" or "FAILED"

#### 3c. GetResults Lambda
- **Runtime**: Node.js
- **Trigger**: API Gateway GET /documents and GET /documents/{documentId}
- **Responsibilities**:
  - Query DynamoDB for document results
  - Return results to the client

### 4. Amazon S3 (Document Storage)

- **Bucket**: Single bucket for all uploaded documents
- **Key Structure**: `documents/{documentId}/{originalFilename}`
- **Event Notification**: Triggers Pipeline Lambda on PutObject events with prefix `documents/`

### 5. Amazon Textract (OCR / Data Extraction)

- **API**: `AnalyzeDocument` (synchronous) with `FORMS` feature type
- **Input**: Document from S3 (S3Object reference)
- **Supported Formats**: JPEG, PNG, PDF (single page)
- **Output Processing**:
  - Parse Textract response blocks to extract KEY_VALUE_SET block types
  - Build key-value pair JSON from WORD blocks linked via relationships
  - Strip any markdown code fences if present in output
  - Store extracted JSON in DynamoDB

### 6. Amazon Bedrock (Classification & Summarization)

- **Model**: Claude 4 (anthropic.claude-sonnet-4-20250514-v1:0)
- **API**: Bedrock Converse API

#### Classification Prompt
- **Content Type Handling**:
  - PDF files: Use `document` content block type with `format: "pdf"`
  - JPEG files: Use `image` content block type with `format: "jpeg"`
  - PNG files: Use `image` content block type with `format: "png"`
- **System Prompt**: Classify the document into exactly one of: Dietary Supplement, Stationery, Kitchen Supplies, Medicine, Driver License, Invoice, W2, Other. Return only the category name.
- **Input**: The original document bytes from S3

#### Summarization Prompt
- **Content Type Handling**: Same as classification (document type for PDF, image type for JPEG/PNG)
- **System Prompt**: Provide a concise summary of the document content in 2-3 sentences.
- **Input**: The original document bytes from S3

### 7. Amazon DynamoDB (Results Storage)

- **Table Name**: `idp-documents`
- **Partition Key**: `documentId` (String)
- **Attributes**:

| Attribute        | Type   | Description                                      |
|------------------|--------|--------------------------------------------------|
| documentId       | String | Unique document identifier (UUID)                |
| fileName         | String | Original uploaded filename                       |
| contentType      | String | MIME type (image/jpeg, image/png, application/pdf)|
| s3Key            | String | S3 object key                                    |
| status           | String | PROCESSING, COMPLETED, FAILED                    |
| uploadTimestamp  | String | ISO 8601 upload timestamp                        |
| extractedData    | Map    | Key-value pairs from Textract (JSON)             |
| classification   | String | Document category                                |
| summary          | String | Document summary text                            |
| error            | String | Error message if processing failed               |

### 8. AWS CDK (Infrastructure as Code)

- **Language**: TypeScript
- **Stack Resources**:
  - S3 Bucket with event notifications
  - DynamoDB Table (PAY_PER_REQUEST billing)
  - 3 Lambda Functions (Upload, Pipeline, GetResults)
  - API Gateway REST API with CORS
  - IAM Roles with least-privilege permissions:
    - Upload Lambda: S3 PutObject, DynamoDB PutItem
    - Pipeline Lambda: S3 GetObject, DynamoDB PutItem/UpdateItem, Textract AnalyzeDocument, Bedrock InvokeModel
    - GetResults Lambda: DynamoDB GetItem/Scan

## Sequence Diagram

### Document Upload and Processing Flow

```
User        React UI       API GW       Upload Lambda    S3         Pipeline Lambda    Textract    Bedrock     DynamoDB
 │             │              │              │            │              │                │           │            │
 │──upload──▶  │              │              │            │              │                │           │            │
 │             │──POST /docs─▶│              │            │              │                │           │            │
 │             │              │──invoke──────▶│            │              │                │           │            │
 │             │              │              │──putObj───▶│              │                │           │            │
 │             │              │              │──putItem──────────────────────────────────────────────────────────▶│
 │             │              │◀──docId──────│            │              │                │           │            │
 │◀──docId─── │◀─────────────│              │            │              │                │           │            │
 │             │              │              │            │──S3 event──▶│                │           │            │
 │             │              │              │            │              │──getObject────▶│           │            │
 │             │              │              │            │              │◀──docBytes─────│           │            │
 │             │              │              │            │              │                │           │            │
 │             │              │              │            │              │──analyzeDoc───▶│           │            │
 │             │              │              │            │              │◀──ocrResult────│           │            │
 │             │              │              │            │              │──updateItem──────────────────────────▶│
 │             │              │              │            │              │                │           │            │
 │             │              │              │            │              │──converse(classify)──────▶│            │
 │             │              │              │            │              │◀──category─────────────── │            │
 │             │              │              │            │              │──updateItem──────────────────────────▶│
 │             │              │              │            │              │                │           │            │
 │             │              │              │            │              │──converse(summarize)─────▶│            │
 │             │              │              │            │              │◀──summary──────────────── │            │
 │             │              │              │            │              │──updateItem(COMPLETED)───────────────▶│
 │             │              │              │            │              │                │           │            │
 │──poll──────▶│              │              │            │              │                │           │            │
 │             │──GET /docs/id▶              │            │              │                │           │            │
 │             │              │──invoke GetResults Lambda─────────────────────────────────────────▶  │            │
 │             │              │◀──results─────────────────────────────────────────────────────────── │◀──getItem──│
 │◀──results──│◀─────────────│              │            │              │                │           │            │
```

## File Format Handling Matrix

| Format | Textract AnalyzeDocument | Bedrock Converse Content Type |
|--------|--------------------------|-------------------------------|
| JPEG   | S3Object reference       | `image` block, format: `jpeg` |
| PNG    | S3Object reference       | `image` block, format: `png`  |
| PDF    | S3Object reference       | `document` block, format: `pdf` |

## Error Handling

- **Upload Errors**: Return HTTP 400/500 to client with error message
- **Textract Errors**: Catch exceptions, store error in DynamoDB, set status to FAILED
- **Bedrock Errors**: Catch exceptions, store error in DynamoDB, set status to FAILED
- **Pipeline Errors**: If any stage fails, subsequent stages are skipped, status set to FAILED with error details

## Project Structure

```
intelligent-document-processing-031620261409/
├── specs/
│   ├── requirements.md
│   ├── design.md
│   └── tasks.md
├── src/
│   └── lambdas/
│       ├── upload/
│       │   └── index.mjs
│       ├── pipeline/
│       │   └── index.mjs
│       └── getResults/
│           └── index.mjs
├── frontend/
│   ├── package.json
│   ├── public/
│   └── src/
│       ├── App.jsx
│       ├── components/
│       │   ├── FileUpload.jsx
│       │   └── ResultsDisplay.jsx
│       └── index.js
├── cdk-app/
│   ├── bin/
│   │   └── app.ts
│   ├── lib/
│   │   └── idp-stack.ts
│   ├── package.json
│   ├── tsconfig.json
│   └── cdk.json
├── tests/
│   ├── lambda/
│   │   ├── upload.test.mjs
│   │   ├── pipeline.test.mjs
│   │   └── getResults.test.mjs
│   └── cdk/
│       └── idp-stack.test.ts
└── README.md
```
