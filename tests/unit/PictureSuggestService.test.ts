import { afterEach, describe, expect, it, vi } from 'vitest';
import { PictureSuggestService } from '../../src/media/PictureSuggestService';

interface Item {
  label: string;
  kind: boolean;
  files?: string[];
  /** Main picture of the article, per Wikipedia. */
  leads?: Record<string, string>;
}

const ITEMS: Record<string, Item> = {
  Q89: {
    label: 'apple',
    kind: true,
    files: ['Honeycrisp.jpg', 'Apple diagram.svg'],
    leads: { en: 'Pink_lady.jpg', tr: 'Red_Apple.jpg', de: 'Honeycrisp.jpg' },
  },
  Q1: { label: 'Zorbex', kind: false, files: ['Company.jpg'] },
  Q2: { label: 'zorbex', kind: true, files: ['Zorbex.jpg'] },
  Q3: { label: 'zorbex festival', kind: true, files: ['Festival.jpg'] },
};
const TITLES: Record<string, string> = { Apple: 'Q89' };

/** A tiny copy of the Wikimedia services. */
function answer(address: string): unknown {
  const { hostname, searchParams: q } = new URL(address);
  const item = ITEMS[q.get('entity') ?? q.get('ids') ?? ''];
  const titles = (q.get('titles') ?? '').split('|');
  switch (q.get('action')) {
    case 'wbsearchentities': {
      const word = (q.get('search') ?? '').toLowerCase();
      const hits = Object.entries(ITEMS).filter(([, { label }]) =>
        label.toLowerCase().startsWith(word),
      );
      return {
        search: hits.map(([id, { label }]) => ({ id, match: { type: 'label', text: label } })),
      };
    }
    case 'wbgetclaims': {
      const property = q.get('property') ?? '';
      const values = property === 'P279' ? (item?.kind ? ['Q0'] : []) : (item?.files ?? []);
      const claims = values.map((value) => ({
        rank: 'normal',
        mainsnak: { datavalue: { value } },
      }));
      return { claims: claims.length ? { [property]: claims } : {} };
    }
    case 'wbgetentities': {
      const id = q.get('ids') ?? '';
      const links = Object.keys(item?.leads ?? {}).map((lang) => [`${lang}wiki`, { title: id }]);
      return { entities: { [id]: { sitelinks: Object.fromEntries(links) } } };
    }
  }
  if (q.get('prop') === 'pageprops') {
    return { query: { pages: { 1: { pageprops: { wikibase_item: TITLES[titles[0] ?? ''] } } } } };
  }
  const pages =
    q.get('prop') === 'imageinfo'
      ? titles.map((title) => ({ title, imageinfo: [{ thumburl: title.slice(5) }] })).reverse()
      : titles.map((title) => {
          const file = ITEMS[title]?.leads?.[hostname.split('.')[0] ?? ''];
          return { pageimage: file, thumbnail: { source: file } };
        });
  return { query: { pages: { ...pages } } };
}

function serve(respond: (address: string) => unknown = answer) {
  const requests: string[] = [];
  vi.stubGlobal('fetch', async (address: string) => {
    requests.push(address);
    return { ok: true, json: async () => respond(address) };
  });
  return requests;
}

afterEach(() => vi.unstubAllGlobals());

describe('PictureSuggestService', () => {
  const service = new PictureSuggestService();

  it.each([
    ['Apple', 'en'],
    ['appels', 'nl'],
    ['Elma', 'tr'],
    ['elma', 'en'],
    ['2 kg kırmızı elma', 'tr'],
  ])('shows only apples for "%s" (%s)', async (name, lang) => {
    serve();
    const pictures = await service.findPictures(name, lang);
    expect(pictures[0]).toBe('Honeycrisp.jpg');
    expect([...pictures].sort()).toEqual(['Honeycrisp.jpg', 'Pink_lady.jpg', 'Red_Apple.jpg']);
  });

  it('skips companies and partial matches when the dictionary has no answer', async () => {
    serve();
    expect(await service.findPictures('zorbex', 'en')).toEqual(['Zorbex.jpg']);
  });

  it('never searches pictures by word', async () => {
    const requests = serve();
    expect(await service.findPictures('qwxyz', 'en')).toEqual([]);
    expect(requests.some((url) => url.includes('gsrsearch') || url.includes('openverse'))).toBe(
      false,
    );
  });

  it('reports when the services cannot be reached', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    serve(() => {
      throw new Error('down');
    });
    await expect(service.findPictures('apple', 'en')).rejects.toThrow('UNREACHABLE');
  });
});
