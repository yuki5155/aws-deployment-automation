from fastapi import FastAPI, Request, Response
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
    # set-cookie session-id with cross-domain(domain get-from env)
    response = Response(content="Session created", status_code=200)
    domain = os.getenv("COOKIE_DOMAIN", "localhost")
    response.set_cookie(key="session-id", value="1234567890", domain=domain, path="/")
    return response

