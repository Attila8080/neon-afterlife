// On-screen controls for phones and tablets.
// Left side: drag anywhere to move (a joystick appears under your thumb).
// Right side: drag to aim. Buttons: fire, jump, reload, zoom, pause.

export const isTouchDevice = () =>
  'ontouchstart' in window || navigator.maxTouchPoints > 0 || matchMedia('(pointer: coarse)').matches;

export class TouchControls {
  constructor(settings) {
    this.settings = settings;
    this.root = document.getElementById('touch');
    this.move = { id: null, ox: 0, oy: 0, x: 0, y: 0 };
    this.look = { id: null, lx: 0, ly: 0, dx: 0, dy: 0 };
    this.held = { fire: false };
    this.taps = { jump: false, reload: false, pause: false };
    this.aimToggle = false;
    this.used = false;
    this.build();
  }

  build() {
    const r = this.root;
    r.innerHTML = `
      <div class="t-zone t-left"></div>
      <div class="t-zone t-right"></div>
      <div class="t-stick hidden"><div class="t-knob"></div></div>
      <button class="t-btn t-fire" data-hold="fire">FIRE</button>
      <button class="t-btn t-jump" data-tap="jump">JUMP</button>
      <button class="t-btn t-reload" data-tap="reload">R</button>
      <button class="t-btn t-aim" data-toggle="aim">ZOOM</button>
      <button class="t-btn t-pause" data-tap="pause">II</button>`;
    this.stick = r.querySelector('.t-stick');
    this.knob = r.querySelector('.t-knob');

    const left = r.querySelector('.t-left');
    left.addEventListener('pointerdown', (e) => {
      if (this.move.id !== null) return;
      e.preventDefault();
      this.used = true;
      Object.assign(this.move, { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0 });
      this.stick.style.left = e.clientX + 'px';
      this.stick.style.top = e.clientY + 'px';
      this.stick.classList.remove('hidden');
      this.knob.style.transform = 'translate(-50%, -50%)';
    });

    const right = r.querySelector('.t-right');
    right.addEventListener('pointerdown', (e) => {
      if (this.look.id !== null) return;
      e.preventDefault();
      this.used = true;
      Object.assign(this.look, { id: e.pointerId, lx: e.clientX, ly: e.clientY });
    });

    // Fire button also aims: you can drag on it to steer while shooting
    for (const b of r.querySelectorAll('.t-btn')) {
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.used = true;
        b.classList.add('down');
        if (b.dataset.hold) {
          this.held[b.dataset.hold] = true;
          if (this.look.id === null) Object.assign(this.look, { id: e.pointerId, lx: e.clientX, ly: e.clientY });
        }
        if (b.dataset.tap) this.taps[b.dataset.tap] = true;
        if (b.dataset.toggle) { this.aimToggle = !this.aimToggle; b.classList.toggle('on', this.aimToggle); }
        b.setPointerCapture?.(e.pointerId);
      });
      const up = (e) => {
        b.classList.remove('down');
        if (b.dataset.hold) this.held[b.dataset.hold] = false;
        if (this.look.id === e.pointerId) this.look.id = null;
      };
      b.addEventListener('pointerup', up);
      b.addEventListener('pointercancel', up);
    }

    addEventListener('pointermove', (e) => {
      if (e.pointerId === this.move.id) {
        const max = 55;
        let dx = e.clientX - this.move.ox, dy = e.clientY - this.move.oy;
        const len = Math.hypot(dx, dy);
        if (len > max) { dx = (dx / len) * max; dy = (dy / len) * max; }
        this.move.x = dx / max; this.move.y = dy / max;
        this.knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
      } else if (e.pointerId === this.look.id) {
        this.look.dx += e.clientX - this.look.lx;
        this.look.dy += e.clientY - this.look.ly;
        this.look.lx = e.clientX; this.look.ly = e.clientY;
      }
    }, { passive: true });

    const end = (e) => {
      if (e.pointerId === this.move.id) {
        this.move.id = null; this.move.x = this.move.y = 0;
        this.stick.classList.add('hidden');
      }
      if (e.pointerId === this.look.id) this.look.id = null;
    };
    addEventListener('pointerup', end);
    addEventListener('pointercancel', end);
  }

  show(on) {
    this.root.classList.toggle('hidden', !on);
    if (!on) this.reset();
  }

  reset() {
    this.move.id = this.look.id = null;
    this.move.x = this.move.y = this.look.dx = this.look.dy = 0;
    this.held.fire = false;
    for (const k in this.taps) this.taps[k] = false;
    this.stick.classList.add('hidden');
    for (const b of this.root.querySelectorAll('.t-btn')) b.classList.remove('down');
  }

  // Adds touch input on top of keyboard/controller input for this frame.
  apply(out) {
    out.moveX += this.move.x;
    out.moveY -= this.move.y;
    const scale = 0.005 * this.settings.stickSens * (this.aimToggle ? 0.5 : 1);
    out.lookX += this.look.dx * scale;
    out.lookY += this.look.dy * scale;
    this.look.dx = this.look.dy = 0;
    out.fire ||= this.held.fire;
    out.aim ||= this.aimToggle;
    out.jump ||= this.taps.jump;
    out.reload ||= this.taps.reload;
    out.pause ||= this.taps.pause;
    out.sprint ||= Math.hypot(this.move.x, this.move.y) > 0.95 && this.move.y < -0.7; // push stick all the way up to sprint
    for (const k in this.taps) this.taps[k] = false;
  }
}
