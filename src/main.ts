import { App } from './app/App';
import { keepOfflineCopy } from './offline/keepOfflineCopy';
import { trackKeyboard } from './ui/keyboardInset';
import { lockBackground } from './ui/lockBackground';

// iOS Safari ignores user-scalable=no, so cancel its pinch gesture too
if (navigator.maxTouchPoints > 0) {
  document.addEventListener('gesturestart', (event) => event.preventDefault());
}

trackKeyboard();
lockBackground();
void new App().start();
keepOfflineCopy();
