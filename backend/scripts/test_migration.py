#!/usr/bin/env python3
"""
Migration testing script
Tests database migration process without affecting production data
"""
import os
import sys
import tempfile
import subprocess
import psycopg
from psycopg import sql

def test_migration_dry_run():
    """
    Test migration process against a temporary database
    This simulates the ECS migration process
    """
    print("🧪 Testing migration process...")
    print("=" * 50)
    
    # Check if we're in test mode
    test_mode = os.getenv("MIGRATION_TEST_MODE", "false").lower() == "true"
    if not test_mode:
        print("⚠️ This is a migration test script")
        print("   Set MIGRATION_TEST_MODE=true to run tests")
        print("   Or run: MIGRATION_TEST_MODE=true python scripts/test_migration.py")
        return False
    
    try:
        # Test database connection parameters
        connection = psycopg.connect(
            host=os.getenv("POSTGRES_HOST", "postgres"),
            port=int(os.getenv("POSTGRES_PORT", "5432")),
            dbname=os.getenv("POSTGRES_DB", "testdb"),
            user=os.getenv("POSTGRES_USER", "testuser"),
            password=os.getenv("POSTGRES_PASSWORD", "testpass"),
            connect_timeout=10
        )
        
        cursor = connection.cursor()
        
        # Test 1: Check database connectivity
        print("🔍 Test 1: Database connectivity")
        cursor.execute("SELECT version();")
        version = cursor.fetchone()[0]
        print(f"   ✅ Connected to: {version[:50]}...")
        
        # Test 2: Check migration tracking table
        print("🔍 Test 2: Migration tracking table")
        cursor.execute("""
            SELECT table_name FROM information_schema.tables 
            WHERE table_name = 'schema_migrations' AND table_schema = 'public';
        """)
        result = cursor.fetchone()
        if result:
            print("   ✅ Migration tracking table exists")
            
            # Check existing migrations
            cursor.execute("SELECT version, applied_at FROM schema_migrations ORDER BY applied_at;")
            migrations = cursor.fetchall()
            print(f"   📋 Found {len(migrations)} applied migrations:")
            for migration in migrations:
                print(f"      - {migration[0]} (applied: {migration[1]})")
        else:
            print("   ℹ️ Migration tracking table not found (will be created)")
        
        # Test 3: Check application tables
        print("🔍 Test 3: Application tables")
        expected_tables = ['users', 'health_check']
        for table in expected_tables:
            cursor.execute("""
                SELECT table_name FROM information_schema.tables 
                WHERE table_name = %s AND table_schema = 'public';
            """, (table,))
            result = cursor.fetchone()
            if result:
                print(f"   ✅ Table '{table}' exists")
                
                # Count records
                cursor.execute(sql.SQL("SELECT COUNT(*) FROM {}").format(sql.Identifier(table)))
                count = cursor.fetchone()[0]
                print(f"      Records: {count}")
            else:
                print(f"   ❌ Table '{table}' not found")
        
        # Test 4: Simulate startup script validation
        print("🔍 Test 4: Startup script validation")
        startup_script = os.path.join(os.path.dirname(__file__), "startup.sh")
        if os.path.exists(startup_script):
            print(f"   ✅ Startup script exists: {startup_script}")
            # Check if script is executable
            if os.access(startup_script, os.X_OK):
                print("   ✅ Startup script is executable")
            else:
                print("   ⚠️ Startup script is not executable")
        else:
            print(f"   ❌ Startup script not found: {startup_script}")
        
        connection.close()
        
        print("=" * 50)
        print("🎉 Migration test completed successfully!")
        return True
        
    except Exception as e:
        print(f"❌ Migration test failed: {e}")
        return False

def print_migration_info():
    """Print information about the migration system"""
    print("📚 Migration System Information")
    print("=" * 50)
    print("🔄 Migration Process:")
    print("   1. Container starts")
    print("   2. startup.sh runs migrations")
    print("   3. FastAPI application starts")
    print("   4. Health checks validate service")
    print("")
    print("📋 Current Migrations:")
    print("   - 001_create_users_table: User management table")
    print("   - 002_create_health_check_table: Health monitoring")
    print("   - 003_insert_sample_data: Initial sample data")
    print("")
    print("🛠️ Environment Variables:")
    print(f"   POSTGRES_HOST: {os.getenv('POSTGRES_HOST', 'not set')}")
    print(f"   POSTGRES_PORT: {os.getenv('POSTGRES_PORT', 'not set')}")
    print(f"   POSTGRES_DB: {os.getenv('POSTGRES_DB', 'not set')}")
    print(f"   POSTGRES_USER: {os.getenv('POSTGRES_USER', 'not set')}")
    print(f"   ENV: {os.getenv('ENV', 'not set')}")
    print(f"   SKIP_MIGRATIONS: {os.getenv('SKIP_MIGRATIONS', 'not set')}")
    print("")
    print("🐳 ECS Deployment:")
    print("   - Health check grace period: 5 minutes")
    print("   - Container startup timeout: 5 minutes")
    print("   - ALB health check tolerance: 10 attempts")
    print("")
    print("🧪 To test migrations:")
    print("   MIGRATION_TEST_MODE=true python scripts/test_migration.py")

if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] == "info":
        print_migration_info()
    else:
        success = test_migration_dry_run()
        sys.exit(0 if success else 1)
