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
    return {"status": "healthy", "message": "Service is running"}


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

