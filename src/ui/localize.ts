import { t } from '../i18n';
import { toggleHidden } from './dom';

/** Fills every `data-i18n*` element and sets up the share / home button. */
export function localize(lang: string, sharedPage: boolean): void {
  document.documentElement.lang = lang;
  document.title = t(lang, 'title');
  // The menu behind the icon on the home screen comes from the manifest.
  const manifest = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
  if (manifest && import.meta.env.PROD) {
    manifest.href = new URL(`manifest.${lang}.webmanifest`, manifest.href).href;
  }
  const each = (attribute: string, apply: (element: HTMLElement, key: string) => void) => {
    for (const element of document.querySelectorAll<HTMLElement>(`[${attribute}]`)) {
      apply(element, element.getAttribute(attribute) ?? '');
    }
  };
  each('data-i18n', (element, key) => {
    element.textContent = t(lang, key);
  });
  each('data-i18n-placeholder', (element, key) => {
    (element as HTMLInputElement).placeholder = t(lang, key);
  });
  each('data-i18n-aria', (element, key) => {
    element.setAttribute('aria-label', t(lang, key));
  });
  each('data-i18n-alt', (element, key) => {
    (element as HTMLImageElement).alt = t(lang, key);
  });
  document
    .getElementById('share')
    ?.setAttribute('aria-label', t(lang, sharedPage ? 'home' : 'share'));
  toggleHidden('shareIcon', sharedPage);
  toggleHidden('homeIcon', !sharedPage);
}
