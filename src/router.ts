import { createRouter, createWebHistory } from 'vue-router'
import DashboardPage from './pages/DashboardPage.vue'
import KanaPracticePage from './pages/KanaPracticePage.vue'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  scrollBehavior: () => ({ top: 0 }),
  routes: [
    {
      path: '/',
      name: 'dashboard',
      component: DashboardPage,
      meta: { title: 'Overview' },
    },
    {
      path: '/hiragana',
      name: 'hiragana',
      component: KanaPracticePage,
      props: { script: 'hiragana' },
      meta: { title: 'Hiragana practice' },
    },
    {
      path: '/katakana',
      name: 'katakana',
      component: KanaPracticePage,
      props: { script: 'katakana' },
      meta: { title: 'Katakana practice' },
    },
    {
      path: '/:pathMatch(.*)*',
      redirect: '/',
    },
  ],
})

router.afterEach((to) => {
  const title = typeof to.meta.title === 'string' ? to.meta.title : 'Learn kana'
  document.title = `${title} · Sinau Jepang`
})

export default router
