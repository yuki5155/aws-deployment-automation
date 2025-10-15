<script setup lang="ts">
import AppHeader from './components/AppHeader.vue'
import HelloWorld from './components/HelloWorld.vue'
</script>

<template>
  <div id="app">
    <AppHeader />
    <main class="main-content">
      <RouterView />
    </main>
  </div>
</template>

<style>
.main-content {
  flex: 1;
  width: 100%;
}
</style>
