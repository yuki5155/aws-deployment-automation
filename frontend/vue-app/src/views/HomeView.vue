<template>
  <div class="home-page">
    <!-- ヒーローセクション -->
    <section class="hero-section">
      <div class="hero-container">
        <div class="hero-content">
          <div class="hero-text">
            <h1 class="hero-title">
              次世代の<br />
              Webアプリケーション
            </h1>
            <p class="hero-subtitle">
              Vue.js 3とTypeScriptで構築された、 モダンで高性能なWebアプリケーションです。
              美しいデザインと優れたユーザーエクスペリエンスを提供します。
            </p>
            <div class="hero-actions">
              <button class="btn btn-primary btn-lg">今すぐ始める</button>
              <button class="btn btn-outline btn-lg">詳細を見る</button>
            </div>
          </div>
          <div class="hero-visual">
            <img
              alt="Vue logo"
              src="../assets/logo.svg"
              class="hero-image"
              width="400"
              height="400"
            />
          </div>
        </div>
      </div>
    </section>

    <!-- 特徴セクション -->
    <section class="features-section">
      <div class="features-container">
        <div class="features-header">
          <h2 class="features-title">主な特徴</h2>
          <p class="features-subtitle">
            最新の技術スタックを使用し、開発者にとって使いやすく、
            エンドユーザーにとって快適なアプリケーションを実現しています。
          </p>
        </div>
        <div class="features-grid">
          <div class="feature-card">
            <div class="feature-icon">🚀</div>
            <h3 class="feature-title">高速パフォーマンス</h3>
            <p class="feature-description">
              Viteによる高速なビルドシステムと、Vue 3の最適化された仮想DOMにより、
              優れたパフォーマンスを実現しています。
            </p>
          </div>
          <div class="feature-card">
            <div class="feature-icon">🎨</div>
            <h3 class="feature-title">モダンなデザイン</h3>
            <p class="feature-description">
              美しく直感的なユーザーインターフェースで、
              優れたユーザーエクスペリエンスを提供します。
            </p>
          </div>
          <div class="feature-card">
            <div class="feature-icon">🔧</div>
            <h3 class="feature-title">開発者フレンドリー</h3>
            <p class="feature-description">
              TypeScriptによる型安全性と、ESLint・Prettierによる
              コード品質の維持をサポートしています。
            </p>
          </div>
        </div>
      </div>
    </section>

    <!-- 統計セクション -->
    <section class="stats-section">
      <div class="stats-container">
        <div class="stats-grid">
          <div class="stat-item">
            <div class="stat-number">100+</div>
            <div class="stat-label">プロジェクト</div>
          </div>
          <div class="stat-item">
            <div class="stat-number">50K+</div>
            <div class="stat-label">ユーザー</div>
          </div>
          <div class="stat-item">
            <div class="stat-number">99.9%</div>
            <div class="stat-label">稼働率</div>
          </div>
          <div class="stat-item">
            <div class="stat-number">24/7</div>
            <div class="stat-label">サポート</div>
          </div>
        </div>
      </div>
    </section>

    <!-- CTAセクション -->
    <section class="cta-section">
      <div class="cta-container">
        <h2 class="cta-title">今すぐ始めませんか？</h2>
        <p class="cta-description">
          私たちのプラットフォームで、あなたのアイデアを現実にしましょう。
          無料でお試しいただけます。
        </p>
        <div class="cta-actions">
          <button class="btn btn-secondary btn-xl">無料で始める</button>
          <button class="btn btn-ghost btn-xl">お問い合わせ</button>
        </div>
      </div>
    </section>

    <!-- デモセクション -->
    <section class="demo-section py-5xl">
      <div class="container">
        <div class="text-center mb-4xl">
          <h2 class="text-4xl font-bold mb-md">API接続デモ</h2>
          <p class="text-lg text-secondary">バックエンドAPIとの連携機能をご確認いただけます</p>
        </div>
        <CorsTest />
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import CorsTest from '../components/CorsTest.vue'
</script>
