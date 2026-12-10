// Keyboard + mouse + game controller, merged into one set of actions.
// Works with Xbox controllers on PC and in Edge on Xbox consoles.

// On Xbox, Edge normally turns the controller into a mouse cursor.
// This line tells it to give the game the real controller instead.
try {
  if ('gamepadInputEmulation' in navigator) navigator.gamepadInputEmulation = 'gamepad';
} catch (e) { /* not on Xbox */ }

// Standard controller button numbers (Xbox layout)
export const PAD = {
  A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7,
  VIEW: 8, MENU: 9, LS: 10, RS: 11, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15,
};

const DEADZONE = 0.16;

function stick(x, y) {
  const mag = Math.hypot(x, y);
  if (mag < DEADZONE) return [0, 0];
  const scaled = Math.min(1, (mag - DEADZONE) / (1 - DEADZONE));
  return [(x / mag) * scaled, (y / mag) * scaled];
}

export class Input {
  constructor(canvas, settings) {
    this.canvas = canvas;
    this.settings = settings;
    this.keys = new Set();
    this.pressedKeys = new Set(); // keys pressed since last frame
    this.mouseDX = 0;
    this.mouseDY = 0;
    this.mouseDown = false;
    this.rightDown = false;
    this.prevPad = [];
    this.usingPad = false;
    this.enabled = false; // true while playing (not in a menu)

    addEventListener('keydown', (e) => {
      if (this.enabled && ['Tab', 'Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
      if (!e.repeat) this.pressedKeys.add(e.code);
      this.keys.add(e.code);
      this.usingPad = false;
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => { this.keys.clear(); this.mouseDown = false; });

    addEventListener('mousemove', (e) => {
      if (document.pointerLockElement === canvas) {
        this.mouseDX += e.movementX;
        this.mouseDY += e.movementY;
        this.usingPad = false;
      }
    });
    canvas.addEventListener('mousedown', (e) => {
      if (!this.enabled) return;
      if (document.pointerLockElement !== canvas) { this.lockPointer(); return; }
      if (e.button === 0) this.mouseDown = true;
      if (e.button === 2) this.rightDown = true;
    });
    addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouseDown = false;
      if (e.button === 2) this.rightDown = false;
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  // Forget buttons pressed while a menu was open
  reset() {
    this.pressedKeys.clear();
    this.mouseDX = this.mouseDY = 0;
    this.mouseDown = false;
    const pad = this.getPad();
    this.prevPad = pad ? pad.buttons.map((b) => b.pressed || b.value > 0.4) : [];
  }

  lockPointer() {
    try {
      const p = this.canvas.requestPointerLock?.();
      if (p && p.catch) p.catch(() => {});
    } catch (e) { /* not supported (e.g. console) */ }
  }

  unlockPointer() {
    if (document.pointerLockElement) document.exitPointerLock();
  }

  getPad() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const p of pads) if (p && p.connected) return p;
    return null;
  }

  // Read everything once per frame. dt = seconds since last frame.
  read(dt) {
    const s = this.settings;
    const k = this.keys;
    const out = {
      moveX: 0, moveY: 0, lookX: 0, lookY: 0,
      fire: false, aim: false, jump: false, reload: false, sprint: false,
      scores: false, pause: false,
    };

    // Keyboard + mouse
    out.moveX = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
    out.moveY = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0);
    const mouseScale = 0.0022 * s.mouseSens;
    out.lookX = this.mouseDX * mouseScale;
    out.lookY = this.mouseDY * mouseScale;
    this.mouseDX = this.mouseDY = 0;
    out.fire = this.mouseDown;
    out.aim = this.rightDown;
    out.jump = this.pressedKeys.has('Space');
    out.reload = this.pressedKeys.has('KeyR');
    out.sprint = k.has('ShiftLeft') || k.has('ShiftRight');
    out.scores = k.has('Tab');
    out.pause = this.pressedKeys.has('Escape') || this.pressedKeys.has('KeyP');
    this.pressedKeys.clear();

    // Controller
    const pad = this.getPad();
    if (pad) {
      const btn = (i) => !!pad.buttons[i] && (pad.buttons[i].pressed || pad.buttons[i].value > 0.4);
      const tapped = (i) => btn(i) && !this.prevPad[i];
      const [lx, ly] = stick(pad.axes[0] || 0, pad.axes[1] || 0);
      const [rx, ry] = stick(pad.axes[2] || 0, pad.axes[3] || 0);

      if (lx || ly || rx || ry || pad.buttons.some((b) => b.pressed)) this.usingPad = true;

      out.moveX += lx;
      out.moveY -= ly;
      // Curved response: small stick moves = fine aim, full tilt = fast turn
      const aiming = btn(PAD.LT);
      const turn = 3.4 * s.stickSens * (aiming ? 0.45 : 1) * dt;
      const curve = (v) => Math.sign(v) * Math.pow(Math.abs(v), 1.8);
      out.lookX += curve(rx) * turn;
      out.lookY += curve(ry) * turn * 0.75;

      out.fire ||= btn(PAD.RT) || btn(PAD.RB);
      out.aim ||= aiming;
      out.jump ||= tapped(PAD.A);
      out.reload ||= tapped(PAD.X);
      out.sprint ||= btn(PAD.LS) || btn(PAD.LB);
      out.scores ||= btn(PAD.VIEW);
      out.pause ||= tapped(PAD.MENU);

      this.prevPad = pad.buttons.map((b) => b.pressed || b.value > 0.4);
    }

    if (this.touch) this.touch.apply(out);

    if (s.invertY) out.lookY = -out.lookY;
    const len = Math.hypot(out.moveX, out.moveY);
    if (len > 1) { out.moveX /= len; out.moveY /= len; }
    return out;
  }
}

// Lets the controller drive the menus: D-pad / stick to move, A to press,
// B to go back, left/right to change sliders.
export class MenuNav {
  constructor(input) {
    this.input = input;
    this.prev = [];
    this.repeatAt = 0;
    this.onBack = null;
  }

