// Starts everything: the 3D renderer, the menus, and the game loop.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { THEMES, getTheme } from './themes/index.js';
import { Input, MenuNav } from './input.js';
import { Hud } from './hud.js';
import { Sound } from './effects.js';
import { Game } from './game.js';
import { HostNet, ClientNet } from './net.js';
import { WEAPON } from './config.js';
import { TouchControls, isTouchDevice } from './touch.js';

const $ = (id) => document.getElementById(id);
const isXbox = /Xbox/i.test(navigator.userAgent);

// ---------------------------------------------------------------- settings
const DEFAULTS = { mouseSens: 1, stickSens: 1, invertY: false, quality: isXbox ? 'low' : 'high', volume: 0.6, name: '', theme: 'neon' };
const settings = { ...DEFAULTS, ...JSON.parse(localStorage.getItem('neonafterlife.settings') || '{}') };
const save = () => localStorage.setItem('neonafterlife.settings', JSON.stringify(settings));

// ---------------------------------------------------------------- renderer
const renderer = new THREE.WebGLRenderer({ antialias: settings.quality === 'high', powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
$('game').appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(WEAPON.normalFov, innerWidth / innerHeight, 0.05, 300);
scene.add(camera); // so the held gun (attached to the camera) is drawn

let composer = null, bloom = null;
function setupQuality() {
  const high = settings.quality === 'high';
  renderer.setPixelRatio(high ? Math.min(devicePixelRatio, 2) : 1);
  renderer.setSize(innerWidth, innerHeight);
  if (high) {
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.8, 0.5, 0.2);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
    composer.setSize(innerWidth, innerHeight);
  } else {
    composer = null; bloom = null;
  }
}
setupQuality();

function applyThemeBloom(theme) {
  if (!bloom || !theme?.bloom) return;
  bloom.strength = theme.bloom.strength;
  bloom.radius = theme.bloom.radius;
  bloom.threshold = theme.bloom.threshold;
}

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  composer?.setSize(innerWidth, innerHeight);
});

// ---------------------------------------------------------------- systems
const input = new Input(renderer.domElement, settings);
const nav = new MenuNav(input);
const touch = isTouchDevice() ? new TouchControls(settings) : null;
input.touch = touch;
if (touch) document.body.classList.add('touch');
const hud = new Hud();
const sound = new Sound();
sound.volume = settings.volume;
const game = new Game({ scene, camera, input, hud, sound, settings });

// A slowly spinning view of the map behind the menu
let menuTheme = getTheme(settings.theme);
let previewWorld = null;
async function showPreview(theme) {
  const { World } = await import('./world.js');
  previewWorld?.dispose();
  previewWorld = new World(scene, theme);
  applyThemeBloom(theme);
  $('scanlines').classList.toggle('hidden', !theme.scanlines);
}

// ---------------------------------------------------------------- menus
let state = 'menu'; // 'menu' | 'playing' | 'paused' | 'settings'
let settingsReturn = 'menu';

function showPanel(id) {
  for (const p of ['menu', 'settings', 'pause']) $(p).classList.toggle('hidden', p !== id);
  const panel = id && $(id);
  // Pre-select the first button for controllers (not on phones, where it would pop up the keyboard)
  if (panel && !touch) setTimeout(() => nav.focusables(panel)[0]?.focus(), 0);
}

function status(text) { $('menu-status').textContent = text; }

// Map picker built from the theme list
function buildMapChoices() {
  const box = $('maps');
  box.innerHTML = '';
  for (const t of THEMES) {
    const b = document.createElement('button');
    b.className = 'choice' + (t.id === menuTheme.id ? ' selected' : '');
    b.innerHTML = `<b>${t.name}</b>${t.description}`;
    b.style.borderLeft = `6px solid ${t.playerColors[0]}`;
    b.onclick = () => {
      menuTheme = t; settings.theme = t.id; save();
      buildMapChoices();
      showPreview(t);
      b.focus();
    };
    box.appendChild(b);
  }
}

$('name').value = settings.name;
$('name').addEventListener('input', () => { settings.name = $('name').value.trim(); save(); });
const params = new URLSearchParams(location.search);
if (params.get('join')) $('joincode').value = params.get('join').toUpperCase();
$('joincode').addEventListener('input', (e) => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, ''); });

function playerName() { return $('name').value.trim().slice(0, 12) || ''; }

function enterGame() {
  previewWorld?.dispose();
  previewWorld = null;
  applyThemeBloom(game.theme);
  state = 'playing';
  showPanel(null);
  input.enabled = true;
  input.reset();
  touch?.show(true);
  if (!input.usingPad && !touch) input.lockPointer();
  hud.setHint(input.usingPad || touch ? '' : 'Click to aim with the mouse');
  setTimeout(() => hud.setHint(''), 5000);
}

function leaveGame(message = '') {
  game.stop();
  touch?.show(false);
  input.enabled = false;
  input.unlockPointer();
  state = 'menu';
  showPanel('menu');
  status(message);
  showPreview(menuTheme);
}

