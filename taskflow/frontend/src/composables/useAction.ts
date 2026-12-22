import { ref } from 'vue';

/** Status loading dan pesan error untuk satu aksi. */
export function useAction() {
  const busy = ref(false);
  const error = ref('');
  async function run(action: () => Promise<unknown>) {
    if (busy.value) return;
    busy.value = true;
    error.value = '';
    try { await action(); }
    catch (e) { error.value = e instanceof Error ? e.message : 'Terjadi kesalahan'; }
    finally { busy.value = false; }
  }
  return { busy, error, run };
}
