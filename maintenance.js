// Outils hors ligne. Aucune commande ne remplace un fichier existant.
const fs = require("node:fs"),
  path = require("node:path");
const { DatabaseSync, backup } = require("node:sqlite");
const root = process.env.DATA_DIR || path.join(__dirname, "data");
const stamp = new Date().toISOString().replaceAll(":", "-");
async function run() {
  const mode = process.argv[2];
  const dest = path.resolve(
    process.env.BACKUP_DIR || path.join(__dirname, "backups"),
    stamp,
  );
  if (!["export-redis", "backup", "prepare-import"].includes(mode))
    throw Error("Choisir export-redis, backup ou prepare-import");
  fs.mkdirSync(dest, { recursive: true });
  if (mode === "export-redis") {
    const { UPSTASH_REDIS_REST_URL: url, UPSTASH_REDIS_REST_TOKEN: token } =
      process.env;
    if (!url?.startsWith("https://") || !token)
      throw Error("Configuration Upstash manquante");
    const r = await fetch(url, {
      method: "POST",
      redirect: "error",
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(["GET", "salon-history"]),
    });
    if (!r.ok) throw Error("Lecture impossible");
    const v = await r.json();
    if (!v.result || !JSON.parse(v.result).history)
      throw Error("Aucun historique trouvé");
    fs.writeFileSync(path.join(dest, "legacy.json"), v.result, {
      flag: "wx",
      mode: 0o600,
    });
  } else if (mode === "backup") {
    const db = new DatabaseSync(path.join(root, "agora.sqlite"), {
      readOnly: true,
    });
    await backup(db, path.join(dest, "agora.sqlite"));
    db.close();
    if (fs.existsSync(path.join(root, "uploads")))
      fs.cpSync(path.join(root, "uploads"), path.join(dest, "uploads"), {
        recursive: true,
        errorOnExist: true,
        force: false,
      });
    else console.log("Aucun dossier de fichiers à sauvegarder.");
  } else {
    const data = JSON.parse(fs.readFileSync(process.argv[3], "utf8"));
    console.log(prepareImport(data,path.join(dest,"agora.sqlite")), "messages importés dans une copie.");
  }
  console.log(dest);
}
function prepareImport(data,file){
    if (
      !Array.isArray(data.channels) ||
      !data.channels.some((c) => c.id === "general")
    )
      throw Error("Export v1 incompatible");
    const channels = data.channels.map((c) => {
      if (!/^[a-z0-9-]+$/.test(c.id)) throw Error("Salon invalide");
      return {
        id: c.id,
        name: String(c.name),
        category: String(c.category || "Discussion"),
        topic: String(c.topic || ""),
      };
    });
    
    fs.closeSync(fs.openSync(file, "wx"));
    const db = new DatabaseSync(file);
    db.exec(
      "BEGIN; CREATE TABLE state(id TEXT PRIMARY KEY,body TEXT NOT NULL); CREATE TABLE messages(n INTEGER PRIMARY KEY AUTOINCREMENT,channel TEXT NOT NULL,body TEXT NOT NULL)",
    );
    db.prepare("INSERT INTO state VALUES(?,?)").run(
      "channels",
      JSON.stringify(channels),
    );
    let n = 0;
    const insert = db.prepare(
      "INSERT INTO messages(n,channel,body) VALUES(?,?,?)",
    );
    for (const ch of channels) {
      const ids = new Map();
      for (const old of data.history[ch.id] || []) {
        const m = {
          n: ++n,
          id: "m" + n,
          type: old.type === "system" ? "system" : "msg",
          userId: "legacy-" + old.userId,
          channel: ch.id,
          from: String(old.from || "Archive") + " · archive",
          avatar: "📦",
          ts: Number(old.ts) || Date.now(),
          text:
            String(old.text || "") +
            (old.image ? " [image v1 à récupérer séparément]" : ""),
          edited: !!old.edited,
        };
        if (old.replyTo && ids.has(old.replyTo.id))
          m.replyTo = {
            id: ids.get(old.replyTo.id),
            text: String(old.replyTo.text || ""),
            from: String(old.replyTo.from || "Archive"),
          };
        ids.set(old.id, m.id);
        insert.run(n, ch.id, JSON.stringify(m));
      }
    }
    db.exec("COMMIT");
    db.close();
    return n;
}
module.exports={prepareImport};
if(require.main===module)run().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
