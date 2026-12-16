// Serveur de messagerie : aucune dépendance, juste Node.js (v24+).
// Lancement :  node server.js
// Options (variables d'environnement) : PORT, PASSWORD, REQUIRE_PASSWORD=1

const http = require("http");
const fs = require("fs");
const path = require("path");
const os = require("os");
const crypto = require("crypto");

if (!process.env.HOST && !process.env.RENDER) process.env.HOST = "127.0.0.1";
const PORT = Number(process.env.PORT) || 3000;

const TEXT_MAX = 2000;
const REQUIRE_PW = process.env.REQUIRE_PASSWORD === "1";
const TRUST_PROXY = process.env.TRUST_PROXY === "1"; // à activer derrière un hébergeur (Render, etc.)
const MAX_FAILS = 5;
const FAIL_WINDOW_MS = 5 * 60 * 1000;
const UPLOAD_DIR = path.join(
  process.env.DATA_DIR || path.join(__dirname, "data"),
  "uploads",
);

fs.mkdirSync(UPLOAD_DIR, { recursive: true });

let PASSWORD = "";
const dataRoot = process.env.DATA_DIR || path.join(__dirname, "data");
fs.mkdirSync(dataRoot, { recursive: true });
if (process.env.RENDER && (!global.redisStatus || !process.env.PASSWORD))
  throw Error("Lancer via free.js avec quotas vérifiés et relais configuré");
const { owner, totp } = require("./security");
const db = new (require("node:sqlite").DatabaseSync)(
  path.join(dataRoot, "agora.sqlite"),
);
db.exec(
  "PRAGMA journal_mode=WAL;CREATE TABLE IF NOT EXISTS state (id TEXT PRIMARY KEY,body TEXT NOT NULL); CREATE TABLE IF NOT EXISTS messages (n INTEGER PRIMARY KEY AUTOINCREMENT,channel TEXT NOT NULL,body TEXT NOT NULL);CREATE INDEX IF NOT EXISTS byRoom ON messages(channel,n)",
);
function restore(name, fallback) {
  const row = db.prepare("SELECT body FROM state WHERE id=?").get(name);
  return row ? JSON.parse(row.body) : fallback;
}
function persist(name, data) {
  db.prepare("INSERT OR REPLACE INTO state VALUES(?,?)").run(
    name,
    JSON.stringify(data),
  );
}
const accounts = restore("accounts", []),
  sessions = new Map(),
  reports = restore("reports", []),
  files = restore("files", []),
  audit = restore("audit", []);
const commit = () => persist("accounts", accounts);
const versions = restore("versions", {});
function record(event, id, target = "", reason = "", result = "OK") {
  audit.unshift({
    event,
    id,
    target,
    reason,
    result,
    ts: Date.now(),
    ref: crypto.randomUUID(),
  });
  audit.length = Math.min(audit.length, 1000);
  persist("audit", audit);
}
const lookup = (id) => accounts.find((u) => u.id === id);
const profile = ({ id, name, avatar, status, about, created, mood }) => ({
  id,
  name,
  avatar,
  status,
  about,
  created,
  mood,
});
const admin = (u) => !!u.verified && owner(u.email);
const invitation = () =>
  PASSWORD
    ? crypto
        .createHmac("sha256", PASSWORD)
        .update("agora-invite-v2")
        .digest("base64url")
    : "";
const self = (u) => ({
  invite: invitation(),
  ...profile(u),
  private: u.private,
  admin: admin(u),
  email: u.email,
  hidden: u.hidden,
});
const blocked = (a, b) =>
  a?.blocks.includes(b?.id) || b?.blocks.includes(a?.id);
const codes = new Map();
async function emailCode(email, purpose) {
  const key = purpose + email,
    previous = codes.get(key);
  if (previous && previous.until > Date.now() + 540000) return;
  const code = String(crypto.randomInt(100000, 1000000));
  codes.set(key, { code, until: Date.now() + 600000, tries: 0 });
  if (process.env.MAIL_RELAY && process.env.MAIL_SECRET) {
    const payload = JSON.stringify({ email, purpose, code, ts: Date.now() });
    const signature = crypto
      .createHmac("sha256", process.env.MAIL_SECRET)
      .update(payload)
      .digest("hex");
    try {
      if (
        !process.env.MAIL_RELAY.startsWith(
          "https://script.google.com/macros/s/",
        )
      )
        throw Error();
      const r = await fetch(process.env.MAIL_RELAY, {
        method: "POST",
        body: JSON.stringify({ payload, signature }),
        signal: AbortSignal.timeout(15000),
      });
      if (!r.ok || (await r.text()) !== "OK") throw Error();
    } catch {
      codes.delete(key);
      throw Error("Envoi du code impossible");
    }
  } else if (process.env.HOST === "127.0.0.1" && !process.env.RENDER)
    console.log("TEST LOCAL", email, code);
  else {
    codes.delete(key);
    throw Error("E-mail non configuré");
  }
}
function verify(email, purpose, code) {
  const key = purpose + email,
    v = codes.get(key);
  if (!v || v.until < Date.now() || ++v.tries > 5 || !same(code, v.code))
    return false;
  codes.delete(key);
  return true;
}

const random = () => crypto.randomBytes(32).toString("hex");
const derive = async (p, s) =>
  (
    await require("util").promisify(crypto.scrypt)(p, s, 64, {
      N: 131072,
      maxmem: 160 * 1024 * 1024,
    })
  ).toString("hex");
let processing = 0;
function revoke(t) {
  sessions.delete(t);
  for (const client of clients.values())
    if (client.token === t) {
      send(client.res, "expired", {});
      client.res.end();
    }
}

let CHANNELS = [
  {
    id: "general",
    name: "général",
    topic: "Discussion générale",
    category: "Discussion",
  },
  {
    id: "blabla",
    name: "blabla",
    topic: "Tout et n’importe quoi",
    category: "Discussion",
  },
  {
    id: "memes",
    name: "memes",
    topic: "Les meilleures blagues",
    category: "Détente",
  },
  {
    id: "jeux",
    name: "jeux",
    topic: "Jeux, dés et défis : essayez /roll, /flip, /8ball",
    category: "Détente",
  },
];

const BALL = [
  "Oui, clairement",
  "Sans aucun doute",
  "Probablement",
  "Je ne pense pas",
  "Non",
  "Très peu probable",
  "Redemande plus tard",
  "Impossible à dire",
];
const clients = new Map();

const clean = (s, max) =>
  String(s || "")
    .replace(/[\u0000-\u001f]/g, " ")
    .trim()
    .slice(0, max);

const sha = (s) => crypto.createHash("sha256").update(String(s)).digest();
const same = (a, b) => crypto.timingSafeEqual(sha(a), sha(b));

const fails = new Map(); // ip -> { n, t }
function ipOf(req) {
  const ra = req.socket.remoteAddress || "";

  if (TRUST_PROXY) {
    // derrière un tunnel ou un hébergeur : on lit l'IP réelle du visiteur
    const h = String(req.headers["x-forwarded-for"] || "")
      .split(",")
      .at(-1)
      .trim();
    if (h) return h;
  }
  return ra;
}
function isBlocked(ip) {
  const f = fails.get(ip);
  if (!f) return false;
  if (Date.now() - f.t > FAIL_WINDOW_MS) {
    fails.delete(ip);
    return false;
  }
  return f.n >= MAX_FAILS;
}
function addFail(ip) {
  const f = fails.get(ip);
  if (!f || Date.now() - f.t > FAIL_WINDOW_MS)
    fails.set(ip, { n: 1, t: Date.now() });
  else f.n++;
}

function send(res, event, data) {
  res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}
