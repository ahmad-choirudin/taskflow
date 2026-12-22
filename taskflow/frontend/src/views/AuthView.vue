<script setup lang="ts">
import { reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useAction } from '../composables/useAction';
import { useAuth } from '../stores/auth';

const auth = useAuth();
const router = useRouter();
const registering = ref(false);
const form = reactive({ name: '', email: '', password: '' });
const { busy, error, run } = useAction();

const submit = () => run(async () => {
  const { name, email, password } = form;
  await auth.enter(registering.value ? 'register' : 'login',
    registering.value ? { name, email, password } : { email, password });
  await router.push('/');
});
</script>

<template>
  <main class="flex min-h-screen items-center justify-center p-4">
    <form class="card w-full max-w-sm space-y-3 !p-6" @submit.prevent="submit">
      <h1 class="text-xl font-semibold">✦ TaskFlow</h1>
      <p class="text-sm text-neutral-400">{{ registering ? 'Buat akun baru' : 'Masuk ke akun kamu' }}</p>
      <input v-if="registering" v-model="form.name" class="input" placeholder="Nama" required maxlength="80" />
      <input v-model="form.email" class="input" type="email" placeholder="Email" required autocomplete="email" />
      <input v-model="form.password" class="input" type="password" placeholder="Password" required
        :minlength="registering ? 8 : 1" :autocomplete="registering ? 'new-password' : 'current-password'" />
      <p v-if="error" class="text-sm text-red-400">{{ error }}</p>
      <button class="btn w-full" :disabled="busy">{{ registering ? 'Daftar' : 'Masuk' }}</button>
      <button type="button" class="w-full text-sm text-indigo-400" @click="registering = !registering; error = ''">
        {{ registering ? 'Sudah punya akun? Masuk' : 'Belum punya akun? Daftar' }}
      </button>
    </form>
  </main>
</template>
