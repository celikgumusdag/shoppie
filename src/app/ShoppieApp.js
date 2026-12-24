import { IndexedDbStorage } from '../data/IndexedDbStorage.js';
import { ItemRepository } from '../data/ItemRepository.js';
import { ImageProcessor } from '../media/ImageProcessor.js';
import { PictureSuggestService } from '../media/PictureSuggestService.js';
import { GestureController } from '../ui/GestureController.js';
import { ListRenderer } from '../ui/ListRenderer.js';
import { t } from '../languages/index.js';
import { SharedListLink } from '../share/SharedListLink.js';
import { createShareUrl, readShortLink } from '../share/ShortLinkStore.js';
import { SharedListProgress } from '../share/SharedListProgress.js';

const $ = id => document.getElementById(id);

export class ShoppieApp {
  constructor() {
    this.storage = new IndexedDbStorage();
    this.images = new ImageProcessor();
    this.pictures = new PictureSuggestService();
    this.sharedListLink = new SharedListLink();
    this.sharedListProgress = new SharedListProgress();
    this.repo = null;
    this.sharedItems = null;

    this.editingId = null;
    this.currentPicture = null;
    this.searchId = 0;
    this.askedSuggestions = false;

    this.gestures = new GestureController({
      onToggle: item => this.toggleItem(item),
      onEdit: item => this.openEditor(item),
      onDelete: item => this.deleteItem(item),
      onOpenEditor: item => this.openEditor(item),
    });

    this.renderer = new ListRenderer(
      {
        list: $('list'),
        count: $('count'),
        empty: $('empty'),
        clear: $('clear'),
        hint: $('hint'),
      },
      this.gestures
    );
  }

  applyLanguage(lang) {
    document.documentElement.lang = lang;
    document.title = t(lang, 'title');
    document.querySelectorAll('[data-i18n]').forEach(el => {
      el.textContent = t(lang, el.dataset.i18n);
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
      el.placeholder = t(lang, el.dataset.i18nPlaceholder);
    });
    document.querySelectorAll('[data-i18n-aria]').forEach(el => {
      el.setAttribute('aria-label', t(lang, el.dataset.i18nAria));
    });
    document.querySelectorAll('[data-i18n-alt]').forEach(el => {
      el.alt = t(lang, el.dataset.i18nAlt);
    });
    const shared = Boolean(this.sharedItems);
    $('share').setAttribute('aria-label', t(lang, shared ? 'home' : 'share'));
    $('shareIcon').toggleAttribute('hidden', shared);
    $('homeIcon').toggleAttribute('hidden', !shared);
  }

