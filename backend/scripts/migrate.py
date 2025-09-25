#!/usr/bin/env python3
"""
データベースマイグレーションスクリプト
PostgreSQL接続確認とテーブル作成を行う
"""
import os
import sys
import time
import psycopg
from psycopg import sql
from psycopg.rows import dict_row

def wait_for_postgres():
    """PostgreSQLの起動を待機"""
    max_attempts = 60  # Increased for production environments
    attempt = 0
    
    print(f"🔄 Waiting for PostgreSQL connection...")
    print(f"   Host: {os.getenv('POSTGRES_HOST', 'postgres')}")
    print(f"   Port: {os.getenv('POSTGRES_PORT', '5432')}")
    print(f"   Database: {os.getenv('POSTGRES_DB', 'testdb')}")
    print(f"   User: {os.getenv('POSTGRES_USER', 'testuser')}")
    
    while attempt < max_attempts:
        try:
            connection = psycopg.connect(
                host=os.getenv("POSTGRES_HOST", "postgres"),
                port=int(os.getenv("POSTGRES_PORT", "5432")),
                dbname=os.getenv("POSTGRES_DB", "testdb"),
                user=os.getenv("POSTGRES_USER", "testuser"),
                password=os.getenv("POSTGRES_PASSWORD", "testpass"),
                connect_timeout=10  # Add connection timeout
            )
            
            # Test the connection with a simple query
            with connection.cursor() as cursor:
                cursor.execute("SELECT 1;")
                cursor.fetchone()
            
            connection.close()
            print("✅ PostgreSQL is ready and responsive!")
            return True
            
        except psycopg.OperationalError as e:
            attempt += 1
            print(f"⏳ Waiting for PostgreSQL... ({attempt}/{max_attempts}) - Connection error: {str(e)[:100]}...")
            time.sleep(3)  # Slightly longer wait for production
            
        except Exception as e:
            attempt += 1
            print(f"⚠️ Unexpected error connecting to PostgreSQL... ({attempt}/{max_attempts}) - {str(e)[:100]}...")
            time.sleep(3)
    
    print("❌ PostgreSQL connection failed after maximum attempts")
    print("🔍 Please check:")
    print("   - Database server is running")
    print("   - Network connectivity")
    print("   - Database credentials")
    print("   - Security groups and network ACLs")
    return False

