// Une seule instance. Instantané des métadonnées et messages, jamais des fichiers.
const { DatabaseSync } = require("node:sqlite");
const fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os"),
  z = require("node:zlib");
const env = process.env;
const key = "agora:v2:free",
  limit = 72000;
const pack = (data) => z.gzipSync(JSON.stringify(data)).toString("base64");
const unpack = (text) =>
  JSON.parse(
    z.gunzipSync(Buffer.from(text, "base64"), { maxOutputLength: 16000000 }),
  );
function snapshot(db) {
  return pack({
    state: db.prepare("SELECT id,body FROM state ORDER BY id").all(),
    messages: db
      .prepare("SELECT n,channel,body FROM messages ORDER BY n")
      .all(),
    seq:
      db.prepare("SELECT seq FROM sqlite_sequence WHERE name='messages'").get()
        ?.seq || 0,
  });
}
function restoreSnapshot(db, value) {
  const { state, messages, seq } = unpack(value);
  db.exec(
    "BEGIN; CREATE TABLE state(id TEXT PRIMARY KEY,body TEXT NOT NULL); CREATE TABLE messages(n INTEGER PRIMARY KEY AUTOINCREMENT,channel TEXT NOT NULL,body TEXT NOT NULL)",
  );
  const insert = db.prepare("INSERT INTO state VALUES(?,?)");
  for (const row of state) insert.run(row.id, row.body);
  const add = db.prepare("INSERT INTO messages VALUES(?,?,?)");
  for (const m of messages) add.run(m.n, m.channel, m.body);
  db.prepare("DELETE FROM sqlite_sequence WHERE name='messages'").run();
  db.prepare("INSERT INTO sqlite_sequence VALUES('messages',?)").run(seq);
  db.exec("COMMIT");
}
async function start() {
  if (
    env.FREE_LIMITS_CONFIRMED !== "1" ||
    !env.UPSTASH_REDIS_REST_TOKEN ||
    !/^https:\/\/[a-z0-9.-]+\.upstash\.io\/?$/i.test(
      env.UPSTASH_REDIS_REST_URL || "",
    )
  )
    throw Error("Configuration gratuite non confirmée. Voir le guide.");
  const remote = async (cmd) => {
    const r = await fetch(env.UPSTASH_REDIS_REST_URL, {
      method: "POST",
      headers: {
        Authorization: "Bearer " + env.UPSTASH_REDIS_REST_TOKEN,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(cmd),
      signal: AbortSignal.timeout(7000),
      redirect: "error",
    });
    if (!r.ok) throw Error("Upstash indisponible");
    const json = await r.json();
    if (json.error || !Object.hasOwn(json, "result"))
      throw Error("Requête Upstash refusée");
    return json.result;
  };
  const raw = await remote(["GET", key]);
  if (!raw && env.FIRST_RUN!=="import" && env.FIRST_RUN!=="empty")
    throw Error("Aucune sauvegarde v2. Voir FIRST_RUN dans README.md.");
  let version = raw ? JSON.parse(raw).v : "",
    prev = raw ? JSON.parse(raw).data : null;
  if (raw && (!version || !prev)) throw Error("Sauvegarde illisible");
  env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "agora-"));
  const file = path.join(env.DATA_DIR, "agora.sqlite");
  if(!raw){
 const old=await remote(['GET','salon-history'])
 if(env.FIRST_RUN==='import'){
 if(!old)throw Error('Historique salon-history introuvable. Vérifier la base et FIRST_RUN.')
 const count=require('./maintenance').prepareImport(JSON.parse(old),file)
 console.log('Import v1 en copie :',count,'messages. Source conservée.')
 }else if(old)throw Error('Historique v1 détecté. Sauvegarder puis utiliser FIRST_RUN=import.')
 }
  if (prev) {
    const target = new DatabaseSync(file);
    restoreSnapshot(target, prev);
    target.close();
  }
  const status = (global.redisStatus = {
    message: prev
      ? "Restauration Redis effectuée"
      : "Première sauvegarde en attente",
    limit,
  });
  require("./app-server");
  const db = new DatabaseSync(file, { readOnly: true });
  const script =
    "local old=redis.call('GET',KEYS[1]); if (old and cjson.decode(old).v or '') ~= ARGV[1] then return 0 end; redis.call('SET',KEYS[1],ARGV[2]);return 1";
  let pending;
  async function sync() {
    if (pending) await pending;
    pending = (async () => {
      try {
        const data = snapshot(db);
        status.size = data.length;
        if (data.length > limit) throw Error("Limite de sauvegarde atteinte");
        if (data !== prev) {
          const v = require("node:crypto").randomUUID();
          if (
            (await remote([
              "EVAL",
              script,
              "1",
              key,
              version,
              JSON.stringify({ v, data }),
            ])) !== 1
          )
            throw Error("Conflit de version");
          version = v;
          prev = data;
        }
        status.locked = data.length > limit * 0.85;
        status.message =
          (status.locked
            ? "Lecture seule • seuil de précaution • "
            : "Synchronisé • ") +
          data.length +
          " / " +
          limit +
          " octets compressés";
      } catch {
        status.locked = true;
        status.message = "Échec de sauvegarde. Écritures suspendues.";
        console.error(status.message);
      }
    })();
    return pending;
  }
  await sync();
  if(status.locked)throw Error(status.message);console.log("Sauvegarde v2 vérifiée. Retirer FIRST_RUN après le premier démarrage.");
  setInterval(sync, 60000);
  process.once("SIGTERM", async () => {
    status.locked = true;
    await sync();
    process.exit(status.locked ? 1 : 0);
  });
}
module.exports = { snapshot, restoreSnapshot, start };
if (require.main === module)
  start().catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
