# ECS Database Migration Guide

This guide explains the database migration process for ECS deployment with **separate migration tasks**.

## 🔄 Migration Process Overview

The migration system uses **separate ECS tasks** for migrations, ensuring database schema updates are completed before application containers start. This provides better separation of concerns and more reliable deployments.

### Migration Flow

```mermaid
graph TD
    A[ECS Task Starts] --> B[Container Initialization]
    B --> C[startup.sh Executes]
    C --> D[Environment Validation]
    D --> E[Database Connection Wait]
    E --> F[Run Migrations]
    F --> G[Start FastAPI Application]
    G --> H[Health Checks Pass]
    H --> I[Service Ready]
    
    F --> J[Migration Failed]
    J --> K[Container Exit]
```

## 📋 Components

### 1. Startup Script (`scripts/startup.sh`)
- **Purpose**: Orchestrates the migration and application startup process
- **Location**: `/app/scripts/startup.sh` (in container)
- **Responsibilities**:
  - Environment validation
  - Migration execution
  - FastAPI application startup

### 2. Migration Script (`scripts/migrate.py`)
- **Purpose**: Handles database schema migrations
- **Features**:
  - Connection waiting with retries
  - Transaction-safe migration execution
  - Migration tracking via `schema_migrations` table
  - Comprehensive error handling and logging

### 3. ECS Configuration Updates
- **Health Check Grace Period**: Extended to 5 minutes for migration time
- **Container Health Check**: 5-minute startup period
- **ALB Health Check**: More tolerant during startup (10 attempts)

## 🚀 Deployment Process

### 1. Local Testing
```bash
# Test migration process locally
cd backend
MIGRATION_TEST_MODE=true python scripts/test_migration.py

# View migration system info
python scripts/test_migration.py info

# Manual migration (if needed)
python scripts/migrate.py
```

### 2. ECS Deployment
When you deploy to ECS:

1. **Container Build**: `startup.sh` is made executable in Dockerfile
2. **Container Start**: ECS starts the container with `./scripts/startup.sh`
3. **Migration Phase**: Migrations run before application starts
4. **Application Phase**: FastAPI starts after successful migrations
5. **Health Checks**: Extended timeouts accommodate migration time

## 🛠️ Configuration

### Environment Variables

#### Required
- `POSTGRES_HOST`: Database hostname
- `POSTGRES_PORT`: Database port (default: 5432)
- `POSTGRES_DB`: Database name
- `POSTGRES_USER`: Database username
- `POSTGRES_PASSWORD`: Database password (from AWS Secrets Manager)

#### Optional
- `SKIP_MIGRATIONS`: Set to `"true"` to skip migrations (emergency use)
- `ENV`: Environment name (dev/staging/prod)
- `WORKERS`: Number of uvicorn workers (default: 1)

### ECS Task Definition
The following timeouts are configured for migration support:

```typescript
// Container health check
healthCheck: {
  startPeriod: cdk.Duration.seconds(300), // 5 minutes
  retries: 3,
  interval: cdk.Duration.seconds(30),
  timeout: cdk.Duration.seconds(10)
}

// ECS service
healthCheckGracePeriod: cdk.Duration.seconds(300), // 5 minutes

// ALB target group
healthCheck: {
  unhealthyThresholdCount: 10, // More tolerance
  interval: cdk.Duration.seconds(60),
  timeout: cdk.Duration.seconds(30)
}
```

## 📊 Current Migrations

| Version | Description | Status |
|---------|-------------|--------|
| `001_create_users_table` | User management table with authentication fields | ✅ Active |
| `002_create_health_check_table` | Health monitoring and status tracking | ✅ Active |
| `003_insert_sample_data` | Initial sample data for testing | ✅ Active |

## 🔍 Monitoring and Troubleshooting

### Viewing Migration Logs
```bash
# ECS service logs (CloudWatch)
aws logs filter-log-events \
  --log-group-name "/ecs/yourproject-env-backend" \
  --filter-pattern "migration"

# Or via AWS Console:
# CloudWatch > Log Groups > /ecs/yourproject-env-backend
```

### Common Issues

#### 1. Migration Timeout
**Symptoms**: Container health checks fail, migration logs show timeout
**Solution**: 
- Check database connectivity
- Verify security groups allow ECS → RDS communication
- Check RDS instance status

#### 2. Migration Script Errors
**Symptoms**: Container exits with migration failure
**Solution**:
- Check database credentials in Secrets Manager
- Verify database exists and is accessible
- Review migration script logs

#### 3. Slow Migration Performance
**Symptoms**: Migrations complete but take longer than expected
**Solution**:
- Monitor RDS performance metrics
- Consider increasing RDS instance size temporarily
- Review migration scripts for optimization opportunities

### Emergency Procedures

#### Skip Migrations (Emergency Only)
```bash
# Deploy with migrations disabled
cdk deploy --context skipMigrations=true
```

#### Manual Migration
```bash
# Connect to ECS container
aws ecs execute-command \
  --cluster your-cluster \
  --task your-task-id \
  --container fastapi-backend \
  --interactive \
  --command "/bin/bash"

# Run migration manually
python scripts/migrate.py
```

## 🔒 Security Considerations

1. **Database Credentials**: Stored in AWS Secrets Manager, not environment variables
2. **Network Security**: ECS tasks communicate with RDS via private subnets
3. **Migration Tracking**: All migrations are logged with timestamps
4. **Rollback Safety**: Migrations use transactions for atomicity

## 📈 Performance Impact

- **First Deployment**: ~30-60 seconds for initial schema creation
- **Subsequent Deployments**: ~5-15 seconds for migration checks
- **Zero-Downtime**: Migrations run before application starts, no service interruption

## 🧪 Testing Migration Changes

### Development Workflow
1. **Add New Migration**: Create new migration function in `migrate.py`
2. **Test Locally**: Run `docker-compose up` to test migration
3. **Update Version**: Add to migrations list with incremented version
4. **Deploy**: Normal ECS deployment will run new migration

### Migration Template
```python
def create_new_feature_table(cursor):
    """Create table for new feature"""
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS new_feature (
            id SERIAL PRIMARY KEY,
            name VARCHAR(100) NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
    """)
    
    # Add to migrations list
    # ("004_create_new_feature_table", create_new_feature_table),
```

## 📚 Additional Resources

- [AWS ECS Task Health Checks](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/task_definition_parameters.html#container_definition_healthcheck)
- [PostgreSQL psycopg Documentation](https://www.psycopg.org/psycopg3/docs/)
- [FastAPI Startup Events](https://fastapi.tiangolo.com/advanced/events/)
