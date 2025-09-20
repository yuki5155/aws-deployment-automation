from fastapi import FastAPI, Request, Response
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
import os
from app.configs.cors import (
    ALLOWED_ORIGINS,
    ALLOWED_METHODS,
    ALLOWED_HEADERS,
    ALLOW_CREDENTIALS,
    MAX_AGE,
)
from app.configs.database import test_connection, get_db_info, get_psycopg_connection
import psycopg
from psycopg.rows import dict_row

app = FastAPI(title="Health Check API", version="1.0.0")

# CORS設定
app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=ALLOW_CREDENTIALS,
    allow_methods=ALLOWED_METHODS,
    allow_headers=ALLOWED_HEADERS,
    max_age=MAX_AGE,
)

@app.get("/health")
async def health_check():
    """
    Health check endpoint to verify the service is running
    """
    # サービス基本情報
    health_status = {
        "status": "healthy",
        "message": "Service is running",
        "environment": os.getenv("ENV", "unknown"),
        "database": {
            "configured": False,
            "connected": False,
            "message": "Database not configured"
        }
    }
    
    # データベース接続情報の確認
    postgres_host = os.getenv("POSTGRES_HOST")
    if postgres_host:
        health_status["database"]["configured"] = True
        try:
            # データベース接続テスト
            if test_connection():
                health_status["database"]["connected"] = True
                health_status["database"]["message"] = "Database connection successful"
            else:
                health_status["database"]["message"] = "Database connection failed"
                health_status["status"] = "degraded"
        except Exception as e:
            health_status["database"]["message"] = "Database connection error"
            health_status["status"] = "degraded"
    
    return health_status


@app.post("/postsession")
async def post_session(request: Request):
    """
    Post session endpoint to create a new session
    """
    # Get request body
    body = await request.json() if request.headers.get("content-type") == "application/json" else {}
    
    # Create response with JSON content
    response_data = {
        "status": "success",
        "message": "Session created successfully",
        "data": body,
        "session_id": "1234567890"
    }
    
    # set-cookie session-id with cross-domain(domain get-from env)
    response = JSONResponse(
        content=response_data,
        status_code=200
    )
    
    # Get cookie domain from environment variable
    cookie_domain = os.getenv("COOKIE_DOMAIN")
    is_local = os.getenv("CORS_IS_LOCAL", "true").lower() == "true"
    
    # Set cookie with appropriate attributes for cross-origin requests
    if cookie_domain:
        response.set_cookie(
            key="session-id", 
            value="1234567890",
            domain=cookie_domain,
            path="/",
            secure=not is_local,  # Secure=True for HTTPS (production), False for HTTP (local)
            samesite="none" if not is_local else "lax",  # SameSite=None for cross-origin HTTPS
            httponly=False,  # Allow JavaScript access for testing
        )
    else:
        # Fallback: set cookie without domain (for same-origin only)
        response.set_cookie(
            key="session-id", 
            value="1234567890",
            path="/",
            secure=not is_local,
            samesite="lax",
            httponly=False,
        )
    
    return response


@app.get("/db/health")
def db_health_check():
    """
    PostgreSQLデータベース接続確認エンドポイント
    """
    try:
        is_connected = test_connection()
        db_info = get_db_info()
        
        if is_connected:
            return {
                "status": "healthy",
                "message": "PostgreSQL connection successful",
                "database_info": db_info,
                "connected": True
            }
        else:
            return {
                "status": "unhealthy",
                "message": "PostgreSQL connection failed",
                "database_info": db_info,
                "connected": False
            }
    except Exception as e:
        return {
            "status": "error",
            "message": f"Database health check failed: {str(e)}",
            "connected": False
        }


@app.get("/db/test")
def db_test():
    """
    PostgreSQLデータベーステストクエリエンドポイント
    テーブルからデータを取得してデータベースが正常に動作していることを確認
    """
    try:
        connection = get_psycopg_connection()
        cursor = connection.cursor(row_factory=dict_row)
        
        # ユーザーテーブルからデータを取得
        cursor.execute("SELECT id, username, email, created_at FROM users LIMIT 5")
        users = cursor.fetchall()
        users_list = users  # dict_row already returns dictionaries
        
        # ヘルスチェックテーブルから最新データを取得
        cursor.execute("SELECT * FROM health_check ORDER BY checked_at DESC LIMIT 1")
        health_check = cursor.fetchone()
        health_data = health_check if health_check else None
        
        cursor.close()
        connection.close()
        
        return {
            "status": "success",
            "message": "Database test query successful",
            "data": {
                "users": users_list,
                "health_check": health_data,
                "total_users": len(users_list)
            }
        }
    except Exception as e:
        return {
            "status": "error",
            "message": f"Database test query failed: {str(e)}",
            "data": None
        }


@app.post("/db/users")
async def create_user(request: Request):
    """
    新規ユーザー作成エンドポイント（PostgreSQLテスト用）
    """
    try:
        body = await request.json() if request.headers.get("content-type") == "application/json" else {}
        username = body.get("username")
        email = body.get("email")
        
        if not username or not email:
            return {
                "status": "error",
                "message": "Username and email are required",
                "data": None
            }
        
        connection = get_psycopg_connection()
        cursor = connection.cursor(row_factory=dict_row)
        
        # 新規ユーザーを挿入
        cursor.execute(
            "INSERT INTO users (username, email) VALUES (%s, %s) RETURNING id, username, email, created_at",
            (username, email)
        )
        result = cursor.fetchone()
        
        connection.commit()
        cursor.close()
        connection.close()
        
        return {
            "status": "success",
            "message": "User created successfully",
            "data": result
        }
    except psycopg.IntegrityError:
        return {
            "status": "error",
            "message": "Username or email already exists",
            "data": None
        }
    except Exception as e:
        return {
            "status": "error",
            "message": f"User creation failed: {str(e)}",
            "data": None
        }

