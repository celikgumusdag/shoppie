import { t } from '../languages/index.js';

export class GestureController {
  constructor({ onToggle, onEdit, onDelete, onOpenEditor }) {
    this.onToggle = onToggle;
    this.onEdit = onEdit;
    this.onDelete = onDelete;
    this.onOpenEditor = onOpenEditor;
  }

  attach(li, card, item, handlers = {}) {
    const {
      onToggle = this.onToggle,
      onEdit = this.onEdit,
      onDelete = this.onDelete,
      onOpenEditor = this.onOpenEditor
    } = handlers;
    const canDelete = typeof onDelete === 'function';

    let startX = 0;
    let startY = 0;
    let dx = 0;
    let holdTimer = null;
    let active = false;
    let swiping = false;

    const reset = () => {
      clearTimeout(holdTimer);
      active = false;
      swiping = false;
      dx = 0;
      card.classList.remove('drag', 'held');
      card.style.transform = '';
    };

    card.onpointerdown = e => {
      if (!e.isPrimary || e.button !== 0) return;
      reset();
      active = true;
      startX = e.clientX;
      startY = e.clientY;

      if (typeof onOpenEditor === 'function') {
        holdTimer = setTimeout(() => {
          reset();
          navigator.vibrate?.(30);
          const editor = document.getElementById('editor');
          editor.style.pointerEvents = 'none';
          const release = () => {
            removeEventListener('pointerup', release);
            removeEventListener('pointercancel', release);
            setTimeout(() => {
              editor.style.pointerEvents = '';
            }, 350);
          };
          addEventListener('pointerup', release);
          addEventListener('pointercancel', release);
          onOpenEditor(item);
        }, 550);
      }

      card.classList.add('held');
    };

    card.onpointermove = e => {
      if (!active) return;
      const mx = e.clientX - startX;
      const my = e.clientY - startY;

      if (!swiping) {
        if (Math.hypot(mx, my) < 10) return;
        clearTimeout(holdTimer);
        card.classList.remove('held');
        if (Math.abs(mx) <= Math.abs(my)) return reset();
        if (mx < 0 && !canDelete) return reset();
        swiping = true;
        card.classList.add('drag');
        card.setPointerCapture(e.pointerId);
      }

      dx = !canDelete && mx < 0 ? 0 : mx;
      if (dx === 0) {
        card.style.transform = '';
        li.classList.remove('undo', 'right', 'left');
        return;
      }
      card.style.transform = `translateX(${dx}px)`;
      li.classList.toggle('undo', Boolean(item.done));
      li.classList.toggle('right', dx > 0);
      li.classList.toggle('left', dx < 0);
      const lang = document.documentElement.lang || 'en';
      li.dataset.label = dx < 0
        ? t(lang, 'deleteLabel')
        : item.done
          ? t(lang, 'notBoughtLabel')
          : t(lang, 'boughtLabel');
    };

    card.onpointerup = () => {
      const moved = swiping ? dx : 0;
      const threshold = Math.min(110, card.offsetWidth * 0.3);
      reset();
      if (moved > threshold && typeof onToggle === 'function') onToggle(item);
      else if (moved < -threshold && canDelete) onDelete(item);
    };

    card.onpointercancel = reset;
    card.oncontextmenu = e => e.preventDefault();

    card.onkeydown = e => {
      if (e.key === 'Enter' && typeof onEdit === 'function') {
        e.preventDefault();
        onEdit(item);
      } else if (e.key === ' ' && typeof onToggle === 'function') {
        e.preventDefault();
        onToggle(item);
      } else if (e.key === 'Delete' && canDelete) {
        e.preventDefault();
        onDelete(item);
      }
    };
  }
}
