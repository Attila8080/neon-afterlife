// On-screen info: health, ammo, scores, kill messages.
import { RULES, WEAPON } from './config.js';

const $ = (id) => document.getElementById(id);

export class Hud {
  constructor() {
    this.el = $('hud');
    this.feed = $('killfeed');
    this.center = $('center-msg');
    this.hitTimer = null;
  }

  show(on) { this.el.classList.toggle('hidden', !on); }

  setRoom(text) { $('roomcode').textContent = text; }
  setHint(text) { $('hint').textContent = text; }
  setCenter(text) { this.center.textContent = text; }

  setColor(color) {
    document.documentElement.style.setProperty('--accent2', color);
  }

  health(hp) {
    const pct = Math.max(0, hp) / RULES.maxHealth;
    $('healthfill').style.width = pct * 100 + '%';
    $('healthnum').textContent = Math.max(0, Math.ceil(hp));
  }

  ammo(n, reloading) {
    $('ammonum').textContent = reloading ? '...' : n;
    $('ammo').querySelector('small').textContent = '/ ' + WEAPON.magazine;
  }

  hitmarker(head) {
    const h = $('hitmarker');
    h.className = 'show' + (head ? ' head' : '');
    clearTimeout(this.hitTimer);
    this.hitTimer = setTimeout(() => { h.className = 'fade'; }, 60);
  }

  hurt() {
    const d = $('damage');
    d.style.transition = 'none';
    d.style.opacity = 1;
    requestAnimationFrame(() => { d.style.transition = 'opacity 0.5s'; d.style.opacity = 0; });
  }

  killMessage(html) {
    const div = document.createElement('div');
    div.innerHTML = html;
    this.feed.prepend(div);
    while (this.feed.children.length > 5) this.feed.lastChild.remove();
    setTimeout(() => div.remove(), 5000);
  }

  scores(players, colors, localSlot) {
    const line = $('scoreline');
    line.innerHTML = players.filter(Boolean).map((p) =>
      `<div style="border-color:${colors[p.slot]};color:${colors[p.slot]}">${p.kills}</div>`).join('');

    const rows = players.filter(Boolean).sort((a, b) => b.kills - a.kills).map((p) =>
      `<tr style="${p.slot === localSlot ? 'background:rgba(255,255,255,0.08)' : ''}">
        <td><span class="swatch" style="background:${colors[p.slot]}"></span>${escapeHtml(p.name)}${p.isBot ? ' <small>(bot)</small>' : ''}</td>
        <td>${p.kills}</td><td>${p.deaths}</td></tr>`).join('');
    $('scoreboard').innerHTML = `<h2>First to ${RULES.killsToWin}</h2><table><tr><th>Player</th><th>Kills</th><th>Deaths</th></tr>${rows}</table>`;
  }

  showScoreboard(on) { $('scoreboard').classList.toggle('hidden', !on); }
}

export function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
