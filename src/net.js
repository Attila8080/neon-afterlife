// Online play. Uses PeerJS, which connects browsers directly to each other
// (WebRTC). The player who hosts acts as the "server": they keep score and
// decide who got hit. Others join with a 4-letter room code.
// The free public PeerJS server is only used to introduce players to each
// other; game traffic goes browser to browser.
import { NET } from './config.js';

const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // no I or O (look like 1 and 0)

export function randomCode() {
  let s = '';
  for (let i = 0; i < 4; i++) s += LETTERS[(Math.random() * LETTERS.length) | 0];
  return s;
}

const PEER_OPTIONS = {
  debug: 1,
  config: {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
    ],
  },
};

// Optional: use your own PeerJS server instead of the free public one,
// e.g. ?peerhost=localhost&peerport=9000 (handy for testing).
const q = new URLSearchParams(location.search);
if (q.get('peerhost')) {
  PEER_OPTIONS.host = q.get('peerhost');
  PEER_OPTIONS.port = Number(q.get('peerport') || 443);
  PEER_OPTIONS.path = q.get('peerpath') || '/';
  PEER_OPTIONS.secure = q.get('peersecure') !== '0' && PEER_OPTIONS.port === 443;
}

function ensurePeerLib() {
  if (typeof window.Peer !== 'function') throw new Error('Online library failed to load. Check your internet connection.');
}

export class HostNet {
  constructor(handlers) {
    this.h = handlers; // { onJoin(conn), onMessage(conn, msg), onLeave(conn) }
    this.conns = new Set();
    this.peer = null;
    this.code = null;
  }

  start(tries = 4) {
    ensurePeerLib();
    return new Promise((resolve, reject) => {
      const code = randomCode();
      const peer = new window.Peer(NET.idPrefix + code, PEER_OPTIONS);
      let opened = false;
      peer.on('open', () => {
        opened = true;
        this.peer = peer;
        this.code = code;
        resolve(code);
      });
      peer.on('connection', (conn) => {
        conn.on('open', () => { this.conns.add(conn); this.h.onJoin(conn); });
        conn.on('data', (msg) => this.h.onMessage(conn, msg));
        const gone = () => {
          if (this.conns.delete(conn)) this.h.onLeave(conn);
        };
        conn.on('close', gone);
        conn.on('error', gone);
      });
      peer.on('error', (err) => {
        if (!opened && err.type === 'unavailable-id' && tries > 0) {
          peer.destroy();
          this.start(tries - 1).then(resolve, reject);
        } else if (!opened) {
          peer.destroy();
          reject(new Error('Could not reach the online service (' + err.type + ').'));
        } else {
          console.warn('Peer error', err);
        }
      });
      peer.on('disconnected', () => { try { peer.reconnect(); } catch (e) { /* ignore */ } });
    });
  }

  send(conn, msg) {
    if (conn.open) conn.send(msg);
  }

  broadcast(msg, except = null) {
    for (const c of this.conns) if (c !== except && c.open) c.send(msg);
  }

  close() {
    for (const c of this.conns) c.close();
    this.conns.clear();
    this.peer?.destroy();
    this.peer = null;
  }
}

export class ClientNet {
  constructor(handlers) {
    this.h = handlers; // { onMessage(msg), onClose() }
    this.peer = null;
    this.conn = null;
  }

  connect(code) {
    ensurePeerLib();
    return new Promise((resolve, reject) => {
      const peer = new window.Peer(PEER_OPTIONS);
      this.peer = peer;
      let done = false;
      const fail = (why) => { if (!done) { done = true; peer.destroy(); reject(new Error(why)); } };
      const timer = setTimeout(() => fail('No answer from room ' + code + '. Check the code and that the host is still in the menu or game.'), 15000);

      peer.on('open', () => {
        const conn = peer.connect(NET.idPrefix + code.toUpperCase(), { reliable: true, serialization: 'json' });
        this.conn = conn;
        conn.on('open', () => { done = true; clearTimeout(timer); resolve(); });
        conn.on('data', (msg) => this.h.onMessage(msg));
        conn.on('close', () => this.h.onClose());
        conn.on('error', () => this.h.onClose());
      });
      peer.on('error', (err) => {
        if (err.type === 'peer-unavailable') fail('Room ' + code + ' not found.');
        else if (!done) fail('Could not connect (' + err.type + ').');
      });
    });
  }

  send(msg) {
    if (this.conn?.open) this.conn.send(msg);
  }

  close() {
    this.conn?.close();
    this.peer?.destroy();
    this.peer = null;
  }
}
