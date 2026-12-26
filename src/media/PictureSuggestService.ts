import { getJson } from './getJson';
import { queryPages } from './MediaWikiApi';

const PAGE_IMAGES = {
  prop: 'pageimages',
  piprop: 'thumbnail',
  pithumbsize: 500,
  pilimit: 'max',
  pilicense: 'free',
};

type Source = () => Promise<(string | undefined)[]>;

/** Finds freely licensed pictures for an item name, most relevant first. */
export class PictureSuggestService {
  private readonly timeoutMs: number;
  private readonly minResults: number;

  constructor({ timeoutMs = 7000, minResults = 6 } = {}) {
    this.timeoutMs = timeoutMs;
    this.minResults = minResults;
  }

  /** Asks one source after another until there are enough pictures. */
  async findPictures(name: string, lang = 'en'): Promise<string[]> {
    const english = await this.translateToEnglish(name, lang);
    let urls: string[] = [];
    let failed = 0;

    for (const source of this.sources(name, english, lang)) {
      try {
        const found = (await source()).filter((url): url is string => Boolean(url));
        urls = [...new Set(urls.concat(found))];
      } catch (error) {
        failed++;
        console.warn(error);
      }
      if (urls.length >= this.minResults) break;
    }

    if (!urls.length && failed) throw new Error('UNREACHABLE');
    return urls;
  }

  private sources(name: string, english: string, lang: string): Source[] {
    const wikipedia = `${lang}.wikipedia.org`;
    return [
      () => this.exactWikiThumbnails(name, lang),
      async () => (lang === 'en' ? [] : this.exactWikiThumbnails(english, 'en')),
      async () => {
        const pages = await this.pages(wikipedia, {
          generator: 'search',
          gsrsearch: name,
          gsrlimit: 8,
          ...PAGE_IMAGES,
        });
        return pages.map((page) => page.thumbnail?.source);
      },
      async () => {
        const pages = await this.pages('commons.wikimedia.org', {
          generator: 'search',
          gsrsearch: `${english} filetype:bitmap`,
          gsrnamespace: 6,
          gsrlimit: 6,
          prop: 'imageinfo',
          iiprop: 'url',
          iiurlwidth: 500,
        });
        return pages.map((page) => page.imageinfo?.[0]?.thumburl);
      },
      async () => {
        const data = await getJson<{ results: { thumbnail?: string }[] }>(
          `https://api.openverse.org/v1/images/?page_size=6&q=${encodeURIComponent(english)}`,
          this.timeoutMs,
        );
        return data.results.map((result) => result.thumbnail);
      },
    ];
  }

  private pages(host: string, params: Record<string, string | number>) {
    return queryPages(host, params, this.timeoutMs);
  }

  private async exactWikiThumbnails(name: string, lang: string) {
    const pages = await this.pages(`${lang}.wikipedia.org`, {
      titles: capitalize(name, lang),
      redirects: 1,
      ...PAGE_IMAGES,
    });
    return pages.map((page) => page.thumbnail?.source);
  }

  private async translateToEnglish(name: string, lang: string): Promise<string> {
    if (lang === 'en') return name;
    try {
      const [page] = await this.pages(`${lang}.wikipedia.org`, {
        titles: capitalize(name, lang),
        redirects: 1,
        prop: 'langlinks',
        lllang: 'en',
      });
      return page?.langlinks?.[0]?.['*'] || name;
    } catch {
      return name;
    }
  }
}

function capitalize(name: string, lang: string): string {
  return name.charAt(0).toLocaleUpperCase(lang) + name.slice(1);
}
