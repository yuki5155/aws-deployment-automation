#!/bin/bash

# Production startup script for ECS
# This script runs database migrations before starting the FastAPI application

set -e  # Exit on any error

echo "🚀 Starting production container..."
echo "=================================="

# Environment validation
if [[ -z "${POSTGRES_HOST}" ]]; then
    echo "❌ ERROR: POSTGRES_HOST environment variable is required"
    exit 1
fi

if [[ -z "${POSTGRES_DB}" ]]; then
    echo "❌ ERROR: POSTGRES_DB environment variable is required"
    exit 1
fi

echo "📋 Environment check:"
echo "   POSTGRES_HOST: ${POSTGRES_HOST}"
echo "   POSTGRES_PORT: ${POSTGRES_PORT:-5432}"
echo "   POSTGRES_DB: ${POSTGRES_DB}"
echo "   POSTGRES_USER: ${POSTGRES_USER:-postgres}"
echo "   ENV: ${ENV:-production}"
echo "=================================="

# Function to check if we should run migrations
should_run_migrations() {
    # Always run migrations in production unless explicitly disabled
    if [[ "${SKIP_MIGRATIONS}" == "true" ]]; then
        echo "⏭️ Migrations skipped (SKIP_MIGRATIONS=true)"
        return 1
    fi
    
    return 0
}

# Run database migrations
if should_run_migrations; then
    echo "🔄 Running database migrations..."
    
    # Run the migration script
    python scripts/migrate.py
    
    if [[ $? -eq 0 ]]; then
        echo "✅ Database migrations completed successfully"
    else
        echo "❌ Database migrations failed"
        exit 1
    fi
else
    echo "⏭️ Skipping database migrations"
fi

echo "=================================="
echo "🚀 Starting FastAPI application..."

# Start the FastAPI application with uvicorn
exec uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000} --workers ${WORKERS:-1}
