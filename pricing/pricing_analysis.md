# AWS Pricing Estimation Report
## Intelligent Document Processing (IDP) Solution

**Date:** March 16, 2026  
**Region:** US East (N. Virginia) - us-east-1  
**Pricing Model:** On-Demand  

---

## 1. Architecture Summary

The IDP solution uses a serverless architecture with the following AWS services:

| Component | AWS Service | Purpose |
|-----------|------------|---------|
| API Layer | API Gateway (REST) | 3 REST endpoints for document upload/retrieval |
| Compute | AWS Lambda (3 functions) | Upload, Pipeline, GetResults |
| Storage | Amazon S3 | Document storage (JPEG, PNG, PDF) |
| Database | Amazon DynamoDB | Results storage (PAY_PER_REQUEST) |
| OCR | Amazon Textract | AnalyzeDocument with FORMS feature |
| AI - Classification | Amazon Bedrock (Claude Sonnet 4) | Document classification |
| AI - Summarization | Amazon Bedrock (Claude Sonnet 4) | Document summarization |

---

## 2. Usage Scenarios

| Parameter | Low Usage | Medium Usage | High Usage |
|-----------|-----------|--------------|------------|
| Documents/month | 500 | 5,000 | 50,000 |
| Avg document size | 500 KB | 500 KB | 500 KB |
| Pages per document | 1 | 1 | 1 |
| API calls/month (upload + poll + list) | 1,500 | 15,000 | 150,000 |

---

## 3. Service-by-Service Pricing Breakdown

### 3.1 Amazon API Gateway (REST API)

**Unit Price:** $3.50 per million REST API requests (first 333M)

| Scenario | API Requests | Calculation | Monthly Cost |
|----------|-------------|-------------|--------------|
| Low | 1,500 | 1,500 × $0.0000035 | $0.01 |
| Medium | 15,000 | 15,000 × $0.0000035 | $0.05 |
| High | 150,000 | 150,000 × $0.0000035 | $0.53 |

### 3.2 AWS Lambda

**Unit Prices:**
- Requests: $0.20 per 1M requests
- Duration: $0.0000166667 per GB-second (x86)

**Lambda Configuration:**
- Upload Lambda: 128 MB, ~200ms avg duration
- Pipeline Lambda: 512 MB, ~10s avg duration (Textract + 2× Bedrock calls)
- GetResults Lambda: 128 MB, ~100ms avg duration

| Scenario | Invocations | GB-seconds Calculation | Monthly Cost |
|----------|-------------|----------------------|--------------|
| Low (500 docs) | 1,500 total | Upload: 500×0.125GB×0.2s=12.5 + Pipeline: 500×0.5GB×10s=2,500 + GetResults: 500×0.125GB×0.1s=6.25 = **2,518.75 GB-s** | $0.04 |
| Medium (5K docs) | 15,000 total | Upload: 5K×0.125×0.2=125 + Pipeline: 5K×0.5×10=25,000 + GetResults: 5K×0.125×0.1=62.5 = **25,187.5 GB-s** | $0.42 |
| High (50K docs) | 150,000 total | Upload: 50K×0.125×0.2=1,250 + Pipeline: 50K×0.5×10=250,000 + GetResults: 50K×0.125×0.1=625 = **251,875 GB-s** | $4.20 |

### 3.3 Amazon S3

**Unit Prices:**
- Storage: $0.023 per GB/month (Standard, first 50 TB)
- PUT requests: $0.005 per 1,000 requests
- GET requests: $0.0004 per 1,000 requests

| Scenario | Storage (GB) | PUT Requests | GET Requests | Monthly Cost |
|----------|-------------|-------------|-------------|--------------|
| Low | 0.25 GB | 500 | 1,000 | $0.01 |
| Medium | 2.5 GB | 5,000 | 10,000 | $0.09 |
| High | 25 GB | 50,000 | 100,000 | $0.87 |

**Calculation (Medium):** 2.5 GB × $0.023 + 5K/1K × $0.005 + 10K/1K × $0.0004 = $0.058 + $0.025 + $0.004 = $0.09

### 3.4 Amazon DynamoDB (On-Demand)

**Unit Prices:**
- Write Request Units (WRU): $1.25 per million
- Read Request Units (RRU): $0.25 per million

Each document processing involves:
- 1 PutItem (upload) + 3 UpdateItems (OCR, classify, summarize) = 4 WRUs per document
- 1-2 GetItem (polling) = 2 RRUs per document

| Scenario | WRUs | RRUs | Monthly Cost |
|----------|------|------|--------------|
| Low | 2,000 | 1,000 | $0.01 |
| Medium | 20,000 | 10,000 | $0.03 |
| High | 200,000 | 100,000 | $0.28 |

### 3.5 Amazon Textract (AnalyzeDocument - Forms)

**Unit Price:** $0.050 per page (Sync AnalyzeDocument Forms, 0-1M pages tier)

The design uses synchronous `AnalyzeDocument` with `FORMS` feature type.

| Scenario | Pages Processed | Calculation | Monthly Cost |
|----------|----------------|-------------|--------------|
| Low | 500 | 500 × $0.050 | $25.00 |
| Medium | 5,000 | 5,000 × $0.050 | $250.00 |
| High | 50,000 | 50,000 × $0.050 | $2,500.00 |

### 3.6 Amazon Bedrock (Claude Sonnet 4)

**Unit Prices (Claude Sonnet 4 - anthropic.claude-sonnet-4-20250514-v1:0):**
- Input tokens: $0.003 per 1K tokens
- Output tokens: $0.015 per 1K tokens

