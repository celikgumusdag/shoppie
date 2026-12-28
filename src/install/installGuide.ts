import { t } from '../i18n';
import { byId } from '../ui/dom';
import type { Messages } from '../ui/Messages';
import type { SafariLayout } from './iphone';

/**
 * Shows where to tap, for browsers that don't let a page open that window itself.
 * `added` is for those that can't tell afterwards whether it worked.
 */
export function installGuide(
  safari: SafariLayout | null,
  messages: Messages,
  added: (() => void) | null,
): void {
  const dialog = byId<HTMLDialogElement>('installGuide');
  // Safari's own menus are in the language of the phone, whatever Shoppie is set to.
  const phone = navigator.language.slice(0, 2);
  const share = t(phone, 'iosShare');
  const vars = { share, add: t(phone, 'iosAddToHome'), confirm: t(phone, 'iosAdd') };
  const [first, second, third] = safari
    ? ([safari.menu ? 'guideMenu' : 'guideShare', 'guideAdd', 'guideConfirm'] as const)
    : (['androidMenu', 'androidAdd', 'androidConfirm'] as const);

  byId('guideShare').textContent = messages.text(first, vars);
  byId('guideAdd').textContent = messages.text(second, vars);
  byId('guideConfirm').textContent = messages.text(third, vars);
  byId('guideButton').textContent = safari ? vars.confirm : '✓';
  byId('guideOther').textContent = messages.text('guideOther', vars);
  byId('guideOther').hidden = !safari?.menu;
  dialog.dataset.menu = safari ? (safari.menu ?? 'none') : 'android';
  dialog.dataset.corner = safari?.corner ?? 'none';
  byId('guideClose').onclick = () => dialog.close();
  byId('guideAdded').hidden = !added;
  byId('guideAdded').onclick = () => {
    dialog.close();
    added?.();
  };
  dialog.showModal();
}
