import { defineStore } from 'pinia';
import { ref } from 'vue';
import { api } from '../services/api';
import type { Workspace } from '../types';

export const useWorkspaces = defineStore('workspaces', () => {
  const list = ref<Workspace[]>([]);
  const load = async () => { list.value = await api<Workspace[]>('/workspaces'); };
  async function create(name: string) {
    const workspace = await api<Workspace>('/workspaces', 'POST', { name });
    list.value.push(workspace);
    return workspace;
  }
  return { list, load, create };
});