CHANNELS = restore("channels", CHANNELS);
function save() {
  persist("channels", CHANNELS);
}
const room = (id) => CHANNELS.find((c) => c.id === id);
function access(u, c) {
  if (!u || u.suspended || !c || c.deleted) return false;
  if (!c.members) return membership(u, c);
  return (
    c.members.includes(u.id) &&
    (!c.dm || !blocked(u, lookup(c.members.find((id) => id !== u.id))))
  );
}
const ranks = ["Membre", "Modérateur", "Administrateur", "Propriétaire"];
const servers = restore("servers", [
  {
    id: "elie",
    name: "1 ère Elie Vignal",
    icon: "EV",
    description: "Le serveur de la classe",
    roles: {},
    excluded: [],
    open: true,
  },
]);
const guild = (id) => servers.find((g) => g.id === id && !g.deleted);
function rank(u, g) {
  if (!g || !u) return -1;
  if (admin(u)) return 3;
  if (g.excluded.includes(u.id)) return -1;
  return g.roles[u.id] ?? (g.open ? 0 : -1);
}
const initial = [
  [
    "bienvenue",
    "bienvenue",
    "Informations",
    "Présente-toi aux autres membres de la classe.",
  ],
  ["annonces", "annonces", "Informations", "Les nouvelles de la classe."],
  [
    "reglement",
    "règlement",
    "Informations",
    "Respecte chaque membre et protège les informations personnelles.",
  ],
  ["general", "général", "Discussions", "Le point de rendez-vous de la classe"],
  ["discussions", "discussions", "Discussions", "Pour parler de tout."],
  ["medias", "médias", "Discussions", "Photos, vidéos et documents."],
  ["entraide", "entraide", "Communauté", "Une question sur les cours ?"],
  ["projets", "projets", "Communauté", "On construit quoi ensemble ?"],
  ["suggestions", "suggestions", "Communauté", "Tes idées pour le serveur."],
];
if (!restore("guildSchema", false)) {
  db.exec("BEGIN");
  const olds = CHANNELS;
  CHANNELS = initial.map(([id, name, category, topic]) => ({
    ...olds.find((c) => c.id === id),
    id,
    name,
    category,
    topic,
    server: "elie",
    min: 0,
    write: 0,
  }));
  for (const c of olds)
    if (!CHANNELS.some((x) => x.id === c.id))
      CHANNELS.push(
        c.members ? c : { ...c, server: "elie", category: "Autres salons" },
      );
  persist("servers", servers);
  persist("channels", CHANNELS);
  persist("guildSchema", true);
  db.exec("COMMIT");
}
function membership(u, c) {
  return c.server ? rank(u, guild(c.server)) >= Number(c.min || 0) : true;
}
const writable = (u, c) =>
  !c.server || rank(u, guild(c.server)) >= Number(c.write || 0);
function viewRoom(u, c) {
  if (c.dm)
    return { ...c, name: lookup(c.members.find((id) => id !== u.id))?.name };
  if (!c.server) return c;
  const g = guild(c.server);
  const roster = Object.fromEntries(
    accounts
      .filter((a) => !a.suspended && membership(a, c) && !blocked(u, a))
      .map((a) => [a.id, ranks[rank(a, g)]]),
  );
  return {
    ...c,
    roster,
    canWrite: writable(u, c),
    space: { id: g.id, name: g.name, icon: g.icon, description: g.description },
  };
}
const rooms = (u) =>
  CHANNELS.filter((c) => access(u, c)).map((c) => viewRoom(u, c));
function manageServers(u, b, ok, no) {
  const action = b.op,
    reason = clean(b.reason, 300),
    name = clean(b.name, 48),
    g = guild(b.server),
    ch = room(b.channel);
  if (reason.length < 6 || !b.confirm)
    return no("Justification et confirmation requises.");
  let target = b.server;
  if (action === "serverCreate") {
    if (
      !name ||
      servers.some(
        (x) => !x.deleted && x.name.toLowerCase() === name.toLowerCase(),
      )
    )
      return no("Nom absent ou déjà utilisé");
    const id = crypto.randomUUID();
    target = id;
    servers.push({
      id,
      name,
      description: clean(b.description, 180),
      icon: clean(b.icon, 8) || "✦",
      roles: {},
      excluded: [],
      created: Date.now(),
    });
    CHANNELS.push({
      server: id,
      id: random(),
      name: "général",
      topic: "Salon principal",
      category: "Discussions",
      min: 0,
      write: 0,
    });
  } else if (!g) return no();
  else if (action === "serverEdit" && name) {
    g.name = name;
    g.description = clean(b.description, 180);
    g.icon = clean(b.icon, 8) || "✦";
  } else if (action === "serverDelete" && g.id !== "elie") g.deleted = true;
  else if (action === "serverRole") {
    const v = lookup(b.target);
    if (
      !v ||
      admin(v) ||
      !Number.isInteger(b.rank) ||
      b.rank < -1 ||
      b.rank > 3
    )
      return no();
    target = g.name + " · " + v.name + " → " + (ranks[b.rank] || "Retrait");
    g.excluded = g.excluded.filter((x) => x !== v.id);
    if (b.rank < 0) {
      g.excluded.push(v.id);
      delete g.roles[v.id];
    } else g.roles[v.id] = b.rank;
  } else if (action === "serverChannel" || action === "serverModify") {
    if (
      !name ||
      ![b.min, b.write].every((x) => Number.isInteger(x) && x >= 0 && x <= 3) ||
      CHANNELS.some(
        (x) =>
          x.server === g.id &&
          !x.deleted &&
          x.id !== b.channel &&
          x.name.toLowerCase() === name.toLowerCase(),
      )
    )
      return no("Nom ou permissions invalides");
    const item = {
      server: g.id,
      name,
      topic: clean(b.topic, 120),
      category: clean(b.category, 32) || "Discussions",
      min: b.min,
      write: b.write,
    };
    if (action === "serverChannel") CHANNELS.push({ ...item, id: random() });
    else if (
      ch &&
      ch.server === g.id &&
      !ch.deleted &&
      !(ch.id === "general" && b.min)
    )
      Object.assign(ch, item);
    else return no();
    target = g.name + " / " + name + " · " + b.min + "/" + b.write;
  } else if (
    action === "serverDrop" &&
    ch &&
    ch.server === g.id &&
    ch.id !== "general" &&
    CHANNELS.some((x) => x.server === g.id && !x.deleted && x.id !== ch.id)
  ) {
    ch.deleted = true;
    target = ch.name;
  } else return no("Conserve le serveur initial et son salon général.");
  db.exec("BEGIN");
  persist("servers", servers);
  save();
  record(action, u.id, target, reason);
  db.exec("COMMIT");
  refresh();
  return ok();
}

const users = (u) =>
  accounts
    .filter((a) => !a.suspended && !blocked(a, u))
    .map((a) => ({
      ...profile(a),
      status:
        (a.hidden && a !== u) ||
        ![...clients.values()].some((c) => c.account === a)
          ? "offline"
          : a.status,
    }));
