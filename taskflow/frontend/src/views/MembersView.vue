<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAction } from '../composables/useAction';
import { api } from '../services/api';
import { useAuth } from '../stores/auth';
import { useWorkspaces } from '../stores/workspace';
import type { Member } from '../types';

const route = useRoute();
const router = useRouter();
const auth = useAuth();
const workspaces = useWorkspaces();
const id = route.params.workspaceId as string;
const base = `/workspaces/${id}/members`;
const myRole = computed(() => workspaces.list.find((w) => w.id === id)?.role);
const members = ref<Member[]>([]);
const form = reactive({ email: '', role: 'member' });
const { busy, error, run } = useAction();

const load = async () => { members.value = await api<Member[]>(base); };
onMounted(() => run(load));

const add = () => run(async () => { await api(base, 'POST', form); form.email = ''; await load(); });
const changeRole = (member: Member, event: Event) => {
  const role = (event.target as HTMLSelectElement).value;
  run(async () => { try { await api(`${base}/${member.id}`, 'PATCH', { role }); } finally { await load(); } });
};
const canRemove = (m: Member) => m.role !== 'owner' &&
  (m.id === auth.user?.id || myRole.value === 'owner' || (myRole.value === 'admin' && m.role === 'member'));
const remove = (m: Member) => {
  const self = m.id === auth.user?.id;
  if (!window.confirm(self ? 'Keluar dari workspace ini?' : `Keluarkan ${m.name}?`)) return;
  run(async () => {
    await api(`${base}/${m.id}`, 'DELETE');
    if (self) { await workspaces.load(); await router.push('/'); } else await load();
  });
};
</script>

<template>
  <section class="mx-auto max-w-3xl space-y-4">
    <h1 class="text-2xl font-semibold">Member</h1>
    <form v-if="myRole && myRole !== 'member'" class="card flex flex-col gap-2 sm:flex-row" @submit.prevent="add">
      <input v-model="form.email" class="input" type="email" placeholder="Email akun terdaftar" required />
      <select v-if="myRole === 'owner'" v-model="form.role" class="input sm:!w-32">
        <option value="member">member</option>
        <option value="admin">admin</option>
      </select>
      <button class="btn" :disabled="busy">Tambah</button>
    </form>
    <p v-if="error" class="text-sm text-red-400">{{ error }}</p>
    <ul class="space-y-2">
      <li v-for="m in members" :key="m.id" class="card flex flex-wrap items-center gap-2">
        <div class="mr-auto min-w-0">
          <p class="truncate">{{ m.name }}</p>
          <p class="truncate text-sm text-neutral-500">{{ m.email }}</p>
        </div>
        <select v-if="myRole === 'owner' && m.role !== 'owner'" class="input !w-32" :value="m.role" @change="changeRole(m, $event)">
          <option value="member">member</option>
          <option value="admin">admin</option>
        </select>
        <span v-else class="text-sm text-neutral-400">{{ m.role }}</span>
        <button v-if="canRemove(m)" class="btn-ghost text-red-400" @click="remove(m)">{{ m.id === auth.user?.id ? 'Keluar' : 'Hapus' }}</button>
      </li>
    </ul>
  </section>
</template>
