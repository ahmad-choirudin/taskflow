<script setup lang="ts">
import Sortable from 'sortablejs';
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import type { Column, Member, Task } from '../types';

const props = defineProps<{ column: Column; members: Member[]; disabled: boolean; canDelete: boolean }>();
const emit = defineEmits<{
  move: [taskId: string, columnId: string, position: number];
  open: [task: Task];
  add: [columnId: string, title: string];
  rename: [column: Column];
  remove: [column: Column];
  toggleDone: [column: Column];
}>();

const list = ref<HTMLElement>();
const title = ref('');
let sortable: Sortable | undefined;
let next: Node | null = null;

onMounted(() => {
  sortable = Sortable.create(list.value!, {
    group: 'tasks', draggable: '[data-id]', animation: 150, disabled: props.disabled,
    delay: 200, delayOnTouchOnly: true, // tahan sebentar, supaya scroll di HP tetap bisa
    onStart: (e) => { next = e.item.nextSibling; },
    onEnd: (e) => {
      const { item, from, to, oldDraggableIndex, newDraggableIndex } = e;
      if (from === to && oldDraggableIndex === newDraggableIndex) return;
      // Kembalikan DOM; Vue yang memindahkan kartu lewat data.
      item.remove();
      from.insertBefore(item, next);
      emit('move', item.dataset.id!, to.dataset.column!, newDraggableIndex!);
    },
  });
});
onBeforeUnmount(() => sortable?.destroy());
watch(() => props.disabled, (value) => sortable?.option('disabled', value));

const initials = (id: string | null) =>
  props.members.find((m) => m.id === id)?.name.slice(0, 2).toUpperCase();
const colors = { low: 'bg-neutral-700', medium: 'bg-sky-700', high: 'bg-amber-700', urgent: 'bg-red-700' };
const add = () => { if (title.value) { emit('add', props.column.id, title.value); title.value = ''; } };
</script>

<template>
  <section class="flex w-[80vw] shrink-0 flex-col gap-2 rounded-xl bg-neutral-900/60 p-3 sm:w-72">
    <header class="flex items-center gap-2">
      <h2 class="mr-auto truncate font-medium">{{ column.name }} <span class="text-neutral-500">{{ column.tasks.length }}</span></h2>
      <button class="px-2" :class="column.isDone ? 'text-emerald-400' : 'text-neutral-600'" :aria-pressed="column.isDone"
        aria-label="Tandai kolom selesai" @click="emit('toggleDone', column)">✓</button>
      <button class="px-2 text-neutral-400" aria-label="Ganti nama kolom" @click="emit('rename', column)">✎</button>
      <button v-if="canDelete" class="px-2 text-neutral-400" aria-label="Hapus kolom" @click="emit('remove', column)">✕</button>
    </header>
    <div ref="list" :data-column="column.id" class="min-h-16 space-y-2">
      <article v-for="task in column.tasks" :key="task.id" :data-id="task.id" tabindex="0"
        class="card cursor-pointer select-none !p-3" @click="emit('open', task)" @keydown.enter="emit('open', task)">
        <p class="break-words text-sm">{{ task.title }}</p>
        <p v-if="task.dueAt" class="mt-1 text-xs" :class="!column.isDone && new Date(task.dueAt) < new Date() ? 'text-red-400' : 'text-neutral-500'">
          Due {{ new Date(task.dueAt).toLocaleDateString('id-ID') }}
        </p>
        <div class="mt-2 flex items-center justify-between">
          <span class="rounded px-2 py-0.5 text-xs" :class="colors[task.priority]">{{ task.priority }}</span>
          <span v-if="initials(task.assigneeId)" class="flex size-6 items-center justify-center rounded-full bg-indigo-600 text-[10px]">
            {{ initials(task.assigneeId) }}
          </span>
        </div>
      </article>
    </div>
    <form @submit.prevent="add">
      <input v-model.trim="title" class="input" placeholder="+ Tambah task (Enter)" maxlength="200" enterkeyhint="done" />
    </form>
  </section>
</template>
