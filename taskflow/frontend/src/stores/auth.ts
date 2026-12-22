import { defineStore } from 'pinia';
import { ref } from 'vue';
import { api, token } from '../services/api';
import type { User } from '../types';

export const useAuth = defineStore('auth', () => {
  const user = ref<User | null>(null);

  async function enter(path: 'login' | 'register', body: Record<string, string>) {
    const result = await api<{ user: User; token: string }>(`/auth/${path}`, 'POST', body);
    token.set(result.token);
    user.value = result.user;
  }
  async function load() {
    if (!user.value && token.get()) user.value = (await api<{ user: User }>('/auth/me')).user;
  }
  async function logout() {
    await api('/auth/logout', 'POST').catch(() => {});
    token.clear();
    // Muat ulang penuh supaya data akun lama tidak tersisa di memori.
    window.location.assign('/login');
  }
  return { user, enter, load, logout };
});
