"""
データベース設定ファイル
PostgreSQL接続用の設定とセッション管理
"""
import os
from sqlalchemy import create_engine, MetaData, text
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool
import psycopg
from psycopg.rows import dict_row

# 環境変数からデータベース設定を取得
POSTGRES_HOST = os.getenv("POSTGRES_HOST", "localhost")
POSTGRES_PORT = os.getenv("POSTGRES_PORT", "5432")
POSTGRES_DB = os.getenv("POSTGRES_DB", "testdb")
POSTGRES_USER = os.getenv("POSTGRES_USER", "testuser")
POSTGRES_PASSWORD = os.getenv("POSTGRES_PASSWORD", "testpass")

# データベースURL（SQLAlchemy）- psycopg3用
DATABASE_URL = f"postgresql+psycopg://{POSTGRES_USER}:{POSTGRES_PASSWORD}@{POSTGRES_HOST}:{POSTGRES_PORT}/{POSTGRES_DB}"

# SQLAlchemyエンジンとセッション設定
engine = create_engine(
    DATABASE_URL,
    poolclass=StaticPool,
    pool_pre_ping=True,
    echo=os.getenv("ENV") == "dev"  # 開発環境でSQLログを出力
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()
metadata = MetaData()

def get_db():
    """データベースセッションを取得する依存性注入用関数"""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

def get_psycopg_connection():
    """psycopgを使った直接PostgreSQL接続を取得"""
    try:
        connection = psycopg.connect(
            host=POSTGRES_HOST,
            port=POSTGRES_PORT,
            dbname=POSTGRES_DB,
            user=POSTGRES_USER,
            password=POSTGRES_PASSWORD
        )
        return connection
    except Exception as e:
        print(f"Database connection error: {e}")
        raise

def test_connection():
    """データベース接続をテストする関数"""
    try:
        connection = get_psycopg_connection()
        cursor = connection.cursor()
        cursor.execute("SELECT 1")
        result = cursor.fetchone()
        cursor.close()
        connection.close()
        return result[0] == 1
    except Exception as e:
        print(f"Connection test failed: {e}")
        return False

def get_db_info():
    """データベース接続情報を取得"""
    return {
        "host": POSTGRES_HOST,
        "port": POSTGRES_PORT,
        "database": POSTGRES_DB,
        "user": POSTGRES_USER,
        "url": DATABASE_URL.replace(f":{POSTGRES_PASSWORD}@", ":****@")  # パスワードを隠す
    }
