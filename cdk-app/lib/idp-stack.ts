import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as apigateway from 'aws-cdk-lib/aws-apigateway';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as s3n from 'aws-cdk-lib/aws-s3-notifications';
import * as path from 'path';

const SUFFIX = '031620261409';

export class IdpStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    const accountId = cdk.Stack.of(this).account;

    // S3 Bucket
    const docBucket = new s3.Bucket(this, `IdpDocBucket${SUFFIX}`, {
      bucketName: `idp-documents-${SUFFIX}`,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
      cors: [{
        allowedMethods: [s3.HttpMethods.GET, s3.HttpMethods.PUT, s3.HttpMethods.POST],
        allowedOrigins: ['*'],
        allowedHeaders: ['*'],
      }],
    });

    // DynamoDB Table
    const docTable = new dynamodb.Table(this, `IdpDocTable${SUFFIX}`, {
      tableName: `idp-documents-${SUFFIX}`,
      partitionKey: { name: 'documentId', type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PROVISIONED,
      readCapacity: 5,
      writeCapacity: 5,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    docTable.autoScaleReadCapacity({ minCapacity: 5, maxCapacity: 25 });
    docTable.autoScaleWriteCapacity({ minCapacity: 5, maxCapacity: 25 });

    const lambdaDir = path.join(__dirname, '../../src/lambdas');

    // Upload Lambda
    const uploadFn = new lambda.Function(this, `IdpUploadFn${SUFFIX}`, {
      functionName: `idp-upload-${SUFFIX}`,
      runtime: lambda.Runtime.NODEJS_22_X,
      handler: 'index.handler',
      code: lambda.Code.fromAsset(path.join(lambdaDir, 'upload')),
      timeout: cdk.Duration.seconds(30),
      memorySize: 256,
      environment: {
        BUCKET_NAME: docBucket.bucketName,
        TABLE_NAME: docTable.tableName,
      },
    });
    docBucket.grantPut(uploadFn);
    docTable.grantWriteData(uploadFn);

    // Pipeline Lambda
    const pipelineFn = new lambda.Function(this, `IdpPipelineFn${SUFFIX}`, {
      functionName: `idp-pipeline-${SUFFIX}`,
      runtime: lambda.Runtime.NODEJS_22_X,
      handler: 'index.handler',
      code: lambda.Code.fromAsset(path.join(lambdaDir, 'pipeline')),
      timeout: cdk.Duration.seconds(300),
      memorySize: 512,
      environment: {
        BUCKET_NAME: docBucket.bucketName,
        TABLE_NAME: docTable.tableName,
        BEDROCK_MODEL_ID: `arn:aws:bedrock:us-east-1:${accountId}:inference-profile/global.anthropic.claude-sonnet-4-20250514-v1:0`,
      },
    });
    docBucket.grantRead(pipelineFn);
    docTable.grantReadWriteData(pipelineFn);

    pipelineFn.addToRolePolicy(new iam.PolicyStatement({
      actions: ['textract:AnalyzeDocument'],
      resources: ['*'],
    }));
    pipelineFn.addToRolePolicy(new iam.PolicyStatement({
      actions: ['bedrock:InvokeModel'],
      resources: [
        `arn:aws:bedrock:us-east-1:${accountId}:inference-profile/global.anthropic.claude-sonnet-4-20250514-v1:0`,
        'arn:aws:bedrock:*::foundation-model/anthropic.claude-sonnet-4-20250514-v1:0',
      ],
    }));

    // S3 event trigger
    docBucket.addEventNotification(
      s3.EventType.OBJECT_CREATED,
      new s3n.LambdaDestination(pipelineFn),
      { prefix: 'documents/' }
    );

    // GetResults Lambda
    const getResultsFn = new lambda.Function(this, `IdpGetResultsFn${SUFFIX}`, {
      functionName: `idp-getresults-${SUFFIX}`,
      runtime: lambda.Runtime.NODEJS_22_X,
      handler: 'index.handler',
      code: lambda.Code.fromAsset(path.join(lambdaDir, 'getResults')),
      timeout: cdk.Duration.seconds(30),
      memorySize: 256,
      environment: {
        TABLE_NAME: docTable.tableName,
      },
    });
    docTable.grantReadData(getResultsFn);

    // API Gateway
    const api = new apigateway.RestApi(this, `IdpApi${SUFFIX}`, {
      restApiName: `idp-api-${SUFFIX}`,
      defaultCorsPreflightOptions: {
        allowOrigins: apigateway.Cors.ALL_ORIGINS,
        allowMethods: apigateway.Cors.ALL_METHODS,
        allowHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
      },
    });

    const documents = api.root.addResource('documents');
    const uploadIntegration = new apigateway.LambdaIntegration(uploadFn);
    documents.addMethod('POST', uploadIntegration);

    const getResultsIntegration = new apigateway.LambdaIntegration(getResultsFn);
    documents.addMethod('GET', getResultsIntegration);

    const singleDoc = documents.addResource('{documentId}');
    singleDoc.addMethod('GET', getResultsIntegration);

    // Outputs
    new cdk.CfnOutput(this, 'ApiUrl', { value: api.url });
    new cdk.CfnOutput(this, 'BucketName', { value: docBucket.bucketName });
    new cdk.CfnOutput(this, 'TableName', { value: docTable.tableName });
  }
}
