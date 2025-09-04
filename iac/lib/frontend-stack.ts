import * as cdk from 'aws-cdk-lib';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as cloudfront from 'aws-cdk-lib/aws-cloudfront';
import * as origins from 'aws-cdk-lib/aws-cloudfront-origins';
import * as certificatemanager from 'aws-cdk-lib/aws-certificatemanager';
import * as route53 from 'aws-cdk-lib/aws-route53';
import * as targets from 'aws-cdk-lib/aws-route53-targets';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as cr from 'aws-cdk-lib/custom-resources';
import { Construct } from 'constructs';
import { createCloudFrontComment, createS3BucketNameFromStack } from './config/constants';
import { generateFrontendEnvironmentVariables, generateEnvironmentDescription } from './utils/frontend-env-utils';

export interface FrontendStackProps extends cdk.StackProps {
  environment: string;
  costLevel: 'minimal' | 'standard' | 'high-availability';
  domainName?: string;
  autoDetectResources?: boolean;
  projectName: string;
  backendDomain?: string;
}

export class FrontendStack extends cdk.Stack {
  public readonly bucketName: string;
  public readonly distributionId: string;
  public readonly distributionDomainName: string;
  public readonly frontendUrl: string;
  public readonly hostedZoneId?: string;

  constructor(scope: Construct, id: string, props: FrontendStackProps) {
    super(scope, id, props);

    const { environment, costLevel, domainName, autoDetectResources, projectName, backendDomain } = props;

    // Create bucket name with global uniqueness (includes account and region)
    // アカウントIDとリージョンだけで十分にユニークになるため、乱数は不要
    const bucketName = createS3BucketNameFromStack(this, projectName, environment, 'frontend');

    // S3 bucket for hosting static files
    const bucket = new s3.Bucket(this, 'FrontendBucket', {
      bucketName: bucketName,
      removalPolicy: cdk.RemovalPolicy.DESTROY, // Always allow destruction
      autoDeleteObjects: true, // Force delete all objects when stack is deleted
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      versioned: costLevel !== 'minimal',
      lifecycleRules: costLevel === 'minimal' ? [] : [
        {
          id: 'delete-old-versions',
          enabled: true,
          noncurrentVersionExpiration: cdk.Duration.days(30),
        },
      ],
    });

    // Origin Access Control for CloudFront
    const originAccessControl = new cloudfront.S3OriginAccessControl(this, 'OriginAccessControl', {
      description: `OAC for ${projectName} ${environment} frontend`,
    });

    let distribution: cloudfront.Distribution;
    let sslCertificate: certificatemanager.ICertificate | undefined;
    let actualHostedZoneId: string | undefined;

    // 自動検出でのカスタムドメイン設定
    if (domainName) {
      let finalCertificateArn = undefined;
      let finalHostedZoneId = undefined;

      // ドメインからルートドメインを抽出
      const domainParts = domainName.split('.');
      const rootDomain = domainParts.slice(-2).join('.');

      // 自動検出の実行
      if (autoDetectResources) {
        console.log(`🔍 Auto-detecting resources for domain: ${domainName}`);

        // 証明書の自動検出（元の動作に戻す）
        console.log(`🔍 Auto-detecting certificate for domain: ${domainName}`);
        
        const certificateLookup = new cr.AwsCustomResource(this, 'CertificateLookup', {
          onCreate: {
            service: 'ACM',
            action: 'listCertificates',
            parameters: {
              CertificateStatuses: ['ISSUED']
            },
            region: 'us-east-1', // CloudFront certificates must be in us-east-1
            physicalResourceId: cr.PhysicalResourceId.of('CertificateLookup')
          },
          policy: cr.AwsCustomResourcePolicy.fromSdkCalls({
            resources: cr.AwsCustomResourcePolicy.ANY_RESOURCE
          })
        });

        // 証明書リストから該当ドメインを検索
        const certificateFilterLookup = new cr.AwsCustomResource(this, 'CertificateFilterLookup', {
          onCreate: {
            service: 'ACM',
            action: 'listCertificates',
            parameters: {
              CertificateStatuses: ['ISSUED']
            },
            region: 'us-east-1',
            physicalResourceId: cr.PhysicalResourceId.of('CertificateFilterLookup')
          },
          policy: cr.AwsCustomResourcePolicy.fromSdkCalls({
            resources: cr.AwsCustomResourcePolicy.ANY_RESOURCE
          })
        });

        // CloudFront用証明書をus-east-1で作成
        const certificateStack = new cdk.Stack(this, 'CertificateStack', {
          env: {
            account: this.account,
            region: 'us-east-1', // CloudFront用は必ずus-east-1
          },
          stackName: `${this.stackName}-Certificate-USEast1`,
        });

        const usEast1HostedZone = route53.HostedZone.fromLookup(certificateStack, 'USEast1HostedZone', {
          domainName: rootDomain,
        });

        const cloudFrontCertificate = new certificatemanager.Certificate(certificateStack, 'CloudFrontCertificate', {
          domainName: domainName,
          validation: certificatemanager.CertificateValidation.fromDns(usEast1HostedZone),
        });

        finalCertificateArn = cloudFrontCertificate.certificateArn;

        // ホストゾーンの自動検出
        console.log(`🔍 Auto-detecting hosted zone for root domain: ${rootDomain}`);
        
        const hostedZoneLookup = new cr.AwsCustomResource(this, 'HostedZoneLookup', {
          onCreate: {
            service: 'Route53',
            action: 'listHostedZonesByName',
            parameters: {
              DNSName: rootDomain
            },
            physicalResourceId: cr.PhysicalResourceId.of('HostedZoneLookup')
          },
          policy: cr.AwsCustomResourcePolicy.fromSdkCalls({
            resources: cr.AwsCustomResourcePolicy.ANY_RESOURCE
          })
        });

        finalHostedZoneId = hostedZoneLookup.getResponseField('HostedZones.0.Id');
        actualHostedZoneId = finalHostedZoneId;
        
        console.log(`🔍 Auto-detection results:`);
        console.log(`  Certificate ARN: ${finalCertificateArn || 'NOT_FOUND'}`);
        console.log(`  Hosted Zone ID: ${finalHostedZoneId || 'NOT_FOUND'}`);
      }

      // 証明書とホストゾーンが利用可能な場合のみカスタムドメインを設定
      if (finalCertificateArn && finalHostedZoneId) {
        console.log(`✅ Using certificate and hosted zone for domain: ${domainName}`);
        console.log(`✅ Certificate ARN: ${finalCertificateArn}`);
        console.log(`✅ Hosted Zone ID: ${finalHostedZoneId}`);

        // 証明書を参照
        const sslCertificate = certificatemanager.Certificate.fromCertificateArn(
          this, 
          'Certificate', 
          finalCertificateArn
        );

        actualHostedZoneId = finalHostedZoneId;

        // CloudFront Distribution with custom domain
        distribution = new cloudfront.Distribution(this, 'FrontendDistribution', {
          defaultBehavior: {
            origin: origins.S3BucketOrigin.withOriginAccessControl(bucket, {
              originAccessControl,
            }),
            viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
            allowedMethods: cloudfront.AllowedMethods.ALLOW_GET_HEAD_OPTIONS,
            cachedMethods: cloudfront.CachedMethods.CACHE_GET_HEAD_OPTIONS,
            cachePolicy: cloudfront.CachePolicy.CACHING_OPTIMIZED,
            compress: true,
          },
          domainNames: [domainName],
          certificate: sslCertificate,
          defaultRootObject: 'index.html',
          errorResponses: [
            {
              httpStatus: 404,
              responseHttpStatus: 200,
              responsePagePath: '/index.html',
              ttl: cdk.Duration.minutes(5),
            },
            {
              httpStatus: 403,
              responseHttpStatus: 200,
              responsePagePath: '/index.html',
              ttl: cdk.Duration.minutes(5),
            },
          ],
          priceClass: costLevel === 'minimal' 
            ? cloudfront.PriceClass.PRICE_CLASS_100 
            : costLevel === 'standard'
            ? cloudfront.PriceClass.PRICE_CLASS_200
            : cloudfront.PriceClass.PRICE_CLASS_ALL,
          enableIpv6: costLevel !== 'minimal',
          comment: createCloudFrontComment(projectName, environment, domainName),
        });

        // Route53 alias record for custom domain
        const hostedZone = route53.HostedZone.fromHostedZoneAttributes(this, 'HostedZone', {
          hostedZoneId: finalHostedZoneId,
          zoneName: rootDomain,
        });

        // ルートドメインかサブドメインかを判定
        const isRootDomain = domainName === rootDomain;
        const recordName = isRootDomain ? undefined : domainName.split('.')[0];

        console.log(`🔍 Domain analysis:`);
        console.log(`  Full domain: ${domainName}`);
        console.log(`  Root domain: ${rootDomain}`);
        console.log(`  Is root domain: ${isRootDomain}`);
        console.log(`  Record name: ${recordName || '(none - apex record)'}`);

        console.log(`🔍 Creating A record:`);
        console.log(`  Zone: ${hostedZone.zoneName}`);
        console.log(`  Record name: ${recordName || '(root)'}`);
        console.log(`  Target: CloudFront distribution`);
        
        new route53.ARecord(this, 'FrontendAliasRecord', {
          zone: hostedZone,
          recordName: recordName,
          target: route53.RecordTarget.fromAlias(new targets.CloudFrontTarget(distribution)),
        });
        
        console.log(`✅ A record created successfully`);

        this.frontendUrl = `https://${domainName}`;

        new cdk.CfnOutput(this, 'CustomDomainMethod', {
          value: 'AUTO-DETECTED',
          description: 'Custom domain configured via auto-detection',
        });

      } else {
        // 自動検出に失敗した場合はデフォルトドメインにフォールバック
        console.log('⚠️ Auto-detection failed or resources not available, falling back to CloudFront default domain');
        
        distribution = new cloudfront.Distribution(this, 'FrontendDistribution', {
          defaultBehavior: {
            origin: origins.S3BucketOrigin.withOriginAccessControl(bucket, {
              originAccessControl,
            }),
            viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
            allowedMethods: cloudfront.AllowedMethods.ALLOW_GET_HEAD_OPTIONS,
            cachedMethods: cloudfront.CachedMethods.CACHE_GET_HEAD_OPTIONS,
            cachePolicy: cloudfront.CachePolicy.CACHING_OPTIMIZED,
            compress: true,
          },
          defaultRootObject: 'index.html',
          errorResponses: [
            {
              httpStatus: 404,
              responseHttpStatus: 200,
              responsePagePath: '/index.html',
              ttl: cdk.Duration.minutes(5),
            },
            {
              httpStatus: 403,
              responseHttpStatus: 200,
              responsePagePath: '/index.html',
              ttl: cdk.Duration.minutes(5),
            },
          ],
          priceClass: costLevel === 'minimal' 
            ? cloudfront.PriceClass.PRICE_CLASS_100 
            : costLevel === 'standard'
            ? cloudfront.PriceClass.PRICE_CLASS_200
            : cloudfront.PriceClass.PRICE_CLASS_ALL,
          enableIpv6: costLevel !== 'minimal',
          comment: createCloudFrontComment(projectName, environment) + ' (auto-detection fallback)',
        });

        this.frontendUrl = `https://${distribution.distributionDomainName}`;

        new cdk.CfnOutput(this, 'AutoDetectionFallback', {
          value: 'CLOUDFRONT-DEFAULT-DOMAIN',
          description: 'Auto-detection failed, using CloudFront default domain',
        });
      }
    } else {
      // CloudFront Distribution without custom domain
      distribution = new cloudfront.Distribution(this, 'FrontendDistribution', {
        defaultBehavior: {
          origin: origins.S3BucketOrigin.withOriginAccessControl(bucket, {
            originAccessControl,
          }),
          viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
          allowedMethods: cloudfront.AllowedMethods.ALLOW_GET_HEAD_OPTIONS,
          cachedMethods: cloudfront.CachedMethods.CACHE_GET_HEAD_OPTIONS,
          cachePolicy: cloudfront.CachePolicy.CACHING_OPTIMIZED,
          compress: true,
        },
        defaultRootObject: 'index.html',
        errorResponses: [
          {
            httpStatus: 404,
            responseHttpStatus: 200,
            responsePagePath: '/index.html',
            ttl: cdk.Duration.minutes(5),
          },
          {
            httpStatus: 403,
            responseHttpStatus: 200,
            responsePagePath: '/index.html',
            ttl: cdk.Duration.minutes(5),
          },
        ],
        priceClass: costLevel === 'minimal' 
          ? cloudfront.PriceClass.PRICE_CLASS_100 
          : costLevel === 'standard'
          ? cloudfront.PriceClass.PRICE_CLASS_200
          : cloudfront.PriceClass.PRICE_CLASS_ALL,
        enableIpv6: costLevel !== 'minimal',
        comment: createCloudFrontComment(projectName, environment),
      });

      this.frontendUrl = `https://${distribution.distributionDomainName}`;

      new cdk.CfnOutput(this, 'AutomationMethod', {
        value: 'CLOUDFRONT-DEFAULT-DOMAIN',
        description: 'No custom domain provided, using CloudFront default domain with HTTPS',
      });
    }

    // S3 bucket policy for CloudFront OAC
    bucket.addToResourcePolicy(new iam.PolicyStatement({
      effect: iam.Effect.ALLOW,
      principals: [new iam.ServicePrincipal('cloudfront.amazonaws.com')],
      actions: ['s3:GetObject'],
      resources: [bucket.arnForObjects('*')],
      conditions: {
        StringEquals: {
          'AWS:SourceArn': `arn:aws:cloudfront::${this.account}:distribution/${distribution.distributionId}`,
        },
      },
    }));

    // Outputs
    this.bucketName = bucket.bucketName;
    this.distributionId = distribution.distributionId;
    this.distributionDomainName = distribution.distributionDomainName;
    this.hostedZoneId = actualHostedZoneId;

    new cdk.CfnOutput(this, 'BucketName', {
      value: this.bucketName,
      description: 'S3 bucket name for frontend assets',
    });

    new cdk.CfnOutput(this, 'DistributionId', {
      value: this.distributionId,
      description: 'CloudFront distribution ID',
    });

    new cdk.CfnOutput(this, 'DistributionDomainName', {
      value: this.distributionDomainName,
      description: 'CloudFront distribution domain name',
    });

    new cdk.CfnOutput(this, 'FrontendUrl', {
      value: this.frontendUrl,
      description: 'Frontend application URL (HTTPS enforced)',
    });

    // Frontend environment variables for build process
    const frontendEnvVars = generateFrontendEnvironmentVariables(environment, domainName, backendDomain);
    
    new cdk.CfnOutput(this, 'ViteBackendDomain', {
      value: frontendEnvVars.VITE_BACKEND_DOMAIN,
      description: 'Backend domain for VITE_BACKEND_DOMAIN',
    });

    new cdk.CfnOutput(this, 'ViteIsLocal', {
      value: frontendEnvVars.VITE_IS_LOCAL,
      description: 'Local flag for VITE_IS_LOCAL',
    });

    new cdk.CfnOutput(this, 'ViteBackendPort', {
      value: frontendEnvVars.VITE_BACKEND_PORT,
      description: 'Backend port for VITE_BACKEND_PORT (dev only)',
    });

    new cdk.CfnOutput(this, 'EnvironmentSummary', {
      value: generateEnvironmentDescription(environment, domainName, backendDomain),
      description: 'Environment configuration summary',
    });

    // Tags
    cdk.Tags.of(this).add('Environment', environment);
    cdk.Tags.of(this).add('CostLevel', costLevel);
    cdk.Tags.of(this).add('Stack', 'Frontend');
    cdk.Tags.of(this).add('Project', projectName);
    cdk.Tags.of(this).add('AutomationLevel', 
      domainName 
        ? (autoDetectResources ? 'AUTO-DETECTED' : 'CLOUDFRONT-ONLY')
        : 'CLOUDFRONT-ONLY'
    );
  }

} 