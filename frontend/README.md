# Vue.js Frontend Development

このディレクトリはVue.jsフロントエンドの開発環境です。

## セットアップ手順

### 1. Dev Containerで開く
1. VS Codeでこのフォルダを開く
2. `Dev Containers: Reopen in Container`を実行
3. コンテナが起動するまで待つ

### 2. Vue.jsプロジェクトを作成

コンテナ内のターミナルで以下のコマンドを実行してVue.jsプロジェクトを作成：

```bash
# create-vueを使用（推奨）
npm create vue@latest . -- --typescript --router --pinia --eslint --prettier

# または @vue/cliを使用
vue create . --preset=default
```

### 3. 開発サーバーの起動

```bash
npm run dev
```

## 利用可能なコマンド

### Vue CLI（@vue/cli）
```bash
vue create <project-name>
vue add <plugin>
vue ui  # GUI版
```

### create-vue（Vite版）
```bash
npm create vue@latest <project-name>
```

### Vite
```bash
npm run dev     # 開発サーバー起動
npm run build   # プロダクションビルド
npm run preview # ビルド結果プレビュー
```

## 設定済み機能

- **Node.js 22.15.0**
- **Vue CLI & create-vue** がグローバルインストール済み
- **TypeScript サポート**
- **VS Code拡張機能**
  - Vue.volar（Vue 3サポート）
  - TypeScript拡張
  - Prettier（自動フォーマット）
- **ポート5173**が自動フォワード
- **non-rootユーザー**（nodejs）での実行

## APIプロキシ設定

バックエンドAPI（ポート8000）への自動プロキシが設定可能です。
`vite.config.ts`で以下のように設定してください：

```typescript
export default defineConfig({
  server: {
    proxy: {
      '/api': {
        target: 'http://host.docker.internal:8000',
        changeOrigin: true,
        secure: false,
        rewrite: (path) => path.replace(/^\/api/, '')
      }
    }
  }
})
``` 