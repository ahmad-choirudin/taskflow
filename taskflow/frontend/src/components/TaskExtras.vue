<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useAction } from '../composables/useAction';
import { api, downloadFile, uploadFile } from '../services/api';
import { useAuth } from '../stores/auth';
import type { TaskDetail } from '../types';

const props = defineProps<{ url: string; canModerate: boolean }>();
const auth = useAuth();
const data = ref<TaskDetail>();
const comment = ref('');
const { busy, error, run } = useAction();

const load = async () => { data.value = await api<TaskDetail>(props.url); };
onMounted(() => run(load));
const change = (action: () => Promise<unknown>) => run(async () => { await action(); await load(); });
const send = () => change(async () => {
  await api(`${props.url}/comments`, 'POST', { body: comment.value });
  comment.value = '';
});
const pick = (event: Event) => {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (file) change(() => uploadFile(`${props.url}/attachments`, file));
};
const remove = (kind: string, id: string) => {
  if (window.confirm('Hapus?')) change(() => api(`${props.url}/${kind}/${id}`, 'DELETE'));
};
const mine = (userId: string) => props.canModerate || userId === auth.user?.id;
const when = (iso: string) => new Date(iso).toLocaleString('id-ID');
</script>

<template>
  <div class="space-y-4 text-sm">
    <p v-if="error" class="text-red-400">{{ error }}</p>
    <section class="space-y-2">
      <h3 class="font-medium">Attachment</h3>
      <div v-for="a in data?.attachments" :key="a.id" class="flex items-center gap-2">
        <button class="mr-auto truncate text-indigo-400" @click="run(() => downloadFile(`${url}/attachments/${a.id}`, a.name))">{{ a.name }}</button>
        <span class="text-neutral-500">{{ Math.ceil(a.size / 1024) }} KB</span>
        <button v-if="mine(a.userId)" aria-label="Hapus file" @click="remove('attachments', a.id)">✕</button>
      </div>
      <input type="file" class="w-full text-neutral-400" :disabled="busy" @change="pick" />
    </section>
    <section class="space-y-2">
      <h3 class="font-medium">Komentar</h3>
      <div v-for="c in data?.comments" :key="c.id" class="card !p-3">
        <div class="flex gap-2 text-neutral-500">
          <span class="mr-auto">{{ c.userName ?? 'User terhapus' }} · {{ when(c.createdAt) }}</span>
          <button v-if="mine(c.userId)" aria-label="Hapus komentar" @click="remove('comments', c.id)">✕</button>
        </div>
        <p class="whitespace-pre-wrap break-words">{{ c.body }}</p>
      </div>
      <form class="flex gap-2" @submit.prevent="send">
        <input v-model.trim="comment" class="input" placeholder="Tulis komentar" required maxlength="2000" />
        <button class="btn" :disabled="busy">Kirim</button>
      </form>
    </section>
    <section class="space-y-1">
      <h3 class="font-medium">Aktivitas</h3>
      <p v-for="a in data?.activity" :key="a.id" class="text-neutral-400">{{ a.userName }} {{ a.message }} · {{ when(a.createdAt) }}</p>
    </section>
  </div>
</template>
