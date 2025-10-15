# vue-app

This template should help get you started developing with Vue 3 in Vite.

## Recommended IDE Setup

[VSCode](https://code.visualstudio.com/) + [Volar](https://marketplace.visualstudio.com/items?itemName=Vue.volar) (and disable Vetur).

## Type Support for `.vue` Imports in TS

TypeScript cannot handle type information for `.vue` imports by default, so we replace the `tsc` CLI with `vue-tsc` for type checking. In editors, we need [Volar](https://marketplace.visualstudio.com/items?itemName=Vue.volar) to make the TypeScript language service aware of `.vue` types.

## Customize configuration

See [Vite Configuration Reference](https://vite.dev/config/).

## Environment Variables

This application uses environment variables for configuration. Create a `.env` file in the root of this project:

```bash
# Backend domain (without protocol)
VITE_BACKEND_DOMAIN=localhost

# Local flag - determines protocol (true=http, false=https)
VITE_IS_LOCAL=true

# Backend port (only used when IS_LOCAL=true)
VITE_BACKEND_PORT=8001

# Optional: API timeout in milliseconds
VITE_API_TIMEOUT=5000

# Optional: Enable debug mode
VITE_DEBUG_MODE=true
```

### Environment Examples:

**Development (Local):**
```bash
VITE_BACKEND_DOMAIN=localhost
VITE_IS_LOCAL=true
VITE_BACKEND_PORT=8001
# Results in: http://localhost:8001
```

**Development (Docker):**
```bash
VITE_BACKEND_DOMAIN=host.docker.internal
VITE_IS_LOCAL=true
VITE_BACKEND_PORT=8001
# Results in: http://host.docker.internal:8001
```

**Staging:**
```bash
VITE_BACKEND_DOMAIN=staging-api.yourdomain.com
VITE_IS_LOCAL=false
# Results in: https://staging-api.yourdomain.com
```

**Production:**
```bash
VITE_BACKEND_DOMAIN=api.yourdomain.com
VITE_IS_LOCAL=false
# Results in: https://api.yourdomain.com
```

## Project Setup

```sh
npm install
```

### Compile and Hot-Reload for Development

```sh
npm run dev
```

### Type-Check, Compile and Minify for Production

```sh
npm run build
```

### Lint with [ESLint](https://eslint.org/)

```sh
npm run lint
```
