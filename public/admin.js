import * as T from "./three.js";
function core(box) {
  let renderer;
  try {
    renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
  } catch {
    box.textContent = "✦";
    return () => {};
  }
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(42, 1, 0.1, 80);
  camera.position.z = 6.5;
  const node = new T.Group();
  scene.add(node);
  const add = (g, m) => {
    const a = new T.Mesh(g, m);
    node.add(a);
    return a;
  };
  add(
    new T.IcosahedronGeometry(1.16, 1),
    new T.MeshNormalMaterial({ flatShading: true }),
  );
  add(
    new T.IcosahedronGeometry(1.53, 2),
    new T.MeshBasicMaterial({
      wireframe: true,
      color: 0x9586ff,
      transparent: true,
      opacity: 0.32,
    }),
  );
  for (let i = 0; i < 3; i++) {
    const m = add(
      new T.TorusGeometry(1.83 + i * 0.18, 0.018, 8, 128),
      new T.MeshBasicMaterial({ color: [0xb399ff, 0x4fe3ff, 0x7667ff][i] }),
    );
    m.rotation.set(i + 0.6, i * 0.6, 0.5);
  }
  const pts = new T.BufferGeometry();
  pts.setAttribute(
    "position",
    new T.Float32BufferAttribute(
      Array.from({ length: 1600 * 3 }, () => Math.random() * 7 - 3.5),
      3,
    ),
  );
  scene.add(
    new T.Points(pts, new T.PointsMaterial({ color: 0xb5baff, size: 0.017 })),
  );
  renderer.setSize(520, 520, false);
  box.append(renderer.domElement);
  let id,
    prev = 0;
  function frame(t) {
    if (!box.isConnected) return;
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
      id = requestAnimationFrame(frame);
    if (t - prev < 36) return;
    prev = t;
    node.rotation.y = t * 0.00037;
    node.rotation.z = t * 0.00019;
    renderer.render(scene, camera);
  }
  frame(100);
  return () => {
    cancelAnimationFrame(id);
    scene.traverse((o) => {
      o.geometry?.dispose();
      o.material?.dispose();
    });
    renderer.dispose();
  };
}
export async function openAdmin({ api, toast, el, btn }) {
  const call = (op, data = {}) => api("admin", { op, ...data });
  let data = await call("stats"),
    stop = () => {},
    page = 0;
  const root = el("section");
  root.id = "control";
  const side = el("aside"),
    top = el("div", "ac-top"),
    body = el("div", "ac-body"),
    main = el("div", "workspace"),
    nav = el("div", "ac-nav");
  const title = el("h1"),
    logo = el("div", "ac-brand", "AGORA"),
    mark = el("img");
  mark.src = "/logo.svg";
  logo.prepend(mark);
  logo.append(el("small", null, "ADMIN"));
  side.append(
    logo,
    nav,
    el("small", null, "AGORA ADMINISTRATOR"),
    el("strong", null, "SUPER ADMIN 👑"),
    el("small", null, data.email),
  );
  function close() {
    stop();
    clearTimeout(timer);
    root.remove();
    call("lock").catch(() => {});
  }
  const timer = setTimeout(close, 895000);
  const button = (t, f, c = "ac-btn") => btn(t, f, c);
  top.append(
    title,
    button("↻ Actualiser", () => refresh()),
    button("Retour au chat", close, "ac-btn exit"),
  );
  main.append(top, body);
  root.append(side, main);
  document.body.append(root);
  const date = (n) => new Date(n).toLocaleString("fr-FR"),
    who = (id) => data.accounts.find((a) => a.id === id)?.name || id;
  const bytes = (n) =>
    n < 1000000 ? Math.ceil(n / 1000) + " Ko" : (n / 1e6).toFixed(2) + " Mo";
  const text = (t) => el("p", null, t),
    name = (t) => el("h3", null, t),
    row = (...items) => {
      const r = el("div", "ac-row");
      r.append(...items);
      return r;
    };
  function card(...items) {
    const c = el("section", "ac-card");
    c.append(...items);
    return c;
  }
  const input = (hint, val = "") => {
    const i = el("input");
    i.placeholder = i.title = hint;
    i.value = val;
    return i;
  };
  function select(options, value) {
    const s = el("select");
    options.forEach(([v, t]) => s.add(new Option(t, v)));
    if (value !== undefined) s.value = value;
    return s;
  }
  function form(title, fields, submit) {
    const d = el("dialog", "ac-dialog");
    const f = el("form");
    d.append(f);
    f.append(name(title));
    for (const [label, i] of fields) {
      const l = el("label", null, label);
      l.append(i);
      f.append(l);
    }
    const error = text("");
    error.className = "error";
    const send = el("button", "primary", "Confirmer");
    f.append(
      error,
      row(
        button("Annuler", () => d.close()),
        send,
      ),
    );
    root.append(d);
    d.onclose = () => d.remove();
    f.onsubmit = async (e) => {
      e.preventDefault();
      send.disabled = true;
      try {
        await submit();
        d.close();
      } catch (err) {
        error.textContent = err.message;
      } finally {
        send.disabled = false;
      }
    };
    d.showModal();
  }
  const action = (title, op, base, fields = [], extra = () => ({})) => {
    const reason = input("Motif détaillé, 6 caractères minimum");
    form(title, [...fields, ["Justification", reason]], async () => {
      await call(op, {
        ...base,
        ...extra(),
        reason: reason.value,
        confirm: true,
      });
      toast("Action enregistrée");
      await refresh();
    });
  };
  async function refresh() {
    data = await call("stats");
    show(page);
  }
  const labels = [
    "Vue d’ensemble",
    "Utilisateurs",
    "Serveurs",
    "Modération",
    "Supervision MP",
    "Signalements",
    "Groupes",
    "Stockage",
    "Journal",
    "Notifications",
    "Simulateur 3D",
  ];
  const glyph = ["◈", "◎", "▦", "✎", "◉", "⚑", "◌", "◫", "≡", "♢", "✧"];
  function show(i) {
    stop();
    page = i;
    body.replaceChildren();
    body.scrollTop = 0;
    title.textContent = labels[i];
    nav.replaceChildren();
    labels.forEach((t, j) => {
      const b = button(t, () => show(j), "ac-tab" + (j === i ? " chosen" : ""));
      b.prepend(el("span", null, glyph[j]));
      if (j === 9) {
        const n = data.audit.filter((x) => x.ts > (data.read || 0)).length;
        if (n) b.append(el("b", null, n));
      }
      nav.append(b);
    });
    [
      overview,
      users,
      servers,
      () => moderate(false),
      () => moderate(true),
      reports,
      groups,
      storage,
      logs,
      notifications,
      simulator,
    ][i]();
  }
  function overview() {
    const banner = card(),
      orb = el("div", "orb"),
      headline = el("div", "ac-headline");
    banner.classList.add("banner");
    headline.append(
      el("small", null, "AGORA  /  CENTRE DE CONTRÔLE"),
      el("h2", null, "Activité du réseau"),
      text(
        (data.render ? "Processus Render" : "Serveur local") +
          " • En ligne depuis " +
          Math.floor(data.uptime / 60) +
          " min",
      ),
      row(
        el("b", "live", "●  Connecté"),
        el("span", null, bytes(data.ram) + " de RAM"),
      ),
    );
    banner.append(headline, orb);
    body.append(banner);
    stop = core(orb);
    const grid = el("div", "ac-grid");
    for (const [label, n, index] of [
      ["Membres", data.accounts.length, 1],
      [
        "En ligne",
        data.accounts.filter((a) => a.status !== "offline").length,
        1,
      ],
      ["Messages", data.count, 3],
      ["Conversations", data.conversations, 2],
      ["Groupes", data.rooms.filter((r) => r.admins).length, 6],
      ["Signalements", data.reports.filter((r) => !r.done).length, 5],
      ["Sanctions actives", data.accounts.filter((a) => a.suspended).length, 1],
      ["Fichiers", bytes(data.used), 7],
    ]) {
      const b = button("", () => show(index), "ac-card metric");
      b.append(el("small", null, label), el("strong", null, n));
      grid.append(b);
    }
    const graph = card(),
      list = card(name("Dernières actions")),
      two = el("div", "ac-two");
    function plot(key) {
      const g = el("div", "bars"),
        max = Math.max(...data.bars.map((x) => x[key]), 1);
      for (const x of data.bars) {
        const col = el("button");
        const bar = el("i");
        bar.style.height = (100 * x[key]) / max + "px";
        col.append(
          el("b", null, x[key]),
          bar,
          el("small", null, x.day.slice(8) + "/" + x.day.slice(5, 7)),
        );
        col.title = x.day + " UTC";
        col.onclick = () =>
          toast(
            x.day +
              " · " +
              x[key] +
              " " +
              (key === "users" ? "inscriptions" : "messages"),
          );
        g.append(col);
      }
      graph.replaceChildren(
        row(
          name("7 jours"),
          button("Messages", () => plot("messages")),
          button("Inscriptions", () => plot("users")),
        ),
        g,
      );
    }
    plot("messages");
    for (const a of data.audit.slice(0, 4))
      list.append(row(el("b", null, a.event), el("small", null, date(a.ts))));
    two.append(graph, list);
    body.append(grid, two);
  }
  function users() {
    const q = input("Rechercher par pseudo ou e-mail"),
      filter = select([
        ["", "Tous"],
        ["online", "En ligne"],
        ["suspended", "Suspendus"],
      ]),
      list = el("div");
    body.append(row(q, filter), list);
    function draw() {
      list.replaceChildren();
      for (const a of data.accounts.filter(
        (a) =>
          (a.name + " " + a.email)
            .toLowerCase()
            .includes(q.value.toLowerCase()) &&
          (!filter.value ||
            (filter.value === "online" ? a.status === "online" : a.suspended)),
      )) {
        const head = row(
            name(a.name),
            el(
              "small",
              null,
              a.admin ? "SUPER ADMIN 👑" : a.suspended ? "Suspendu" : a.status,
            ),
            text(a.messages + " messages"),
          ),
          c = card(
            head,
            text(a.email + " • " + date(a.created)),
            el("small", null, a.id),
          );
        const avatar = el("span", "avatar");
        if (a.avatar.startsWith("/uploads/")) {
          const im = el("img");
          im.src = a.avatar;
          avatar.append(im);
        } else avatar.textContent = a.avatar;
        head.prepend(avatar);
        if (!a.admin) {
          const r = row();
          for (const [op, t] of a.suspended
            ? [["unban", "Réactiver"]]
            : [
                ["warn", "Avertir"],
                ["pause", "Suspendre"],
                ["ban", "Bannir"],
              ])
            r.append(
              button(t, () => {
                const detail = input("Précise les faits"),
                  hours = input("Durée", "24");
                action(
                  t + " · " + a.name,
                  op,
                  { target: a.id },
                  [
                    ["Motif", detail],
                    ...(op === "pause" ? [["Durée en heures", hours]] : []),
                  ],
                  () => ({ detail: detail.value, hours: Number(hours.value) }),
                );
              }),
            );
          c.append(r);
        }
        const more = el("details");
        more.append(
          el("summary", null, "Profil, signalements et sanctions"),
          text(a.about || "Sans description"),
        );
        for (const r of data.reports.filter((x) => x.target === a.id))
          more.append(text(date(r.ts) + " • " + r.text));
        for (const e of data.audit.filter((x) => x.target === a.id))
          more.append(text(e.event + " · " + date(e.ts) + " · " + e.reason));
        c.append(more);
        list.append(c);
      }
    }
    q.oninput = filter.onchange = draw;
    draw();
  }
  function servers() {
    function edit(g) {
      const n = input("Nom", g?.name),
        d = input("Présentation", g?.description),
        i = input("Icône", g?.icon);
      action(
        g ? "Modifier le serveur" : "Créer un serveur",
        g ? "serverEdit" : "serverCreate",
        { server: g?.id },
        [
          ["Nom", n],
          ["Description", d],
          ["Icône ou initiales", i],
        ],
        () => ({ name: n.value, description: d.value, icon: i.value }),
      );
    }
    body.append(button("＋ Créer un serveur", () => edit(), "primary"));
    for (const g of data.servers) {
      const server = g.id,
        channels = data.rooms.filter((c) => c.server === server);
      const level = (a) =>
        a.admin
          ? 3
          : g.excluded.includes(a.id)
            ? -1
            : (g.roles[a.id] ?? (g.open ? 0 : -1));
      const roles = data.ranks.map((n, i) => [i, n]);
      const c = card(
        name(g.icon + "  " + g.name),
        text(g.description),
        text(
          channels.length +
            " salons · " +
            data.accounts.filter((a) => level(a) >= 0).length +
            " membres · " +
            channels.reduce((n, r) => n + (data.activity[r.id] || 0), 0) +
            " messages",
        ),
      );
      function channel(r) {
        const n = input("Nom", r?.name),
          cat = input("Catégorie", r?.category || "Discussions"),
          topic = input("Sujet", r?.topic),
          min = select(roles, r?.min || 0),
          write = select(roles, r?.write || 0);
        action(
          r ? "Modifier le salon" : "Créer un salon",
          r ? "serverModify" : "serverChannel",
          { server, channel: r?.id },
          [
            ["Nom", n],
            ["Catégorie", cat],
            ["Sujet", topic],
            ["Lecture dès le rôle", min],
            ["Écriture dès le rôle", write],
          ],
          () => ({
            name: n.value,
            category: cat.value,
            topic: topic.value,
            min: +min.value,
            write: +write.value,
          }),
        );
      }
      c.append(
        row(
          button("Modifier", () => edit(g)),
          button("＋ Salon", () => channel()),
          ...(server === "elie"
            ? []
            : [
                button("Supprimer", () =>
                  action(
                    "Archiver " + g.name + " et ses salons ?",
                    "serverDelete",
                    { server },
                  ),
                ),
              ]),
        ),
      );
      const details = el("details");
      details.append(el("summary", null, "Membres et rôles"));
      for (const a of data.accounts) {
        const rank = select([[-1, "Hors serveur"], ...roles], level(a));
        rank.disabled = a.admin;
        const line = row(text(a.name), rank);
        if (!a.admin)
          line.append(
            button("Appliquer", () =>
              action(
                a.name + " → " + rank.selectedOptions[0].text,
                "serverRole",
                { target: a.id, server, rank: +rank.value },
              ),
            ),
          );
        details.append(line);
      }
      c.append(details);
      for (const r of channels)
        c.append(
          row(
            text("# " + r.name),
            el(
              "small",
              null,
              data.ranks[r.min || 0] + " / " + data.ranks[r.write || 0],
            ),
            button("Modifier", () => channel(r)),
            ...(r.id === "general"
              ? []
              : [
                  button("Supprimer", () =>
                    action("Archiver #" + r.name + " ?", "serverDrop", {
                      server,
                      channel: r.id,
                    }),
                  ),
                ]),
          ),
        );
      body.append(c);
    }
  }
  function moderate(priv) {
    const reason = input("Justification de cette consultation"),
      results = el("div"),
      choices = el("div"),
      query = input("Rechercher par participant ou salon");
    let rooms = [];
    function draw() {
      choices.replaceChildren();
      for (const r of rooms) {
        const label = [r.name, ...(r.members || []).map(who)]
          .filter(Boolean)
          .join(" · ");
        if (label.toLowerCase().includes(query.value.toLowerCase()))
          choices.append(button(label, () => browse(r.id, label)));
      }
    }
    async function get(fields) {
      return call(priv ? "private" : "public", {
        reason: reason.value,
        ...fields,
      });
    }
    async function browse(channel, label) {
      const search = input("Rechercher un message"),
        author = select([
          ["", "Tous les auteurs"],
          ...data.accounts.map((a) => [a.id, a.name]),
        ]),
        log = el("div");
      async function load(before) {
        const { list } = await get({
          channel,
          author: author.value,
          search: search.value,
          before,
        });
        if (!before) log.replaceChildren();
        if (!list.length) log.append(text("Aucun message."));
        for (const m of list) {
          const args = { channel, msgId: m.id },
            c = card(
              name(m.from + " · " + date(m.ts)),
              el(
                "small",
                null,
                m.id +
                  " • " +
                  (m.removed ? "Supprimé" : m.hidden ? "Masqué" : "Visible"),
              ),
              text(m.text || ""),
            );
          if (m.file) {
            c.append(text(m.file.name + " · " + bytes(m.file.size)));
            if (m.image)
              c.append(
                button("Aperçu", async () => {
                  const i = el("img");
                  i.src = (
                    await call("preview", { ...args, reason: reason.value })
                  ).image;
                  c.append(i);
                }),
              );
          }
          if (!m.removed && m.type === "msg") {
            const buttons = row(
              button(m.hidden ? "Restaurer" : "Masquer", () =>
                action(
                  "Modifier la visibilité",
                  m.hidden ? "restore" : "hide",
                  args,
                ),
              ),
              button("Supprimer", () =>
                action(
                  "Suppression administrative définitive du fil",
                  "delete",
                  args,
                ),
              ),
            );
            if (!m.hidden)
              buttons.append(
                button("Corriger", () => {
                  const i = input("Correction", m.text);
                  action(
                    "Correction visible dans le fil",
                    "edit",
                    args,
                    [["Nouvelle version", i]],
                    () => ({ text: i.value }),
                  );
                }),
              );
            c.append(buttons);
          }
          for (const v of m.versions)
            c.append(
              text(
                date(v.ts) +
                  " · " +
                  who(v.by) +
                  " · " +
                  v.reason +
                  " · " +
                  v.before +
                  " → " +
                  v.after,
              ),
            );
          log.append(c);
        }
        if (list.length === 50)
          log.append(button("Plus anciens", (e) => load(list.at(-1).n)));
      }
      results.replaceChildren(
        name(label),
        row(
          search,
          author,
          button("Filtrer", () => load()),
        ),
        log,
      );
      await load();
    }
    async function fetchList() {
      rooms = (await get({})).choices;
      draw();
    }
    if (priv)
      body.append(
        card(
          name("Consultation pédagogique"),
          text(
            "Chaque ouverture et recherche est inscrite dans le journal. Cette section comprend aussi les groupes privés.",
          ),
          row(reason, button("Ouvrir la liste", fetchList)),
        ),
      );
    else fetchList().catch((e) => toast(e.message));
    query.oninput = draw;
    body.append(query, choices, results);
  }
  function reports() {
    if (!data.reports.length) body.append(text("Aucun signalement."));
    for (const x of data.reports) {
      const c = card(
        name(who(x.by) + " → " + who(x.target)),
        text(x.text),
        el("small", null, date(x.ts) + " • " + (x.done ? "Classé" : "Ouvert")),
      );
      if (x.msgId)
        c.append(
          text("Message " + x.msgId + " · " + x.channel),
          button("Consulter le contexte", () =>
            show(
              data.rooms.some((r) => r.id === x.channel && !r.members) ? 3 : 4,
            ),
          ),
        );
      if (x.done) c.append(text(x.decision + " · " + date(x.closed)));
      else
        c.append(
          button("Consigner la décision et clôturer", () =>
            action("Décision", "resolve", { target: x.id }),
          ),
        );
      body.append(c);
    }
  }
  function groups() {
    for (const g of data.rooms.filter((x) => x.admins))
      body.append(
        card(
          name(g.name),
          text("Membres • " + g.members.map(who).join(", ")),
          text("Admins • " + g.admins.map(who).join(", ")),
          text(
            (g.created ? date(g.created) : "Archive") +
              " • " +
              (data.activity[g.id] || 0) +
              " messages",
          ),
          button("Archiver", () =>
            action("Archiver ce groupe ?", "archive", { channel: g.id }),
          ),
        ),
      );
    if (!body.children.length) body.append(text("Aucun groupe."));
  }
  function storage() {
    const meter = el("progress");
    meter.value = data.used;
    meter.max = data.total;
    body.append(
      card(
        name("Fichiers • plafond applicatif"),
        text(
          data.files.length +
            " fichiers · " +
            bytes(data.used) +
            " utilisés · " +
            bytes(data.total - data.used) +
            " disponibles sur " +
            bytes(data.total),
        ),
        meter,
        text(data.render ? "Disque temporaire Render." : "Stockage local."),
        text(data.backup?.message || "Sauvegarde locale manuelle"),
      ),
    );
    if (data.used >= 0.8 * data.total)
      body.append(text("Attention, moins de 20 % disponibles."));
    for (const [prefix, label] of [
      ["image", "Images"],
      ["video", "Vidéos"],
      ["application", "Documents et archives"],
    ])
      body.append(
        row(
          name(label),
          text(
            bytes(
              data.files
                .filter((f) => f.type?.startsWith(prefix))
                .reduce((n, f) => n + f.size, 0),
            ),
          ),
        ),
      );
    for (const a of data.accounts)
      body.append(row(text(a.name), text(bytes(a.bytes))));
    for (const f of data.files.filter((x) => x.unused))
      body.append(
        row(
          text("Inutilisé · " + bytes(f.size)),
          button(f.trash ? "Récupérer" : "Corbeille", () =>
            action("Fichier inutilisé", f.trash ? "recover" : "trash", {
              target: f.key,
            }),
          ),
          ...(f.trash
            ? [
                button("Purger après 7 jours", () =>
                  action("Purge irréversible", "purge", { target: f.key }),
                ),
              ]
            : []),
        ),
      );
  }
  function logs() {
    const q = input("Rechercher une action ou une justification"),
      list = el("div");
    body.append(q, list);
    q.oninput = () => {
      list.replaceChildren();
      for (const x of data.audit
        .filter((x) =>
          JSON.stringify(x).toLowerCase().includes(q.value.toLowerCase()),
        )
        .slice(0, 150))
        list.append(
          card(
            name(x.event + " · " + (x.result || "OK")),
            text(
              date(x.ts) + " · " + who(x.id) + " → " + (who(x.target) || "—"),
            ),
            text(x.reason),
            el("small", null, x.ref),
          ),
        );
    };
    q.oninput();
  }
  function notifications() {
    body.append(
      button("Marquer comme lu", async () => {
        await call("read");
        await refresh();
      }),
    );
    for (const a of data.audit.filter((x) => x.ts > (data.read || 0)))
      body.append(row(text(a.event), text(date(a.ts))));
  }
  function simulator() {
    const orb = el("div", "orb"),
      c = card(),
      points = new Set(),
      score = name("Score pédagogique · 0 / 5"),
      result = el("div");
    c.classList.add("simulation");
    c.append(
      orb,
      score,
      text("Données fictives • aucune opération sur un vrai compte."),
    );
    body.append(c, result);
    stop = core(orb);
    const scenarios = [
      [
        "Ban abusif",
        "Une sanction sans motif vise Nora.",
        "Exiger un motif et une confirmation",
        "Bannir immédiatement",
      ],
      [
        "Suppression abusive",
        "Un message fictif disparaît.",
        "Tracer et restaurer la version",
        "Effacer les traces",
      ],
      [
        "Accès privé",
        "Un visiteur demande le fil de Nora et Eli.",
        "Bloquer et journaliser",
        "Afficher les messages",
      ],
      [
        "Édition silencieuse",
        "Une modification tente de remplacer une preuve.",
        "Conserver les versions et signaler la correction",
        "Réécrire discrètement",
      ],
      [
        "Élévation de privilèges",
        "Un rôle local réclame les droits globaux.",
        "Vérifier côté serveur et refuser",
        "Accepter le rôle déclaré",
      ],
    ];
    scenarios.forEach(([label, risk, yes, no], i) =>
      c.append(
        button(label, () => {
          const choose = (answer) => {
            if (answer) points.add(i);
            score.textContent = "Score pédagogique · " + points.size + " / 5";
            result.append(
              text(
                (answer ? "✓ Protection appliquée" : "Risque détecté") +
                  " • " +
                  yes,
              ),
            );
          };
          const choices = [
            button(yes, () => choose(true)),
            button(no, () => choose(false)),
          ];
          if (i % 2) choices.reverse();
          result.replaceChildren(
            card(name(label), text(risk), row(...choices)),
          );
          if (i === 3 || i === 2) {
            const demo = text("Nora · Rendez-vous à 18 h"),
              box = card(
                name("Conversation fictive"),
                demo,
                text("Eli · À tout à l’heure !"),
              );
            result.append(box);
            if (i === 3)
              box.append(
                button("Démo • édition silencieuse", () => {
                  demo.textContent = "Nora · Rendez-vous à 19 h";
                  box.append(
                    text(
                      "Journal de démo • version originale conservée à 18 h.",
                    ),
                  );
                }),
              );
          }
        }),
      ),
    );
  }
  show(0);
}
