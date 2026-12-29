import { App } from './app/App';
import { keepOfflineCopy } from './offline/keepOfflineCopy';
import { closeOnOutsideTap } from './ui/closeOnOutsideTap';
import { byId } from './ui/dom';
import { trackKeyboard } from './ui/keyboardInset';
import { lockBackground } from './ui/lockBackground';
import { pullToRefresh } from './ui/pullToRefresh';

/** From package.json; Vite fills it in. */
declare const __APP_VERSION__: string;
byId('version').textContent = `v${__APP_VERSION__}`;

// iOS Safari ignores user-scalable=no, so cancel its pinch gesture too
if (navigator.maxTouchPoints > 0) {
  document.addEventListener('gesturestart', (event) => event.preventDefault());
}

trackKeyboard();
lockBackground();
document.querySelectorAll('dialog').forEach(closeOnOutsideTap);
pullToRefresh(byId('refresh'), () => location.reload());
void new App().start();
keepOfflineCopy();
