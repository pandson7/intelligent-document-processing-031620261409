# Developer Task - Intelligent Document Processing Application

## Project
- Project Name: intelligent-document-processing-031620261409
- Project Folder: /home/pandson/echo-architect-artifacts/intelligent-document-processing-031620261409

## Original User Requirements

Build an Intelligent Document Processing (IDP) application. Provide a simple user interface for uploading the documents. Once the document is uploaded, store it in AWS storage and trigger IDP pipeline. IDP pipeline needs to perform these 3 tasks in the order specified here - 1. Run OCR to extract the contents as key-value pair in JSON format (handle markdown-wrapped JSON correctly). It should support JPEG, PNG and PDF file formats. 2. Document Classification (Available categories - Dietary Supplement, Stationery, Kitchen Supplies, Medicine, Driver License, Invoice, W2, Other). 3. Document Summarization. Store the results of each task in the DynamoDB and also display the results in the user interface once all 3 tasks are complete. Keep the User interface simple. Ensure it works end to end, test frontend actions with backend processing and display the results in the frontend. The sample documents are available in "~/ea_sample_docs/idp_docs" folder, ONLY use these documents to perform end to end test starting with - 1.file upload from the frontend, 2.Data Extraction in JSON format, 3.Classification, 4.summarization. Make sure file upload from frontend, data extraction, Classification and Summarization are working correctly with JPEG, PDF and PNG file formats available in sample documents provided at "~/ea_sample_docs/idp_docs". Ensure all file formats are working before marking the status as complete. Check AWS documentation for each file format before implementing. Different services handle formats differently: Bedrock Claude: PDF as `document`, images as `image`. Once done, Start the development server and launch the webapp.

## Specification Files (READ THESE)
- Requirements: /home/pandson/echo-architect-artifacts/intelligent-document-processing-031620261409/specs/requirements.md
- Design: /home/pandson/echo-architect-artifacts/intelligent-document-processing-031620261409/specs/design.md
- Tasks: /home/pandson/echo-architect-artifacts/intelligent-document-processing-031620261409/specs/tasks.md

## Sample Documents for Testing
- /home/pandson/ea_sample_docs/idp_docs/DriversLicense.jpeg
- /home/pandson/ea_sample_docs/idp_docs/Invoice.png
- /home/pandson/ea_sample_docs/idp_docs/Receipt_26Aug2025_084539.pdf

## Critical Implementation Notes

1. **File Format Handling for Bedrock Converse API**:
   - PDF files: Use `document` content block type with `format: "pdf"` and `name` field
   - JPEG files: Use `image` content block type with `format: "jpeg"`
   - PNG files: Use `image` content block type with `format: "png"`

2. **Textract**: Use AnalyzeDocument API with S3Object reference for all formats (JPEG, PNG, PDF)

3. **Markdown-wrapped JSON**: Strip markdown code fences from extracted data if present

4. **Pipeline must run sequentially**: OCR → Classification → Summarization

5. **DynamoDB**: Store results of each stage, update status to COMPLETED when all done

6. **Frontend**: Simple React UI with file upload and results display. Poll for results after upload.

7. **CDK**: Deploy all infrastructure using AWS CDK (TypeScript)

8. **End-to-end testing**: Test all 3 sample documents (JPEG, PNG, PDF) through the full pipeline from frontend upload to results display

9. **Start the development server**: After deployment and testing, start the React frontend dev server

## Deliverables
- Complete working AWS CDK stack deployed
- Lambda functions for upload, pipeline processing, and results retrieval
- React frontend running locally
- All 3 sample documents tested end-to-end
- PROJECT_SUMMARY.md file in the project root folder with summary of what was built
