<script setup lang="ts">
import { reactive } from 'vue';
import TaskExtras from './TaskExtras.vue';
import type { Column, Member, Task } from '../types';

const props = defineProps<{ base: string; canModerate: boolean; task: Task; columns: Column[]; members: Member[]; busy: boolean; error: string }>();
const emit = defineEmits<{ close: []; save: [values: Task]; remove: [task: Task] }>();
const form = reactive<Task>({ ...props.task });

// <input type="datetime-local"> memakai waktu lokal, server menyimpan UTC.
const toLocal = (iso: string | null) => {
  if (!iso) return '';
  const date = new Date(iso);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};
const setDate = (key: 'dueAt' | 'remindAt', event: Event) => {
  const value = (event.target as HTMLInputElement).value;
  form[key] = value ? new Date(value).toISOString() : null;
};
</script>

<template>
  <div class="fixed inset-0 z-30 flex justify-end bg-black/60" @click.self="emit('close')" @keydown.esc="emit('close')">
    <div class="h-full w-full max-w-md space-y-6 overflow-y-auto border-l border-neutral-800 bg-neutral-950 p-5">
    <form class="flex flex-col gap-3" @submit.prevent="emit('save', { ...form })">
      <div class="flex items-center justify-between">
        <h2 class="font-semibold">Detail task</h2>
        <button type="button" class="btn-ghost" aria-label="Tutup" @click="emit('close')">✕</button>
      </div>
      <label class="text-sm">Judul<input v-model.trim="form.title" class="input mt-1" required maxlength="200" /></label>
      <label class="text-sm">Deskripsi<textarea v-model="form.description" class="input mt-1" rows="6" maxlength="5000" /></label>
      <label class="text-sm">Kolom
        <select v-model="form.columnId" class="input mt-1">
          <option v-for="c in columns" :key="c.id" :value="c.id">{{ c.name }}</option>
        </select>
      </label>
      <label class="text-sm">Prioritas
        <select v-model="form.priority" class="input mt-1">
          <option value="low">low</option><option value="medium">medium</option>
          <option value="high">high</option><option value="urgent">urgent</option>
        </select>
      </label>
      <label class="text-sm">Assignee
        <select v-model="form.assigneeId" class="input mt-1">
          <option :value="null">Belum ada</option>
          <option v-for="m in members" :key="m.id" :value="m.id">{{ m.name }}</option>
        </select>
      </label>
      <label class="text-sm">Due date<input type="datetime-local" class="input mt-1" :value="toLocal(form.dueAt)" @change="setDate('dueAt', $event)" /></label>
      <label class="text-sm">Ingatkan pada<input type="datetime-local" class="input mt-1" :value="toLocal(form.remindAt)" @change="setDate('remindAt', $event)" /></label>
      <p v-if="error" class="text-sm text-red-400">{{ error }}</p>
      <button class="btn" :disabled="busy">Simpan</button>
      <button type="button" class="btn-ghost text-red-400" :disabled="busy" @click="emit('remove', task)">Hapus task</button>
    </form>
    <TaskExtras :url="`${base}/tasks/${task.id}`" :can-moderate="canModerate" />
    </div>
  </div>
</template>
