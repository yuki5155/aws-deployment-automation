<template>
  <header class="app-header">
    <div class="header-container">
      <router-link to="/" class="header-brand">
        <img alt="Vue logo" src="../assets/logo.svg" class="header-logo" />
        <span class="header-brand-text">Vue App</span>
      </router-link>

      <!-- デスクトップナビゲーション -->
      <nav class="header-nav">
        <ul class="nav-list">
          <li class="nav-item">
            <router-link to="/" class="nav-link">ホーム</router-link>
          </li>
          <li class="nav-item">
            <router-link to="/about" class="nav-link">About</router-link>
          </li>
          <li class="nav-item">
            <router-link to="/mypage" class="nav-link">マイページ</router-link>
          </li>
        </ul>
      </nav>

      <!-- デスクトップアクション -->
      <div class="header-actions">
        <button class="btn btn-primary btn-sm">ログイン</button>
      </div>

      <!-- モバイルハンバーガーボタン -->
      <button
        class="header-mobile-toggle"
        :class="{ active: isMobileMenuOpen }"
        @click="toggleMobileMenu"
        aria-label="メニューを開く"
      >
        <span></span>
        <span></span>
        <span></span>
      </button>
    </div>

    <!-- モバイルメニュー -->
    <div class="header-mobile-menu" :class="{ open: isMobileMenuOpen }">
      <div class="mobile-nav-list">
        <div class="mobile-nav-item">
          <router-link to="/" class="mobile-nav-link" @click="closeMobileMenu">
            ホーム
          </router-link>
        </div>
        <div class="mobile-nav-item">
          <router-link to="/about" class="mobile-nav-link" @click="closeMobileMenu">
            About
          </router-link>
        </div>
        <div class="mobile-nav-item">
          <router-link to="/mypage" class="mobile-nav-link" @click="closeMobileMenu">
            マイページ
          </router-link>
        </div>
        <div class="mobile-nav-item">
          <button class="btn btn-primary btn-full" @click="closeMobileMenu">ログイン</button>
        </div>
      </div>
    </div>

    <!-- モバイルメニューオーバーレイ -->
    <div v-if="isMobileMenuOpen" class="mobile-menu-overlay" @click="closeMobileMenu"></div>
  </header>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'

const isMobileMenuOpen = ref(false)

const toggleMobileMenu = () => {
  isMobileMenuOpen.value = !isMobileMenuOpen.value

  // メニューが開いている時はスクロールを無効にする
  if (isMobileMenuOpen.value) {
    document.body.style.overflow = 'hidden'
  } else {
    document.body.style.overflow = ''
  }
}

const closeMobileMenu = () => {
  isMobileMenuOpen.value = false
  document.body.style.overflow = ''
}

// ESCキーでメニューを閉じる
const handleKeydown = (event: KeyboardEvent) => {
  if (event.key === 'Escape' && isMobileMenuOpen.value) {
    closeMobileMenu()
  }
}

// ウィンドウサイズ変更時にメニューを閉じる
const handleResize = () => {
  if (window.innerWidth > 768 && isMobileMenuOpen.value) {
    closeMobileMenu()
  }
}

onMounted(() => {
  document.addEventListener('keydown', handleKeydown)
  window.addEventListener('resize', handleResize)
})

onUnmounted(() => {
  document.removeEventListener('keydown', handleKeydown)
  window.removeEventListener('resize', handleResize)
  // コンポーネントが破棄される時にスクロールを復元
  document.body.style.overflow = ''
})
</script>

<style>
/* モバイルメニューのアニメーション */
.header-mobile-toggle.active span:nth-child(1) {
  transform: rotate(45deg) translate(5px, 5px);
}

.header-mobile-toggle.active span:nth-child(2) {
  opacity: 0;
}

.header-mobile-toggle.active span:nth-child(3) {
  transform: rotate(-45deg) translate(7px, -6px);
}

/* モバイルメニューオーバーレイ */
.mobile-menu-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: rgba(0, 0, 0, 0.5);
  z-index: 998;
  backdrop-filter: blur(4px);
}

/* モバイルナビゲーションの追加スタイル */
.mobile-nav-list {
  padding: var(--spacing-lg);
  padding-top: var(--spacing-xl);
}

.mobile-nav-item:last-child {
  margin-top: var(--spacing-lg);
  padding-top: var(--spacing-lg);
  border-top: 1px solid var(--color-border);
}

/* デスクトップ時の基本表示設定 */
.header-nav,
.header-actions {
  display: flex;
}

.header-mobile-toggle,
.header-mobile-menu {
  display: none;
}

/* モバイル時の表示制御 */
@media (max-width: 768px) {
  .header-nav,
  .header-actions {
    display: none;
  }

  .header-mobile-toggle {
    display: flex;
  }

  .header-mobile-menu.open {
    display: block;
  }
}
</style>
