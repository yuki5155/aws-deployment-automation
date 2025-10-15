# Backend Development Environment

## 🚀 Quick Start

```bash
# 全サービス起動（マイグレーション自動実行）
docker-compose up -d

# マイグレーションのみ実行
docker-compose run --rm migrate

# マイグレーション状況確認
docker-compose logs migrate
```

## 📊 Services

| Service | URL | Credentials |
|---------|-----|-------------|
| **Adminer (PostgreSQL)** | http://localhost:8004 | Server: `postgres`<br>Username: `testuser`<br>Password: `testpass`<br>Database: `testdb` |
| **API** | http://localhost:8001 | - |
| **DynamoDB Admin** | http://localhost:8002 | - |
| **MinIO Console** | http://localhost:9001 | Admin: `minioadmin`<br>Password: `minioadmin` |
| **DB Migration** | - | 起動時自動実行 |

## 🎯 Quick Access

### PostgreSQL (Adminer)
直接ログイン: http://localhost:8004/?pgsql=postgres&username=testuser&db=testdb

### その他のサービス
- PostgreSQL接続: `localhost:5432`
- DynamoDB: `localhost:8000`
- MinIO S3: `localhost:9000`

## 🛠️ Development

```bash
# ログ確認
docker-compose logs -f

# 特定サービスの再起動
docker-compose restart adminer

# 停止
docker-compose down
```