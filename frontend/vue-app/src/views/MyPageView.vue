<template>
  <div class="mypage">
    <div class="container">
      <header class="page-header">
        <h1 class="page-title">マイページ</h1>
        <p class="page-subtitle">ユーザー情報とダッシュボード</p>
      </header>

      <div class="dashboard">
        <div class="profile-section">
          <div class="profile-card">
            <div class="avatar">
              <div class="avatar-placeholder">
                <svg
                  width="60"
                  height="60"
                  viewBox="0 0 24 24"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"
                    stroke="#9CA3AF"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  />
                  <circle
                    cx="12"
                    cy="7"
                    r="4"
                    stroke="#9CA3AF"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  />
                </svg>
              </div>
            </div>
            <div class="profile-info">
              <h2 class="user-name">{{ userInfo.name }}</h2>
              <p class="user-email">{{ userInfo.email }}</p>
              <p class="join-date">登録日: {{ userInfo.joinDate }}</p>
            </div>
            <button class="edit-btn" @click="editProfile">プロフィール編集</button>
          </div>
        </div>

        <div class="stats-section">
          <div class="stat-card">
            <div class="stat-icon">📊</div>
            <div class="stat-content">
              <h3 class="stat-title">総アクセス数</h3>
              <p class="stat-value">{{ stats.totalViews }}</p>
            </div>
          </div>

          <div class="stat-card">
            <div class="stat-icon">📝</div>
            <div class="stat-content">
              <h3 class="stat-title">投稿数</h3>
              <p class="stat-value">{{ stats.posts }}</p>
            </div>
          </div>

          <div class="stat-card">
            <div class="stat-icon">⭐</div>
            <div class="stat-content">
              <h3 class="stat-title">評価</h3>
              <p class="stat-value">{{ stats.rating }}/5</p>
            </div>
          </div>
        </div>

        <div class="activities-section">
          <h3 class="section-title">最近のアクティビティ</h3>
          <div class="activity-list">
            <div v-for="activity in recentActivities" :key="activity.id" class="activity-item">
              <div class="activity-icon">{{ activity.icon }}</div>
              <div class="activity-content">
                <p class="activity-text">{{ activity.text }}</p>
                <span class="activity-time">{{ activity.time }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { reactive } from 'vue'

// サンプルデータ（実際の実装では API から取得）
const userInfo = reactive({
  name: 'Vue ユーザー',
  email: 'user@example.com',
  joinDate: '2024年1月15日',
})

const stats = reactive({
  totalViews: '1,234',
  posts: '42',
  rating: '4.8',
})

const recentActivities = reactive([
  {
    id: 1,
    icon: '🎉',
    text: 'プロフィールを更新しました',
    time: '2時間前',
  },
  {
    id: 2,
    icon: '📄',
    text: '新しい投稿を作成しました',
    time: '1日前',
  },
  {
    id: 3,
    icon: '💬',
    text: 'コメントに返信しました',
    time: '3日前',
  },
  {
    id: 4,
    icon: '👍',
    text: '投稿にいいねしました',
    time: '1週間前',
  },
])

const editProfile = () => {
  alert('プロフィール編集機能は準備中です')
}
</script>

<style scoped>
.mypage {
  min-height: calc(100vh - 80px);
  background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%);
  padding: 2rem 0;
}

.container {
  max-width: 1200px;
  margin: 0 auto;
  padding: 0 2rem;
}

.page-header {
  text-align: center;
  margin-bottom: 3rem;
  color: white;
}

.page-title {
  font-size: 3rem;
  font-weight: 700;
  margin-bottom: 1rem;
  text-shadow: 0 2px 4px rgba(0, 0, 0, 0.3);
}

.page-subtitle {
  font-size: 1.25rem;
  opacity: 0.9;
  margin: 0;
}

.dashboard {
  display: grid;
  grid-template-columns: 1fr 2fr;
  gap: 2rem;
  grid-template-areas:
    'profile stats'
    'activities activities';
}

.profile-section {
  grid-area: profile;
}

.profile-card {
  background: white;
  border-radius: 1rem;
  padding: 2rem;
  box-shadow: 0 10px 25px rgba(0, 0, 0, 0.1);
  text-align: center;
}

.avatar {
  margin-bottom: 1.5rem;
}

.avatar-placeholder {
  width: 120px;
  height: 120px;
  background: linear-gradient(135deg, #e2e8f0, #cbd5e0);
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0 auto;
}

.user-name {
  font-size: 1.5rem;
  font-weight: 600;
  color: #2d3748;
  margin-bottom: 0.5rem;
}

.user-email {
  color: #718096;
  margin-bottom: 0.5rem;
}

.join-date {
  color: #a0aec0;
  font-size: 0.875rem;
  margin-bottom: 1.5rem;
}

.edit-btn {
  background: linear-gradient(135deg, #667eea, #764ba2);
  color: white;
  border: none;
  padding: 0.75rem 1.5rem;
  border-radius: 0.5rem;
  font-weight: 500;
  cursor: pointer;
  transition: transform 0.2s ease;
}

.edit-btn:hover {
  transform: translateY(-2px);
}

.stats-section {
  grid-area: stats;
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 1rem;
}

.stat-card {
  background: white;
  border-radius: 1rem;
  padding: 1.5rem;
  box-shadow: 0 10px 25px rgba(0, 0, 0, 0.1);
  display: flex;
  align-items: center;
  transition: transform 0.3s ease;
}

.stat-card:hover {
  transform: translateY(-5px);
}

.stat-icon {
  font-size: 2rem;
  margin-right: 1rem;
}

.stat-title {
  font-size: 0.875rem;
  color: #718096;
  margin-bottom: 0.5rem;
}

.stat-value {
  font-size: 1.5rem;
  font-weight: 700;
  color: #2d3748;
  margin: 0;
}

.activities-section {
  grid-area: activities;
  background: white;
  border-radius: 1rem;
  padding: 2rem;
  box-shadow: 0 10px 25px rgba(0, 0, 0, 0.1);
}

.section-title {
  color: #2d3748;
  font-size: 1.25rem;
  font-weight: 600;
  margin-bottom: 1.5rem;
  border-bottom: 2px solid #e2e8f0;
  padding-bottom: 0.5rem;
}

.activity-list {
  space-y: 1rem;
}

.activity-item {
  display: flex;
  align-items: center;
  padding: 1rem;
  border-radius: 0.5rem;
  transition: background-color 0.2s ease;
  margin-bottom: 1rem;
}

.activity-item:hover {
  background-color: #f7fafc;
}

.activity-icon {
  font-size: 1.5rem;
  margin-right: 1rem;
}

.activity-content {
  flex: 1;
}

.activity-text {
  color: #2d3748;
  margin: 0 0 0.25rem 0;
}

.activity-time {
  color: #a0aec0;
  font-size: 0.875rem;
}

/* レスポンシブデザイン */
@media (max-width: 1024px) {
  .dashboard {
    grid-template-columns: 1fr;
    grid-template-areas:
      'profile'
      'stats'
      'activities';
    gap: 1.5rem;
  }

  .stats-section {
    grid-template-columns: repeat(3, 1fr);
  }
}

@media (max-width: 768px) {
  .mypage {
    padding: 1rem 0;
  }

  .container {
    padding: 0 1rem;
  }

  .page-title {
    font-size: 2.5rem;
  }

  .stats-section {
    grid-template-columns: 1fr;
  }

  .profile-card {
    padding: 1.5rem;
  }

  .avatar-placeholder {
    width: 100px;
    height: 100px;
  }
}
</style>
