// Keyboard + mouse input for Nusantara Rush. Arrow keys / WASD drive, Space
// is the handbrake, R restarts, Enter / click starts from the menus.

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.clicked = null; // { x, y } in canvas CSS pixels, consumed by the game
    this.canvas = canvas;
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
    canvas.addEventListener('pointerdown', (e) => {
      const rect = canvas.getBoundingClientRect();
      this.clicked = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    });
  }

  get up() { return this.keys.has('ArrowUp') || this.keys.has('KeyW'); }
  get down() { return this.keys.has('ArrowDown') || this.keys.has('KeyS'); }
  get left() { return this.keys.has('ArrowLeft') || this.keys.has('KeyA'); }
  get right() { return this.keys.has('ArrowRight') || this.keys.has('KeyD'); }
  get handbrake() { return this.keys.has('Space'); }
  get restart() { return this.keys.has('KeyR'); }
  get confirm() { return this.keys.has('Enter') || this.clicked !== null; }

  consumeClick() {
    const c = this.clicked;
    this.clicked = null;
    return c;
  }
}
