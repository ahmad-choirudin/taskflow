<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { useAction } from '../composables/useAction';
import { api } from '../services/api';
import type { Summary } from '../types';

const route = useRoute();
const { workspaceId, projectId } = route.params as Record<string, string>;
const data = ref<Summary>();
const { error, run } = useAction();
onMounted(() => run(async () => {
  data.value = await api<Summary>(`/workspaces/${workspaceId}/projects/${projectId}/analytics`);
}));
const percent = (n: number) => (data.value?.total ? Math.round((n / data.value.total) * 100) : 0);
const groups = computed(() => data.value
  ? [['Per kolom', data.value.byColumn], ['Per prioritas', data.value.byPriority], ['Per assignee', data.value.byAssignee]] as const
  : []);
</script>

<template>
  <section class="mx-auto max-w-4xl space-y-4">
    <div class="flex items-center gap-2">
      <RouterLink :to="`/w/${workspaceId}/p/${projectId}`" class="btn-ghost">←</RouterLink>
      <h1 class="text-2xl font-semibold">Analytics</h1>
    </div>
    <p v-if="error" class="text-sm text-red-400">{{ error }}</p>
    <template v-if="data">
      <div class="grid grid-cols-3 gap-3 text-center">
        <div class="card"><p class="text-2xl font-semibold">{{ data.total }}</p><p class="text-sm text-neutral-400">Task</p></div>
        <div class="card"><p class="text-2xl font-semibold text-emerald-400">{{ percent(data.done) }}%</p><p class="text-sm text-neutral-400">Selesai</p></div>
        <div class="card"><p class="text-2xl font-semibold text-red-400">{{ data.overdue }}</p><p class="text-sm text-neutral-400">Terlambat</p></div>
      </div>
      <div v-for="[title, rows] in groups" :key="title" class="card space-y-2">
        <h2 class="font-medium">{{ title }}</h2>
        <p v-if="!rows.length" class="text-sm text-neutral-500">Belum ada task.</p>
        <div v-for="(row, i) in rows" :key="i" class="text-sm">
          <div class="flex justify-between"><span>{{ row.label }}</span><span>{{ row.count }}</span></div>
          <div class="h-2 rounded bg-neutral-800"><div class="h-2 rounded bg-indigo-500" :style="{ width: `${percent(row.count)}%` }" /></div>
        </div>
      </div>
    </template>
  </section>
</template>
