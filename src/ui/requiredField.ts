import { byId } from './dom';

/**
 * Says below an empty field what is missing, in the language of the app. The
 * browser's own bubble uses the language of the phone, so the forms turn it off.
 */
export function askToFill(input: HTMLInputElement, message: string): void {
  const hint = hintOf(input);
  hint.textContent = message;
  hint.hidden = false;
  input.setAttribute('aria-invalid', 'true');
  input.addEventListener('input', () => clearHint(input), { once: true });
  input.focus();
  // Also on a second try, so that pressing Save never seems to do nothing.
  input.getAnimations().forEach((animation) => {
    animation.cancel();
    animation.play();
  });
}

export function clearHint(input: HTMLInputElement): void {
  hintOf(input).hidden = true;
  input.removeAttribute('aria-invalid');
}

function hintOf(input: HTMLInputElement): HTMLElement {
  return byId(`${input.id}Hint`);
}
