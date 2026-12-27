import { SUPABASE } from '../config';

export async function supabaseRpc(name: string, body: object): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(`${SUPABASE.url}/rest/v1/rpc/${name}`, {
      method: 'POST',
      headers: { apikey: SUPABASE.key, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`Supabase ${res.status}`);
    // A function that returns nothing answers 204, without a body.
    return res.status === 204 ? null : await res.json();
  } finally {
    clearTimeout(timer);
  }
}
