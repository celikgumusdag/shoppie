import { getJson } from './getJson';

export interface WikiPage {
  index?: number;
  thumbnail?: { source?: string };
  imageinfo?: { thumburl?: string }[];
  langlinks?: { '*'?: string }[];
}

interface WikiResponse {
  error?: { code: string };
  query?: { pages?: Record<string, WikiPage> };
}

/** The `action=query` call that Wikipedia and Wikimedia Commons share. */
export async function queryPages(
  host: string,
  params: Record<string, string | number>,
  timeoutMs: number,
): Promise<WikiPage[]> {
  const query = new URLSearchParams({ action: 'query', format: 'json', origin: '*' });
  for (const [key, value] of Object.entries(params)) query.set(key, String(value));
  const data = await getJson<WikiResponse>(`https://${host}/w/api.php?${query}`, timeoutMs);
  if (data.error) throw new Error(data.error.code);
  return Object.values(data.query?.pages || {}).sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
}