  toast(message, ok = false) {
    const el = $('toast');
    el.className = ok ? 'ok' : '';
    el.textContent = message;
    el.hidden = false;
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => {
      el.hidden = true;
    }, 5000);
  }

  confirmDialog(question, label, onConfirm) {
    const dialog = $('ask');
    $('question').textContent = question;
    $('yes').textContent = label;
    dialog.returnValue = '';
    dialog.onclose = () => {
      if (dialog.returnValue === 'yes') onConfirm();
    };
    dialog.showModal();
  }

  resetSuggestions() {
    this.searchId++;
    this.askedSuggestions = false;
    $('suggest').hidden = $('help').hidden = true;
    $('picks').replaceChildren();
    $('save').textContent = t($('lang').value, 'save');
  }

  setPicture(dataUrl) {
    this.resetSuggestions();
    this.currentPicture = dataUrl;
    $('preview').hidden = $('nopic').hidden = !dataUrl;
    if (dataUrl) $('preview').src = dataUrl;
  }

  openEditor(item = null) {
    this.editingId = item ? item.id : null;
    const lang = $('lang').value;
    $('title').textContent = t(lang, item ? 'editItem' : 'addItem');
    $('title').hidden = !item;
    $('form').reset();
    $('name').value = item ? item.name : '';
    $('save').disabled = false;
    this.setPicture(item ? item.picture : null);
    $('editor').showModal();
  }

  async saveItem() {
    const name = $('name').value.trim();
    if (!name) return $('name').focus();
    if (this.editingId === null) await this.repo.add(name, this.currentPicture);
    else await this.repo.update(this.editingId, name, this.currentPicture);
    $('editor').close();
    this.render();
  }

  async toggleItem(item) {
    await this.repo.toggleDone(item.id);
    this.render();
  }

  toggleSharedItem(item) {
    item.done = !item.done;
    try {
      this.sharedListProgress.save(location.href, this.sharedItems);
    } catch {
      item.done = !item.done;
      this.toast(t($('lang').value, 'sharedProgressSaveFailed'));
      return;
    }
    this.render();
  }

  deleteItem(item) {
    const lang = $('lang').value;
    this.confirmDialog(t(lang, 'deleteConfirm', { name: item.name }), t(lang, 'deleteItem'), async () => {
      await this.repo.remove(item.id);
      this.render();
    });
  }

  offerHelp(message) {
    $('status').textContent = message;
    $('help').hidden = false;
    $('web').href = 'https://www.google.com/search?tbm=isch&q=' + encodeURIComponent($('name').value.trim());
  }

  async suggestPictures(name) {
    const lang = $('lang').value;
    this.resetSuggestions();
    this.askedSuggestions = true;
    const id = this.searchId;
    $('suggest').hidden = false;
    $('status').textContent = t(lang, 'searchPictures');
    $('save').textContent = t(lang, 'saveWithoutPicture');

    try {
      const spare = await this.pictures.findPictures(name, $('lang').value);
      if (id !== this.searchId) return;
      if (!spare.length) {
        return this.offerHelp(t(lang, 'noPictures'));
      }

      $('status').textContent = t(lang, 'tapPicture');
      const makeTile = url => {
        const btn = document.createElement('button');
        const img = document.createElement('img');
        btn.type = 'button';
        img.crossOrigin = 'anonymous';
        img.alt = t(lang, 'suggestedPicture');
        img.src = url;
        img.onerror = () => {
          if (id !== this.searchId) return;
          if (spare.length) return btn.replaceWith(makeTile(spare.shift()));
          btn.remove();
          if (!$('picks').children.length) {
            this.offerHelp(t(lang, 'picturesCouldNotLoad'));
          }
        };
        btn.onclick = () => {
          if (!img.complete || !img.naturalWidth) return;
          this.setPicture(this.images.shrinkImageElement(img));
          this.saveItem();
        };
        btn.append(img);
        return btn;
      };

      $('picks').replaceChildren(...spare.splice(0, 3).map(makeTile));
    } catch {
      if (id === this.searchId) {
        this.offerHelp(
          navigator.onLine
            ? t($('lang').value, 'servicesUnavailable')
            : t($('lang').value, 'offline')
        );
      }
    }
  }

  bindEvents() {
    $('photo').onchange = async () => {
      const file = $('photo').files[0];
      if (!file) return;
      this.resetSuggestions();
      $('save').disabled = true;
      try {
        const dataUrl = await this.images.loadFileAsDataUrl(file);
        this.setPicture(dataUrl);
      } catch {
        this.toast(t($('lang').value, 'badPicture'));
      } finally {
        $('save').disabled = false;
      }
    };

    $('form').onsubmit = e => {
      e.preventDefault();
      const name = $('name').value.trim();
      if (!name) return $('name').focus();
      if (!this.currentPicture && !this.askedSuggestions) return this.suggestPictures(name);
      this.saveItem();
    };

    $('name').oninput = () => this.resetSuggestions();
    $('retry').onclick = () => {
      const name = $('name').value.trim();
      if (name) this.suggestPictures(name);
    };
    $('editor').onclose = () => this.resetSuggestions();

    $('share').onclick = async () => {
      if (this.sharedItems) {
        const homeUrl = new URL(location.href);
        homeUrl.search = '';
        homeUrl.hash = '';
        location.assign(homeUrl.href);
        return;
      }

      const lang = $('lang').value;
      const items = this.sharedItems
        ? this.sharedItems.filter(item => !item.done)
        : this.repo.listUnboughtItems();
      if (!items.length) return this.toast(t(lang, 'shareEmpty'));
      if (['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) {
        return this.toast(t(lang, 'shareRequiresHostedSite'));
      }

      const key = JSON.stringify(items);
      let url = this.pendingShare?.key === key ? this.pendingShare.url : null;
      this.pendingShare = null;
      if (!url) try {
        const sharedItems = [];
        for (const item of items) {
          const picture = item.picture
            ? await this.images.shrinkDataUrl(item.picture, {
                maxDimension: items.length <= 12 ? 480 : items.length <= 35 ? 280 : 160,
                quality: 0.7,
                mimeType: 'image/webp'
              })
            : null;
          sharedItems.push({ name: item.name, picture });
        }
        const result = await createShareUrl(sharedItems, this.sharedListLink);
        url = result.url;
        if (result.withoutPictures) this.toast(t(lang, 'shareNoPictures'));
      } catch (err) {
        if (err instanceof RangeError) return this.toast(t(lang, 'shareTooLarge'));
        if (err instanceof Error && err.message === 'UNREADABLE_IMAGE') {
          return this.toast(t(lang, 'sharePicturesFailed'));
        }
        throw err;
      }

      try {
        if (navigator.share) await navigator.share({ title: t(lang, 'title'), url });
        else {
          await navigator.clipboard.writeText(url);
          this.toast(t(lang, 'copyMessage'), true);
        }
      } catch (err) {
        // iPhone can refuse to open the share menu after the upload: the next tap uses the ready link
        if (err.name === 'NotAllowedError') {
          this.pendingShare = { key, url };
          this.toast(t(lang, 'shareReady'), true);
        } else if (err.name !== 'AbortError') this.toast(t(lang, 'shareFailed'));
      }
    };

    const flagMarkup = {
      en: '<svg viewBox="0 0 60 30" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="60" height="30" fill="#012169"/><path d="M0 0l60 30M60 0L0 30" stroke="#fff" stroke-width="6"/><path d="M0 0l60 30M60 0L0 30" stroke="#c8102e" stroke-width="2"/><path d="M30 0v30M0 15h60" stroke="#fff" stroke-width="10"/><path d="M30 0v30M0 15h60" stroke="#c8102e" stroke-width="6"/></svg>',
      nl: '<svg viewBox="0 0 60 30" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="60" height="10" fill="#ae1c28"/><rect y="10" width="60" height="10" fill="#fff"/><rect y="20" width="60" height="10" fill="#21468b"/></svg>',
      tr: '<svg viewBox="0 0 60 40" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="60" height="40" fill="#e30a17"/><circle cx="25" cy="20" r="11" fill="#fff"/><circle cx="29" cy="20" r="9" fill="#e30a17"/><path d="M38 20l2.2 1.6 2.6-.85-1.6 2.25 1.55 2.25-2.55-.85-2.2 1.6.85-2.55-2.25-1.6 2.55-.85z" fill="#fff"/></svg>'
    };

    const showFlag = () => {
      $('flag').innerHTML = flagMarkup[$('lang').value] || flagMarkup.en;
    };
    try {
      $('lang').value = localStorage.getItem('shoppie-lang') || 'en';
    } catch {}
    if (!$('lang').value) $('lang').value = 'en';
    showFlag();
    this.applyLanguage($('lang').value);

    const closeLanguageMenu = () => {
      $('langMenu').hidden = true;
      $('langToggle').setAttribute('aria-expanded', 'false');
    };

    $('langToggle').onclick = () => {
      const open = $('langMenu').hidden;
      $('langMenu').hidden = !open;
      $('langToggle').setAttribute('aria-expanded', String(open));
      if (open) $('langMenu').querySelector(`[data-lang="${$('lang').value}"]`)?.focus();
    };

    $('langMenu').querySelectorAll('[data-lang]').forEach(button => {
      button.onclick = () => {
        $('lang').value = button.dataset.lang;
        showFlag();
        this.applyLanguage($('lang').value);
        this.resetSuggestions();
        this.render();
        try {
          localStorage.setItem('shoppie-lang', $('lang').value);
        } catch {}
        closeLanguageMenu();
        $('langToggle').focus();
      };
    });

    document.addEventListener('click', event => {
      if (!$('langbox').contains(event.target)) closeLanguageMenu();
    });

    document.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        closeLanguageMenu();
        $('langToggle').focus();
      }
    });

    $('lang').onchange = () => {
      showFlag();
      this.applyLanguage($('lang').value);
      this.resetSuggestions();
      this.render();
      try {
        localStorage.setItem('shoppie-lang', $('lang').value);
      } catch {}
    };

    $('add').onclick = () => this.openEditor();
    $('cancel').onclick = () => $('editor').close();
    $('nopic').onclick = () => {
      $('photo').value = '';
      this.setPicture(null);
    };
    $('clear').onclick = () => {
      const lang = $('lang').value;
      this.confirmDialog(t(lang, 'confirmClear'), t(lang, 'emptyList'), async () => {
        await this.repo.clearAll();
        this.render();
      });
    };
  }

  render() {
    if (this.sharedItems) {
      this.renderer.render(this.sharedItems, {
        onSharedToggle: item => this.toggleSharedItem(item)
      });
      return;
    }
    this.renderer.render(this.repo.listAll());
  }

  async init() {
    this.bindEvents();
    let sharedSnapshot;
    try {
      sharedSnapshot = (await readShortLink()) ?? this.sharedListLink.read();
    } catch (err) {
      if (!(err instanceof TypeError || err instanceof RangeError)) throw err;
      const lang = $('lang').value;
      $('count').textContent = t(lang, err instanceof RangeError ? 'shareTooLarge' : 'invalidSharedList');
      $('list').replaceChildren();
      $('empty').hidden = $('clear').hidden = $('hint').hidden = true;
      $('add').hidden = $('share').hidden = $('langbox').hidden = true;
      return;
    }

    if (sharedSnapshot) {
      try {
        this.sharedItems = this.sharedListProgress
          .load(location.href, sharedSnapshot.map(item => item.name))
          .map((item, index) => ({ ...item, picture: sharedSnapshot[index].picture }));
      } catch {
        this.sharedItems = sharedSnapshot.map(({ name, picture }) => ({ name, done: false, picture }));
        this.toast(t($('lang').value, 'sharedProgressLoadFailed'));
      }
      this.applyLanguage($('lang').value);
      $('sharedNote').hidden = false;
      $('add').hidden = true;
      $('share').disabled = false;
      this.render();
      return;
    }

    try {
      const cdn = 'https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.10.3/';
      const SQL = await window.initSqlJs({ locateFile: f => cdn + f });
      const saved = await this.storage.loadBytes();
      const db = new SQL.Database(saved);
      this.repo = new ItemRepository(db, this.storage, () =>
        this.toast(t($('lang').value, 'saveFailed'))
      );
      this.repo.initSchema();
      navigator.storage?.persist?.();
      $('add').disabled = $('share').disabled = false;
      this.render();
    } catch {
      $('count').textContent = t($('lang').value, 'openFailed');
    }
  }
}
