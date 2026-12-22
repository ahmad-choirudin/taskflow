import { createRouter, createWebHistory } from 'vue-router';
import AppLayout from '../layouts/AppLayout.vue';
import { token } from '../services/api';
import { useAuth } from '../stores/auth';
import AnalyticsView from '../views/AnalyticsView.vue';
import AuthView from '../views/AuthView.vue';
import BoardView from '../views/BoardView.vue';
import HomeView from '../views/HomeView.vue';
import MembersView from '../views/MembersView.vue';
import ProjectsView from '../views/ProjectsView.vue';

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/login', component: AuthView, meta: { guest: true } },
    {
      path: '/', component: AppLayout,
      children: [
        { path: '', component: HomeView },
        { path: 'w/:workspaceId', component: ProjectsView },
        { path: 'w/:workspaceId/p/:projectId', component: BoardView },
        { path: 'w/:workspaceId/p/:projectId/analytics', component: AnalyticsView },
        { path: 'w/:workspaceId/members', component: MembersView },
      ],
    },
    { path: '/:rest(.*)*', redirect: '/' },
  ],
});

router.beforeEach(async (to) => {
  const auth = useAuth();
  await auth.load().catch(() => {});
  if (to.meta.guest) return token.get() && auth.user ? '/' : true;
  return auth.user ? true : '/login';
});
