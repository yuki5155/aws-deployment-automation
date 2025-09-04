/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_BACKEND_DOMAIN: string
  readonly VITE_IS_LOCAL: string
  readonly VITE_BACKEND_PORT?: string
  readonly VITE_API_TIMEOUT?: string
  readonly VITE_DEBUG_MODE?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
