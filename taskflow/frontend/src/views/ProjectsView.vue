<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAction } from '../composables/useAction';
import { api } from '../services/api';
import { useWorkspaces } from '../stores/workspace';
import type { Project } from '../types';

const route = useRoute();
const router = useRouter();
const workspaces = useWorkspaces();
const id = route.params.workspaceId as string;
const workspace = computed(() => workspaces.list.find((w) => w.id === id));
const projects = ref<Project[]>([]);
const form = reactive({ name: '', description: '' });
const { busy, error, run } = useAction();

onMounted(() => run(async () => { projects.value = await api<Project[]>(`/workspaces/${id}/projects`); }));

const create = () => run(async () => {
  projects.value.push(await api<Project>(`/workspaces/${id}/projects`, 'POST', form));
  Object.assign(form, { name: '', description: '' });
});
const rename = () => {
  const name = window.prompt('Nama baru', workspace.value?.name)?.trim();
  if (name) run(async () => { await api(`/workspaces/${id}`, 'PATCH', { name }); await workspaces.load(); });
};
const remove = () => {
  if (window.confirm('Hapus workspace ini beserta semua isinya?')) {
    run(async () => { await api(`/workspaces/${id}`, 'DELETE'); await workspaces.load(); await router.push('/'); });
  }
};
</script>

<template>
  <section class="mx-auto max-w-4xl space-y-4">
    <div class="flex flex-wrap items-center gap-2">
      <h1 class="mr-auto text-2xl font-semibold">{{ workspace?.name ?? 'Project' }}</h1>
      <button v-if="workspace && workspace.role !== 'member'" class="btn-ghost" @click="rename">Ganti nama</button>
      <button v-if="workspace?.role === 'owner'" class="btn-ghost text-red-400" @click="remove">Hapus</button>
    </div>
    <p v-if="error" class="text-sm text-red-400">{{ error }}</p>
    <form class="card grid gap-2 sm:grid-cols-[1fr_2fr_auto]" @submit.prevent="create">
      <input v-model="form.name" class="input" placeholder="Nama project" required maxlength="80" />
      <input v-model="form.description" class="input" placeholder="Deskripsi (opsional)" maxlength="5000" />
      <button class="btn" :disabled="busy">+ Project</button>
    </form>
    <p v-if="!busy && !projects.length" class="text-neutral-500">Belum ada project.</p>
    <div class="grid gap-3 sm:grid-cols-2">
      <RouterLink v-for="p in projects" :key="p.id" :to="`/w/${id}/p/${p.id}`" class="card hover:border-indigo-500">
        <h2 class="font-medium">{{ p.name }}</h2>
        <p class="text-sm text-neutral-400">{{ p.description || 'Tanpa deskripsi' }}</p>
      </RouterLink>
    </div>
  </section>
</template>
