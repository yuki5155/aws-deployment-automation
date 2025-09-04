<template>
  <div class="cors-test">
    <h2>CORS Test Component</h2>
    <div class="test-form">
      <div class="form-group">
        <label>Backend URL:</label>
        <div class="url-display">
          <span class="url-value">{{ backendUrl }}</span>
        </div>
        <div class="url-info">
          <small>
            <strong>Domain:</strong> {{ envInfo.domain }} | 
            <strong>Local:</strong> {{ envInfo.isLocal ? 'Yes (http)' : 'No (https)' }} |
            <strong>Port:</strong> {{ envInfo.port }}
          </small>
          <details class="debug-info">
            <summary>Debug Info</summary>
            <pre>{{ debugInfo }}</pre>
          </details>
        </div>
      </div>
      
      <div class="form-group">
        <label for="test-data">Test Data (JSON):</label>
        <textarea
          id="test-data"
          v-model="testData"
          placeholder='{"message": "Hello from frontend!", "timestamp": "2024-01-01"}'
          class="data-input"
          rows="4"
        ></textarea>
      </div>
      
      <div class="button-group">
        <button @click="testHealthEndpoint" :disabled="loading" class="btn btn-secondary">
          Test Health (GET)
        </button>

        <button @click="testPostSession" :disabled="loading" class="btn btn-info">
          Test Post Session (POST)
        </button>
      </div>
      
      <div v-if="loading" class="loading">
        Testing... Please wait.
      </div>
    </div>
    
    <div v-if="result" class="result-section">
      <h3>Response:</h3>
      <div class="result-box" :class="result.success ? 'success' : 'error'">
        <div class="status">
          Status: {{ result.success ? 'SUCCESS' : 'ERROR' }}
        </div>
        <div class="details">
          <strong>HTTP Status:</strong> {{ result.status || 'N/A' }}<br>
          <strong>URL:</strong> {{ result.url }}<br>
          <strong>Method:</strong> {{ result.method }}<br>
          <strong>Response Time:</strong> {{ result.responseTime }}ms
        </div>
        <div class="response-data">
          <strong>Response Data:</strong>
          <pre>{{ JSON.stringify(result.data, null, 2) }}</pre>
        </div>
        <div v-if="result.error" class="error-details">
          <strong>Error:</strong> {{ result.error }}
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'

interface TestResult {
  success: boolean
  status?: number
  data?: any
  error?: string
  url: string
  method: string
  responseTime: number
}

// Build backend URL from domain and local flag
const buildBackendUrl = () => {
  const domain = import.meta.env.VITE_BACKEND_DOMAIN || 'localhost'
  const isLocalEnv = import.meta.env.VITE_IS_LOCAL
  const port = import.meta.env.VITE_BACKEND_PORT || '8001'
  
  // Default to local (http) if VITE_IS_LOCAL is not set or is 'true'
  const isLocal = isLocalEnv === undefined || isLocalEnv === 'true' || isLocalEnv === true
  const protocol = isLocal ? 'http' : 'https'
  
  if (isLocal) {
    return `${protocol}://${domain}:${port}`
  } else {
    // Production - no port needed typically
    return `${protocol}://${domain}`
  }
}

// Environment variables info for display
const envInfo = {
  domain: import.meta.env.VITE_BACKEND_DOMAIN || 'localhost',
  isLocal: import.meta.env.VITE_IS_LOCAL === undefined || import.meta.env.VITE_IS_LOCAL === 'true' || import.meta.env.VITE_IS_LOCAL === true,
  port: import.meta.env.VITE_BACKEND_PORT || '8001'
}

// Debug information
const debugInfo = {
  'Raw env vars': {
    VITE_BACKEND_DOMAIN: import.meta.env.VITE_BACKEND_DOMAIN,
    VITE_IS_LOCAL: import.meta.env.VITE_IS_LOCAL,
    VITE_BACKEND_PORT: import.meta.env.VITE_BACKEND_PORT
  },
  'Processed values': envInfo,
  'Generated URL': buildBackendUrl()
}

const backendUrl = ref(buildBackendUrl())
const testData = ref('{"message": "Hello from frontend!", "timestamp": "' + new Date().toISOString() + '"}')
const loading = ref(false)
const result = ref<TestResult | null>(null)

