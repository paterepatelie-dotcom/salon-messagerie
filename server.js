// Serveur de messagerie : aucune dépendance, juste Node.js (v16+).
// Lancement :  node server.js
// Options (variables d'environnement) : PORT, PASSWORD, REQUIRE_PASSWORD=1

const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const readline = require('readline');

const PORT = Number(process.env.PORT) || 3000;
const HISTORY_MAX = 200;
const TEXT_MAX = 2000;
const LEAVE_GRACE_MS = 6000;
const PW_FILE = path.join(__dirname, 'mot-de-passe.txt');
const REQUIRE_PW = process.env.REQUIRE_PASSWORD === '1';
const TRUST_PROXY = process.env.TRUST_PROXY === '1'; // à activer derrière un hébergeur (Render, etc.)
const MAX_FAILS = 5;
const FAIL_WINDOW_MS = 5 * 60 * 1000;

let PASSWORD = '';
let TOKEN = '';

const history = [];
const clients = new Map(); // id -> { res, name, timer }
let seq = 0;

const clean = (s, max) => String(s || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max);
const users = () => [...clients.entries()].map(([id, c]) => ({ id, name: c.name }));

// ---------- Mot de passe ----------
const sha = (s) => crypto.createHash('sha256').update(String(s)).digest();
const same = (a, b) => crypto.timingSafeEqual(sha(a), sha(b));
const authOk = (t) => !PASSWORD || (typeof t === 'string' && same(t, TOKEN));

const fails = new Map(); // ip -> { n, t }
function ipOf(req) {
  const ra = req.socket.remoteAddress || '';
  const loop = ra === '127.0.0.1' || ra === '::1' || ra === '::ffff:127.0.0.1';
  if (loop || TRUST_PROXY) { // derrière un tunnel ou un hébergeur : on lit l'IP réelle du visiteur
    const h = req.headers['cf-connecting-ip'] || String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
    if (h) return h;
  }
  return ra;
}
function isBlocked(ip) {
  const f = fails.get(ip);
  if (!f) return false;
  if (Date.now() - f.t > FAIL_WINDOW_MS) { fails.delete(ip); return false; }
  return f.n >= MAX_FAILS;
}
function addFail(ip) {
  const f = fails.get(ip);
  if (!f || Date.now() - f.t > FAIL_WINDOW_MS) fails.set(ip, { n: 1, t: Date.now() });
  else f.n++;
}

function ask(q) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => rl.question(q, (a) => { rl.close(); resolve(a.trim()); }));
}
async function choosePassword() {
  if (process.env.PASSWORD) return process.env.PASSWORD;
  let saved = '';
  try { saved = fs.readFileSync(PW_FILE, 'utf8').trim(); } catch {}
  if (!process.stdin.isTTY) return saved;
  for (;;) {
    let pw;
    if (saved) {
      const a = await ask(`  Mot de passe enregistré : ${saved}\n  Entrée = le garder | autre texte = le changer | "aucun" = sans mot de passe : `);
      pw = a === '' ? saved : (a.toLowerCase() === 'aucun' ? '' : a);
    } else {
      pw = await ask('  Choisissez un mot de passe pour le salon (vide = pas de mot de passe) : ');
    }
    if (REQUIRE_PW && pw.length < 6) {
      console.log('\n  Pour un accès par internet, le mot de passe doit faire au moins 6 caractères.\n');
      saved = '';
      continue;
    }
    try { fs.writeFileSync(PW_FILE, pw); } catch {}
    return pw;
  }
}

