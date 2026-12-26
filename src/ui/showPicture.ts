// Full-size view of an item picture; a tap anywhere closes it
export function showPicture(src: string, name: string, closeLabel: string): void {
  const dialog = document.createElement('dialog');
  dialog.className = 'viewer';
  const img = document.createElement('img');
  img.src = src;
  img.alt = name;
  const caption = document.createElement('p');
  caption.textContent = name;
  const close = document.createElement('button');
  close.type = 'button';
  close.textContent = '✕';
  close.setAttribute('aria-label', closeLabel);
  dialog.append(img, caption, close);
  dialog.onclick = () => dialog.close();
  dialog.onclose = () => dialog.remove();
  document.body.append(dialog);
  dialog.showModal();
}