  focusables(panel) {
    return [...panel.querySelectorAll('button, input, select')].filter((el) => el.offsetParent !== null && !el.disabled);
  }

  update(panel, now) {
    const pad = this.input.getPad();
    if (!pad || !panel) return;
    const btn = (i) => !!pad.buttons[i] && pad.buttons[i].pressed;
    const tapped = (i) => btn(i) && !this.prev[i];
    const ay = pad.axes[1] || 0, ax = pad.axes[0] || 0;
    const up = btn(PAD.UP) || ay < -0.6, down = btn(PAD.DOWN) || ay > 0.6;
    const left = btn(PAD.LEFT) || ax < -0.6, right = btn(PAD.RIGHT) || ax > 0.6;
    const items = this.focusables(panel);
    let i = items.indexOf(document.activeElement);

    const dir = up ? -1 : down ? 1 : 0;
    const side = left ? -1 : right ? 1 : 0;
    const held = dir || side;
    if (held && now >= this.repeatAt) {
      this.repeatAt = now + (this.wasHeld ? 140 : 320);
      const el = document.activeElement;
      if (side && el && el.type === 'range') {
        const step = parseFloat(el.step) || 0.1;
        el.value = Math.min(parseFloat(el.max), Math.max(parseFloat(el.min), parseFloat(el.value) + side * step * 2));
        el.dispatchEvent(new Event('input', { bubbles: true }));
      } else if (dir || side) {
        i = i < 0 ? 0 : (i + (dir || side) + items.length) % items.length;
        items[i]?.focus();
      }
    }
    this.wasHeld = !!held;
    if (!held) this.repeatAt = 0;

    if (tapped(PAD.A)) {
      const el = document.activeElement;
      if (el && items.includes(el)) {
        if (el.tagName === 'INPUT' && el.type === 'text') el.focus(); // shows on-screen keyboard on Xbox
        else el.click();
      } else items[0]?.focus();
    }
    if ((tapped(PAD.B) || tapped(PAD.MENU)) && this.onBack) this.onBack();
    this.prev = pad.buttons.map((b) => b.pressed);
  }
}
