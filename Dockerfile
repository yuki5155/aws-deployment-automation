# Multi-language Dockerfile for TypeScript and Python with AWS CDK support
FROM node:22.15.0

# Set working directory
WORKDIR /workspace

# Set environment variables
ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1
ENV IS_LOCAL=true
ENV DYNAMODB_ENDPOINT=http://dynamodb-local:8000
ENV PYTHONPATH=/workspace
ENV TZ=Asia/Tokyo

# Configure timezone
RUN ln -snf /usr/share/zoneinfo/$TZ /etc/localtime && echo $TZ > /etc/timezone

# Install system dependencies including Python
RUN apt-get update && \
    apt-get install -y --no-install-recommends \
        python3 \
        python3-pip \
        python3-venv \
        python3-dev \
        build-essential \
        git \
        tree \
        make \
        curl \
        wget \
        ca-certificates \
        gnupg \
        lsb-release && \
    apt-get clean && \
    rm -rf /var/lib/apt/lists/*

# Create symbolic links for python commands
RUN ln -sf /usr/bin/python3 /usr/bin/python && \
    ln -sf /usr/bin/pip3 /usr/bin/pip

# Create Python virtual environment
RUN python3 -m venv /opt/venv
ENV PATH="/opt/venv/bin:$PATH"

# Install AWS CDK CLI globally
RUN npm install -g aws-cdk@latest

# Install TypeScript compiler and other global packages
RUN npm install -g typescript ts-node @types/node

# Install AWS CLI v2
RUN ARCH=$(uname -m) && \
    if [ "$ARCH" = "aarch64" ] || [ "$ARCH" = "arm64" ]; then \
      AWSCLI_PKG="awscli-exe-linux-aarch64.zip"; \
    else \
      AWSCLI_PKG="awscli-exe-linux-x86_64.zip"; \
    fi && \
    curl -L "https://awscli.amazonaws.com/${AWSCLI_PKG}" -o "awscliv2.zip" && \
    unzip awscliv2.zip && \
    ./aws/install && \
    rm -rf awscliv2.zip aws

# Copy all project files
COPY . .

# Install Python dependencies (using virtual environment)
RUN if [ -f backend/requirements.txt ]; then \
      /opt/venv/bin/pip install --no-cache-dir --upgrade pip && \
      /opt/venv/bin/pip install --no-cache-dir -r backend/requirements.txt; \
    else \
      echo "No backend/requirements.txt found, skipping Python deps"; \
    fi

# Install frontend dependencies if frontend exists
RUN if [ -d frontend ] && ls frontend/package*.json >/dev/null 2>&1; then \
      cd frontend && npm install; \
    else \
      echo "No frontend folder or package.json found, skipping frontend install"; \
    fi

# Install additional CDK dependencies for both Python and TypeScript (using virtual environment)
RUN /opt/venv/bin/pip install --no-cache-dir \
        aws-cdk-lib \
        constructs>=10.0.0 \
        aws-cdk.aws-ec2 \
        aws-cdk.aws-iam

# Set proper permissions
RUN chown -R node:node /workspace

# Switch to non-root user for security
USER node

# Create CDK working directory
RUN mkdir -p /workspace/infrastructure

# Expose common ports
EXPOSE 3000 8000 8080

# Default command (can be overridden)
CMD ["bash"]

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
    CMD node --version && python --version && cdk --version || exit 1