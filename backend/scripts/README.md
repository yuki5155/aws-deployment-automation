# データベーススクリプト

このディレクトリには、データベース操作用のPythonスクリプトが含まれています。

## スクリプト一覧

### 1. add_user.py - 対話的ユーザー追加

対話的にユーザー情報を入力して、データベースにユーザーを追加するスクリプトです。

```bash
python scripts/add_user.py
```

**機能:**
- データベース接続テスト
- 現在のユーザー一覧表示
- 対話的なユーザー情報入力
- ユーザー追加の確認
- 追加後のユーザー一覧表示

### 2. batch_add_users.py - バッチユーザー追加

事前定義されたテストユーザーを一括でデータベースに追加するスクリプトです。

```bash
python scripts/batch_add_users.py
```

**機能:**
- データベース接続テスト
- 複数のテストユーザーを一括追加
- 追加結果の詳細レポート
- エラーハンドリング

**追加されるテストユーザー:**
- test_user_batch1 (batch1@example.com)
- test_user_batch2 (batch2@example.com)
- test_user_batch3 (batch3@example.com)
- connection_test_user (connection.test@example.com)
- demo_user (demo@example.com)

## 前提条件

1. PostgreSQLデータベースが起動していること
2. 環境変数が適切に設定されていること:
   - POSTGRES_HOST (デフォルト: localhost)
   - POSTGRES_PORT (デフォルト: 5432)
   - POSTGRES_DB (デフォルト: testdb)
   - POSTGRES_USER (デフォルト: testuser)
   - POSTGRES_PASSWORD (デフォルト: testpass)

3. usersテーブルが存在すること (data/init.sqlで作成)

## 使用例

### Docker環境での実行

```bash
# Dockerコンテナ内で実行
docker-compose exec backend python scripts/add_user.py

# または、バッチ追加
docker-compose exec backend python scripts/batch_add_users.py
```

### ローカル環境での実行

```bash
# プロジェクトルートから実行
cd /workspaces/backend
python scripts/add_user.py
```

## データベーステーブル構造

```sql
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

## エラーハンドリング

両スクリプトは以下のエラーケースを適切に処理します:

- データベース接続エラー
- 重複するユーザー名・メールアドレス
- 無効な入力値
- ネットワーク接続エラー

## トラブルシューティング

### 接続エラーが発生する場合

1. データベースサービスが起動しているか確認
2. 環境変数が正しく設定されているか確認
3. ネットワーク接続を確認

```bash
# データベース接続テスト
python -c "from app.configs.database import test_connection; print('接続OK' if test_connection() else '接続NG')"
```

### ユーザー追加エラーが発生する場合

- 重複するユーザー名やメールアドレスがないか確認
- 入力値の形式が正しいか確認（特にメールアドレス）

## ログとデバッグ

環境変数 `ENV=dev` を設定すると、SQLクエリのログが表示されます:

```bash
ENV=dev python scripts/add_user.py
```
