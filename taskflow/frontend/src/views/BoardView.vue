<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import KanbanColumn from '../components/KanbanColumn.vue';
import TaskDrawer from '../components/TaskDrawer.vue';
import { useAction } from '../composables/useAction';
import { api } from '../services/api';
import { useWorkspaces } from '../stores/workspace';
import type { Activity, Board, Column, Member, Task } from '../types';

const route = useRoute();
const workspaces = useWorkspaces();
const workspaceId = route.params.workspaceId as string;
const base = `/workspaces/${workspaceId}/projects/${route.params.projectId}`;
const isAdmin = computed(() => workspaces.list.some((w) => w.id === workspaceId && w.role !== 'member'));
const board = ref<Board>();
const members = ref<Member[]>([]);
const selected = ref<Task>();
const history = ref<Activity[]>();
const toggleHistory = () => run(async () => {
  history.value = history.value ? undefined : await api<Activity[]>(`${base}/activity`);
});
const { busy, error, run } = useAction();

const load = async () => {
  board.value = await api<Board>(base);
  if (history.value) history.value = await api<Activity[]>(`${base}/activity`);
};
onMounted(() => run(async () => {
  members.value = await api<Member[]>(`/workspaces/${workspaceId}/members`);
  await load();
}));

/** Jalankan perubahan lalu samakan lagi dengan server, berhasil ataupun gagal. */
const change = (action: () => Promise<unknown>) => run(async () => {
  try { await action(); } finally { await load(); }
});

function move(taskId: string, columnId: string, position: number) {
  // Optimistis: kartu langsung pindah di layar.
  const columns = board.value!.columns;
  const source = columns.find((c) => c.tasks.some((t) => t.id === taskId))!;
  const [task] = source.tasks.splice(source.tasks.findIndex((t) => t.id === taskId), 1);
  task.columnId = columnId;
  columns.find((c) => c.id === columnId)!.tasks.splice(position, 0, task);
  change(() => api(`${base}/tasks/${taskId}/move`, 'POST', { columnId, position }));
}
const addTask = (columnId: string, title: string) => change(() => api(`${base}/tasks`, 'POST', { columnId, title }));

const save = (values: Task) => change(async () => {
  const { id, columnId, title, description, priority, assigneeId, dueAt, remindAt } = values;
  const moved = columnId !== selected.value!.columnId;
  await api(`${base}/tasks/${id}`, 'PATCH', { title, description, priority, assigneeId, dueAt, remindAt });
  if (moved) {
    const position = board.value!.columns.find((c) => c.id === columnId)!.tasks.length;
    await api(`${base}/tasks/${id}/move`, 'POST', { columnId, position });
  }
  selected.value = undefined;
});
const removeTask = (task: Task) => {
  if (window.confirm(`Hapus "${task.title}"?`)) {
    change(async () => { await api(`${base}/tasks/${task.id}`, 'DELETE'); selected.value = undefined; });
  }
};

const toggleDone = (column: Column) =>
  change(() => api(`${base}/columns/${column.id}`, 'PATCH', { isDone: !column.isDone }));

const addColumn = () => {
  const name = window.prompt('Nama kolom')?.trim();
  if (name) change(() => api(`${base}/columns`, 'POST', { name }));
};
const renameColumn = (column: Column) => {
  const name = window.prompt('Nama kolom', column.name)?.trim();
  if (name) change(() => api(`${base}/columns/${column.id}`, 'PATCH', { name }));
};
const removeColumn = (column: Column) => {
  if (window.confirm(`Hapus kolom "${column.name}"?`)) change(() => api(`${base}/columns/${column.id}`, 'DELETE'));
};
</script>

<template>
  <section class="space-y-4">
    <div class="flex flex-wrap items-center gap-2">
      <RouterLink :to="`/w/${workspaceId}`" class="btn-ghost">←</RouterLink>
      <h1 class="mr-auto text-2xl font-semibold">{{ board?.name }}</h1>
      <RouterLink :to="`${route.path}/analytics`" class="btn-ghost">Analytics</RouterLink>
      <button class="btn-ghost" :disabled="busy" @click="toggleHistory">Aktivitas</button>
      <button class="btn-ghost" :disabled="busy" @click="change(async () => {})">Muat ulang</button>
      <button class="btn" :disabled="busy || !board" @click="addColumn">+ Kolom</button>
    </div>
    <p v-if="error && !selected" class="text-sm text-red-400">{{ error }}</p>
    <ul v-if="history" class="card max-h-60 space-y-1 overflow-y-auto text-sm">
      <li v-if="!history.length" class="text-neutral-500">Belum ada aktivitas.</li>
      <li v-for="a in history" :key="a.id">{{ a.userName }} {{ a.message }}
        <span class="text-neutral-500">· {{ new Date(a.createdAt).toLocaleString('id-ID') }}</span></li>
    </ul>
    <div v-if="board" class="flex items-start gap-3 overflow-x-auto pb-4">
      <KanbanColumn v-for="column in board.columns" :key="column.id" :column="column" :members="members"
        :disabled="busy" :can-delete="isAdmin" @move="move" @add="addTask" @open="selected = $event"
        @toggle-done="toggleDone" @rename="renameColumn" @remove="removeColumn" />
    </div>
    <TaskDrawer v-if="selected" :key="selected.id" :base="base" :can-moderate="isAdmin" :task="selected" :columns="board!.columns" :members="members"
      :busy="busy" :error="error" @close="selected = undefined" @save="save" @remove="removeTask" />
  </section>
</template>
