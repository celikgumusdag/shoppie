import { t } from '../i18n';
import { byId } from '../ui/dom';
import type { Messages } from '../ui/Messages';
import type { SafariLayout } from './iphone';

/** Shows where to tap in Safari, which doesn't let a page open that window itself. */
export function installGuide(layout: SafariLayout, messages: Messages, later: () => void): void {
  const dialog = byId<HTMLDialogElement>('installGuide');
  // Safari's own menus are in the language of the phone, whatever Shoppie is set to.
  const phone = navigator.language.slice(0, 2);
  const share = t(phone, 'iosShare');
  const vars = { share, add: t(phone, 'iosAddToHome'), confirm: t(phone, 'iosAdd') };

  byId('guideShare').textContent = messages.text(layout.menu ? 'guideMenu' : 'guideShare', vars);
  byId('guideAdd').textContent = messages.text('guideAdd', vars);
  byId('guideConfirm').textContent = messages.text('guideConfirm', vars);
  byId('guideButton').textContent = vars.confirm;
  byId('guideOther').textContent = messages.text('guideOther', vars);
  byId('guideOther').hidden = !layout.menu;
  dialog.dataset.menu = layout.menu ?? 'none';
  dialog.dataset.corner = layout.corner ?? 'none';
  byId('guideLater').onclick = () => {
    dialog.close();
    later();
  };
  dialog.showModal();
}
