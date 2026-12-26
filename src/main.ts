import { App } from './app/App';

// iOS Safari ignores user-scalable=no, so cancel its pinch gesture too
if (navigator.maxTouchPoints > 0) {
  document.addEventListener('gesturestart', (event) => event.preventDefault());
}

void new App().start();