const makeRequest = async (endpoint: string, method: 'GET' | 'POST', body?: any): Promise<TestResult> => {
  const startTime = Date.now()
  const url = `${backendUrl.value}${endpoint}`
  
  try {
    const options: RequestInit = {
      method,
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      credentials: 'include', // Important for CORS with credentials
    }
    
    if (body && method === 'POST') {
      options.body = JSON.stringify(body)
    }
    
    const response = await fetch(url, options)
    const responseTime = Date.now() - startTime
    
    let data
    const contentType = response.headers.get('content-type')
    if (contentType && contentType.includes('application/json')) {
      data = await response.json()
    } else {
      data = await response.text()
    }
    
    return {
      success: response.ok,
      status: response.status,
      data,
      url,
      method,
      responseTime
    }
  } catch (error) {
    const responseTime = Date.now() - startTime
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
      url,
      method,
      responseTime
    }
  }
}

const testHealthEndpoint = async () => {
  loading.value = true
  try {
    result.value = await makeRequest('/health', 'GET')
  } finally {
    loading.value = false
  }
}



const testPostSession = async () => {
  loading.value = true
  try {
    let parsedData
    try {
      parsedData = JSON.parse(testData.value)
    } catch {
      parsedData = { raw: testData.value }
    }
    
    result.value = await makeRequest('/postsession', 'POST', parsedData)
  } finally {
    loading.value = false
  }
}

</script>

<style scoped>
.cors-test {
  max-width: 800px;
  margin: 0 auto;
  padding: 20px;
  font-family: Arial, sans-serif;
}

h2 {
  color: #2c3e50;
  margin-bottom: 20px;
}

.test-form {
  background: #f8f9fa;
  padding: 20px;
  border-radius: 8px;
  margin-bottom: 20px;
}

.form-group {
  margin-bottom: 15px;
}

label {
  display: block;
  margin-bottom: 5px;
  font-weight: bold;
  color: #34495e;
}

.url-display {
  padding: 10px;
  background-color: #f8f9fa;
  border: 1px solid #ddd;
  border-radius: 4px;
  margin-bottom: 8px;
}

.url-value {
  font-family: monospace;
  font-size: 14px;
  color: #007bff;
  font-weight: bold;
}

.data-input {
  width: 100%;
  padding: 10px;
  border: 1px solid #ddd;
  border-radius: 4px;
  font-size: 14px;
  box-sizing: border-box;
}

.url-info {
  padding: 8px;
  background-color: #e3f2fd;
  border-radius: 4px;
  border-left: 3px solid #007bff;
}

.url-info small {
  color: #666;
  line-height: 1.4;
}

.debug-info {
  margin-top: 8px;
}

.debug-info summary {
  cursor: pointer;
  color: #007bff;
  font-size: 12px;
}

.debug-info pre {
  background-color: #f8f9fa;
  padding: 8px;
  border-radius: 4px;
  font-size: 11px;
  margin: 4px 0 0 0;
  overflow-x: auto;
}

.data-input {
  font-family: monospace;
  resize: vertical;
}

.button-group {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

.btn {
  padding: 10px 20px;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 14px;
  font-weight: bold;
  transition: background-color 0.3s;
}

.btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.btn-primary {
  background-color: #007bff;
  color: white;
}

.btn-primary:hover:not(:disabled) {
  background-color: #0056b3;
}

.btn-secondary {
  background-color: #6c757d;
  color: white;
}

.btn-secondary:hover:not(:disabled) {
  background-color: #545b62;
}

.btn-info {
  background-color: #17a2b8;
  color: white;
}

.btn-info:hover:not(:disabled) {
  background-color: #117a8b;
}


.loading {
  text-align: center;
  padding: 20px;
  color: #666;
  font-style: italic;
}

.result-section {
  margin-top: 20px;
}

.result-box {
  padding: 20px;
  border-radius: 8px;
  border: 2px solid;
}

.result-box.success {
  background-color: #d4edda;
  border-color: #28a745;
  color: #155724;
}

.result-box.error {
  background-color: #f8d7da;
  border-color: #dc3545;
  color: #721c24;
}

.status {
  font-size: 18px;
  font-weight: bold;
  margin-bottom: 10px;
}

.details {
  margin-bottom: 15px;
  line-height: 1.6;
}

.response-data {
  margin-bottom: 15px;
}

.response-data pre {
  background: rgba(0, 0, 0, 0.1);
  padding: 10px;
  border-radius: 4px;
  overflow-x: auto;
  white-space: pre-wrap;
  word-wrap: break-word;
  max-height: 300px;
  overflow-y: auto;
}

.error-details {
  color: #dc3545;
  font-weight: bold;
}

@media (max-width: 600px) {
  .button-group {
    flex-direction: column;
  }
  
  .btn {
    width: 100%;
  }
}
</style>
