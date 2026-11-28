<script setup lang="ts">
import { RouterLink } from 'vue-router'
import AppIcon from './AppIcon.vue'
import BrandMark from './BrandMark.vue'
</script>

<template>
  <aside class="sidebar">
    <div class="side-top">
      <BrandMark />
    </div>

    <nav class="side-nav" aria-label="Primary navigation">
      <div class="nav-section">
        <p class="nav-label">Study</p>
        <RouterLink to="/" class="nav-item" exact-active-class="is-active">
          <span class="nav-glyph"><AppIcon name="grid" :size="15" /></span>
          <span class="nav-text">Overview</span>
        </RouterLink>
        <RouterLink to="/hiragana" class="nav-item">
          <span class="nav-glyph jp">あ</span>
          <span class="nav-text">Hiragana</span>
        </RouterLink>
        <RouterLink to="/katakana" class="nav-item">
          <span class="nav-glyph jp">ア</span>
          <span class="nav-text">Katakana</span>
        </RouterLink>
      </div>

      <div class="nav-section library-section">
        <p class="nav-label">Library</p>
        <div class="nav-item is-locked" aria-disabled="true">
          <span class="nav-glyph jp">漢</span>
          <span class="nav-text">Kanji</span>
          <span class="nav-soon">Soon</span>
        </div>
        <div class="nav-item is-locked" aria-disabled="true">
          <span class="nav-glyph jp">語</span>
          <span class="nav-text">Vocabulary</span>
          <span class="nav-soon">Soon</span>
        </div>
        <div class="nav-item is-locked" aria-disabled="true">
          <span class="nav-glyph jp">文</span>
          <span class="nav-text">Sentences</span>
          <span class="nav-soon">Soon</span>
        </div>
      </div>
    </nav>

    <div class="side-bottom">
      <p class="saved-note"><span class="status-dot" /> Progress saved locally</p>
    </div>
  </aside>
</template>

<style scoped>
.sidebar {
  position: sticky;
  top: 0;
  z-index: 30;
  display: flex;
  flex: 0 0 254px;
  flex-direction: column;
  width: 254px;
  height: 100svh;
  padding: 27px 20px 22px;
  overflow: hidden;
  background:
    radial-gradient(circle at 8% 2%, rgba(255, 252, 245, 0.8), transparent 34%),
    #eee7db;
  border-right: 1px solid rgba(35, 36, 31, 0.08);
}

.side-top {
  padding: 0 8px;
}

.side-nav {
  display: flex;
  flex-direction: column;
  gap: 30px;
  margin-top: 45px;
}

.nav-section {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.nav-label {
  margin: 0 0 9px;
  padding: 0 11px;
  color: #7d786c;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.17em;
  text-transform: uppercase;
}

.nav-item {
  display: flex;
  align-items: center;
  gap: 11px;
  min-height: 41px;
  padding: 5px 10px;
  color: #5e5f54;
  font-size: 13px;
  font-weight: 600;
  letter-spacing: -0.01em;
  text-decoration: none;
  border-radius: 12px;
  transition:
    color 180ms ease,
    background-color 180ms ease;
}

.nav-item:hover {
  color: var(--ink);
  background: rgba(255, 252, 245, 0.56);
}

.nav-item.is-active {
  color: #f7f0e5;
  background: var(--ink);
  box-shadow: 0 9px 24px rgba(35, 36, 31, 0.16);
}

.nav-glyph {
  display: grid;
  flex: none;
  place-items: center;
  width: 25px;
  height: 25px;
  color: #77766b;
  background: rgba(255, 252, 245, 0.56);
  border: 1px solid rgba(35, 36, 31, 0.09);
  border-radius: 8px;
  line-height: 1;
  transition:
    color 180ms ease,
    background-color 180ms ease,
    border-color 180ms ease;
}

.nav-glyph.jp {
  padding-bottom: 1px;
  font-family: var(--font-jp);
  font-size: 13px;
  font-weight: 500;
}

.nav-item.is-active .nav-glyph {
  color: #f7f0e5;
  background: rgba(255, 255, 255, 0.1);
  border-color: rgba(255, 255, 255, 0.12);
}

.nav-text {
  white-space: nowrap;
}

.nav-soon {
  margin-left: auto;
  color: #898376;
  font-size: 8.5px;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

.is-locked {
  cursor: default;
  opacity: 0.6;
}

.is-locked:hover {
  color: #5e5f54;
  background: transparent;
}

.side-bottom {
  margin-top: auto;
}

.saved-note {
  display: flex;
  align-items: center;
  gap: 7px;
  margin: 0;
  padding-left: 3px;
  color: #827e72;
  font-size: 9.5px;
  font-weight: 600;
  letter-spacing: 0.02em;
}

.status-dot {
  width: 5px;
  height: 5px;
  background: #78856e;
  border-radius: 50%;
  box-shadow: 0 0 0 3px rgba(120, 133, 110, 0.1);
}

.nav-item:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}

@media (max-height: 740px) and (min-width: 981px) {
  .side-nav {
    gap: 21px;
    margin-top: 30px;
  }

  .nav-item {
    min-height: 37px;
  }
}

@media (max-width: 980px) {
  .sidebar {
    position: sticky;
    display: flex;
    flex: none;
    flex-direction: row;
    align-items: center;
    gap: 18px;
    width: 100%;
    height: auto;
    padding: 11px 22px;
    background: rgba(243, 238, 229, 0.9);
    border-right: 0;
    border-bottom: 1px solid rgba(35, 36, 31, 0.1);
    backdrop-filter: blur(18px);
  }

  .side-top {
    padding: 0;
  }

  .side-nav {
    flex-direction: row;
    gap: 0;
    margin-top: 0;
    margin-left: auto;
  }

  .nav-section {
    flex-direction: row;
    align-items: center;
    gap: 2px;
  }

  .library-section,
  .nav-label,
  .side-bottom {
    display: none;
  }

  .nav-item {
    min-height: 36px;
    padding: 5px 10px;
    border-radius: 9px;
  }

  .nav-glyph {
    display: none;
  }

  .nav-text {
    font-size: 12px;
  }
}

@media (max-width: 560px) {
  .sidebar {
    gap: 8px;
    padding-inline: 16px;
  }

  .side-top :deep(.brand-word) {
    display: none;
  }

  .nav-item {
    padding: 5px 8px;
  }

  .nav-text {
    font-size: 11.5px;
  }
}
</style>
