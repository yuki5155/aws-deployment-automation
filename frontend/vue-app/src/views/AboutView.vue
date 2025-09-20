<template>
  <div class="about-page">
    <!-- ヒーローセクション -->
    <section class="about-hero">
      <div class="about-hero-container">
        <h1 class="about-hero-title">About Us</h1>
        <p class="about-hero-subtitle">私たちのVue.jsアプリケーションについて詳しくご紹介します</p>
      </div>
    </section>

    <!-- メインコンテンツ -->
    <section class="about-main">
      <div class="about-container">
        <div class="about-grid">
          <!-- アプリケーション情報 -->
          <div class="about-card">
            <div class="about-card-icon">💻</div>
            <h2 class="about-card-title">アプリケーションについて</h2>
            <p class="about-card-content">
              このアプリケーションは Vue.js 3 と Vue Router を使用して構築された
              モダンなウェブアプリケーションです。TypeScript、Vite、ESLint などの
              最新の開発ツールを活用し、高品質なコードベースを維持しています。
            </p>
          </div>

          <!-- 技術スタック -->
          <div class="about-card">
            <div class="about-card-icon">🛠️</div>
            <h2 class="about-card-title">技術スタック</h2>
            <div class="about-card-content">
              <ul class="tech-stack">
                <li class="tech-stack-item">
                  <div class="tech-stack-icon">V</div>
                  Vue.js 3
                </li>
                <li class="tech-stack-item">
                  <div class="tech-stack-icon">R</div>
                  Vue Router 4
                </li>
                <li class="tech-stack-item">
                  <div class="tech-stack-icon">T</div>
                  TypeScript
                </li>
                <li class="tech-stack-item">
                  <div class="tech-stack-icon">⚡</div>
                  Vite
                </li>
                <li class="tech-stack-item">
                  <div class="tech-stack-icon">E</div>
                  ESLint
                </li>
                <li class="tech-stack-item">
                  <div class="tech-stack-icon">P</div>
                  Prettier
                </li>
              </ul>
            </div>
          </div>

          <!-- 特徴 -->
          <div class="about-card">
            <div class="about-card-icon">✨</div>
            <h2 class="about-card-title">主な特徴</h2>
            <div class="about-card-content">
              <ul class="features-list">
                <li class="features-list-item">
                  <span class="features-list-emoji">📱</span>
                  <span class="features-list-text">レスポンシブデザイン</span>
                </li>
                <li class="features-list-item">
                  <span class="features-list-emoji">🚀</span>
                  <span class="features-list-text">高速なパフォーマンス</span>
                </li>
                <li class="features-list-item">
                  <span class="features-list-emoji">🔧</span>
                  <span class="features-list-text">モダンな開発環境</span>
                </li>
                <li class="features-list-item">
                  <span class="features-list-emoji">📝</span>
                  <span class="features-list-text">TypeScriptサポート</span>
                </li>
                <li class="features-list-item">
                  <span class="features-list-emoji">🎨</span>
                  <span class="features-list-text">美しいUI/UX</span>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <!-- 統計情報 -->
        <div class="about-stats">
          <div class="about-stats-container">
            <h2 class="about-stats-title">プロジェクト統計</h2>
            <div class="about-stats-grid">
              <div class="about-stat-item">
                <div class="about-stat-number">2024</div>
                <div class="about-stat-label">開始年</div>
              </div>
              <div class="about-stat-item">
                <div class="about-stat-number">Vue 3</div>
                <div class="about-stat-label">フレームワーク</div>
              </div>
              <div class="about-stat-item">
                <div class="about-stat-number">TypeScript</div>
                <div class="about-stat-label">言語</div>
              </div>
              <div class="about-stat-item">
                <div class="about-stat-number">Vite</div>
                <div class="about-stat-label">ビルドツール</div>
              </div>
            </div>
          </div>
        </div>

        <!-- チーム情報 -->
        <div class="about-team">
          <h2 class="about-team-title">開発チーム</h2>
          <div class="about-team-grid">
            <div class="team-member">
              <div class="team-member-avatar">Dev</div>
              <h3 class="team-member-name">開発者</h3>
              <p class="team-member-role">フルスタック開発者</p>
              <p class="team-member-bio">
                Vue.js、TypeScript、Node.jsを専門とする経験豊富な開発者です。
              </p>
            </div>
            <div class="team-member">
              <div class="team-member-avatar">UI</div>
              <h3 class="team-member-name">デザイナー</h3>
              <p class="team-member-role">UI/UXデザイナー</p>
              <p class="team-member-bio">
                ユーザー中心のデザインを心がけ、直感的なインターフェースを作成します。
              </p>
            </div>
            <div class="team-member">
              <div class="team-member-avatar">QA</div>
              <h3 class="team-member-name">品質管理</h3>
              <p class="team-member-role">QAエンジニア</p>
              <p class="team-member-bio">
                徹底的なテストを通じて、高品質なアプリケーションを保証します。
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>