// ---------- Diffusion ----------
function send(res, event, data) { res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`); }
function broadcast(event, data) { for (const c of clients.values()) if (c.res) send(c.res, event, data); }
function push(m) {
  m.n = ++seq;
  m.ts = Date.now();
  history.push(m);
  if (history.length > HISTORY_MAX) history.shift();
  broadcast(m.type, m);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let b = '';
    req.on('data', (c) => { b += c; if (b.length > 10000) { req.destroy(); reject(new Error('trop gros')); } });
    req.on('end', () => resolve(b));
    req.on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const json = (code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };

  try {
    // Page
    if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/index.html')) {
      fs.readFile(path.join(__dirname, 'public', 'index.html'), (err, buf) => {
        if (err) { res.writeHead(500).end('index.html introuvable'); return; }
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
        res.end(buf);
      });
      return;
    }

    if (req.method === 'GET' && url.pathname === '/info') { json(200, { protected: !!PASSWORD }); return; }

    if (req.method === 'GET' && url.pathname === '/check') {
      res.writeHead(authOk(url.searchParams.get('token')) ? 204 : 401).end();
      return;
    }

    // Connexion avec mot de passe
    if (req.method === 'POST' && url.pathname === '/login') {
      const ip = ipOf(req);
      if (PASSWORD && isBlocked(ip)) { json(429, { error: 'trop d’essais' }); return; }
      let body = {};
      try { body = JSON.parse(await readBody(req)); } catch {}
      if (PASSWORD && !same(body.password || '', PASSWORD)) {
        addFail(ip);
        json(401, { error: 'mot de passe incorrect' });
        return;
      }
      fails.delete(ip);
      json(200, { token: TOKEN });
      return;
    }

    // Flux temps réel (Server-Sent Events)
    if (req.method === 'GET' && url.pathname === '/events') {
      if (!authOk(url.searchParams.get('token'))) { res.writeHead(401).end(); return; }
      const id = clean(url.searchParams.get('id'), 40);
      const name = clean(url.searchParams.get('name'), 24) || 'Anonyme';
      if (!id) { res.writeHead(400).end(); return; }

      res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
      });
      res.write('retry: 2000\n\n');

      let c = clients.get(id);
      const existed = !!c;
      if (c) {
        clearTimeout(c.timer);
        c.timer = null;
        if (c.res) { try { c.res.end(); } catch {} }
        c.res = res;
        c.name = name;
      } else {
        c = { res, name, timer: null };
        clients.set(id, c);
      }

      send(res, 'init', { history, users: users() });
      if (!existed) push({ type: 'system', text: `${name} a rejoint le salon` });
      broadcast('users', users());

      req.on('close', () => {
        if (c.res !== res) return;
        c.res = null;
        c.timer = setTimeout(() => {
          clients.delete(id);
          push({ type: 'system', text: `${c.name} a quitté le salon` });
          broadcast('users', users());
        }, LEAVE_GRACE_MS);
      });
      return;
    }

    // Envoi d'un message
    if (req.method === 'POST' && url.pathname === '/send') {
      let body;
      try { body = JSON.parse(await readBody(req)); } catch { res.writeHead(400).end(); return; }
      if (!authOk(body.token)) { res.writeHead(401).end(); return; }
      const c = clients.get(clean(body.id, 40));
      const t = String(body.text || '').replace(/\r\n/g, '\n').trim().slice(0, TEXT_MAX);
      if (!c) { res.writeHead(403).end(); return; }
      if (!t) { res.writeHead(400).end(); return; }
      push({ type: 'msg', userId: clean(body.id, 40), from: c.name, text: t });
      res.writeHead(204).end();
      return;
    }

    res.writeHead(404).end('Introuvable');
  } catch {
    if (!res.headersSent) res.writeHead(400);
    res.end();
  }
});

setInterval(() => {
  for (const c of clients.values()) if (c.res) c.res.write(': ping\n\n');
}, 25000);

// ---------- Adresses à partager ----------
function lanAddresses() {
  const out = [];
  for (const [name, list] of Object.entries(os.networkInterfaces())) {
    for (const n of list || []) {
      if ((n.family === 'IPv4' || n.family === 4) && !n.internal) {
        const virtual = /vethernet|virtualbox|vmware|wsl|docker|hyper-v|vpn|tailscale|zerotier|bluetooth|loopback/i.test(name);
        const good = !virtual && /wi-?fi|wlan|wireless|ethernet|^eth|en0|wlp|enp/i.test(name);
        out.push({ name, address: n.address, score: good ? 2 : virtual ? 0 : 1 });
      }
    }
  }
  return out.sort((a, b) => b.score - a.score);
}

(async () => {
  console.log('');
  PASSWORD = await choosePassword();
  if (REQUIRE_PW && PASSWORD.length < 6) {
    console.error('  Erreur : un mot de passe d’au moins 6 caractères est obligatoire (variable PASSWORD).');
    process.exit(1);
  }
  TOKEN = PASSWORD ? crypto.createHmac('sha256', PASSWORD).update('salon-wifi-v1').digest('hex') : '';

  server.listen(PORT, '0.0.0.0', () => {
    const addrs = lanAddresses();
    console.log('\n  ============================================');
    console.log('   Messagerie prête.');
    console.log(PASSWORD ? '   Protection : mot de passe activé' : '   Protection : AUCUN mot de passe');
    console.log('  ============================================\n');
    console.log(`  Sur cet ordinateur : http://localhost:${PORT}\n`);
    if (addrs.length) {
      console.log(`  ADRESSE À DONNER AUX AUTRES (même wifi) :\n\n      http://${addrs[0].address}:${PORT}\n`);
      if (addrs.length > 1) {
        console.log('  Si elle ne marche pas, essayez celles-ci :');
        addrs.slice(1).forEach((a) => console.log(`      http://${a.address}:${PORT}   (${a.name})`));
        console.log('');
      }
    } else {
      console.log('  Aucune connexion réseau détectée : connectez-vous au wifi.\n');
    }
    console.log('  Ctrl+C pour arrêter.\n');

    // Ouvre le navigateur maintenant que le serveur écoute vraiment
    if (process.env.OPEN_BROWSER !== '0') {
      const u = `http://localhost:${PORT}`;
      const cmd = process.platform === 'win32' ? `start "" "${u}"`
        : process.platform === 'darwin' ? `open "${u}"` : `xdg-open "${u}"`;
      require('child_process').exec(cmd, () => {});
    }
  });
})();