$('btn-practice').onclick = () => {
  sound.ensure();
  game.start({ mode: 'offline', theme: menuTheme, name: playerName(), bots: true });
  hud.setRoom('Practice (offline)');
  enterGame();
};

$('btn-host').onclick = async () => {
  sound.ensure();
  status('Opening an online room...');
  const net = new HostNet({
    onJoin: (c) => game.onPeerJoin(c),
    onMessage: (c, m) => game.onPeerMessage(c, m),
    onLeave: (c) => game.onPeerLeave(c),
  });
  try {
    const code = await net.start();
    game.start({ mode: 'host', theme: menuTheme, name: playerName(), bots: $('bots').checked, net });
    hud.setRoom(`Room code: ${code}  ·  friends pick "Join" and type it`);
    $('pause-code').textContent = `Room code: ${code}`;
    enterGame();
  } catch (err) {
    status(err.message + ' Try again, or play Practice.');
  }
};

$('btn-join').onclick = async () => {
  sound.ensure();
  const code = $('joincode').value.trim().toUpperCase();
  if (code.length !== 4) { status('Type the 4-letter room code first.'); $('joincode').focus(); return; }
  status(`Joining room ${code}...`);
  let started = false;
  const net = new ClientNet({
    onMessage: (msg) => {
      if (!started) {
        if (msg.t === 'welcome') {
          started = true;
          game.start({ mode: 'client', theme: getTheme(msg.theme), name: playerName(), slot: msg.s, net });
          hud.setRoom(`Room ${code}`);
          $('pause-code').textContent = `Room code: ${code}`;
          enterGame();
        } else if (msg.t === 'full') {
          status('That room is full (4 players).');
          net.close();
        }
        return;
      }
      game.onHostMessage(msg);
    },
    onClose: () => { if (started && game.running) leaveGame('The host left the game.'); },
  });
  try {
    await net.connect(code);
    net.send({ t: 'hello', n: playerName() });
  } catch (err) {
    status(err.message);
  }
};

// Settings screen
function openSettings(from) {
  settingsReturn = from;
  state = 'settings';
  $('set-mouse').value = settings.mouseSens;
  $('set-stick').value = settings.stickSens;
  $('set-invert').checked = settings.invertY;
  $('set-quality').value = settings.quality;
  $('set-volume').value = settings.volume;
  showPanel('settings');
}
function closeSettings() {
  if (settingsReturn === 'pause') { state = 'paused'; showPanel('pause'); }
  else { state = 'menu'; showPanel('menu'); }
}
$('btn-settings').onclick = () => openSettings('menu');
$('btn-pause-settings').onclick = () => openSettings('pause');
$('btn-settings-back').onclick = closeSettings;
$('set-mouse').oninput = (e) => { settings.mouseSens = +e.target.value; save(); };
$('set-stick').oninput = (e) => { settings.stickSens = +e.target.value; save(); };
$('set-invert').onchange = (e) => { settings.invertY = e.target.checked; save(); };
$('set-volume').oninput = (e) => { settings.volume = +e.target.value; sound.volume = settings.volume; save(); };
$('set-quality').onchange = (e) => {
  settings.quality = e.target.value; save();
  setupQuality();
  applyThemeBloom(game.running ? game.theme : menuTheme);
};

// Pause menu
function pause() {
  if (state !== 'playing') return;
  state = 'paused';
  touch?.show(false);
  input.unlockPointer();
  showPanel('pause');
}
function resume() {
  state = 'playing';
  input.reset();
  showPanel(null);
  touch?.show(true);
  if (!input.usingPad && !touch) input.lockPointer();
}
$('btn-resume').onclick = resume;
$('btn-leave').onclick = () => leaveGame('');

// Pressing Esc in the browser releases the mouse; treat that as pause.
document.addEventListener('pointerlockchange', () => {
  if (!document.pointerLockElement && state === 'playing' && !input.usingPad) pause();
});

nav.onBack = () => {
  if (state === 'settings') closeSettings();
  else if (state === 'paused') resume();
};

// ---------------------------------------------------------------- loop
const ZERO = { moveX: 0, moveY: 0, lookX: 0, lookY: 0 };
let last = performance.now();
let spin = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  if (state === 'menu' || (!game.running && state === 'settings')) {
    // Orbit camera around the map preview
    spin += dt * 0.08;
    camera.position.set(Math.sin(spin) * 30, 14, Math.cos(spin) * 30);
    camera.lookAt(0, 1, 0);
  }

  if (game.running) {
    let inp = ZERO;
    if (state === 'playing') {
      inp = input.read(dt);
      if (inp.pause) { pause(); inp = ZERO; }
    }
    game.update(dt, inp);
  }

  if (state !== 'playing') nav.update($(state === 'paused' ? 'pause' : state), now);

  if (composer) composer.render();
  else renderer.render(scene, camera);
}

buildMapChoices();
showPreview(menuTheme);
showPanel('menu');
requestAnimationFrame(frame);

// Handy for testing in the browser console
window.__game = game;
