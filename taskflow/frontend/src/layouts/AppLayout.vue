<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAction } from '../composables/useAction';
import { api } from '../services/api';
import { useAuth } from '../stores/auth';
import { useWorkspaces } from '../stores/workspace';

const auth = useAuth();
const workspaces = useWorkspaces();
const route = useRoute();
const router = useRouter();
const open = ref(false);
const newName = ref('');
const { busy, error, run } = useAction();
const currentId = computed(() => route.params.workspaceId as string | undefined);

onMounted(() => run(workspaces.load));
watch(() => route.fullPath, () => { open.value = false; });

// Reminder dalam aplikasi: dicek saat pindah halaman dan tiap menit.
const reminders = ref<{ id: string; projectId: string; title: string }[]>([]);
async function loadReminders() {
  const id = currentId.value;
  const result = id ? await api<typeof reminders.value>(`/workspaces/${id}/reminders`).catch(() => []) : [];
  if (id === currentId.value) reminders.value = result;
}
const dismiss = (taskId: string) => run(async () => {
  await api(`/workspaces/${currentId.value}/reminders/${taskId}/dismiss`, 'POST');
  await loadReminders();
});
watch(() => route.fullPath, loadReminders, { immediate: true });
const timer = setInterval(loadReminders, 60_000);
onBeforeUnmount(() => clearInterval(timer));

const create = () => run(async () => {
  const workspace = await workspaces.create(newName.value);
  newName.value = '';
  await router.push(`/w/${workspace.id}`);
});
const linkClass = 'block truncate rounded-lg px-3 py-2 text-sm hover:bg-neutral-800';
</script>

<template>
  <div class="min-h-screen md:flex">
    <header class="flex items-center gap-3 border-b border-neutral-800 p-3 md:hidden">
      <button class="btn-ghost" aria-label="Buka menu" @click="open = true">☰</button>
      <span class="font-semibold">✦ TaskFlow</span>
    </header>
    <div v-if="open" class="fixed inset-0 z-10 bg-black/60 md:hidden" @click="open = false" />

    <aside class="fixed inset-y-0 left-0 z-20 flex w-64 flex-col gap-4 overflow-y-auto border-r border-neutral-800 bg-neutral-950 p-4 md:static md:translate-x-0"
      :class="open ? 'translate-x-0' : '-translate-x-full'">
      <p class="text-lg font-semibold">✦ TaskFlow</p>
      <nav class="space-y-1">
        <p class="text-xs uppercase text-neutral-500">Workspace</p>
        <template v-for="w in workspaces.list" :key="w.id">
          <RouterLink :to="`/w/${w.id}`" :class="[linkClass, w.id === currentId && 'bg-neutral-800']">{{ w.name }}</RouterLink>
          <RouterLink v-if="w.id === currentId" :to="`/w/${w.id}/members`" :class="[linkClass, 'ml-4 text-neutral-400']">Member</RouterLink>
        </template>
      </nav>
      <form class="space-y-2" @submit.prevent="create">
        <input v-model.trim="newName" class="input" placeholder="Workspace baru" required maxlength="80" />
        <button class="btn w-full" :disabled="busy">+ Buat</button>
        <p v-if="error" class="text-sm text-red-400">{{ error }}</p>
      </form>
      <div class="mt-auto space-y-2 text-sm">
        <p class="truncate text-neutral-400">{{ auth.user?.name }}</p>
        <button class="btn-ghost w-full" @click="auth.logout">Keluar</button>
      </div>
    </aside>

    <main class="min-w-0 flex-1 p-4 md:p-8">
      <div v-for="r in reminders" :key="r.id" class="card mb-2 flex items-center gap-2 !border-amber-700 !p-3 text-sm">
        <RouterLink :to="`/w/${currentId}/p/${r.projectId}`" class="mr-auto truncate">⏰ {{ r.title }}</RouterLink>
        <button class="btn-ghost" @click="dismiss(r.id)">Selesai</button>
      </div>
      <RouterView :key="route.path" />
    </main>
  </div>
</template>
