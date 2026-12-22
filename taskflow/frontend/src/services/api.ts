const KEY = 'taskflow_token';
export const token = {
  get: () => localStorage.getItem(KEY),
  set: (value: string) => localStorage.setItem(KEY, value),
  clear: () => localStorage.removeItem(KEY),
};

export async function api<T = void>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const current = token.get();
  const res = await fetch(`/api${path}`, {
    method,
    headers: {
      ...(body !== undefined && { 'Content-Type': 'application/json' }),
      ...(current && { Authorization: `Bearer ${current}` }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  }).catch(() => { throw new Error('Server tidak bisa dihubungi'); });

  const text = await res.text();
  let data: any;
  try { data = text ? JSON.parse(text) : undefined; }
  catch { throw new Error('Server API bermasalah atau belum jalan'); }

  if (!res.ok) {
    // Sesi habis: kembali ke halaman login.
    if (res.status === 401 && current) { token.clear(); window.location.assign('/login'); }
    const detail = data?.details?.map((d: any) => `${d.field}: ${d.message}`).join(', ');
    throw new Error(detail || data?.error || `Gagal (${res.status})`);
  }
  return data as T;
}

async function raw(path: string, init: RequestInit) {
  const res = await fetch(`/api${path}`, {
    ...init, headers: { ...init.headers, Authorization: `Bearer ${token.get()}` },
  });
  if (!res.ok) throw new Error(res.status === 413 ? 'File maksimal 5 MB' : ((await res.json().catch(() => null))?.error ?? 'Gagal'));
  return res;
}
export async function uploadFile(path: string, file: File) {
  await raw(`${path}?name=${encodeURIComponent(file.name)}`,
    { method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: file });
}
export async function downloadFile(path: string, name: string) {
  const url = URL.createObjectURL(await (await raw(path, {})).blob());
  const link = Object.assign(document.createElement('a'), { href: url, download: name });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