const social = (u) => ({
  friends: u.friends,
  outgoing: accounts.filter((a) => a.requests.includes(u.id)).map((a) => a.id),
  unread: u.unread || {},
  requests: u.requests,
  blocks: u.blocks,
  invites: CHANNELS.filter((c) => !c.deleted && c.invited?.includes(u.id)).map(
    (c) => ({ id: c.id, name: c.name }),
  ),
  stars: u.stars,
  notes: u.notes,
});
const allowed = (u, m) => !m.hidden && !blocked(u, lookup(m.userId));
function page(u, id, before = Number.MAX_SAFE_INTEGER, filter = "") {
  const query = db.prepare(
    "SELECT body FROM messages WHERE channel=? AND n<? ORDER BY n DESC",
  );
  const out = [];
  for (const row of query.iterate(id, before)) {
    const m = JSON.parse(row.body);
    if (
      m.file &&
      process.env.RENDER &&
      !files.some((f) => f.url === m.file.url)
    ) {
      delete m.image;
      delete m.file;
      m.text = (m.text || "") + " [Fichier temporaire expiré]";
    }
    if (
      allowed(u, m) &&
      (!filter ||
        (filter === "pins"
          ? m.pinned
          : filter === "stars"
            ? u.stars.includes(m.id)
            : filter === "media"
              ? m.file || m.image
              : (m.from + " " + m.text)
                  .toLowerCase()
                  .includes(filter.slice(1).toLowerCase())))
    )
      out.push(m);
    if (out.length >= 40) break;
  }
  return out.reverse();
}
function message(id, ch) {
  if (typeof id !== "string" || !/^m\d+$/.test(id)) return;
  const r = db
    .prepare("SELECT body FROM messages WHERE channel=? AND n=?")
    .get(ch, Number(id.slice(1)));
  return r && JSON.parse(r.body);
}
function update(m) {
  db.prepare("UPDATE messages SET body=? WHERE n=?").run(
    JSON.stringify(m),
    m.n,
  );
}
function personal(u, event, data) {
  for (const client of clients.values())
    if (client.account === u) send(client.res, event, data);
}
function note(u, text, channel) {
  u.notes.unshift({ text, channel, ts: Date.now() });
  u.notes.length = Math.min(u.notes.length, 40);
  personal(u, "notice", { text, channel });
}
function refresh() {
  commit();
  save();
  for (const { account: u, res } of clients.values()) {
    send(res, "channels", rooms(u));
    send(res, "users", users(u));
    send(res, "social", social(u));
  }
}
function broadcast(event, data) {
  if (event === "update") update(data);
  for (const { res, account: u } of clients.values()) {
    if (event === "users") {
      send(res, event, users(u));
      continue;
    }
    if (event === "channels") {
      send(res, event, rooms(u));
      continue;
    }
    if (data.channel && (!access(u, room(data.channel)) || !allowed(u, data)))
      continue;
    if (event === "profile" && blocked(u, lookup(data.id))) continue;
    send(res, event, data);
  }
}
function push(m) {
  m.ts = Date.now();
  db.exec("BEGIN");
  try {
    m.n = Number(
      db
        .prepare("INSERT INTO messages(channel,body) VALUES(?,'')")
        .run(m.channel).lastInsertRowid,
    );
    m.id = "m" + m.n;
    update(m);
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
  room(m.channel).last = m.ts;
  save();
  broadcast(m.type, m);
  const ch = room(m.channel);
  for (const u of accounts)
    if (u.id !== m.userId && access(u, ch) && allowed(u, m)) {
      if (ch.dm) {
        u.unread ??= {};
        u.unread[m.channel] = (u.unread[m.channel] || 0) + 1;
        personal(u, "counts", u.unread);
      }
      const reason =
        m.replyTo?.userId === u.id
          ? " a répondu à ton message"
          : m.text?.toLowerCase().includes("@" + u.key)
            ? " t’a mentionné"
            : ch.dm
              ? " t’a écrit"
              : "";
      if (reason) note(u, m.from + reason, m.channel);
    }
  commit();
}

const storage = require("./storage")(UPLOAD_DIR);
if (process.env.RENDER) {
  for (const f of files)
    if (!fs.existsSync(path.join(UPLOAD_DIR, f.key))) f.expired = true;
  for (const a of accounts)
    if (files.some((f) => f.expired && f.url === a.avatar)) a.avatar = "🪐";
  for (const c of CHANNELS)
    if (c.photo && files.some((f) => f.expired && f.url === c.photo))
      delete c.photo;
  files.splice(0, files.length, ...files.filter((f) => !f.expired));
  persist("files", files);
  commit();
  save();
}
const quota = Number(process.env.USER_MB || 200) * 1000000,
  total = Number(process.env.TOTAL_MB || 8000) * 1000000,
  maxFile = Number(process.env.FILE_MB || 20) * 1000000;
if (![quota, total, maxFile].every((n) => Number.isSafeInteger(n) && n > 0))
  throw Error("Quotas invalides");
const usage = (id) =>
  files.reduce((sum, f) => sum + (!id || f.owner === id ? f.size : 0), 0);
for (const f of files)
  if (f.pending) {
    f.pending = false;
    f.gone = true;
  }
let busy = false;
async function sweep() {
  if (busy) return;
  busy = true;
  try {
    for (const [k, v] of codes) if (v.until < Date.now()) codes.delete(k);
    for (const f of files)
      if (
        f.parent &&
        !files.some(
          (p) =>
            p.url === f.parent &&
            !p.gone &&
            (p.bound || Date.now() - p.ts <= 3600000),
        )
      )
        f.gone = true;
  } finally {
    busy = false;
  }
}
setInterval(sweep, 60000).unref();

function readBody(req) {
  return new Promise((resolve, reject) => {
    req.setEncoding("utf8");
    let b = "";
    const limit =
      Number(req.headers["content-length"]) > 0
        ? Math.min(Number(req.headers["content-length"]), 32 * 1024)
        : 32 * 1024;
    req.on("data", (c) => {
      b += c;
      if (b.length > limit) {
        req.destroy();
        reject(new Error("trop gros"));
      }
    });
    req.on("end", () => resolve(b));
    req.on("error", reject);
  });
}

async function control({ session, u, b, ok, no, ip }) {
  const scope = b.op,
    reason = clean(b.reason, 300),
    target = clean(b.target || b.channel || b.msgId, 128);
  const log = (event, result = "OK") =>
    record(event, u.id, target, reason, result);
  const deny = (msg = "Accès refusé") => {
    log("Refus · " + clean(scope, 30), "Refus");
    return no(msg);
  };
  if (!admin(u)) return deny();
  if (scope === "unlock") {
    if (isBlocked(ip)) return deny("Trop de tentatives");
    const expected = totp(process.env.ADMIN_TOTP),
      step = Math.floor(Date.now() / 30000);
    if (!expected || !same(expected, b.code) || step <= (u.lastStep || 0)) {
      addFail(ip);
      return deny("Code invalide ou déjà utilisé. Attends le prochain code.");
    }
    u.lastStep = step;
    commit();
    session.elevated = Date.now() + 900000;
    log("Ouverture du centre");
    return ok();
  }
  if (!(session.elevated > Date.now()))
    return deny("Double authentification requise");
  if (scope === "lock") {
    session.elevated = 0;
    log("Fermeture du centre");
    return ok();
  }
  if (scope === "read") {
    u.readAdmin = Date.now();
    commit();
    return ok();
  }
  if (scope?.startsWith?.("server")) return manageServers(u, b, ok, deny);
  if (scope === "stats") {
    const people = users(u),
      days = Array.from({ length: 7 }, (_, i) =>
        new Date(Date.now() - (6 - i) * 86400000).toISOString().slice(0, 10),
      );
    const bars = days.map((day) => ({
        day,
        messages: 0,
        users: accounts.filter((x) =>
          new Date(x.created).toISOString().startsWith(day),
        ).length,
      })),
      counts = {},
      activity = {};
    let count = 0;
    for (const { body } of db.prepare("SELECT body FROM messages").iterate()) {
      const m = JSON.parse(body);
      count++;
      counts[m.userId] = (counts[m.userId] || 0) + 1;
      activity[m.channel] = (activity[m.channel] || 0) + 1;
      const bar = bars.find((x) =>
        new Date(m.ts).toISOString().startsWith(x.day),
      );
      if (bar) bar.messages++;
    }
    return ok({
      servers: servers.filter((x) => !x.deleted),
      ranks,
      email: u.email,
      bars,
      count,
      activity,
      read: u.readAdmin,
      accounts: accounts.map((a) => ({
        ...profile(a),
        email: a.email,
        status: people.find((x) => x.id === a.id)?.status || "offline",
        admin: admin(a),
        until: a.until,
        suspended: a.suspended,
        bytes: usage(a.id),
        messages: counts[a.id] || 0,
      })),
      reports,
      audit,
      rooms: CHANNELS.filter((c) => !c.dm && !c.deleted),
      conversations: CHANNELS.filter((c) => !c.deleted).length,
      ram: process.memoryUsage().rss,
      uptime: Math.round(process.uptime()),
      render: !!process.env.RENDER,
      backup: global.redisStatus,
      used: usage(),
      total,
      files: files.map((f) => ({
        key: f.key,
        size: f.size,
        type: f.type,
        unused:
          (!f.bound || f.gone) && !f.pending && Date.now() - f.ts > 3600000,
        trash: !!f.trash,
        gone: !!f.gone,
        owner: f.owner,
      })),
    });
  }
  const ch = room(b.channel),
    v = lookup(b.target);
  if (scope === "public" || scope === "private") {
    const priv = scope === "private";
    if (priv && reason.length < 6) return deny("Justification obligatoire");
    const choices = CHANNELS.filter(
      (x) =>
        !x.deleted && (!x.server || guild(x.server)) && !!x.members === priv,
    );
    if (priv) log("Supervision · " + (ch ? "lecture" : "liste"));
    if (!ch)
      return ok({
        choices: choices.map((x) => ({
          id: x.id,
          name: x.name,
          members: x.members,
        })),
      });
    if (!choices.includes(ch)) return deny();
    const list = [];
    for (const row of db
      .prepare(
        "SELECT body FROM messages WHERE channel=? AND n<? ORDER BY n DESC",
      )
      .iterate(ch.id, Number(b.before) || Number.MAX_SAFE_INTEGER)) {
      const m = JSON.parse(row.body);
      if (
        (b.author && b.author !== m.userId) ||
        (b.search &&
          !String(m.text)
            .toLowerCase()
            .includes(clean(b.search, 100).toLowerCase()))
      )
        continue;
      list.push({ ...m, versions: versions[m.id] || [] });
      if (list.length === 50) break;
    }
    return ok({ list });
  }
  if (reason.length < 6)
    return deny("Donne un motif détaillé (6 caractères minimum).");
  if (scope === "preview") {
    const m = message(b.msgId, b.channel);
    if (!m || !ch || ch.deleted || !m.file || m.hidden) return deny();
    const f = files.find((f) => f.url === m.file.url && !f.gone && !f.trash);
    if (!f || !f.type.startsWith("image/") || f.size > 3000000)
      return deny("Aperçu réservé aux images de moins de 3 Mo.");
    log("Aperçu pièce jointe " + m.id);
    const bytes = await storage.get(f.key);
    if (![...sessions.values()].includes(session)) return deny();
    return ok({
      image: "data:" + f.type + ";base64," + bytes.toString("base64"),
    });
  }
  if (!b.confirm) return deny("Confirmation manquante");
  if (["warn", "ban", "pause", "unban"].includes(scope)) {
    if (!v || v === u || admin(v) || !clean(b.detail, 250)) return deny();
    if (
      scope === "pause" &&
      (!Number.isInteger(b.hours) || b.hours < 1 || b.hours > 8760)
    )
      return deny("Durée invalide");
    if (scope !== "warn") {
      v.suspended = scope !== "unban";
      v.until = scope === "pause" ? Date.now() + b.hours * 3600000 : null;
      if (v.suspended)
        for (const [t, s] of sessions) if (s.account === v) revoke(t);
    }
    const label = {
      ban: "Bannissement",
      pause: "Suspension " + b.hours + " h",
      warn: "Avertissement",
      unban: "Réactivation",
    }[scope];
    note(v, label + " · " + reason);
    record(label, u.id, v.id, reason + " — " + clean(b.detail, 250));
    refresh();
    return ok();
  }
  if (scope === "resolve") {
    const r = reports.find((x) => x.id === target);
    if (!r || r.done) return deny();
    r.done = true;
    r.decision = reason;
    r.closed = Date.now();
    persist("reports", reports);
    log("Décision sur signalement");
    return ok();
  }
  if (scope === "archive" && ch?.admins && !ch.deleted) {
    ch.deleted = true;
    save();
    log("Groupe archivé");
    refresh();
    return ok();
  }
  if (["trash", "recover", "purge"].includes(scope)) {
    const f = files.find((f) => f.key === target && !f.pending);
    if (!f || (f.bound && !f.gone) || Date.now() - f.ts < 3600000)
      return deny();
    if (scope === "purge") {
      if (!f.trash || Date.now() - f.trash < 7 * 86400000)
        return deny("Délai de restauration de 7 jours.");
      log("Purge confirmée");
      await storage.del(f.key);
      files.splice(files.indexOf(f), 1);
    } else {
      f.trash = scope === "trash" ? Date.now() : null;
      log(scope === "trash" ? "Corbeille" : "Récupération");
    }
    persist("files", files);
    return ok();
  }
  if (["hide", "restore", "edit", "delete"].includes(scope)) {
    const m = message(b.msgId, b.channel);
    if (!ch || ch.deleted || !m || m.type !== "msg" || m.removed) return deny();
    const text = clean(b.text, 2000);
    if (scope === "edit" && (!text || m.hidden))
      return deny("Texte requis ou message masqué");
    const entry = {
      before: m.text,
      after: scope === "edit" ? text : m.text,
      ts: Date.now(),
      by: u.id,
      reason,
      scope,
    };
    (versions[m.id] ??= []).push(entry);
    persist("versions", versions);
    if (scope === "edit") {
      m.text = text;
      m.adminEdit = true;
    } else m.hidden = scope !== "restore";
    if (scope === "delete") m.removed = true;
    if (m.file) {
      for (const f of files)
        if (f.url === m.file.url || f.parent === m.file.url)
          f.moderated = m.hidden;
      persist("files", files);
    }
    update(m);
    record("Modération · " + scope, u.id, m.id, reason);
    if (m.hidden) broadcast("delete", { channel: m.channel, id: m.id });
    else if (scope === "restore") broadcast("reload", { channel: m.channel });
    else broadcast("update", m);
    return ok();
  }
  return deny();
}
setInterval(() => {
  let dirty = false;
  for (const a of accounts)
    if (a.suspended && a.until && Date.now() >= a.until) {
      a.suspended = false;
      a.until = null;
      dirty = true;
      record("Fin de suspension", "system", a.id);
    }
  if (dirty) refresh();
}, 5000).unref();

const server = http.createServer(async (req, res) => {
  let url;
  try {
    url = new URL(req.url, "http://localhost");
  } catch {
    return res.writeHead(400).end();
  }
  const json = (code, obj) => {
    res.writeHead(code, { "Content-Type": "application/json" });
    res.end(JSON.stringify(obj));
  };

  try {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
    );
    const route = url.pathname,
      post = req.method === "POST";
    if (
      post &&
      global.redisStatus?.locked &&
      !["/logout", "/api"].includes(route)
    )
      return json(503, { error: global.redisStatus.message });
    if (
      post &&
      ((route !== "/upload" &&
        !/^application\/json\b/i.test(req.headers["content-type"] || "")) ||
        (route === "/upload" && req.headers["x-agora"] !== "upload") ||
        (req.headers.origin &&
          new URL(req.headers.origin).host !== req.headers.host))
    )
      return json(403, { error: "Origine refusée" });
    const fileName = route === "/" ? "index.html" : route.slice(1);
    if (
      !post &&
      /^(index\.html|font\.woff2|three\.js|scene\.js|admin\.js|admin\.css|app\.js|style\.css|logo\.svg|night\.svg|astro\.png)$/.test(
        fileName,
      )
    ) {
      const fp = path.join(__dirname, "public", fileName);
      const etag = '"' + fs.statSync(fp).mtimeMs + '"';
      res.setHeader("ETag", etag);
      res.setHeader("Cache-Control", "private, no-cache");
      if (req.headers["if-none-match"] === etag)
        return res.writeHead(304).end();
      res.setHeader(
        "Content-Type",
        {
          js: "text/javascript",
          html: "text/html",
          css: "text/css",
          woff2: "font/woff2",
          svg: "image/svg+xml",
          png: "image/png",
        }[fileName.split(".")[1]],
      );
      return fs
        .createReadStream(fp)
        .on("error", () => res.destroy())
        .pipe(res);
    }
    const token = req.headers.cookie?.match(
      /(?:^|; *)agora=([a-f0-9]{64})\b/,
    )?.[1];
    const session = sessions.get(token),
      account = session?.until > Date.now() ? session.account : null;
    const cookie = (value, age) =>
      res.setHeader(
        "Set-Cookie",
        "agora=" +
          value +
          "; Path=/; HttpOnly; SameSite=Lax; Max-Age=" +
          age +
          (process.env.SECURE_COOKIE === "1" ? "; Secure" : ""),
      );
    if (route === "/info")
      return json(200, {
        temporary: !!process.env.RENDER,
        protected: !!PASSWORD,
        me: account && self(account),
        test: !process.env.MAIL_RELAY && process.env.HOST === "127.0.0.1",
      });
    if (post && route === "/logout") {
      if (account) record("Déconnexion", account.id);
      revoke(token);
      cookie("", 0);
      return json(200, { ok: true });
    }
    if (
      post &&
      ["/login", "/register", "/password", "/code", "/reset"].includes(route)
    ) {
      const ip = ipOf(req);
      if (isBlocked(ip) || processing >= 1)
        return json(429, {
          error: "Trop de tentatives. Réessayez dans quelques minutes.",
        });
      const b = JSON.parse(await readBody(req));
      if (processing >= 1)
        return json(429, {
          error: "Connexion en cours, réessaie dans un instant.",
        });
      const name = clean(b.name, 25).normalize("NFC"),
        key = name.toLowerCase(),
        pass = b.password;
      const create = route === "/register",
        change = route === "/password";
      const email = clean(b.email, 255).toLowerCase();
      const memberSignup = create && !email;
      if (memberSignup && PASSWORD && !same(invitation(), b.invite))
        return json(403, {
          error:
            "Ouvre le lien d’invitation envoyé par un membre pour créer ton compte.",
        });
      if (route === "/reset" && !email) {
        const u = accounts.find((a) => a.key === key);
        if (
          !u ||
          admin(u) ||
          !u.recovery ||
          !same(u.recovery, sha(b.recovery).toString("hex"))
        ) {
          addFail(ip);
          return json(403, {
            error: "Pseudo ou code de récupération incorrect.",
          });
        }
        if (typeof pass !== "string" || pass.length < 10 || pass.length > 128)
          return json(400, { error: "10 à 128 caractères requis." });
        processing++;
        try {
          const salt = random(),
            hash = await derive(pass, salt);
          delete u.recovery;
          Object.assign(u, { salt, hash });
          commit();
          for (const [t, s] of sessions) if (s.account === u) revoke(t);
          return json(200, { ok: true });
        } finally {
          processing--;
        }
      }
      if (
        (create && !memberSignup) ||
        route === "/code" ||
        route === "/reset"
      ) {
        if (
          !owner(email) ||
          !process.env.MAIL_RELAY ||
          process.env.MAIL_SECRET?.length < 32 ||
          !process.env.MAIL_SECRET
        )
          return json(403, {
            error: "Vérification administrateur indisponible.",
          });
        if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(email))
          return json(400, { error: "Adresse e-mail invalide." });
        if (route === "/code") {
          const reset = b.purpose === "reset";
          if (!reset && PASSWORD && !same(PASSWORD, b.code)) {
            addFail(ip);
            return json(403, { error: "Code du salon incorrect." });
          }
          addFail("mail:" + ip);
          if (isBlocked("mail:" + ip))
            return json(429, {
              error: "Patiente avant de demander un autre code.",
            });
          if (!reset || accounts.some((x) => x.email === email))
            await emailCode(email, reset ? "reset" : "register");
          return json(200, { ok: true });
        }
        if (route === "/reset") {
          const u = accounts.find((a) => a.email === email);
          if (!u || !verify(email, "reset", b.otp)) {
            addFail(ip);
            return json(403, { error: "Code incorrect ou expiré." });
          }
          if (typeof pass !== "string" || pass.length < 10 || pass.length > 128)
            return json(400, { error: "10 à 128 caractères requis." });
          processing++;
          try {
            const salt = random(),
              hash = await derive(pass, salt);
            Object.assign(u, { salt, hash });
            commit();
            for (const [t, s] of sessions) if (s.account === u) revoke(t);
            return json(200, { ok: true });
          } finally {
            processing--;
          }
        }
      }

      if (change && !account) return json(401, { error: "Session expirée" });
      if (typeof pass !== "string" || pass.length < 10 || pass.length > 128)
        return json(400, { error: "Utilisez entre 10 et 128 caractères." });
      if (create && (!/^[\p{L}\d_.-]{3,24}$/u.test(name) || key === "salonbot"))
        return json(400, {
          error:
            "Pseudo de 3 à 24 lettres, chiffres, points, tirets ou underscores.",
        });
      if (create && !memberSignup && PASSWORD && !same(PASSWORD, b.code)) {
        addFail(ip);
        return json(403, { error: "Code du salon incorrect." });
      }
      const find = () =>
        accounts.find((x) =>
          create
            ? (!!email && x.email === email) || x.key === key
            : email.includes("@")
              ? x.email === email
              : x.key === key,
        );
      let user = change ? account : find();
      processing++;
      try {
        if (create) {
          if (!memberSignup && !verify(email, "register", b.otp)) {
            addFail(ip);
            return json(403, {
              error: "Code de vérification incorrect ou expiré.",
            });
          }
          const salt = random(),
            hash = await derive(pass, salt);
          if (find()) return json(409, { error: "Ce pseudo est déjà pris." });
          user = {
            email,
            verified:
              !memberSignup &&
              !!process.env.MAIL_RELAY &&
              !!process.env.MAIL_SECRET,
            created: Date.now(),
            friends: [],
            requests: [],
            blocks: [],
            stars: [],
            notes: [],
            id: crypto.randomUUID(),
            key,
            name,
            salt,
            hash,
            avatar: ["🌙", "🦊", "🐼", "✨", "🐸", "🪐", "🐱", "👾"][
              accounts.length % 8
            ],
            status: "online",
            about: "",
          };
          persist("accounts", [...accounts, user]);
          accounts.push(user);
        } else {
          const result = await derive(
            change ? String(b.old).slice(0, 128) : pass,
            user?.salt || random(),
          );
          if (!user || user.suspended || !same(result, user.hash)) {
            record("Connexion refusée", user?.id || "inconnu", "", "", "Refus");
            addFail(ip);
            return json(403, {
              error: "Identifiant ou mot de passe incorrect.",
            });
          }
          if (change) {
            const salt = random(),
              hash = await derive(pass, salt);
            if (!sessions.has(token) || !same(result, user.hash))
              return json(401, { error: "Session expirée" });
            persist(
              "accounts",
              accounts.map((x) => (x === user ? { ...user, salt, hash } : x)),
            );
            Object.assign(user, { salt, hash });
            for (const [t, v] of sessions)
              if (v.account === user && t !== token) revoke(t);
            return json(200, { ok: true });
          }
        }
        revoke(token);
        const t = random(),
          age = 604800;
        record(create ? "Inscription" : "Connexion", user.id);
        sessions.set(t, {
          agent: clean(req.headers["user-agent"], 200),
          account: user,
          until: Date.now() + age * 1000,
        });
        cookie(t, age);
        return json(200, { me: self(user) });
      } finally {
        processing--;
      }
    }
    if (!account || account.suspended)
      return json(401, { error: "Connexion requise." });
    if (post) {
      if (!account.rate || Date.now() - account.rate.start > 10000)
        Object.defineProperty(account, "rate", {
          value: { start: Date.now(), count: 0 },
          configurable: true,
        });
      if (++account.rate.count > 40)
        return json(429, { error: "Patientez quelques secondes." });
    }

    if (post && route === "/api") {
      const b = JSON.parse(await readBody(req)),
        u = account,
        id = u.id,
        v = lookup(b.target),
        ch = room(b.channel),
        action = b.action;
      const ok = (obj = {}) => json(200, obj),
        no = (error = "Accès refusé.") => json(403, { error });
      if (sessions.get(token) !== session || u.suspended) return no();
      if (
        global.redisStatus?.locked &&
        !["history", "usage", "devices"].includes(action)
      )
        return no(global.redisStatus.message);
      if (action === "admin")
        return await control({ session, u, b, ok, no, ip: ipOf(req) });
      if (action === "recovery" && !admin(u)) {
        if (isBlocked(ipOf(req)) || processing >= 1)
          return no("Patiente un instant.");
        processing++;
        try {
          if (
            !same(
              await derive(String(b.password || "").slice(0, 128), u.salt),
              u.hash,
            ) ||
            !sessions.has(token)
          ) {
            addFail(ipOf(req));
            return no("Mot de passe incorrect.");
          }
          const code = crypto.randomBytes(18).toString("base64url");
          u.recovery = sha(code).toString("hex");
          commit();
          return ok({ code });
        } finally {
          processing--;
        }
      }
      if (action === "devices")
        return ok({
          list: [...sessions.values()]
            .filter((s) => s.account === u)
            .map((s) => ({
              agent: s.agent,
              until: s.until,
              current: session === s,
            })),
        });
      if (action === "disconnect") {
        for (const [t, s] of sessions)
          if (s.account === u && s !== session) revoke(t);
        return ok();
      }
      if (action === "usage")
        return ok({
          used: usage(id),
          max: quota,
          global: admin(u) ? usage() : undefined,
          total,
        });
      if (action === "history") {
        if (!access(u, ch)) return no();
        return ok({
          items: page(
            u,
            ch.id,
            Number(b.before) || Number.MAX_SAFE_INTEGER,
            clean(b.filter, 150),
          ),
        });
      }
      if (action === "clear") u.notes = [];
      else if (action === "seen") {
        if (!access(u, ch)) return no();
        if (u.unread?.[ch.id]) {
          delete u.unread[ch.id];
          commit();
          personal(u, "counts", u.unread);
        }
        if (ch.members && !u.hidden) {
          ch.seen ??= {};
          ch.seen[id] = Date.now();
          save();
          broadcast("seen", { channel: ch.id, id, ts: ch.seen[id] });
        }
        return ok();
      } else if (action === "prefs") {
        u.hidden = !!b.hidden;
        u.private = !!b.private;
        u.mood = clean(b.mood, 50);
      } else if (action === "group") {
        const name = clean(b.name, 32);
        if (!name) return no("Nom obligatoire.");
        const c = {
          id: random(),
          name,
          topic: clean(b.topic, 100),
          category: "Groupes",
          members: [id],
          created: Date.now(),
          admins: [id],
          invited: [],
        };
        CHANNELS.push(c);
        refresh();
        return ok({ channel: c });
      } else if (action === "join" || action === "decline") {
        if (!ch?.invited?.includes(id) || ch.deleted) return no();
        ch.invited = ch.invited.filter((x) => x !== id);
        if (action === "join") ch.members.push(id);
      } else if (
        ["invite", "leave", "remove", "promote", "kick", "groupPhoto"].includes(
          action,
        )
      ) {
        if (!ch?.admins || ch.deleted || !access(u, ch)) return no();
        if (action === "leave") {
          ch.members = ch.members.filter((x) => x !== id);
          ch.admins = ch.admins.filter((x) => x !== id);
          if (!ch.members.length) ch.deleted = true;
          else if (!ch.admins.length) ch.admins.push(ch.members[0]);
        } else if (action === "remove" && ch.admins.includes(id))
          ch.deleted = true;
        else if (!ch.admins.includes(id)) return no();
        else if (action === "groupPhoto") {
          const f = files.find(
            (f) =>
              f.url === b.url &&
              f.owner === id &&
              f.channel === ch.id &&
              f.type.startsWith("image/") &&
              !f.bound &&
              !f.trash &&
              !f.gone,
          );
          if (!f || f.pending) return no();
          const prev = files.find((v) => v.url === ch.photo);
          if (prev) prev.gone = true;
          f.bound = true;
          ch.photo = f.url;
          persist("files", files);
        } else if (!v || v === u || blocked(u, v)) return no();
        else if (
          action === "invite" &&
          !ch.members.includes(v.id) &&
          !ch.invited.includes(v.id)
        ) {
          ch.invited.push(v.id);
          note(v, u.name + " t’invite dans " + ch.name);
        } else if (
          action === "promote" &&
          ch.members.includes(v.id) &&
          !ch.admins.includes(v.id)
        )
          ch.admins.push(v.id);
        else if (action === "kick" && !ch.admins.includes(v.id))
          ch.members = ch.members.filter((x) => x !== v.id);
        else return no();
        record("Groupe · " + action, id, ch.id, clean(b.target, 60));
        if (ch.deleted) {
          for (const f of files) if (f.channel === ch.id) f.gone = true;
          persist("files", files);
          record("Groupe archivé", ch.id);
        }
      } else if (v && v !== u) {
        const other = v.id;
        if (action === "cancelRequest") {
          v.requests = v.requests.filter((x) => x !== id);
          refresh();
          return ok();
        }
        if (action === "report") {
          if (
            b.msgId &&
            (!access(u, ch) || message(b.msgId, b.channel)?.userId !== other)
          )
            return no();
          if (!clean(b.text, 300)) return no("Précise le motif.");
          reports.unshift({
            id: random(),
            by: id,
            msgId: b.msgId ? clean(b.msgId, 32) : undefined,
            channel: b.msgId ? ch.id : undefined,
            target: other,
            text: clean(b.text, 300),
            ts: Date.now(),
          });
          persist("reports", reports);
          return ok();
        } else if (action === "unblock")
          u.blocks = u.blocks.filter((x) => x !== other);
        else if (action === "block" || action === "unfriend") {
          for (const [a, z] of [
            [u, v],
            [v, u],
          ]) {
            a.friends = a.friends.filter((x) => x !== z.id);
            a.requests = a.requests.filter((x) => x !== z.id);
          }
          if (action === "block" && !u.blocks.includes(other))
            u.blocks.push(other);
        } else if (blocked(u, v) || v.suspended) return no();
        else if (
          action === "friend" &&
          !v.friends.includes(id) &&
          !v.requests.includes(id)
        ) {
          v.requests.push(id);
          note(v, u.name + " souhaite devenir ton ami.");
        } else if (
          ["accept", "reject"].includes(action) &&
          u.requests.includes(other)
        ) {
          u.requests = u.requests.filter((x) => x !== other);
          v.requests = v.requests.filter((x) => x !== id);
          if (action === "accept") {
            u.friends.push(other);
            v.friends.push(id);
            note(v, u.name + " a accepté ta demande.");
          }
        } else if (action === "dm") {
          if (v.private && !v.friends.includes(id))
            return no(
              "Cette personne accepte uniquement les messages de ses amis.",
            );
          let c = CHANNELS.find(
            (x) => x.dm && x.members.includes(id) && x.members.includes(other),
          );
          if (!c) {
            c = {
              id: random(),
              category: "Messages privés",
              topic: "Conversation privée",
              dm: true,
              members: [id, other],
            };
            CHANNELS.push(c);
            refresh();
          }
          return ok({ channel: { ...c, name: v.name } });
        } else return no("Action déjà effectuée ou indisponible.");
      } else return no();
      refresh();
      return ok();
    }
    if (route.startsWith("/uploads/") && !post) {
      const f = files.find((f) => f.url === route);
      if (
        !f ||
        f.gone ||
        f.pending ||
        f.trash ||
        f.moderated ||
        (f.parent &&
          !files.some((p) => p.url === f.parent && p.bound && !p.gone)) ||
        (!f.bound && !f.trash && f.owner !== account.id) ||
        (f.channel && !access(account, room(f.channel))) ||
        blocked(account, lookup(f.owner))
      )
        return noFile();
      function noFile() {
        return json(404, { error: "Fichier indisponible" });
      }
      const data = await storage.get(f.key);
      if (
        f.gone ||
        !sessions.has(token) ||
        (f.channel && !access(account, room(f.channel)))
      )
        return noFile();
      res.setHeader("Content-Security-Policy", "default-src 'none'; sandbox");
      res.setHeader("Content-Type", f.type);
      if (f.type.startsWith("application"))
        res.setHeader(
          "Content-Disposition",
          "attachment; filename*=UTF-8''" + encodeURIComponent(f.name),
        );
      return res.end(data);
    }
    if (post && route === "/upload") {
      const size = Number(req.headers["content-length"]),
        id = account.id,
        ch = url.searchParams.get("channel");
      if (
        !size ||
        size > maxFile ||
        usage() + size > total ||
        usage(id) + size > quota ||
        files.filter((f) => f.pending).length >= 2
      )
        return json(413, {
          error: "Limite de taille, de transferts ou de stockage atteinte.",
        });
      if (ch && (!access(account, room(ch)) || !writable(account, room(ch))))
        return json(403, { error: "Salon inaccessible" });
      const key = random(),
        f = {
          key,
          owner: id,
          channel: ch,
          size,
          ts: Date.now(),
          url: "/uploads/" + key,
          name: clean(url.searchParams.get("name"), 120) || "fichier",
          pending: true,
        };
      files.push(f);
      persist("files", files);
      try {
        const parts = [];
        let n = 0;
        for await (const part of req) {
          n += part.length;
          if (n > size) throw Error();
          parts.push(part);
        }
        const data = Buffer.concat(parts);
        f.type = storage.identify(data);
        if (n !== size || !f.type || (!ch && !f.type.startsWith("image/")))
          return json(415, {
            error: "Format non pris en charge ou fichier invalide.",
          });
        const extensions = {
          "image/jpeg": "jpg",
          "image/png": "png",
          "image/gif": "gif",
          "image/webp": "webp",
          "video/mp4": "mp4",
          "video/webm": "webm",
          "application/zip": "zip",
          "application/pdf": "pdf",
        };
        const ext = extensions[f.type];
        if (!f.name.toLowerCase().endsWith("." + ext)) f.name += "." + ext;
        await storage.put(key, data);
        if (usage() >= total * 0.8)
          record("Stockage supérieur à 80 %", "system");
        f.pending = false;
        const th = files.find(
          (t) =>
            t.url === url.searchParams.get("thumb") &&
            t.owner === id &&
            t.channel === ch &&
            !t.pending &&
            !t.bound &&
            !t.trash &&
            !t.gone &&
            t.type === "image/webp" &&
            !t.thumb,
        );
        if (th && ch) {
          f.thumb = th.url;
          th.bound = true;
          th.parent = f.url;
        }
        return json(200, { url: f.url });
      } finally {
        if (f.pending) {
          f.gone = true;
          f.pending = false;
        }
        persist("files", files);
      }
    }

    if (post && route === "/channels")
      return json(403, { error: "Utilise AGORA ADMIN pour gérer les salons." });
    // Flux temps réel (Server-Sent Events)
    if (req.method === "GET" && url.pathname === "/events") {
      res.writeHead(200, {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no",
      });
      res.write("retry: 2000\n\n");

      clients.set(res, { res, account, token });
      send(res, "init", {
        channels: rooms(account),
        social: social(account),
        users: users(account),
      });
      broadcast("users");
      res.on("close", () => {
        clients.delete(res);
        broadcast("users");
      });
      return;
    }
    // Actions : envoyer, modifier, supprimer, réagir, "en train d'écrire"
    if (req.method === "POST" && url.pathname === "/act") {
      let b;
      try {
        b = JSON.parse(await readBody(req));
      } catch {
        res.writeHead(400).end();
        return;
      }
      const uid = account.id,
        c = account,
        ch = b.channel,
        channel = room(ch);
      if (
        !access(account, channel) ||
        (!writable(account, channel) &&
          !["star", "delete"].includes(b.action)) ||
        sessions.get(token) !== session
      )
        return json(403, { error: "Salon inaccessible" });
      const find = () => {
        const m = message(b.msgId, ch);
        return m && allowed(c, m) ? m : null;
      };
      const bot = (text) =>
        push({
          type: "msg",
          channel: ch,
          userId: "bot",
          from: "SalonBot",
          avatar: "🤖",
          bot: true,
          text,
        });
      const pick = (a) => a[Math.floor(Math.random() * a.length)];
      let t = String(b.text || "")
        .replace(/\r\n/g, "\n")
        .trim()
        .slice(0, TEXT_MAX);
      const who = c.name;
      if (channel.dm && b.action === "send") {
        const other = lookup(channel.members.find((id) => id !== uid));
        if (other.private && !other.friends.includes(uid))
          return json(403, { error: "Messages réservés aux amis." });
      }
      const user = {
        type: "msg",
        channel: ch,
        userId: uid,
        from: who,
        avatar: c.avatar,
      };
      const m = ["edit", "delete", "react", "star", "pin"].includes(b.action)
        ? find()
        : null;
      if (b.action === "typing")
        broadcast("typing", { channel: ch, userId: uid, name: who });
      else if (b.action === "profile") {
        const name = clean(b.name, 24),
          key = name.toLowerCase();
        if (
          !/^[\p{L}\d_.-]{3,24}$/u.test(name) ||
          key === "salonbot" ||
          accounts.some((a) => a !== c && a.key === key)
        )
          return json(409, { error: "Pseudo indisponible ou invalide" });
        c.name = name;
        c.key = key;
        if (c.avatar !== b.avatar) {
          const f = files.find(
            (f) =>
              f.url === b.avatar &&
              f.owner === uid &&
              !f.channel &&
              !f.gone &&
              !f.bound &&
              !f.trash &&
              !f.pending,
          );
          if (f || b.avatar === "🙂") {
            const old = files.find((x) => x.url === c.avatar);
            if (old) old.gone = true;
            if (f) f.bound = true;
            c.avatar = b.avatar;
            persist("files", files);
          }
        }
        refresh();
        c.status = ["online", "away", "busy"].includes(b.status)
          ? b.status
          : "online";
        c.about = clean(b.about, 120);
        commit();
        broadcast("users");
      } else if (b.action === "edit" && m && m.userId === uid && t) {
        m.text = t;
        m.edited = true;
        broadcast("update", m);
      } else if (b.action === "delete" && m && m.userId === uid) {
        db.prepare("DELETE FROM messages WHERE n=?").run(m.n);
        if (m.file) {
          const f = files.find((x) => x.url === m.file.url);
          if (f) {
            f.gone = true;
            const t = files.find((t) => t.parent === f.url);
            if (t) t.gone = true;
          }
          persist("files", files);
        }
        broadcast("delete", { channel: ch, id: m.id });
      } else if (
        b.action === "pin" &&
        m &&
        (!channel.admins || channel.admins.includes(uid))
      ) {
        m.pinned = !m.pinned;
        broadcast("update", m);
      } else if (b.action === "star" && m) {
        c.stars = c.stars.includes(m.id)
          ? c.stars.filter((x) => x !== m.id)
          : [m.id, ...c.stars];
        commit();
        personal(c, "social", social(c));
      } else if (b.action === "react" && m) {
        const e = clean(b.emoji, 8);
        m.reactions = m.reactions || {};
        if (
          e &&
          !Object.hasOwn(Object.prototype, e) &&
          (m.reactions[e] || Object.keys(m.reactions).length < 20)
        ) {
          const l = (m.reactions[e] = m.reactions[e] || []),
            i = l.indexOf(uid);
          if (i < 0) l.push(uid);
          else l.splice(i, 1);
          if (!l.length) delete m.reactions[e];
          broadcast("update", m);
        }
      } else if (
        b.action === "send" &&
        (t || (typeof b.image === "string" && b.image.startsWith("/uploads/")))
      ) {
        const cmd = !b.image && t.match(/^\/(\w+)\s*([\s\S]*)$/);
        const k = cmd && cmd[1].toLowerCase(),
          a = cmd ? cmd[2].trim() : "";
        if (k === "roll") {
          const r = a.match(/^(\d{1,2})d(\d{1,4})$/i),
            n = r ? +r[1] : 1,
            f = r ? +r[2] : 6;
          if (n >= 1 && f >= 2) {
            const d = Array.from(
              { length: n },
              () => 1 + Math.floor(Math.random() * f),
            );
            bot(
              `🎲 ${who} lance ${n}d${f} : ${d.join(" + ")} = **${d.reduce((x, y) => x + y)}**`,
            );
          }
        } else if (k === "flip")
          bot(`🪙 ${who} lance une pièce : **${pick(["Pile", "Face"])}**`);
        else if (k === "8ball") bot(`🎱 ${a || "…"} → **${pick(BALL)}**`);
        else if (
          k === "choose" &&
          a.split("|").filter((x) => x.trim()).length > 1
        )
          bot(
            `🤔 ${who}, je choisis : **${pick(
              a
                .split("|")
                .map((x) => x.trim())
                .filter(Boolean),
            )}**`,
          );
        else if (k === "confetti") {
          broadcast("confetti", { channel: ch });
          bot(`🎉 ${who} lance des confettis !`);
        } else {
          if (k === "me" && a) {
            user.me = true;
            t = a;
          } else if (k === "shrug") t = (a + " ¯\\_(ツ)_/¯").trim();
          else if (k === "tableflip") t = (a + " (╯°□°)╯︵ ┻━┻").trim();
          else if (k === "unflip") t = (a + " ┬─┬ ノ( ゜-゜ノ)").trim();
          const r = message(b.replyTo, ch);
          if (r && allowed(c, r))
            user.replyTo = {
              id: r.id,
              userId: r.userId,
              from: r.from,
              text: String(r.text || "").slice(0, 90),
            };
          user.text = t;
          if (b.image) {
            const f = files.find(
              (f) =>
                f.url === b.image &&
                f.owner === uid &&
                f.channel === ch &&
                !f.gone &&
                !f.pending &&
                !f.bound &&
                !f.trash &&
                !f.pending,
            );
            if (!f) return json(400, { error: "Fichier indisponible" });
            user.file = {
              url: f.url,
              thumb: f.thumb,
              name: f.name,
              size: f.size,
              type: f.type,
            };
            if (f.type.startsWith("image/")) user.image = f.url;
            f.bound = true;
            persist("files", files);
          }
          push(user);
        }
      } else return json(403, { error: "Action impossible." });
      res.writeHead(204).end();
      return;
    }

    res.writeHead(404).end("Introuvable");
  } catch {
    if (!res.headersSent)
      return json(400, {
        error:
          "Opération impossible. Vérifie les informations ou la configuration du serveur.",
      });
    res.end();
  }
});

