import { queryPages } from './MediaWikiApi';
import { ProductDictionary, withoutAmount } from './ProductDictionary';
import { WikidataApi } from './WikidataApi';

interface Picture {
  file: string;
  url: string;
}

const WIDTH = 500;
/** Wikipedias whose main picture of the product is offered as well. */
const WIKIPEDIAS = ['en', 'nl', 'tr', 'ja', 'de', 'fr', 'es'];
const MAX_WIKIDATA_PICTURES = 6;
/** Logos, maps, diagrams and old botanical prints don't help in a shop. */
const NOT_A_PHOTO =
  /\.(svg|gif|pdf|djvu|webm|ogv)$|logo|icon|map\b|diagram|chart|structure|illustration|drawing|medizinal|coat of arms/i;

/**
 * Suggests pictures for an item name. It first settles which product the name
 * means and then only shows pictures of that product. It never searches pictures
 * by word: that is how "elma" once brought up the grave of a Mr. Elma.
 */
export class PictureSuggestService {
  private readonly timeoutMs: number;
  private readonly dictionary: ProductDictionary;
  private readonly wikidata: WikidataApi;

  constructor({ timeoutMs = 7000, dictionary = new ProductDictionary() } = {}) {
    this.timeoutMs = timeoutMs;
    this.dictionary = dictionary;
    this.wikidata = new WikidataApi(timeoutMs);
  }

  async findPictures(name: string, lang = 'en'): Promise<string[]> {
    try {
      return await this.picturesFor(withoutAmount(name), lang);
    } catch (error) {
      console.warn(error);
      throw new Error('UNREACHABLE', { cause: error });
    }
  }

  private async picturesFor(name: string, lang: string): Promise<string[]> {
    // From the surest reading of the name to the least sure one.
    const readings = [
      () => this.dictionary.find(name, lang),
      () => this.wikidata.findKind(name, lang),
      () => this.dictionary.findInOtherLanguages(name, lang),
      () => this.dictionary.findByLastWords(name, lang),
    ];
    for (const read of readings) {
      const product = await read();
      const id = product && (await this.wikidataId(product));
      const pictures = id ? await this.picturesOf(id, lang) : [];
      if (pictures.length) return pictures;
    }
    return [];
  }

  /** The dictionary holds Wikidata IDs and, for hand-picked products, article titles. */
  private async wikidataId(product: string): Promise<string | null> {
    if (/^Q\d+$/.test(product)) return product;
    const [page] = await queryPages(
      'en.wikipedia.org',
      { titles: product, redirects: 1, prop: 'pageprops', ppprop: 'wikibase_item' },
      this.timeoutMs,
    );
    return page?.pageprops?.wikibase_item ?? null;
  }

  private async picturesOf(id: string, lang: string): Promise<string[]> {
    const results = await Promise.allSettled([
      this.wikidataPictures(id),
      this.leadPictures(id, lang),
    ]);
    const found = results.flatMap((result) => (result.status === 'fulfilled' ? result.value : []));
    const failure = results.find((result) => result.status === 'rejected');
    if (!found.length && failure) throw failure.reason;

    const byFile = new Map<string, string>();
    for (const { file, url } of found) {
      const key = file.replace(/^[^:]+:/, '').replaceAll('_', ' ');
      if (!NOT_A_PHOTO.test(key) && !byFile.has(key)) byFile.set(key, url);
    }
    return [...byFile.values()];
  }

  private async wikidataPictures(id: string): Promise<Picture[]> {
    const files = (await this.wikidata.pictureFiles(id)).slice(0, MAX_WIKIDATA_PICTURES);
    if (!files.length) return [];
    const pages = await queryPages(
      'commons.wikimedia.org',
      {
        titles: files.map((file) => `File:${file}`).join('|'),
        prop: 'imageinfo',
        iiprop: 'url',
        iiurlwidth: WIDTH,
      },
      this.timeoutMs,
    );
    // The answer isn't in the order that was asked for.
    const urls = new Map(pages.map((page) => [page.title, page.imageinfo?.[0]?.thumburl]));
    return files.flatMap((file) => {
      const url = urls.get(`File:${file}`);
      return url ? [{ file, url }] : [];
    });
  }

  /** The picture at the top of the product's article, on several Wikipedias. */
  private async leadPictures(id: string, lang: string): Promise<Picture[]> {
    const languages = [...new Set([lang, ...WIKIPEDIAS])];
    const articles = await this.wikidata.articles(id, languages);
    const pictures = await Promise.allSettled(
      articles.map(async (article): Promise<Picture[]> => {
        const [page] = await queryPages(
          `${article.lang}.wikipedia.org`,
          {
            titles: article.title,
            prop: 'pageimages',
            piprop: 'thumbnail|name',
            pithumbsize: WIDTH,
            pilicense: 'free',
          },
          this.timeoutMs,
        );
        const url = page?.thumbnail?.source;
        return url && page.pageimage ? [{ file: page.pageimage, url }] : [];
      }),
    );
    return pictures.flatMap((result) => (result.status === 'fulfilled' ? result.value : []));
  }
}
