#!/usr/bin/env python3
"""
Migration-only script for ECS migration task
Runs database migrations and exits (does not start FastAPI)
"""
import sys
import os

# Add the project root to Python path
sys.path.insert(0, '/app')

# Import migration functionality
from scripts.migrate import run_migrations

if __name__ == "__main__":
    print("🔄 Running database migrations only...")
    print("=" * 50)
    print(f"Environment: {os.getenv('ENV', 'production')}")
    print(f"Task: Migration-only (no FastAPI startup)")
    
    # Check if we're in no-database mode
    no_database_mode = os.getenv("NO_DATABASE_MODE", "false").lower() == "true"
    
    if no_database_mode:
        print("Mode: No database configured")
        print("=" * 50)
        print("ℹ️ No database detected - skipping all migrations")
        print("✅ No-database mode completed successfully!")
        print("🚀 Application containers can now start...")
        sys.exit(0)
    
    print("Mode: Database migrations")
    print("=" * 50)
    
    # Check for required database environment variables
    required_env_vars = ['POSTGRES_HOST', 'POSTGRES_DB']
    missing_vars = []
    
    for var in required_env_vars:
        if not os.getenv(var):
            missing_vars.append(var)
    
    if missing_vars:
        print(f"❌ Missing required environment variables: {', '.join(missing_vars)}")
        print("ℹ️ This usually means no database stack is deployed")
        print("⏭️ Treating as no-database mode...")
        print("✅ No-database mode completed successfully!")
        print("🚀 Application containers can now start...")
        sys.exit(0)
    
    try:
        # Run migrations
        run_migrations()
        
        print("=" * 50)
        print("✅ Migration task completed successfully!")
        print("🚀 Application containers can now start...")
        sys.exit(0)
        
    except Exception as e:
        print("=" * 50)
        print(f"❌ Migration task failed: {e}")
        print("💥 Application deployment will be blocked")
        sys.exit(1)