setInterval(() => {
  for (const [key, v] of sessions)
    if (v.until <= Date.now()) sessions.delete(key);
  for (const [ip, f] of fails)
    if (Date.now() - f.t > FAIL_WINDOW_MS) fails.delete(ip);
  for (const { res, token } of clients.values())
    if (!sessions.has(token)) res.end();
    else res.write(": ping\n\n");
}, 15000);
function lanAddresses() {
  const out = [];
  for (const [name, list] of Object.entries(os.networkInterfaces())) {
    for (const n of list || []) {
      if ((n.family === "IPv4" || n.family === 4) && !n.internal) {
        const virtual =
          /vethernet|virtualbox|vmware|wsl|docker|hyper-v|vpn|tailscale|zerotier|bluetooth|loopback/i.test(
            name,
          );
        const good =
          !virtual &&
          /wi-?fi|wlan|wireless|ethernet|^eth|en0|wlp|enp/i.test(name);
        out.push({
          name,
          address: n.address,
          score: good ? 2 : virtual ? 0 : 1,
        });
      }
    }
  }
  return out.sort((a, b) => b.score - a.score);
}

(async () => {
  console.log("");
  PASSWORD = process.env.PASSWORD || "";
  if (REQUIRE_PW && PASSWORD.length < 6)
    throw Error("Définir PASSWORD (6 caractères minimum)");

  server.listen(PORT, process.env.HOST || "0.0.0.0", () => {
    const addrs = lanAddresses();
    console.log("\n  ============================================");
    console.log("   Messagerie prête.");
    console.log(
      PASSWORD
        ? "   Protection : mot de passe activé"
        : "   Protection : inscriptions ouvertes",
    );
    console.log(
      process.env.RENDER ? "   Sauvegarde : activée" : "   Sauvegarde : locale",
    );
    console.log("  ============================================\n");
    if(process.env.RENDER)return;
    console.log(`  Sur cet ordinateur : http://localhost:${PORT}\n`);
    if (process.env.HOST === "127.0.0.1") console.log("  Mode local");
    else if (addrs.length) {
      console.log(
        `  ADRESSE À DONNER AUX AUTRES (même wifi) :\n\n      http://${addrs[0].address}:${PORT}\n`,
      );
      if (addrs.length > 1) {
        console.log("  Si elle ne marche pas, essayez celles-ci :");
        addrs
          .slice(1)
          .forEach((a) =>
            console.log(`      http://${a.address}:${PORT}   (${a.name})`),
          );
        console.log("");
      }
    } else {
      console.log(
        "  Aucune connexion réseau détectée : connectez-vous au wifi.\n",
      );
    }
    console.log("  Ctrl+C pour arrêter.\n");

    // Ouvre le navigateur maintenant que le serveur écoute vraiment
    if (process.env.OPEN_BROWSER !== "0") {
      const u = `http://localhost:${PORT}`;
      const cmd =
        process.platform === "win32"
          ? `start "" "${u}"`
          : process.platform === "darwin"
            ? `open "${u}"`
            : `xdg-open "${u}"`;
      require("child_process").exec(cmd, () => {});
    }
  });
})();
