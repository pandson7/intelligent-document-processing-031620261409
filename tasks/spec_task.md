# Specification Development Task

## Project
- Project Name: intelligent-document-processing-031620261409
- Project Folder: /home/pandson/echo-architect-artifacts/intelligent-document-processing-031620261409
- Specs Folder: /home/pandson/echo-architect-artifacts/intelligent-document-processing-031620261409/specs

## User Requirements

Build an Intelligent Document Processing (IDP) application with the following requirements:

1. **User Interface**: Simple web UI for uploading documents (JPEG, PNG, PDF formats).

2. **Document Storage**: Once uploaded, store documents in AWS S3 storage.

3. **IDP Pipeline**: After upload, trigger an IDP pipeline that performs these 3 tasks in order:
   - **Task 1 - OCR/Data Extraction**: Run OCR to extract contents as key-value pairs in JSON format (handle markdown-wrapped JSON correctly). Support JPEG, PNG, and PDF file formats.
   - **Task 2 - Document Classification**: Classify documents into categories: Dietary Supplement, Stationery, Kitchen Supplies, Medicine, Driver License, Invoice, W2, Other.
   - **Task 3 - Document Summarization**: Generate a summary of the document.

4. **Results Storage**: Store results of each task in DynamoDB.

5. **Results Display**: Display results in the UI once all 3 tasks are complete.

6. **AWS Services to Consider**:
   - Amazon S3 for document storage
   - Amazon Textract for OCR/data extraction
   - Amazon Bedrock (Claude) for classification and summarization
   - Amazon DynamoDB for results storage
   - AWS Lambda for pipeline processing
   - AWS CDK for infrastructure as code
   - API Gateway for REST API

7. **File Format Handling**:
   - Bedrock Claude: PDF as `document` type, images (JPEG/PNG) as `image` type
   - Different AWS services handle formats differently - check documentation for each

8. **Testing**: Sample documents available at ~/ea_sample_docs/idp_docs/:
   - DriversLicense.jpeg
   - Invoice.png
   - Receipt_26Aug2025_084539.pdf

## Deliverables
Create the following specification files in the specs folder:
1. `requirements.md` - Detailed requirements specification
2. `design.md` - Technical design specification with AWS architecture
3. `tasks.md` - Implementation tasks breakdown
