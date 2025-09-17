```
cd /workspaces/backend && python -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

# Backend API 環境変数設定

本アプリケーションで設定可能な全ての環境変数の一覧です。

## AWS設定

| 環境変数名 | 説明 | デフォルト値 | 例 |
|------------|------|-------------|-----|
| `AWS_REGION` | AWSリージョン | - | `us-east-1` |
| `AWS_ACCESS_KEY_ID` | AWSアクセスキーID | - | `dummy` (開発環境) |
| `AWS_SECRET_ACCESS_KEY` | AWSシークレットアクセスキー | - | `dummy` (開発環境) |

## Cognito設定

| 環境変数名 | 説明 | デフォルト値 | 例 |
|------------|------|-------------|-----|
| `COGNITO_USER_POOL_ID` | CognitoユーザープールID | - | `dummy` (開発環境) |
| `COGNITO_CLIENT_ID` | CognitoクライアントID | - | `dummy` (開発環境) |

## DynamoDB設定

| 環境変数名 | 説明 | デフォルト値 | 例 |
|------------|------|-------------|-----|
| `DYNAMODB_ENDPOINT` | DynamoDBエンドポイントURL | - | `http://dynamodb-local:8000` |

## S3設定

| 環境変数名 | 説明 | デフォルト値 | 例 |
|------------|------|-------------|-----|
| `S3_ENDPOINT` | S3エンドポイントURL | - | `http://minio:9000` |
| `S3_ACCESS_KEY` | S3アクセスキー | - | `minioadmin` |
| `S3_SECRET_KEY` | S3シークレットキー | - | `minioadmin` |
| `S3_BUCKET_NAME` | S3バケット名 | - | `test-bucket` |

## CORS設定

| 環境変数名 | 説明 | デフォルト値 | 例 |
|------------|------|-------------|-----|
| `CORS_ORIGINS` | 許可するオリジンのリスト（カンマ区切り） | `http://localhost:3000`等のデフォルト値 | `http://localhost:3000,https://yourdomain.com` |
| `CORS_ALLOW_CREDENTIALS` | Credentialsを許可するかどうか | `true` | `true` または `false` |
| `CORS_MAX_AGE` | プリフライトリクエストのキャッシュ時間（秒） | `600` | `600` |

## アプリケーション設定

| 環境変数名 | 説明 | デフォルト値 | 例 |
|------------|------|-------------|-----|
| `ENV` | 実行環境 | - | `dev`, `prod`, `staging` |
| `IS_LOCAL` | ローカル環境フラグ | - | `true` または `false` |

## Python設定（Docker内）

| 環境変数名 | 説明 | デフォルト値 | 例 |
|------------|------|-------------|-----|
| `PYTHONDONTWRITEBYTECODE` | Pythonバイトコードファイルの生成を無効化 | `1` | `1` |
| `PYTHONUNBUFFERED` | Python出力のバッファリングを無効化 | `1` | `1` |
| `PYTHONPATH` | Pythonパス | `/app` | `/app` |

## システム設定（Docker内）

| 環境変数名 | 説明 | デフォルト値 | 例 |
|------------|------|-------------|-----|
| `TZ` | タイムゾーン | `Asia/Tokyo` | `Asia/Tokyo` |

## DynamoDB Admin設定

| 環境変数名 | 説明 | デフォルト値 | 例 |
|------------|------|-------------|-----|
| `DYNAMO_ENDPOINT` | DynamoDB管理画面用エンドポイント | - | `http://dynamodb-local:8000` |

## MinIO設定

| 環境変数名 | 説明 | デフォルト値 | 例 |
|------------|------|-------------|-----|
| `MINIO_ROOT_USER` | MinIOルートユーザー | `minioadmin` | `minioadmin` |
| `MINIO_ROOT_PASSWORD` | MinIOルートパスワード | `minioadmin` | `minioadmin` |

## 設定例

### 開発環境
```bash
# AWS設定
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=dummy
AWS_SECRET_ACCESS_KEY=dummy

# Cognito設定
COGNITO_USER_POOL_ID=dummy
COGNITO_CLIENT_ID=dummy

# ローカル開発設定
IS_LOCAL=true
ENV=dev

# データベース・ストレージ設定
DYNAMODB_ENDPOINT=http://dynamodb-local:8000
S3_ENDPOINT=http://minio:9000
S3_ACCESS_KEY=minioadmin
S3_SECRET_KEY=minioadmin
S3_BUCKET_NAME=test-bucket

# CORS設定
CORS_ORIGINS=http://localhost:3000,http://localhost:3001
CORS_ALLOW_CREDENTIALS=true
CORS_MAX_AGE=600
```

### 本番環境
```bash
# AWS設定
AWS_REGION=ap-northeast-1
AWS_ACCESS_KEY_ID=your-access-key
AWS_SECRET_ACCESS_KEY=your-secret-key

# Cognito設定
COGNITO_USER_POOL_ID=your-user-pool-id
COGNITO_CLIENT_ID=your-client-id

# 本番環境設定
IS_LOCAL=false
ENV=prod

# CORS設定
CORS_ORIGINS=https://yourdomain.com,https://www.yourdomain.com
CORS_ALLOW_CREDENTIALS=true
CORS_MAX_AGE=3600
```

## 注意事項

1. **CORS_ORIGINS**: `CORS_ALLOW_CREDENTIALS=true`の場合、具体的なドメインを指定する必要があります（ワイルドカード`*`は使用不可）
2. **AWS認証情報**: 本番環境では実際のAWS認証情報を設定してください
3. **環境固有設定**: `IS_LOCAL`と`ENV`を適切に設定して、環境に応じた動作を制御してください
4. **セキュリティ**: 本番環境では認証情報やシークレット情報を適切に保護してください