**Token Estimates per Document:**
- Classification: ~1,500 input tokens (document + system prompt), ~10 output tokens
- Summarization: ~1,500 input tokens (document + system prompt), ~100 output tokens
- Total per document: ~3,000 input tokens, ~110 output tokens

| Scenario | Input Tokens (M) | Output Tokens (M) | Calculation | Monthly Cost |
|----------|------------------|-------------------|-------------|--------------|
| Low | 0.0015M | 0.000055M | 1.5K×$0.003 + 0.055K×$0.015 | $5.33 |
| Medium | 0.015M | 0.00055M | 15K×$0.003 + 0.55K×$0.015 | $53.25 |
| High | 0.15M | 0.0055M | 150K×$0.003 + 5.5K×$0.015 | $532.50 |

**Detailed Calculation (Medium):**
- Input: 5,000 docs × 3,000 tokens = 15M tokens → 15,000 × $0.003 = $45.00
- Output: 5,000 docs × 110 tokens = 0.55M tokens → 550 × $0.015 = $8.25
- Total: $53.25

---

## 4. Monthly Cost Summary

| Service | Low (500 docs) | Medium (5K docs) | High (50K docs) |
|---------|---------------|-------------------|------------------|
| API Gateway | $0.01 | $0.05 | $0.53 |
| Lambda | $0.04 | $0.42 | $4.20 |
| S3 | $0.01 | $0.09 | $0.87 |
| DynamoDB | $0.01 | $0.03 | $0.28 |
| Textract | $25.00 | $250.00 | $2,500.00 |
| Bedrock | $5.33 | $53.25 | $532.50 |
| **TOTAL** | **$30.40** | **$303.84** | **$3,038.38** |

---

## 5. Annual Cost Projection

| Scenario | Monthly Cost | Annual Cost |
|----------|-------------|-------------|
| Low (500 docs/mo) | $30.40 | $364.80 |
| Medium (5K docs/mo) | $303.84 | $3,646.08 |
| High (50K docs/mo) | $3,038.38 | $36,460.56 |

---

## 6. Cost Distribution Analysis

### Medium Usage (5,000 docs/month)

| Service | Cost | % of Total |
|---------|------|-----------|
| Textract | $250.00 | 82.3% |
| Bedrock | $53.25 | 17.5% |
| Lambda | $0.42 | 0.1% |
| S3 | $0.09 | <0.1% |
| API Gateway | $0.05 | <0.1% |
| DynamoDB | $0.03 | <0.1% |

**Key Insight:** Textract and Bedrock account for 99.8% of total costs. Infrastructure services (Lambda, S3, API Gateway, DynamoDB) are negligible.

---

## 7. Free Tier Considerations

The following AWS Free Tier benefits may apply (first 12 months of new accounts):

| Service | Free Tier Allowance | Impact |
|---------|-------------------|--------|
| Lambda | 1M requests + 400,000 GB-seconds/month | Covers all scenarios |
| API Gateway | 1M REST API calls/month (12 months) | Covers all scenarios |
| S3 | 5 GB storage + 20K GET + 2K PUT/month | Covers low/medium |
| DynamoDB | 25 GB storage + 25 WRU + 25 RRU | Covers all scenarios |
| Textract | 1,000 pages/month (first 3 months) | Partial coverage for low |
| Bedrock | No free tier | No savings |

**With Free Tier (Medium, first 12 months):** ~$303.25/month (minimal savings since Textract/Bedrock dominate)

---

## 8. Cost Optimization Recommendations

### Immediate Actions
1. **Evaluate Textract alternatives:** If only basic text extraction is needed (no forms/key-value pairs), use `DetectDocumentText` at $0.0015/page instead of `AnalyzeDocument Forms` at $0.05/page — a 97% cost reduction on OCR.
2. **Optimize Bedrock prompts:** Minimize system prompt length to reduce input tokens. Use concise classification categories.
3. **Consider Claude Haiku:** If classification/summarization quality is acceptable with a smaller model, Claude Haiku is significantly cheaper than Claude Sonnet 4.

### Architecture Optimizations
4. **Implement caching:** Cache classification results for duplicate/similar documents to avoid redundant Bedrock calls.
5. **S3 Lifecycle policies:** Auto-delete processed documents after a retention period to minimize storage costs.
6. **Batch processing:** For high-volume scenarios, consider asynchronous Textract APIs which may offer better throughput.

### Long-term Strategies
7. **Committed Use Discounts:** For Bedrock, evaluate Provisioned Throughput if processing volume is predictable and sustained.
8. **Monitor and right-size:** Use AWS Cost Explorer to track actual usage patterns and adjust Lambda memory/timeout settings.

---

## 9. Assumptions

1. All pricing is for US East (N. Virginia) region, On-Demand pricing model
2. Single-page documents assumed (1 page per Textract call)
3. Average document size of 500 KB for S3 storage calculations
4. Claude Sonnet 4 model pricing used for Bedrock estimates
5. Token estimates based on typical document processing (1,500 input tokens per Bedrock call including document content)
6. DynamoDB uses PAY_PER_REQUEST billing mode as specified in design
7. No data transfer costs included (assumed same-region communication)
8. No CloudWatch Logs costs included
9. No AWS CDK/CloudFormation costs (free service)
10. Pricing data sourced from AWS Price List API as of March 2026

---

## 10. Exclusions

- Data transfer costs between AWS services and to/from the internet
- CloudWatch Logs and monitoring costs
- AWS WAF or other security service costs
- Development, testing, and deployment costs
- Multi-region replication or disaster recovery costs
- AWS Support plan costs
- Tax and currency conversion fees

---

*Report generated on March 16, 2026. Prices are subject to change. Refer to the AWS Pricing Calculator for the most current pricing.*
