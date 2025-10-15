# Vue.js Development Dockerfile
FROM node:22.15.0

# Set working directory
WORKDIR /usr/src/app

# Set environment variables for development
ENV NODE_ENV=development
ENV TZ=Asia/Tokyo

# Configure timezone
RUN ln -snf /usr/share/zoneinfo/$TZ /etc/localtime && echo $TZ > /etc/timezone

# Install system dependencies
RUN apt-get update && \
    apt-get install -y --no-install-recommends \
        git \
        curl \
        ca-certificates \
        && \
    apt-get clean && \
    rm -rf /var/lib/apt/lists/*

# Install global tools for development
RUN npm install -g @vue/cli@latest create-vue@latest vite

# Copy package.json if it exists (for existing projects)
COPY package*.json ./
RUN if [ -f package.json ]; then npm install; fi

# Copy project files
COPY . .

# Create a non-root user
RUN groupadd -g 1001 nodejs && \
    useradd -u 1001 -g nodejs -s /bin/bash -m nodejs

# Change ownership to the non-root user
RUN chown -R nodejs:nodejs /usr/src/app

# Switch to non-root user
USER nodejs

# Expose port for Vite dev server
EXPOSE 5173

# Default command for development (bash for interactive development)
CMD ["bash"] 