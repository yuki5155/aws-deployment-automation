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
    ALB-friendly: Always returns 200 OK if FastAPI is running
    Database status is informational only
    """
    # サービス基本情報（常にhealthy）
    health_status = {
        "status": "healthy",
        "message": "Service is running",
        "environment": os.getenv("ENV", "unknown"),
        "timestamp": os.getenv("DEPLOYMENT_TIMESTAMP", "unknown"),
        "database": {
            "configured": False,
            "connected": False,
            "message": "Database not configured"
        }
    }
    
    # データベース接続情報の確認（エラーでもサービス自体はhealthy）
    no_database_mode = os.getenv("NO_DATABASE_MODE", "false").lower() == "true"
    db_error = os.getenv("DB_ERROR")
    postgres_host = os.getenv("POSTGRES_HOST")
    
    if no_database_mode:
        health_status["database"]["message"] = f"No database mode: {db_error or 'Database configuration disabled'}"
    elif postgres_host:
        health_status["database"]["configured"] = True
        try:
            # データベース接続テスト（タイムアウト付き）
            import signal
            
            def timeout_handler(signum, frame):
                raise TimeoutError("Database connection timeout")
            
            signal.signal(signal.SIGALRM, timeout_handler)
            signal.alarm(5)  # 5秒でタイムアウト
            
            try:
                if test_connection():
                    health_status["database"]["connected"] = True
                    health_status["database"]["message"] = "Database connection successful"
                else:
                    health_status["database"]["message"] = "Database connection failed"
            finally:
                signal.alarm(0)  # タイムアウトをクリア
                
        except TimeoutError:
            health_status["database"]["message"] = "Database connection timeout (5s)"
        except Exception as e:
            health_status["database"]["message"] = f"Database connection error: {str(e)[:100]}"
    
    # サービス自体は常にhealthy（FastAPIが応答している限り）
    return health_status


@app.get("/health/ready")
async def readiness_check():
    """
    Simple readiness check for ALB - always returns 200 OK if FastAPI is running
    """
    return {"status": "ready", "message": "Service is ready to receive traffic"}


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


@app.get("/db/users")
async def get_users():
    """
    ユーザー一覧取得エンドポイント
    """
    try:
        connection = get_psycopg_connection()
        cursor = connection.cursor(row_factory=dict_row)
        
        # 全ユーザーを取得
        cursor.execute("""
            SELECT id, username, email, full_name, is_active, is_admin, created_at, updated_at 
            FROM users 
            ORDER BY created_at DESC
        """)
        users = cursor.fetchall()
        
        cursor.close()
        connection.close()
        
        return {
            "status": "success",
            "message": "Users retrieved successfully",
            "data": {
                "users": users,
                "total_count": len(users)
            }
        }
    except Exception as e:
        return {
            "status": "error",
            "message": f"Failed to retrieve users: {str(e)}",
            "data": None
        }


@app.get("/db/users/{user_id}")
async def get_user_by_id(user_id: int):
    """
    指定されたIDのユーザー取得エンドポイント
    """
    try:
        connection = get_psycopg_connection()
        cursor = connection.cursor(row_factory=dict_row)
        
        # 指定されたIDのユーザーを取得
        cursor.execute("""
            SELECT id, username, email, full_name, is_active, is_admin, created_at, updated_at 
            FROM users 
            WHERE id = %s
        """, (user_id,))
        user = cursor.fetchone()
        
        cursor.close()
        connection.close()
        
        if user:
            return {
                "status": "success",
                "message": "User retrieved successfully",
                "data": user
            }
        else:
            return {
                "status": "error",
                "message": f"User with ID {user_id} not found",
                "data": None
            }
    except Exception as e:
        return {
            "status": "error",
            "message": f"Failed to retrieve user: {str(e)}",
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
        full_name = body.get("full_name")
        
        if not username or not email:
            return {
                "status": "error",
                "message": "Username and email are required",
                "data": None
            }
        
        connection = get_psycopg_connection()
        cursor = connection.cursor(row_factory=dict_row)
        
        # 新規ユーザーを挿入
        cursor.execute("""
            INSERT INTO users (username, email, full_name) 
            VALUES (%s, %s, %s) 
            RETURNING id, username, email, full_name, is_active, is_admin, created_at, updated_at
        """, (username, email, full_name))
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