def run_migrations():
    """マイグレーションを実行"""
    print("🔄 Starting database migrations...")
    print(f"   Environment: {os.getenv('ENV', 'development')}")
    print(f"   Timestamp: {time.strftime('%Y-%m-%d %H:%M:%S UTC', time.gmtime())}")
    
    # PostgreSQL接続待機
    if not wait_for_postgres():
        print("💥 Failed to establish database connection")
        sys.exit(1)
    
    connection = None
    cursor = None
    
    try:
        print("🔌 Establishing database connection for migrations...")
        connection = psycopg.connect(
            host=os.getenv("POSTGRES_HOST", "postgres"),
            port=int(os.getenv("POSTGRES_PORT", "5432")),
            dbname=os.getenv("POSTGRES_DB", "testdb"),
            user=os.getenv("POSTGRES_USER", "testuser"),
            password=os.getenv("POSTGRES_PASSWORD", "testpass"),
            connect_timeout=30  # Longer timeout for migrations
        )
        
        # Set transaction isolation level for migrations
        connection.autocommit = False
        cursor = connection.cursor()
        
        # マイグレーションテーブルの作成
        print("📋 Creating migration tracking table...")
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS schema_migrations (
                version VARCHAR(255) PRIMARY KEY,
                applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
        """)
        connection.commit()
        
        # 既存のマイグレーションを確認
        print("🔍 Checking existing migrations...")
        cursor.execute("SELECT version FROM schema_migrations ORDER BY version;")
        applied_migrations = {row[0] for row in cursor.fetchall()}
        print(f"   Found {len(applied_migrations)} previously applied migrations")
        
        # マイグレーション実行
        migrations = [
            ("001_create_users_table", create_users_table),
            ("002_create_health_check_table", create_health_check_table),
            ("003_insert_sample_data", insert_sample_data),
        ]
        
        pending_migrations = [m for m in migrations if m[0] not in applied_migrations]
        print(f"   {len(pending_migrations)} migrations pending")
        
        for version, migration_func in migrations:
            if version not in applied_migrations:
                print(f"🔄 Running migration: {version}")
                try:
                    migration_func(cursor)
                    cursor.execute(
                        "INSERT INTO schema_migrations (version) VALUES (%s);",
                        (version,)
                    )
                    connection.commit()
                    print(f"✅ Completed migration: {version}")
                except Exception as migration_error:
                    print(f"❌ Migration {version} failed: {migration_error}")
                    connection.rollback()
                    raise migration_error
            else:
                print(f"⏭️ Skipping already applied migration: {version}")
        
        print("🎉 All migrations completed successfully!")
        
    except psycopg.Error as db_error:
        print(f"💥 Database error during migration: {db_error}")
        if connection:
            connection.rollback()
        sys.exit(1)
        
    except Exception as e:
        print(f"💥 Unexpected error during migration: {e}")
        if connection:
            connection.rollback()
        sys.exit(1)
        
    finally:
        # Clean up connections
        if cursor:
            cursor.close()
        if connection:
            connection.close()
        print("🔌 Database connection closed")

def create_users_table(cursor):
    """ユーザーテーブルを作成"""
    # 既存のテーブルをチェック
    cursor.execute("""
        SELECT column_name FROM information_schema.columns 
        WHERE table_name = 'users' AND table_schema = 'public';
    """)
    existing_columns = {row[0] for row in cursor.fetchall()}
    
    if not existing_columns:
        # テーブルが存在しない場合は新規作成
        cursor.execute("""
            CREATE TABLE users (
                id SERIAL PRIMARY KEY,
                username VARCHAR(50) UNIQUE NOT NULL,
                email VARCHAR(100) UNIQUE NOT NULL,
                full_name VARCHAR(100),
                is_active BOOLEAN DEFAULT TRUE,
                is_admin BOOLEAN DEFAULT FALSE,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
        """)
    else:
        # 既存テーブルに新しいカラムを追加
        if 'full_name' not in existing_columns:
            cursor.execute("ALTER TABLE users ADD COLUMN full_name VARCHAR(100);")
        if 'is_active' not in existing_columns:
            cursor.execute("ALTER TABLE users ADD COLUMN is_active BOOLEAN DEFAULT TRUE;")
        if 'is_admin' not in existing_columns:
            cursor.execute("ALTER TABLE users ADD COLUMN is_admin BOOLEAN DEFAULT FALSE;")
    
    # インデックス作成
    cursor.execute("CREATE INDEX IF NOT EXISTS idx_users_username ON users(username);")
    cursor.execute("CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);")
    cursor.execute("CREATE INDEX IF NOT EXISTS idx_users_active ON users(is_active) WHERE is_active IS NOT NULL;")

def create_health_check_table(cursor):
    """ヘルスチェック用テーブルを作成"""
    # 既存のテーブルをチェック
    cursor.execute("""
        SELECT column_name FROM information_schema.columns 
        WHERE table_name = 'health_check' AND table_schema = 'public';
    """)
    existing_columns = {row[0] for row in cursor.fetchall()}
    
    if not existing_columns:
        # テーブルが存在しない場合は新規作成
        cursor.execute("""
            CREATE TABLE health_check (
                id SERIAL PRIMARY KEY,
                status VARCHAR(20) DEFAULT 'healthy',
                message TEXT,
                checked_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
        """)
    else:
        # 既存テーブルに新しいカラムを追加
        if 'message' not in existing_columns:
            cursor.execute("ALTER TABLE health_check ADD COLUMN message TEXT;")

def insert_sample_data(cursor):
    """サンプルデータを挿入"""
    # usersテーブルのサンプルデータ
    cursor.execute("""
        INSERT INTO users (username, email, full_name, is_admin) VALUES 
            ('admin', 'admin@example.com', 'System Administrator', TRUE),
            ('testuser1', 'test1@example.com', 'Test User 1', FALSE),
            ('testuser2', 'test2@example.com', 'Test User 2', FALSE)
        ON CONFLICT (username) DO NOTHING;
    """)
    
    # health_checkテーブルの初期データ
    cursor.execute("""
        INSERT INTO health_check (status, message) VALUES ('healthy', 'Database migration completed')
        ON CONFLICT DO NOTHING;
    """)

if __name__ == "__main__":
    print("🚀 Database Migration Tool")
    print("=" * 50)
    run_migrations()
