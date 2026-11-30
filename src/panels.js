/** Panels overlay the fixed canvas. Toggling them never changes camera or grid layout. */
export class FloatingPanels {
  constructor() {
    for (const id of ['editor', 'inspector', 'mission', 'optimization']) {
      document.querySelector(`#toggle-${id}`).addEventListener('click', () => this.toggle(id));
      document.querySelector(`[data-close-panel="${id}"]`).addEventListener('click', () => this.close(id));
    }
  }
  toggle(id) { if (document.querySelector(`#${id}-panel`).hidden) this.open(id); else this.setOpen(id, false); }
  open(id) { if (this.onWorkMode && id !== 'editor') { this.onWorkMode(({ mission: 'mission', inspector: 'simulation', optimization: 'optimization' })[id]); return; } this.setOpen(id, true); }
  close(id) { this.setOpen(id, false); document.querySelector(`#toggle-${id}`).focus({ preventScroll: true }); }
  setOpen(id, open) {
    if (open) {
      for (const other of ['editor', 'inspector', 'mission', 'optimization']) if (other !== id && (window.innerWidth <= 700 || ['editor', 'mission', 'optimization'].includes(id) && ['editor', 'mission', 'optimization'].includes(other))) {
        document.querySelector(`#${other}-panel`).hidden = true;
        document.querySelector(`#toggle-${other}`).setAttribute('aria-expanded', 'false');
      }
    }
    document.querySelector(`#${id}-panel`).hidden = !open;
    document.querySelector(`#toggle-${id}`).setAttribute('aria-expanded', String(open));
  }
}
