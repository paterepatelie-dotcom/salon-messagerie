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
const UPLOAD_DIR = path.join(__dirname, 'uploads');
const IMAGE_MAX = 3 * 1024 * 1024;
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

let PASSWORD = '';
let TOKEN = '';

let CHANNELS = [
  { id: 'general', name: 'général', topic: 'Discussion générale', category: 'Discussion' },
  { id: 'blabla', name: 'blabla', topic: 'Tout et n’importe quoi', category: 'Discussion' },
  { id: 'memes', name: 'memes', topic: 'Les meilleures blagues', category: 'Détente' },
  { id: 'jeux', name: 'jeux', topic: 'Jeux, dés et défis : essayez /roll, /flip, /8ball', category: 'Détente' },
];
const history = {};
CHANNELS.forEach((c) => (history[c.id] = []));
const BALL = ['Oui, clairement', 'Sans aucun doute', 'Probablement', 'Je ne pense pas', 'Non', 'Très peu probable', 'Redemande plus tard', 'Impossible à dire'];
const clients = new Map(); // id -> { res, name, timer }
let seq = 0;

const clean = (s, max) => String(s || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max);
const users = () => [...clients.entries()].map(([id, c]) => ({ id, name: c.name, avatar: c.avatar, status: c.status || 'online', about: c.about || '' }));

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
// ---------- Sauvegarde durable (optionnelle, Upstash Redis gratuit) ----------
const DB_URL = process.env.UPSTASH_REDIS_REST_URL, DB_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN;
const dbCall = (cmd) => fetch(DB_URL, { method: 'POST', headers: { Authorization: 'Bearer ' + DB_TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify(cmd) }).then((r) => r.json());
const dbSet = () => dbCall(['SET', 'salon-history', JSON.stringify({ history, seq, channels: CHANNELS })]);
let saveTimer = null;
function save() {
  if (!DB_URL || saveTimer) return;
  saveTimer = setTimeout(async () => {
    saveTimer = null;
    try { await dbSet(); } catch (e) { console.error('  Sauvegarde impossible :', e.message); }
  }, 4000);
}
async function load() {
  if (!DB_URL) return;
  try {
    const r = await dbCall(['GET', 'salon-history']);
    if (r.result) {
      const d = JSON.parse(r.result);
      for (const id in (d.history || {})) if (Array.isArray(d.history[id])) history[id] = d.history[id];
      if (Array.isArray(d.channels) && d.channels.length) CHANNELS = d.channels;
      CHANNELS.forEach((c) => { if (!history[c.id]) history[c.id] = []; });
      seq = Math.max(seq, d.seq || 0);
      console.log('  Historique restauré depuis la sauvegarde.');
    }
  } catch (e) { console.error('  Chargement de la sauvegarde impossible :', e.message); }
}
process.on('SIGTERM', async () => { if (DB_URL) { try { await dbSet(); } catch {} } process.exit(0); });

function broadcast(event, data) {
  if (['msg', 'system', 'update', 'delete'].includes(event)) save();
  for (const c of clients.values()) if (c.res) send(c.res, event, data);
}
function push(m) {
  m.n = ++seq;
  m.id = 'm' + m.n;
  m.ts = Date.now();
  m.channel = history[m.channel] ? m.channel : 'general';
  const h = history[m.channel];
  h.push(m);
  if (h.length > HISTORY_MAX) h.shift();
  broadcast(m.type, m);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let b = '';
    const limit = Number(req.headers['content-length']) > 0 ? Math.min(Number(req.headers['content-length']), 5 * 1024 * 1024) : 5 * 1024 * 1024;
    req.on('data', (c) => { b += c; if (b.length > limit) { req.destroy(); reject(new Error('trop gros')); } });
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
      const page = fs.existsSync(path.join(__dirname, 'public', 'index.html')) ? path.join(__dirname, 'public', 'index.html') : path.join(__dirname, 'index.html');
      fs.readFile(page, (err, buf) => {
        if (err) { res.writeHead(500).end('index.html introuvable'); return; }
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
        res.end(buf);
      });
      return;
    }

    if (req.method === 'GET' && url.pathname.startsWith('/uploads/')) {
      const file = path.basename(url.pathname.slice('/uploads/'.length));
      if (!/^[a-f0-9-]+\.(png|jpe?g|webp|gif)$/.test(file)) { res.writeHead(404).end(); return; }
      const fp = path.join(UPLOAD_DIR, file);
      fs.readFile(fp, (err, buf) => { if (err) { res.writeHead(404).end(); return; }
        const ext = path.extname(file).toLowerCase();
        const type = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : ext === '.gif' ? 'image/gif' : 'image/jpeg';
        res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'public, max-age=86400', 'X-Content-Type-Options': 'nosniff' }); res.end(buf);
      }); return;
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

    // Upload d'image : base64 JSON, type vérifié par signature binaire et taille limitée.
    if (req.method === 'POST' && url.pathname === '/upload') {
      let b; try { b = JSON.parse(await readBody(req)); } catch { json(400, { error: 'Fichier invalide.' }); return; }
      if (!authOk(b.token)) { json(401, { error: 'Session expirée.' }); return; }
      const raw = String(b.data || '');
      const match = raw.match(/^data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/=]+)$/);
      if (!match) { json(415, { error: 'Format accepté : PNG, JPG, WEBP ou GIF.' }); return; }
      const data = Buffer.from(match[2], 'base64');
      if (!data.length || data.length > IMAGE_MAX) { json(413, { error: 'Image trop volumineuse (3 Mo maximum).' }); return; }
      const sig = data.subarray(0, 12); let ext = '';
      if (sig.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) ext = '.png';
      else if (sig[0] === 255 && sig[1] === 216 && sig[2] === 255) ext = '.jpg';
      else if (sig.toString('ascii', 0, 4) === 'RIFF' && sig.toString('ascii', 8, 12) === 'WEBP') ext = '.webp';
      else if (sig.toString('ascii', 0, 6).startsWith('GIF8')) ext = '.gif';
      if (!ext) { json(415, { error: 'Le contenu du fichier ne correspond pas à une image valide.' }); return; }
      const filename = crypto.randomUUID() + ext;
      fs.writeFileSync(path.join(UPLOAD_DIR, filename), data, { flag: 'wx' });
      json(200, { url: '/uploads/' + filename }); return;
    }

    if (req.method === 'POST' && url.pathname === '/channels') {
      let b; try { b = JSON.parse(await readBody(req)); } catch { json(400, { error: 'Requête invalide.' }); return; }
      if (!authOk(b.token)) { json(401, { error: 'Session expirée.' }); return; }
      const name = clean(b.name, 28).replace(/^#+\s*/, '');
      const category = clean(b.category, 24) || 'Discussion';
      if (!name) { json(400, { error: 'Nom de salon obligatoire.' }); return; }
      if (CHANNELS.some(x => x.name.toLowerCase() === name.toLowerCase())) { json(409, { error: 'Ce salon existe déjà.' }); return; }
      const id = name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24) || crypto.randomUUID().slice(0, 8);
      const channel = { id: id + '-' + crypto.randomUUID().slice(0, 4), name, topic: clean(b.topic, 80) || 'Discussion générale', category };
      CHANNELS.push(channel); history[channel.id] = []; save(); broadcast('channels', CHANNELS); json(201, { channel }); return;
    }

    // Flux temps réel (Server-Sent Events)
    if (req.method === 'GET' && url.pathname === '/events') {
      if (!authOk(url.searchParams.get('token'))) { res.writeHead(401).end(); return; }
      const id = clean(url.searchParams.get('id'), 40);
      const name = clean(url.searchParams.get('name'), 24) || 'Anonyme';
      const avatar = clean(url.searchParams.get('avatar') || '🙂', 300);
      const status = ['online','away','busy'].includes(url.searchParams.get('status')) ? url.searchParams.get('status') : 'online';
      const about = clean(url.searchParams.get('about') || '', 120);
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
        c.avatar = avatar;
        c.status = status; c.about = about;
      } else {
        c = { res, name, avatar, status, about, timer: null };
        clients.set(id, c);
      }

      send(res, 'init', { channels: CHANNELS, history, users: users() });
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

    // Actions : envoyer, modifier, supprimer, réagir, "en train d'écrire"
    if (req.method === 'POST' && url.pathname === '/act') {
      let b;
      try { b = JSON.parse(await readBody(req)); } catch { res.writeHead(400).end(); return; }
      if (!authOk(b.token)) { res.writeHead(401).end(); return; }
      const uid = clean(b.id, 40), c = clients.get(uid);
      if (!c) { res.writeHead(403).end(); return; }
      const ch = history[b.channel] ? b.channel : 'general';
      const find = () => history[ch].find((m) => m.id === b.msgId);
      const bot = (text) => push({ type: 'msg', channel: ch, userId: 'bot', from: 'SalonBot', avatar: '🤖', bot: true, text });
      const pick = (a) => a[Math.floor(Math.random() * a.length)];
      let t = String(b.text || '').replace(/\r\n/g, '\n').trim().slice(0, TEXT_MAX);
      const who = c.name;
      const user = { type: 'msg', channel: ch, userId: uid, from: who, avatar: c.avatar };
      const m = ['edit', 'delete', 'react'].includes(b.action) ? find() : null;
      if (b.action === 'typing') broadcast('typing', { channel: ch, userId: uid, name: who });
      else if (b.action === 'profile') {
        c.name = clean(b.name, 24) || c.name; c.avatar = clean(b.avatar, 300) || c.avatar;
        c.status = ['online','away','busy'].includes(b.status) ? b.status : 'online'; c.about = clean(b.about, 120);
        broadcast('users', users()); broadcast('profile', { id: uid, name: c.name, avatar: c.avatar, status: c.status, about: c.about });
      }
      else if (b.action === 'edit' && m && m.userId === uid && t) { m.text = t; m.edited = true; broadcast('update', m); }
      else if (b.action === 'delete' && m && m.userId === uid) { history[ch].splice(history[ch].indexOf(m), 1); broadcast('delete', { channel: ch, id: m.id }); }
      else if (b.action === 'react' && m) {
        const e = clean(b.emoji, 8);
        m.reactions = m.reactions || {};
        if (e && (m.reactions[e] || Object.keys(m.reactions).length < 20)) {
          const l = (m.reactions[e] = m.reactions[e] || []), i = l.indexOf(uid);
          if (i < 0) l.push(uid); else l.splice(i, 1);
          if (!l.length) delete m.reactions[e];
          broadcast('update', m);
        }
      } else if (b.action === 'send' && (t || (typeof b.image === 'string' && b.image.startsWith('/uploads/')))) {
        const cmd = t.match(/^\/(\w+)\s*([\s\S]*)$/);
        const k = cmd && cmd[1].toLowerCase(), a = cmd ? cmd[2].trim() : '';
        if (k === 'roll') {
          const r = a.match(/^(\d{1,2})d(\d{1,4})$/i), n = r ? +r[1] : 1, f = r ? +r[2] : 6;
          if (n >= 1 && f >= 2) { const d = Array.from({ length: n }, () => 1 + Math.floor(Math.random() * f)); bot(`🎲 ${who} lance ${n}d${f} : ${d.join(' + ')} = **${d.reduce((x, y) => x + y)}**`); }
        } else if (k === 'flip') bot(`🪙 ${who} lance une pièce : **${pick(['Pile', 'Face'])}**`);
        else if (k === '8ball') bot(`🎱 ${a || '…'} → **${pick(BALL)}**`);
        else if (k === 'choose' && a.split('|').filter((x) => x.trim()).length > 1) bot(`🤔 ${who}, je choisis : **${pick(a.split('|').map((x) => x.trim()).filter(Boolean))}**`);
        else if (k === 'confetti') { broadcast('confetti', { channel: ch }); bot(`🎉 ${who} lance des confettis !`); }
        else {
          if (k === 'me' && a) { user.me = true; t = a; }
          else if (k === 'shrug') t = (a + ' ¯\\_(ツ)_/¯').trim();
          else if (k === 'tableflip') t = (a + ' (╯°□°)╯︵ ┻━┻').trim();
          else if (k === 'unflip') t = (a + ' ┬─┬ ノ( ゜-゜ノ)').trim();
          const r = history[ch].find((x) => x.id === b.replyTo);
          if (r) user.replyTo = { id: r.id, from: r.from, text: String(r.text || '').slice(0, 90) };
          user.text = t;
          if (typeof b.image === 'string' && /^\/uploads\/[a-f0-9-]+\.(png|jpe?g|webp|gif)$/.test(b.image)) user.image = b.image;
          push(user);
        }
      }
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

  await load();
  server.listen(PORT, '0.0.0.0', () => {
    const addrs = lanAddresses();
    console.log('\n  ============================================');
    console.log('   Messagerie prête.');
    console.log(PASSWORD ? '   Protection : mot de passe activé' : '   Protection : AUCUN mot de passe');
    console.log(DB_URL ? '   Sauvegarde : activée' : '   Sauvegarde : aucune (messages en mémoire)');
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
