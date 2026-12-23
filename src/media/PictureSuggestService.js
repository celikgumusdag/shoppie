export class PictureSuggestService {
  constructor({ timeoutMs = 7000, minResults = 6 } = {}) {
    this.timeoutMs = timeoutMs;
    this.minResults = minResults;
  }

  async #getJSON(url) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const res = await fetch(url, { signal: controller.signal });
      if (!res.ok) throw new Error(String(res.status));
      return await res.json();
    } finally {
      clearTimeout(timer);
    }
  }

  async #wiki(host, params) {
    const query = new URLSearchParams({ action: 'query', format: 'json', origin: '*', ...params });
    const data = await this.#getJSON(`https://${host}/w/api.php?${query}`);
    if (data.error) throw new Error(data.error.code);
    return Object.values(data.query?.pages || {}).sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
  }

  #capitalize(name, lang) {
    return name[0].toLocaleUpperCase(lang) + name.slice(1);
  }

  async #exactWikiThumbnails(name, lang) {
    const pageArgs = { prop: 'pageimages', piprop: 'thumbnail', pithumbsize: 500, pilimit: 'max', pilicense: 'free' };
    const pages = await this.#wiki(`${lang}.wikipedia.org`, {
      titles: this.#capitalize(name, lang),
      redirects: 1,
      ...pageArgs,
    });
    return pages.map(p => p.thumbnail?.source);
  }

  async #translateToEnglish(name, lang) {
    if (lang === 'en') return name;
    try {
      const [page] = await this.#wiki(`${lang}.wikipedia.org`, {
        titles: this.#capitalize(name, lang),
        redirects: 1,
        prop: 'langlinks',
        lllang: 'en',
      });
      return page?.langlinks?.[0]?.['*'] || name;
    } catch {
      return name;
    }
  }

  async findPictures(name, lang = 'en') {
    const english = await this.#translateToEnglish(name, lang);
    const pageArgs = { prop: 'pageimages', piprop: 'thumbnail', pithumbsize: 500, pilimit: 'max', pilicense: 'free' };

    const sources = [
      () => this.#exactWikiThumbnails(name, lang),
      async () => (lang === 'en' ? [] : this.#exactWikiThumbnails(english, 'en')),
      async () =>
        (await this.#wiki(`${lang}.wikipedia.org`, { generator: 'search', gsrsearch: name, gsrlimit: 8, ...pageArgs }))
          .map(p => p.thumbnail?.source),
      async () =>
        (
          await this.#wiki('commons.wikimedia.org', {
            generator: 'search',
            gsrsearch: `${english} filetype:bitmap`,
            gsrnamespace: 6,
            gsrlimit: 6,
            prop: 'imageinfo',
            iiprop: 'url',
            iiurlwidth: 500,
          })
        ).map(p => p.imageinfo?.[0]?.thumburl),
      async () =>
        (
          await this.#getJSON(
            `https://api.openverse.org/v1/images/?page_size=6&q=${encodeURIComponent(english)}`
          )
        ).results.map(r => r.thumbnail),
    ];

    let urls = [];
    let failed = 0;

    for (const source of sources) {
      try {
        const found = (await source()).filter(Boolean);
        urls = [...new Set(urls.concat(found))];
      } catch (err) {
        failed++;
        console.warn(err);
      }
      if (urls.length >= this.minResults) break;
    }

    if (!urls.length && failed) throw new Error('UNREACHABLE');
    return urls;
  }
}
