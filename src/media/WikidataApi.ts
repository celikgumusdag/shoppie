import { foldName } from './foldName';
import { getJson } from './getJson';

interface Claim {
  rank: 'preferred' | 'normal' | 'deprecated';
  mainsnak: { datavalue?: { value: unknown } };
}

interface SearchHit {
  id: string;
  match: { type: string; text: string };
}

const HOST = 'https://www.wikidata.org/w/api.php';
const MAX_CANDIDATES = 4;

export class WikidataApi {
  private readonly timeoutMs: number;

  constructor(timeoutMs: number) {
    this.timeoutMs = timeoutMs;
  }

  /**
   * Finds a kind of thing with exactly this name. People, places, companies, songs
   * and languages are single things rather than kinds, so they have no "subclass of".
   */
  async findKind(name: string, language: string): Promise<string | null> {
    const { search } = await this.get<{ search: SearchHit[] }>({
      action: 'wbsearchentities',
      search: name,
      language,
      type: 'item',
      limit: 10,
      props: '',
    });
    const wanted = foldName(name);
    const exact = search
      .filter(({ match }) => foldName(match.text) === wanted)
      .sort((a, b) => Number(b.match.type === 'label') - Number(a.match.type === 'label'))
      .slice(0, MAX_CANDIDATES);
    const kinds = await Promise.all(exact.map(({ id }) => this.claims(id, 'P279')));
    return exact.find((_, i) => kinds[i]?.length)?.id ?? null;
  }

  /** File names of the pictures chosen for an item, the preferred ones first. */
  async pictureFiles(id: string): Promise<string[]> {
    const claims = await this.claims(id, 'P18');
    return claims
      .sort((a, b) => Number(b.rank === 'preferred') - Number(a.rank === 'preferred'))
      .map((claim) => claim.mainsnak.datavalue?.value)
      .filter((value): value is string => typeof value === 'string');
  }

  /** The article about an item on each of the given Wikipedias. */
  async articles(id: string, languages: string[]): Promise<{ lang: string; title: string }[]> {
    const data = await this.get<{
      entities: Record<string, { sitelinks?: Record<string, { title: string }> }>;
    }>({
      action: 'wbgetentities',
      ids: id,
      props: 'sitelinks',
      sitefilter: languages.map((lang) => `${lang}wiki`).join('|'),
    });
    // An ID that was merged into another one comes back under the new ID.
    const links = Object.values(data.entities)[0]?.sitelinks ?? {};
    return languages.flatMap((lang) => {
      const title = links[`${lang}wiki`]?.title;
      return title ? [{ lang, title }] : [];
    });
  }

  private async claims(id: string, property: string): Promise<Claim[]> {
    const data = await this.get<{ claims?: Record<string, Claim[]> }>({
      action: 'wbgetclaims',
      entity: id,
      property,
      props: '',
    });
    return (data.claims?.[property] ?? []).filter((claim) => claim.rank !== 'deprecated');
  }

  private async get<T>(params: Record<string, string | number>): Promise<T> {
    const query = new URLSearchParams({ format: 'json', origin: '*' });
    for (const [key, value] of Object.entries(params)) query.set(key, String(value));
    const data = await getJson<T & { error?: { code: string } }>(
      `${HOST}?${query}`,
      this.timeoutMs,
    );
    if (data.error) throw new Error(data.error.code);
    return data;
  }
}
