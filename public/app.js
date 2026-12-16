(() => {
  "use strict";
  const $ = (s) => document.querySelector(s),
    el = (tag, cls, text) => {
      const n = document.createElement(tag);
      if (cls) n.className = cls;
      if (text !== undefined) n.textContent = text;
      return n;
    };
  const store = {
    get: (k) => {
      try {
        return localStorage.getItem("agora." + k);
      } catch {
        return null;
      }
    },
    set: (k, v) => {
      try {
        localStorage.setItem("agora." + k, v);
      } catch {}
    },
  };
  const icons = {
    heart:
      '<svg\n  class="lucide lucide-heart"\n  xmlns="http://www.w3.org/2000/svg"\n  width="24"\n  height="24"\n  viewBox="0 0 24 24"\n  fill="none"\n  stroke="currentColor"\n  stroke-width="2"\n  stroke-linecap="round"\n  stroke-linejoin="round"\n>\n  <path d="M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5" />\n</svg>',
    user: '<svg\n  class="lucide lucide-user"\n  xmlns="http://www.w3.org/2000/svg"\n  width="24"\n  height="24"\n  viewBox="0 0 24 24"\n  fill="none"\n  stroke="currentColor"\n  stroke-width="2"\n  stroke-linecap="round"\n  stroke-linejoin="round"\n>\n  <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />\n  <circle cx="12" cy="7" r="4" />\n</svg>',
    "lock-keyhole":
      '<svg\n  class="lucide lucide-lock-keyhole"\n  xmlns="http://www.w3.org/2000/svg"\n  width="24"\n  height="24"\n  viewBox="0 0 24 24"\n  fill="none"\n  stroke="currentColor"\n  stroke-width="2"\n  stroke-linecap="round"\n  stroke-linejoin="round"\n>\n  <circle cx="12" cy="16" r="1" />\n  <rect x="3" y="10" width="18" height="12" rx="2" />\n  <path d="M7 10V7a5 5 0 0 1 10 0v3" />\n</svg>',
    "key-round":
      '<svg\n  class="lucide lucide-key-round"\n  xmlns="http://www.w3.org/2000/svg"\n  width="24"\n  height="24"\n  viewBox="0 0 24 24"\n  fill="none"\n  stroke="currentColor"\n  stroke-width="2"\n  stroke-linecap="round"\n  stroke-linejoin="round"\n>\n  <path d="M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z" />\n  <circle cx="16.5" cy="7.5" r=".5" fill="currentColor" />\n</svg>',
    eye: '<svg\n  class="lucide lucide-eye"\n  xmlns="http://www.w3.org/2000/svg"\n  width="24"\n  height="24"\n  viewBox="0 0 24 24"\n  fill="none"\n  stroke="currentColor"\n  stroke-width="2"\n  stroke-linecap="round"\n  stroke-linejoin="round"\n>\n  <path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" />\n  <circle cx="12" cy="12" r="3" />\n</svg>',
    "eye-off":
      '<svg\n  class="lucide lucide-eye-off"\n  xmlns="http://www.w3.org/2000/svg"\n  width="24"\n  height="24"\n  viewBox="0 0 24 24"\n  fill="none"\n  stroke="currentColor"\n  stroke-width="2"\n  stroke-linecap="round"\n  stroke-linejoin="round"\n>\n  <path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.8 10.8 0 0 1-1.444 2.49" />\n  <path d="M14.084 14.158a3 3 0 0 1-4.242-4.242" />\n  <path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143" />\n  <path d="m2 2 20 20" />\n</svg>',
    "arrow-right":
      '<svg\n  class="lucide lucide-arrow-right"\n  xmlns="http://www.w3.org/2000/svg"\n  width="24"\n  height="24"\n  viewBox="0 0 24 24"\n  fill="none"\n  stroke="currentColor"\n  stroke-width="2"\n  stroke-linecap="round"\n  stroke-linejoin="round"\n>\n  <path d="M5 12h14" />\n  <path d="m12 5 7 7-7 7" />\n</svg>',
    settings:
      '<svg\n  class="lucide lucide-settings"\n  xmlns="http://www.w3.org/2000/svg"\n  width="24"\n  height="24"\n  viewBox="0 0 24 24"\n  fill="none"\n  stroke="currentColor"\n  stroke-width="2"\n  stroke-linecap="round"\n  stroke-linejoin="round"\n>\n  <path d="M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915" />\n  <circle cx="12" cy="12" r="3" />\n</svg>',
    users:
      '<svg\n  class="lucide lucide-users"\n  xmlns="http://www.w3.org/2000/svg"\n  width="24"\n  height="24"\n  viewBox="0 0 24 24"\n  fill="none"\n  stroke="currentColor"\n  stroke-width="2"\n  stroke-linecap="round"\n  stroke-linejoin="round"\n>\n  <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />\n  <path d="M16 3.128a4 4 0 0 1 0 7.744" />\n  <path d="M22 21v-2a4 4 0 0 0-3-3.87" />\n  <circle cx="9" cy="7" r="4" />\n</svg>',
    search:
      '<svg\n  class="lucide lucide-search"\n  xmlns="http://www.w3.org/2000/svg"\n  width="24"\n  height="24"\n  viewBox="0 0 24 24"\n  fill="none"\n  stroke="currentColor"\n  stroke-width="2"\n  stroke-linecap="round"\n  stroke-linejoin="round"\n>\n  <path d="m21 21-4.34-4.34" />\n  <circle cx="11" cy="11" r="8" />\n</svg>',
    "send-horizontal":
      '<svg\n  class="lucide lucide-send-horizontal"\n  xmlns="http://www.w3.org/2000/svg"\n  width="24"\n  height="24"\n  viewBox="0 0 24 24"\n  fill="none"\n  stroke="currentColor"\n  stroke-width="2"\n  stroke-linecap="round"\n  stroke-linejoin="round"\n>\n  <path d="M22 12H6" />\n  <path d="M3.1 5.43a1 1 0 0 1 1.28-1.35l17 7a1 1 0 0 1 0 1.84l-17 7a1 1 0 0 1-1.28-1.35l2.5-5.28a3 3 0 0 0 0-2.58z" />\n</svg>',
    paperclip:
      '<svg\n  class="lucide lucide-paperclip"\n  xmlns="http://www.w3.org/2000/svg"\n  width="24"\n  height="24"\n  viewBox="0 0 24 24"\n  fill="none"\n  stroke="currentColor"\n  stroke-width="2"\n  stroke-linecap="round"\n  stroke-linejoin="round"\n>\n  <path d="m16 6-8.414 8.586a2 2 0 0 0 2.829 2.829l8.414-8.586a4 4 0 1 0-5.657-5.657l-8.379 8.551a6 6 0 1 0 8.485 8.485l8.379-8.551" />\n</svg>',
    smile:
      '<svg\n  class="lucide lucide-smile"\n  xmlns="http://www.w3.org/2000/svg"\n  width="24"\n  height="24"\n  viewBox="0 0 24 24"\n  fill="none"\n  stroke="currentColor"\n  stroke-width="2"\n  stroke-linecap="round"\n  stroke-linejoin="round"\n>\n  <path d="M15 10V9" />\n  <path d="M16.472 15a6 6 0 0 1-8.943 0" />\n  <path d="M9 10V9" />\n  <circle cx="12" cy="12" r="10" />\n</svg>',
    menu: '<svg\n  class="lucide lucide-menu"\n  xmlns="http://www.w3.org/2000/svg"\n  width="24"\n  height="24"\n  viewBox="0 0 24 24"\n  fill="none"\n  stroke="currentColor"\n  stroke-width="2"\n  stroke-linecap="round"\n  stroke-linejoin="round"\n>\n  <path d="M4 5h16" />\n  <path d="M4 12h16" />\n  <path d="M4 19h16" />\n</svg>',
    x: '<svg\n  class="lucide lucide-x"\n  xmlns="http://www.w3.org/2000/svg"\n  width="24"\n  height="24"\n  viewBox="0 0 24 24"\n  fill="none"\n  stroke="currentColor"\n  stroke-width="2"\n  stroke-linecap="round"\n  stroke-linejoin="round"\n>\n  <path d="M18 6 6 18" />\n  <path d="m6 6 12 12" />\n</svg>',
    "user-plus":
      '<svg\n  class="lucide lucide-user-plus"\n  xmlns="http://www.w3.org/2000/svg"\n  width="24"\n  height="24"\n  viewBox="0 0 24 24"\n  fill="none"\n  stroke="currentColor"\n  stroke-width="2"\n  stroke-linecap="round"\n  stroke-linejoin="round"\n>\n  <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />\n  <circle cx="9" cy="7" r="4" />\n  <line x1="19" x2="19" y1="8" y2="14" />\n  <line x1="22" x2="16" y1="11" y2="11" />\n</svg>',
    "circle-help":
      '<svg\n  class="lucide lucide-circle-help"\n  xmlns="http://www.w3.org/2000/svg"\n  width="24"\n  height="24"\n  viewBox="0 0 24 24"\n  fill="none"\n  stroke="currentColor"\n  stroke-width="2"\n  stroke-linecap="round"\n  stroke-linejoin="round"\n>\n  <circle cx="12" cy="12" r="10" />\n  <path d="M9 9.5a3 2.5 0 0 1 6 0c0 2-2 2-3 3.5" />\n  <path d="M12 17h.01" />\n</svg>',
    images:
      '<svg\n  class="lucide lucide-images"\n  xmlns="http://www.w3.org/2000/svg"\n  width="24"\n  height="24"\n  viewBox="0 0 24 24"\n  fill="none"\n  stroke="currentColor"\n  stroke-width="2"\n  stroke-linecap="round"\n  stroke-linejoin="round"\n>\n  <path d="m22 11-1.296-1.296a2.4 2.4 0 0 0-3.408 0L11 16" />\n  <path d="M4 8a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2" />\n  <circle cx="13" cy="7" r="1" fill="currentColor" />\n  <rect x="8" y="2" width="14" height="14" rx="2" />\n</svg>',
    pin: '<svg\n  class="lucide lucide-pin"\n  xmlns="http://www.w3.org/2000/svg"\n  width="24"\n  height="24"\n  viewBox="0 0 24 24"\n  fill="none"\n  stroke="currentColor"\n  stroke-width="2"\n  stroke-linecap="round"\n  stroke-linejoin="round"\n>\n  <path d="M12 17v5" />\n  <path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z" />\n</svg>',
    star: '<svg\n  class="lucide lucide-star"\n  xmlns="http://www.w3.org/2000/svg"\n  width="24"\n  height="24"\n  viewBox="0 0 24 24"\n  fill="none"\n  stroke="currentColor"\n  stroke-width="2"\n  stroke-linecap="round"\n  stroke-linejoin="round"\n>\n  <path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.12 2.12 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.12 2.12 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.12 2.12 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.12 2.12 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.12 2.12 0 0 0 1.597-1.16z" />\n</svg>',
    shield:
      '<svg\n  class="lucide lucide-shield"\n  xmlns="http://www.w3.org/2000/svg"\n  width="24"\n  height="24"\n  viewBox="0 0 24 24"\n  fill="none"\n  stroke="currentColor"\n  stroke-width="2"\n  stroke-linecap="round"\n  stroke-linejoin="round"\n>\n  <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />\n</svg>',
    bell: '<svg\n  class="lucide lucide-bell"\n  xmlns="http://www.w3.org/2000/svg"\n  width="24"\n  height="24"\n  viewBox="0 0 24 24"\n  fill="none"\n  stroke="currentColor"\n  stroke-width="2"\n  stroke-linecap="round"\n  stroke-linejoin="round"\n>\n  <path d="M10.268 21a2 2 0 0 0 3.464 0" />\n  <path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326" />\n</svg>',
    "messages-square":
      '<svg\n  class="lucide lucide-messages-square"\n  xmlns="http://www.w3.org/2000/svg"\n  width="24"\n  height="24"\n  viewBox="0 0 24 24"\n  fill="none"\n  stroke="currentColor"\n  stroke-width="2"\n  stroke-linecap="round"\n  stroke-linejoin="round"\n>\n  <path d="M16 10a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 14.286V4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />\n  <path d="M20 9a2 2 0 0 1 2 2v10.286a.71.71 0 0 1-1.212.502l-2.202-2.202A2 2 0 0 0 17.172 19H10a2 2 0 0 1-2-2v-1" />\n</svg>',
    plus: '<svg\n  class="lucide lucide-plus"\n  xmlns="http://www.w3.org/2000/svg"\n  width="24"\n  height="24"\n  viewBox="0 0 24 24"\n  fill="none"\n  stroke="currentColor"\n  stroke-width="2"\n  stroke-linecap="round"\n  stroke-linejoin="round"\n>\n  <path d="M5 12h14" />\n  <path d="M12 5v14" />\n</svg>',
  };
  const me = {};
  let es = null,
    protectedChat = false,
    channels = [],
    messages = {},
    current = "general",
    users = [],
    unread = {},
    typing = {},
    replyTo = null,
    editing = null,
    lastTyping = 0,
    muted = store.get("muted") === "1",
    sound = store.get("sound") !== "0",
    notify = store.get("notify") === "1",
    activeFilter = "";
  const log = $("#log"),
    input = $("#messageInput");
  const color = (name) => {
    let h = 0;
    for (const c of name || "") h = (h * 31 + c.charCodeAt(0)) % 360;
    return `hsl(${h},48%,57%)`;
  };
  const time = (t) =>
    new Date(t).toLocaleTimeString("fr-FR", {
      hour: "2-digit",
      minute: "2-digit",
    });
  const dateKey = (t) => new Date(t).toDateString();
  function avatarNode(value, cls = "avatar") {
    const a = el("div", cls);
    if (value && value.startsWith("/uploads/")) {
      const im = el("img");
      im.src = value;
      im.alt = "Photo de profil";
      a.append(im);
    } else a.textContent = value || "🙂";
    return a;
  }
  function presence(status = "online") {
    const p = el(
      "i",
      "presence" +
        (status === "away"
          ? " away"
          : status === "busy"
            ? " busy"
            : status === "offline"
              ? " offline"
              : ""),
    );
    return p;
  }
  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => (t.hidden = true), 2600);
  }
  function beep() {
    if (muted || !sound) return;
    try {
      const c = new (window.AudioContext || window.webkitAudioContext)(),
        o = c.createOscillator(),
        g = c.createGain();
      o.frequency.value = 680;
      g.gain.value = 0.035;
      o.connect(g);
      g.connect(c.destination);
      o.start();
      o.stop(c.currentTime + 0.09);
      o.onended = () => c.close();
    } catch {}
  }
  async function post(path, data) {
    const r = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (r.status === 401) {
      expired();
      throw Error("Session expirée");
    }
    if (!r.ok) {
      let d = {};
      try {
        d = await r.json();
      } catch {}
      throw Error(d.error || "Une erreur est survenue");
    }
    return r.status === 204 ? null : r.json();
  }
  function bannerTyping() {
    const names = Object.entries(typing[current] || {})
      .filter(([, v]) => v.until > Date.now())
      .map(([, v]) => v.name);
    const box = $("#typing");
    box.replaceChildren();
    if (!names.length) return;
    if (names.length === 1) box.append(el("span", null, names[0] + " écrit"));
    else
      box.append(
        el("span", null, names.slice(0, 2).join(" et ") + " écrivent"),
      );
    const dots = el("span", "dots");
    for (let i = 0; i < 3; i++) dots.append(el("i"));
    box.prepend(dots);
    box.append("…");
  }
  setInterval(bannerTyping, 700);
  const rail = el("div", "rail");
  $("#sidebar").prepend(rail);
  let browsingHome = false;
  function renderChannels() {
    const list = $("#channelList"),
      selected = room(),
      home = browsingHome || !selected?.server;
    list.replaceChildren();
    rail.replaceChildren();
    function tile(title, label, fn, active, icon) {
      const b = btn(label, fn, "tile" + (active ? " selected" : ""));
      b.title = title;
      b.setAttribute("aria-label", title);
      if (icon) b.innerHTML = icons[icon];
      rail.append(b);
      return b;
    }
    const priv = channels
      .filter((c) => !c.server)
      .sort((a, b) => (b.last || 0) - (a.last || 0));
    tile(
      "Accueil",
      "",
      () => {
        browsingHome = true;
        renderChannels();
        friends();
      },
      home,
      "users",
    );
    const dms = tile(
      "Messages privés",
      "",
      () => {
        browsingHome = true;
        if (priv.length) switchChannel(priv[0].id);
        else {
          renderChannels();
          friends();
        }
      },
      home,
      "messages-square",
    );
    const count = priv.reduce((n, c) => n + (unread[c.id] || 0), 0);
    if (count) dms.append(el("b", null, count));
    rail.append(el("hr"));
    const unique = new Set();
    for (const c of channels)
      if (c.server && !unique.has(c.server)) {
        unique.add(c.server);
        const first =
          channels.find((x) => x.server === c.server && x.id === "general") ||
          c;
        const t = tile(
          c.space.name,
          c.space.icon,
          () => switchChannel(first.id),
          !home && c.server === selected?.server,
        );
        if (channels.some((x) => x.server === c.server && unread[x.id]))
          t.classList.add("dot");
      }
    if (me.admin) tile("AGORA ADMIN", "", dashboard, false, "shield");
    $(".side-top strong").textContent = home ? "Accueil" : selected.space.name;
    $(".side-top small").textContent = home
      ? "Agora • espace personnel"
      : selected.space.description;
    const groups = Object.create(null);
    for (const c of home
      ? priv
      : channels.filter((c) => c.server === selected.server))
      (groups[c.category] ??= []).push(c);
    if (home && !priv.length)
      list.append(btn("Nouvelle conversation", friends, "channel"));
    for (const [category, items] of Object.entries(groups)) {
      const h = el("div", "category");
      h.append(el("span", null, category));
      list.append(h);
      for (const c of items) {
        const b = btn(
          "",
          () => switchChannel(c.id),
          "channel" + (c.id === current ? " active" : ""),
        );
        const other = c.dm && member(c.members.find((id) => id !== me.id));
        b.append(
          c.photo || other
            ? avatarNode(c.photo || other.avatar, "avatar sm")
            : el("span", "hash", c.canWrite === false ? "◈" : "#"),
          el("span", null, c.name),
        );
        if (unread[c.id]) b.append(el("span", "count", String(unread[c.id])));
        list.append(b);
      }
    }
  }
  function emptySpace() {
    current = "";
    messages = {};
    input.value = "";
    log.replaceChildren(btn("Trouver des amis", friends, "primary"));
    $("#channelTitle").textContent = "Accueil";
    $("#channelTopic").textContent = "";
    $("#composer").hidden = true;
    renderChannels();
    renderUsers();
  }
  function friends() {
    const w = panel("Amis"),
      search = field(w, "Rechercher par pseudo"),
      tabs = el("div", "tabs"),
      list = el("div");
    let chosen = 0;
    w.append(tabs, list);
    function draw() {
      tabs.replaceChildren();
      list.replaceChildren();
      ["Tous les amis", "En ligne", "En attente"].forEach((label, i) =>
        tabs.append(
          btn(
            label,
            () => {
              chosen = i;
              search.value = "";
              draw();
            },
            i === chosen ? "primary" : "secondary",
          ),
        ),
      );
      const q = search.value.toLowerCase(),
        out = social.outgoing || [];
      const arr = users.filter(
        (u) =>
          u.id !== me.id &&
          (!q
            ? chosen === 2
              ? social.requests.includes(u.id) || out.includes(u.id)
              : social.friends.includes(u.id) &&
                (!chosen || u.status === "online" || u.status === "busy")
            : u.name.toLowerCase().includes(q)),
      );
      for (const u of arr) {
        const r = el("div", "row friend"),
          target = u.id;
        const action = (l, a) =>
          btn(l, async () => {
            await api(a, { target });
            setTimeout(draw, 120);
          });
        r.append(userRow(u));
        if (social.requests.includes(target))
          r.append(action("Accepter", "accept"), action("Refuser", "reject"));
        else if (out.includes(target))
          r.append(action("Annuler", "cancelRequest"));
        else if (social.friends.includes(target))
          r.append(btn("Message", () => go("dm", { target })));
        else r.append(action("Ajouter", "friend"));
        list.append(r);
      }
      if (!arr.length)
        list.append(
          el(
            "p",
            null,
            q
              ? "Aucun résultat."
              : chosen === 2
                ? "Aucune demande en attente."
                : chosen === 1
                  ? "Aucun ami en ligne."
                  : "Recherche un pseudo pour ajouter un ami.",
          ),
        );
      for (const id of social.blocks)
        list.append(
          btn("Débloquer " + id.slice(0, 8), () =>
            go("unblock", { target: id }),
          ),
        );
    }
    search.oninput = draw;
    draw();
    search.focus();
  }

  let social = {
      friends: [],
      notes: [],
      blocks: [],
      stars: [],
      requests: [],
      invites: [],
    },
    filter = "",
    stamp = 0,
    loading = false;
  const room = () => channels.find((c) => c.id === current);
  const api = (action, data = {}) => post("/api", { action, ...data });
  const btn = (label, fn, cls = "secondary") => {
    const b = el("button", cls, label);
    b.type = "button";
    b.onclick = async () => {
      b.disabled = true;
      try {
        await fn();
      } catch (err) {
        toast(err.message);
      } finally {
        b.disabled = false;
      }
    };
    return b;
  };
  function panel(title) {
    const w = el("div", "panel");
    w.append(modalHead(title));
    modal(w);
    return w;
  }
  function field(w, label, value = "", tag = "input") {
    const l = el("label", "field", label),
      i = el(tag);
    i.value = value;
    l.append(i);
    w.append(l);
    return i;
  }
  const member = (id) => users.find((u) => u.id === id);
  const mb = (n) =>
    (n / 1e6).toLocaleString("fr-FR", { maximumFractionDigits: 2 }) + " Mo";
  const date = (n) => new Date(n).toLocaleString("fr-FR");
  async function load(before) {
    const seq = ++stamp,
      ch = current,
      top = log.scrollHeight,
      old = log.scrollTop;
    loading = true;
    try {
      const { items } = await api("history", {
        channel: ch,
        before,
        filter: activeFilter ? "q" + activeFilter : filter,
      });
      if (stamp !== seq || current !== ch) return;
      messages[ch] = before ? [...items, ...messages[ch]] : items;
      renderLog();
      if (items.length === 40)
        log.prepend(
          btn("Charger les précédents", () => load(items[0].n), "older"),
        );
      if (before) log.scrollTop = old + log.scrollHeight - top;
      else log.scrollTop = log.scrollHeight;
    } catch (e) {
      toast(e.message);
    } finally {
      if (seq === stamp) loading = false;
    }
  }
  function receipt() {
    const c = room();
    const readers = Object.entries(c?.seen || {})
      .filter(
        ([id, t]) =>
          id !== me.id &&
          c.members.includes(id) &&
          t >= (messages[current]?.at(-1)?.ts || Infinity),
      )
      .map(([id]) => member(id)?.name)
      .filter(Boolean);
    $("#seen").textContent = readers.length
      ? "Lu par " + readers.join(", ")
      : "";
  }
  const drafts = new Map();
  function switchChannel(id) {
    if (!editing) drafts.set(current, input.value);
    cancelReply();
    current = id;
    browsingHome = false;
    input.value = drafts.get(id) || "";
    resizeInput();
    activeFilter = filter = "";
    $("#searchInput").value = "";
    unread[id] = 0;
    const c = room();
    if (!c) return emptySpace();
    $("#composer").hidden = c.canWrite === false;
    $("#channelTitle").textContent = (c.dm ? "@ " : "# ") + c.name;
    $("#channelTopic").textContent = c.topic || "";
    $("#manage").hidden = !c.admins;
    input.placeholder = "Écrire " + (c.dm ? "à " : "dans #") + c.name + "…";
    $("#sidebar").classList.remove("open");
    document
      .querySelectorAll("[data-filter]")
      .forEach((x) => x.classList.remove("on"));
    renderChannels();
    renderUsers();
    bannerTyping();
    log.textContent = "Chargement…";
    load().then(receipt);
    if (c.members && !document.hidden)
      api("seen", { channel: id }).catch(() => {});
  }
  function userRow(u, callback = () => showUser(u)) {
    const b = btn("", callback, "member");
    const av = avatarNode(u.avatar, "avatar sm");
    av.append(presence(u.status));
    b.append(av);
    const n = el("div", "member-name");
    n.append(el("span", null, u.name + (u.id === me.id ? " (toi)" : "")));
    if (u.mood || u.about) n.append(el("small", null, u.mood || u.about));
    b.append(n);
    return b;
  }
  function renderUsers() {
    const list = $("#memberList");
    list.replaceChildren();
    const c = room(),
      people = users.filter((u) =>
        c?.roster ? c.roster[u.id] : !c?.members || c.members.includes(u.id),
      );
    $("#onlineHeading").textContent = "Membres · " + people.length;
    for (const [label, test] of [
      ["En ligne", (u) => ["online", "busy"].includes(u.status)],
      ["Absents", (u) => u.status === "away"],
      ["Hors ligne", (u) => u.status === "offline"],
    ]) {
      const arr = people.filter(test);
      if (arr.length) list.append(el("h3", null, label + " — " + arr.length));
      for (const u of arr)
        list.append(userRow(c?.roster ? { ...u, mood: c.roster[u.id] } : u));
    }
  }
  async function go(action, data) {
    const r = await api(action, data);
    closeModal();
    if (r.channel) {
      if (!channels.some((c) => c.id === r.channel.id))
        channels.push(r.channel);
      switchChannel(r.channel.id);
    }
  }
  function showUser(u) {
    if (!u || u.id === me.id) return openProfileEditor();
    const w = panel("Profil"),
      card = el("div", "profile-card");
    card.append(
      avatarNode(u.avatar, "avatar lg"),
      el("h2", null, u.name),
      el("p", null, u.about || u.mood || ""),
      el(
        "small",
        null,
        u.created
          ? "Membre depuis le " +
              new Date(u.created).toLocaleDateString("fr-FR")
          : "",
      ),
    );
    w.append(card);
    if (!member(u.id)) return;
    const target = u.id,
      action = (label, a) => btn(label, () => go(a, { target }));
    w.append(btn("Message privé", () => go("dm", { target }), "primary"));
    if (social.requests.includes(target))
      w.append(action("Accepter", "accept"), action("Refuser", "reject"));
    else
      w.append(
        social.friends.includes(target)
          ? action("Retirer des amis", "unfriend")
          : action("Ajouter en ami", "friend"),
      );
    w.append(
      action("Bloquer", "block"),
      btn("Signaler", () => {
        const f = panel("Signaler " + u.name),
          reason = field(f, "Motif", "", "textarea");
        f.append(
          btn(
            "Transmettre",
            () => go("report", { target, text: reason.value }),
            "primary",
          ),
        );
      }),
    );
  }

  function group() {
    const w = panel("Nouveau groupe"),
      name = field(w, "Nom du groupe"),
      topic = field(w, "Description");
    w.append(
      btn(
        "Créer le groupe",
        () => go("group", { name: name.value, topic: topic.value }),
        "primary",
      ),
    );
  }
  function manage() {
    const c = room(),
      w = panel(c.name),
      admin = c.admins.includes(me.id);
    const action = (label, a, target) =>
      btn(label, () => go(a, { channel: c.id, target }));
    if (c.photo) w.append(avatarNode(c.photo, "avatar lg"));
    if (admin)
      w.append(
        btn("Photo du groupe", () => {
          const i = el("input");
          i.type = "file";
          i.accept = "image/*";
          i.onchange = async () => {
            try {
              const url = await upload(i.files[0], c.id);
              await go("groupPhoto", { channel: c.id, url });
            } catch (e) {
              toast(e.message);
            }
          };
          i.click();
        }),
      );
    for (const u of users) {
      const id = u.id,
        box = el("div", "row");
      if (c.members.includes(id)) {
        box.append(
          el("span", null, u.name + (c.admins.includes(id) ? " · Admin" : "")),
        );
        if (admin && !c.admins.includes(id))
          box.append(
            action("Promouvoir", "promote", id),
            action("Retirer", "kick", id),
          );
      } else if (admin) {
        box.append(
          el("span", null, u.name),
          c.invited.includes(id)
            ? "Invitation envoyée"
            : action("Inviter", "invite", id),
        );
      }
      if (box.childNodes.length) w.append(box);
    }
    w.append(action("Quitter le groupe", "leave"));
    if (admin)
      w.append(
        btn("Supprimer", () => {
          if (confirm("Supprimer ce groupe et ses fichiers ?"))
            return go("remove", { channel: c.id });
        }),
      );
  }
  function notices() {
    const w = panel("Notifications");
    for (const c of social.invites) {
      w.append(
        el("h4", null, c.name),
        btn("Rejoindre", () => go("join", { channel: c.id })),
        btn("Refuser", () => go("decline", { channel: c.id })),
      );
    }
    for (const n of social.notes)
      w.append(
        btn(
          n.text + " · " + date(n.ts),
          () => {
            closeModal();
            if (channels.some((c) => c.id === n.channel))
              switchChannel(n.channel);
            else friends();
          },
          "channel",
        ),
      );
    if (social.notes.length)
      w.append(btn("Effacer les notifications", () => go("clear")));
    else if (!social.invites.length)
      w.append(el("p", null, "Aucune notification."));
  }
  async function devices() {
    const d = await api("devices"),
      w = panel("Appareils connectés");
    for (const v of d.list)
      w.append(
        el("h4", null, v.current ? "Cet appareil" : "Autre session"),
        el("p", null, v.agent),
        el("small", null, "Expiration le " + date(v.until)),
      );
    w.append(btn("Déconnecter les autres appareils", () => go("disconnect")));
  }
  async function storage() {
    const d = await api("usage"),
      w = panel("Mon stockage"),
      p = el("progress");
    p.max = d.max;
    p.value = d.used;
    w.append(
      p,
      el("p", null, mb(d.used) + " / " + mb(d.max)),
      el(
        "small",
        null,
        "Supprime tes messages avec pièces jointes pour libérer de l’espace. Le nettoyage peut prendre une minute.",
      ),
    );
  }
  function prefs() {
    const w = panel("Statut et confidentialité"),
      mood = field(w, "Statut personnalisé", me.mood),
      check = (label, k) => {
        const i = field(w, label);
        i.type = "checkbox";
        i.checked = me[k];
        return i;
      };
    const a = check("Apparaître hors ligne et masquer les lectures", "hidden"),
      b = check("Réserver les nouveaux messages privés aux amis", "private");
    w.append(
      btn(
        "Enregistrer",
        async () => {
          const p = { hidden: a.checked, private: b.checked, mood: mood.value };
          await go("prefs", p);
          Object.assign(me, p);
        },
        "primary",
      ),
    );
  }
  async function dashboard() {
    const w = panel("AGORA ADMIN"),
      i = field(w, "Code à 6 chiffres de ton application TOTP");
    i.inputMode = "numeric";
    i.maxLength = 6;
    i.autocomplete = "one-time-code";
    const enter = btn(
      "Accéder au centre",
      async () => {
        await api("admin", { op: "unlock", code: i.value });
        closeModal();
        const mod = await import("./admin.js");
        await mod.openAdmin({ api, toast, el, btn });
      },
      "primary",
    );
    i.onkeydown = (e) => {
      if (e.key === "Enter") enter.click();
    };
    w.append(enter);
    i.focus();
  }
  function badges() {
    $("#friends b").textContent = social.requests.length || "";
    $("#notices b").textContent =
      social.notes.length || social.invites.length || "";
  }
  function connect() {
    es?.close();
    es = new EventSource("/events");
    const on = (k, f) => es.addEventListener(k, (e) => f(JSON.parse(e.data)));
    es.onerror = async () => {
      toast("Reconnexion en cours…");
      try {
        if (!(await (await fetch("/info")).json()).me) expired();
      } catch {}
    };
    on("expired", expired);
    on("init", (d) => {
      channels = d.channels;
      users = d.users;
      social = d.social;
      Object.assign(unread, social.unread);
      badges();
      switchChannel(
        room()
          ? current
          : channels.find((c) => c.id === "general")?.id || channels[0]?.id,
      );
      updateOwnProfile();
    });
    on("users", (d) => {
      users = d;
      renderUsers();
    });
    on("channels", (d) => {
      channels = d;
      if (room()) {
        $("#composer").hidden = room().canWrite === false;
        $("#channelTitle").textContent =
          (room().dm ? "@ " : "# ") + room().name;
        $("#channelTopic").textContent = room().topic || "";
      }
      if (!room()) {
        messages = {};
        closeModal();
        $("#lightbox").hidden = true;
        switchChannel(
          channels.find((c) => c.id === "general")?.id || channels[0]?.id,
        );
      } else {
        renderChannels();
        renderUsers();
      }
    });
    on("social", (d) => {
      const changed = social.blocks.join() !== d.blocks.join();
      social = d;
      badges();
      if (changed) load();
      for (const b of log.querySelectorAll("[title=Favori]"))
        b.textContent = social.stars.includes(b.closest("article").dataset.id)
          ? "★"
          : "☆";
    });
    on("notice", (n) => {
      social.notes.unshift(n);
      badges();
      if (notify) toast(n.text);
    });
    on("seen", (d) => {
      const c = channels.find((c) => c.id === d.channel);
      if (c) {
        (c.seen ??= {})[d.id] = d.ts;
        receipt();
      }
    });
    on("counts", (d) => {
      for (const c of channels) if (c.dm) unread[c.id] = d[c.id] || 0;
      renderChannels();
    });
    on("reload", (d) => {
      if (d.channel === current) load();
    });
    on("typing", (d) => {
      if (d.userId !== me.id)
        (typing[d.channel] ??= {})[d.userId] = {
          name: d.name,
          until: Date.now() + 4200,
        };
      bannerTyping();
    });
    on("confetti", (d) => {
      if (d.channel === current) celebrate();
    });
    on("msg", (m) => {
      const ch = channels.find((c) => c.id === m.channel);
      if (ch) {
        ch.last = m.ts;
        if (ch.dm) renderChannels();
      }
      const mine = m.userId === me.id;
      if (!mine) {
        if (current !== m.channel || document.hidden) {
          unread[m.channel] = (unread[m.channel] || 0) + 1;
          renderChannels();
        }
        beep();
        if (
          notify &&
          document.hidden &&
          window.Notification?.permission === "granted"
        )
          new Notification(m.from + " · Agora", { body: m.text || "Fichier" });
      }
      if (current !== m.channel) return;
      delete typing[current]?.[m.userId];
      bannerTyping();
      if (!document.hidden && !mine && room()?.members)
        api("seen", { channel: current }).catch(() => {});
      if (filter || activeFilter || loading) {
        load();
        return;
      }
      const a = (messages[current] ??= []);
      if (!a.some((x) => x.id === m.id)) {
        const bottom =
          log.scrollHeight - log.scrollTop - log.clientHeight < 140;
        a.push(m);
        renderMessage(m, a.length - 1, a);
        log.lastElementChild.classList.add("arrive");
        if (bottom || mine) log.scrollTop = log.scrollHeight;
      }
      receipt();
    });
    for (const event of ["update", "delete"])
      on(event, (m) => {
        if (m.channel !== current) return;
        const a = messages[current] || [],
          i = a.findIndex((x) => x.id === m.id);
        if (i >= 0) {
          if (event === "delete") a.splice(i, 1);
          else a[i] = m;
          renderLog(true);
        }
        if (filter || activeFilter) load();
      });
  }

  function safeFormat(text, parent) {
    const re = /(https?:\/\/[^\s<]+|\*\*[^*]+\*\*|`[^`]+`|~~[^~]+~~)/g;
    String(text || "")
      .split(re)
      .forEach((part) => {
        if (!part) return;
        if (part.startsWith("http")) {
          try {
            const u = new URL(part);
            if (!["http:", "https:"].includes(u.protocol)) throw 0;
            const a = el("a", null, part);
            a.href = u.href;
            a.target = "_blank";
            a.rel = "noopener noreferrer";
            parent.append(a);
          } catch {
            parent.append(document.createTextNode(part));
          }
        } else if (part.startsWith("**")) {
          const b = el("strong", null, part.slice(2, -2));
          parent.append(b);
        } else if (part.startsWith("`"))
          parent.append(el("code", null, part.slice(1, -1)));
        else if (part.startsWith("~~"))
          parent.append(el("s", null, part.slice(2, -2)));
        else parent.append(document.createTextNode(part));
      });
  }
  function renderMessage(m, index, arr) {
    const prev = arr[index - 1],
      group =
        prev &&
        prev.type === "msg" &&
        prev.userId === m.userId &&
        m.ts - prev.ts < 300000 &&
        dateKey(prev.ts) === dateKey(m.ts) &&
        !m.replyTo;
    const wrap = el("article", "message" + (group ? " group" : ""));
    wrap.dataset.id = m.id;
    if (!prev || dateKey(prev.ts) !== dateKey(m.ts))
      log.append(
        el(
          "div",
          "day",
          new Date(m.ts).toLocaleDateString("fr-FR", {
            weekday: "long",
            day: "numeric",
            month: "long",
          }),
        ),
      );
    if (m.type === "system") {
      log.append(el("div", "system", m.text));
      return;
    }
    if (m.replyTo) {
      const ref = el(
        "div",
        "reply-ref",
        "↳ " + m.replyTo.from + " : " + m.replyTo.text,
      );
      ref.onclick = () => {
        const target = log.querySelector(`[data-id="${m.replyTo.id}"]`);
        target?.scrollIntoView({ behavior: "smooth", block: "center" });
      };
      wrap.append(el("div"), ref);
    }
    if (!group) {
      const av = avatarNode(member(m.userId)?.avatar || m.avatar, "avatar sm");
      av.style.background = color(m.from).replace("48%,57%", "34%,32%");
      wrap.append(av);
    } else wrap.append(el("div"));
    const content = el("div");
    if (!group) {
      const head = el("div", "head");
      const name = el("span", "name", m.from);
      name.style.color = color(m.from);
      name.style.cursor = "pointer";
      name.onclick = () =>
        showUser(
          users.find((u) => u.id === m.userId) || {
            id: m.userId,
            name: m.from,
            avatar: m.avatar,
          },
        );
      head.append(name);
      if (m.bot) head.append(el("span", "eyebrow", "BOT"));
      head.append(el("time", null, time(m.ts)));
      content.append(head);
    }
    const body = el("div", "body");
    safeFormat(m.text || "", body);
    if (m.edited) body.append(el("span", "edited", "(modifié)"));
    if (m.image) {
      const img = el("img", "attachment");
      img.src = m.file?.thumb || m.image;
      img.alt = "Image envoyée dans la conversation";
      img.loading = "lazy";
      img.onclick = () => openImage(m.image);
      content.append(body, img);
    } else content.append(body);
    if (m.file) {
      const f = m.file;
      if (f.type.startsWith("video/")) {
        const v = el("video", "attachment");
        v.src = f.url;
        if (f.thumb) v.poster = f.thumb;
        v.controls = true;
        v.preload = "none";
        content.append(v);
      }
      const link = el("a", "file", f.name + " · " + mb(f.size));
      link.href = f.url;
      link.download = f.name;
      content.append(link);
    }
    if (m.pinned) content.prepend(el("small", "link", "Épinglé"));
    const reactions = Object.entries(m.reactions || {});
    if (reactions.length) {
      const r = el("div", "reactions");
      reactions.forEach(([emoji, ids]) => {
        const b = el(
          "button",
          ids.includes(me.id) ? "mine" : "",
          emoji + " " + ids.length,
        );
        b.title = ids
          .map((id) => (users.find((u) => u.id === id) || {}).name || "Membre")
          .join(", ");
        b.onclick = () => act({ action: "react", msgId: m.id, emoji });
        r.append(b);
      });
      content.append(r);
    }
    wrap.append(content);
    const tools = el("div", "tools");
    const action = (label, fn, title) => {
      const b = el("button", null, label);
      b.title = title || label;
      b.onclick = (e) => {
        e.stopPropagation();
        fn();
      };
      tools.append(b);
    };
    action(
      social.stars.includes(m.id) ? "★" : "☆",
      () => act({ action: "star", msgId: m.id }),
      "Favori",
    );
    if (!room()?.admins || room().admins.includes(me.id))
      action(
        "⚑",
        () => act({ action: "pin", msgId: m.id }),
        "Épingler / détacher",
      );
    if (m.userId !== me.id && !m.bot)
      action(
        "!",
        () => {
          const w = panel("Signaler ce message"),
            i = field(w, "Motif");
          w.append(
            btn(
              "Transmettre",
              () =>
                go("report", {
                  target: m.userId,
                  channel: m.channel,
                  msgId: m.id,
                  text: i.value,
                }),
              "primary",
            ),
          );
        },
        "Signaler le message",
      );
    if (m.adminEdit)
      body.append(el("small", "edited", " • corrigé par la modération"));
    action("☺", () => quickReact(m), "Réagir");
    action("↩", () => setReply(m), "Répondre");
    action("⧉", () => copyMessage(m), "Copier");
    if (m.userId === me.id && !m.bot) {
      action("✎", () => startEdit(m), "Modifier");
      action("×", () => deleteMessage(m), "Supprimer");
    }
    const more = btn(
      "•••",
      () => {
        const p = panel("Message");
        for (const b of tools.children) {
          p.append(
            btn(
              b.title,
              () => {
                closeModal();
                b.click();
              },
              "channel",
            ),
          );
        }
      },
      "more",
    );
    more.title = "Actions du message";
    wrap.append(tools, more);
    log.append(wrap);
  }
  function renderLog(keep = false) {
    const y = log.scrollTop,
      atBottom = log.scrollHeight - log.scrollTop - log.clientHeight < 130;
    log.replaceChildren();
    const all = messages[current] || [];
    const filtered = all;
    if (!filtered.length) {
      const e = el("div", "empty");
      const c = el("div");
      c.append(
        el(
          "strong",
          null,
          activeFilter ? "Aucun résultat" : "La conversation commence ici",
        ),
        el(
          "span",
          null,
          activeFilter
            ? "Essayez un autre terme de recherche."
            : "Envoyez le premier message dans ce salon.",
        ),
      );
      e.append(c);
      if (filter) {
        e.querySelector("strong").textContent = "Aucun résultat";
        e.querySelector("span").textContent =
          "Aucun message dans cette sélection.";
      } else if (!activeFilter) {
        e.prepend(el("div", "planet"));
        e.querySelector("strong").textContent = room()?.dm
          ? "Dis bonjour à " + room().name
          : "Bienvenue dans #" + room()?.name;
      }
      log.append(e);
      return;
    }
    filtered.forEach((m, i) => renderMessage(m, i, filtered));
    if (keep && all.length >= 40)
      log.prepend(btn("Charger les précédents", () => load(all[0].n), "older"));
    if (!keep || atBottom) log.scrollTop = log.scrollHeight;
    else log.scrollTop = y;
  }

  function updateOwnProfile() {
    const av = $("#myAvatar");
    if (av) {
      const next = avatarNode(me.avatar, "avatar sm");
      next.id = "myAvatar";
      av.replaceWith(next);
    }
    $("#myName").textContent = me.name;
    $("#myStatus").textContent = me.admin
      ? "SUPER ADMIN 👑"
      : me.status === "busy"
        ? "Occupé"
        : me.status === "away"
          ? "Absent"
          : "En ligne";
  }
  async function act(data) {
    try {
      return await post("/act", { id: me.id, channel: current, ...data });
    } catch (e) {
      toast(e.message);
      return null;
    }
  }
  function setReply(m) {
    editing = null;
    replyTo = m;
    $("#replyText").textContent =
      "Réponse à " + m.from + " : " + (m.text || "Image").slice(0, 90);
    $("#replyBar").hidden = false;
    input.focus();
  }
  function startEdit(m) {
    editing = m.id;
    replyTo = null;
    input.value = m.text || "";
    $("#replyText").textContent = "Modification du message";
    $("#replyBar").hidden = false;
    input.focus();
    resizeInput();
  }
  function cancelReply() {
    replyTo = null;
    editing = null;
    $("#replyBar").hidden = true;
    input.value = "";
    resizeInput();
  }
  async function copyMessage(m) {
    try {
      await navigator.clipboard.writeText(m.text || m.image || "");
      toast("Message copié");
    } catch {
      toast("Copie indisponible sur ce navigateur");
    }
  }
  async function deleteMessage(m) {
    if (!confirm("Supprimer ce message ?")) return;
    await act({ action: "delete", msgId: m.id });
  }
  function quickReact(m) {
    picker(m);
  }
  function openImage(src) {
    $("#lightbox img").src = src;
    $("#lightbox").hidden = false;
  }
  $("#lightbox").onclick = () => ($("#lightbox").hidden = true);

  function resizeInput() {
    input.style.height = "auto";
    input.style.height = Math.min(input.scrollHeight, 150) + "px";
  }
  $("#composer").onsubmit = (e) => {
    e.preventDefault();
    sendMessage();
  };
  input.addEventListener("input", () => {
    resizeInput();
    if (input.value.trim() && Date.now() - lastTyping > 1800) {
      lastTyping = Date.now();
      act({ action: "typing" });
    }
  });
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
    if (e.key === "Escape" && (replyTo || editing)) cancelReply();
    if (e.key === "ArrowUp" && !input.value) {
      const m = [...(messages[current] || [])]
        .reverse()
        .find((x) => x.userId === me.id && !x.image);
      if (m) startEdit(m);
    }
  });
  $("#cancelReply").onclick = cancelReply;
  async function miniature(file, ch) {
    let src;
    try {
      if (file.type.startsWith("image/")) src = await createImageBitmap(file);
      else if (file.type.startsWith("video/")) {
        src = el("video");
        src.muted = true;
        src.playsInline = true;
        await new Promise((ok, fail) => {
          src.onloadeddata = ok;
          src.onerror = fail;
          src.src = URL.createObjectURL(file);
          setTimeout(fail, 4000);
        });
      } else return "";
      const w = src.videoWidth || src.width,
        h = src.videoHeight || src.height,
        k = Math.min(1, 420 / Math.max(w, h));
      if (k === 1 && !src.videoWidth) return "";
      const canvas = el("canvas");
      canvas.width = Math.max(1, w * k);
      canvas.height = Math.max(1, h * k);
      canvas.getContext("2d").drawImage(src, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise((r) =>
        canvas.toBlob(r, "image/webp", 0.76),
      );
      if (blob && blob.size < file.size)
        return await upload(
          new File([blob], "miniature.webp", { type: blob.type }),
          ch,
          true,
        );
    } catch {
    } finally {
      if (src?.src) URL.revokeObjectURL(src.src);
      src?.close?.();
    }
    return "";
  }
  async function upload(file, ch, small = false) {
    const thumb = ch && !small ? await miniature(file, ch) : "";

    if (!file) throw Error("Fichier absent");
    if (/image\/(png|jpeg|webp)/.test(file.type)) {
      const img = await createImageBitmap(file),
        ratio = Math.min(1, 1800 / Math.max(img.width, img.height)),
        canvas = el("canvas");
      canvas.width = img.width * ratio;
      canvas.height = img.height * ratio;
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      img.close();
      const blob = await new Promise((r) =>
        canvas.toBlob(r, "image/webp", 0.84),
      );
      if (blob && blob.size < file.size)
        file = new File([blob], file.name.replace(/\.[^.]+$/, "") + ".webp", {
          type: blob.type,
        });
    }
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest(),
        bar = el("progress"),
        box = el("div", "progress");
      box.append(
        el("span", null, file.name + " · " + mb(file.size)),
        bar,
        btn("Annuler", () => xhr.abort()),
      );
      $(".composer-wrap").prepend(box);
      xhr.open(
        "POST",
        "/upload?thumb=" +
          encodeURIComponent(thumb) +
          "&name=" +
          encodeURIComponent(file.name) +
          (ch ? "&channel=" + encodeURIComponent(ch) : ""),
      );
      xhr.setRequestHeader("X-Agora", "upload");
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) {
          bar.max = e.total;
          bar.value = e.loaded;
        }
      };
      xhr.onloadend = () => box.remove();
      xhr.onload = () => {
        try {
          const d = JSON.parse(xhr.responseText);
          d.url ? resolve(d.url) : reject(Error(d.error));
        } catch {
          reject(Error("Envoi impossible"));
        }
      };
      xhr.onerror = xhr.onabort = () => reject(Error("Transfert interrompu"));
      xhr.send(file);
    });
  }
  function preview(file) {
    if (!file) return;
    const ch = current,
      w = panel("Joindre un fichier");
    if (/^image\/(jpeg|png|gif|webp)$/.test(file.type)) {
      const im = el("img");
      im.src = URL.createObjectURL(file);
      im.onload = () => URL.revokeObjectURL(im.src);
      w.append(im);
    }
    w.append(
      el("p", null, file.name + " · " + mb(file.size)),
      btn(
        "Envoyer",
        async () => {
          closeModal();
          const url = await upload(file, ch);
          if (current !== ch) throw Error("Salon changé. Envoi interrompu.");
          await sendMessage(url);
        },
        "primary",
      ),
    );
  }
  $("#imageInput").accept =
    "image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,.pdf,.zip,.docx,.xlsx,.pptx";
  $("#uploadBtn").onclick = () => $("#imageInput").click();
  $("#imageInput").onchange = (e) => {
    preview(e.target.files[0]);
    e.target.value = "";
  };
  $("main").ondragover = (e) => e.preventDefault();
  $("main").ondrop = (e) => {
    e.preventDefault();
    preview(e.dataTransfer.files[0]);
  };
  async function sendMessage(image = "") {
    const text = input.value.trim();
    if (!text && !image) return;
    if (text === "/help" && !image) {
      input.value = "";
      return help();
    }
    const channel = current;
    try {
      await post(
        "/act",
        editing && !image
          ? { channel, action: "edit", msgId: editing, text }
          : { channel, action: "send", text, image, replyTo: replyTo?.id },
      );
      if (current === channel && input.value.trim() === text) cancelReply();
    } catch (err) {
      toast(err.message);
    }
  }
  let debounce;
  $("#searchInput").oninput = (e) => {
    activeFilter = e.target.value.trim();
    clearTimeout(debounce);
    debounce = setTimeout(() => load(), 220);
  };
  $("#friends").onclick = friends;
  $("#notices").onclick = notices;
  $("#group").onclick = group;
  $("#manage").onclick = manage;
  for (const b of document.querySelectorAll("[data-filter]"))
    b.onclick = () => {
      filter = filter === b.dataset.filter ? "" : b.dataset.filter;
      activeFilter = $("#searchInput").value = "";
      document
        .querySelectorAll("[data-filter]")
        .forEach((x) => x.classList.toggle("on", x.dataset.filter === filter));
      load();
    };
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && room()?.members)
      api("seen", { channel: current }).catch(() => {});
  });
  document.addEventListener("click", (e) => {
    if (!e.target.closest("#sidebar,#menuBtn"))
      $("#sidebar").classList.remove("open");
  });

  $("#emojiBtn").onclick = () => picker();

  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      $("#searchInput").focus();
    }
    if (e.key === "Escape") {
      closeModal();
      $("#lightbox").hidden = true;
      $("#sidebar").classList.remove("open");
    }
  });
  $("#menuBtn").onclick = () => $("#sidebar").classList.add("open");
  $("#closeSidebar").onclick = () => $("#sidebar").classList.remove("open");
  $("#membersBtn").onclick = () =>
    innerWidth > 1050
      ? $("#app").classList.toggle("compact")
      : $("#membersPanel").classList.toggle("mobile-open");
  document.addEventListener("click", (e) => {
    if (!e.target.closest("#membersPanel,#membersBtn"))
      $("#membersPanel").classList.remove("mobile-open");
  });
  function modal(content) {
    const root = $("#modalRoot");
    root.replaceChildren();
    const back = el("div", "modal-backdrop");
    back.onclick = (e) => {
      if (e.target === back) closeModal();
    };
    const box = el("section", "modal");
    box.append(content);
    back.append(box);
    root.append(back);
  }
  function closeModal() {
    $("#modalRoot").replaceChildren();
  }
  function modalHead(title) {
    const h = el("div", "modal-head");
    h.append(el("h2", null, title));
    const x = el("button", "iconbtn", "✕");
    x.type = "button";
    x.onclick = closeModal;
    h.append(x);
    return h;
  }

  function settings() {
    const wrap = el("div");
    wrap.append(modalHead("Paramètres"));
    const form = el("div");
    form.append(btn("Modifier mon profil", openProfileEditor));
    const theme = el("div", "field");
    theme.append(el("label", null, "Apparence"));
    const sel = el("select");
    sel.innerHTML =
      '<option value="dark">Sombre — violet</option><option value="light">Clair</option>';
    sel.value = store.get("theme") || "dark";
    sel.onchange = () => {
      store.set("theme", sel.value);
      document.body.classList.toggle("lightmode", sel.value === "light");
      toast("Apparence enregistrée");
    };
    theme.append(sel);
    form.append(theme);
    [
      ["Son des messages", "sound", sound],
      ["Notifications navigateur", "notify", notify],
    ].forEach(([label, key, value]) => {
      const f = el("label", "field");
      const line = el("span", null, label);
      const cb = el("input");
      cb.type = "checkbox";
      cb.checked = value;
      cb.onchange = () => {
        if (key === "sound") {
          sound = cb.checked;
          store.set("sound", sound ? "1" : "0");
        } else {
          notify = cb.checked;
          store.set("notify", notify ? "1" : "0");
          if (
            notify &&
            "Notification" in window &&
            Notification.permission === "default"
          )
            Notification.requestPermission();
        }
      };
      f.append(line, cb);
      form.append(f);
    });
    const out = el("button", "secondary", "Se déconnecter");
    out.onclick = async () => {
      await post("/logout", {});
      expired();
    };
    const pw = el("button", "secondary", "Changer le mot de passe");
    pw.onclick = changePassword;
    form.append(
      btn("Statut et confidentialité", prefs),
      btn("Appareils", devices),
      btn("Stockage", storage),
      pw,
      out,
    );
    if (!me.admin)
      form.append(
        btn("Code de récupération", () => {
          const w = panel("Récupération du compte"),
            pw = field(w, "Confirme ton mot de passe");
          pw.type = "password";
          w.append(
            el(
              "p",
              null,
              "Le nouveau code remplacera le précédent. Conserve-le dans un endroit privé.",
            ),
            btn(
              "Générer mon code",
              async () => {
                const r = await api("recovery", { password: pw.value });
                const f = panel("Ton code à usage unique");
                const i = field(f, "Copie-le maintenant", r.code);
                i.readOnly = true;
                i.select();
              },
              "primary",
            ),
          );
        }),
      );
    if (me.admin)
      form.append(
        el("p", "link", "SUPER ADMIN 👑"),
        btn("Administration", dashboard),
      );
    wrap.append(form);
    modal(wrap);
  }
  $("#settingsBtn").onclick = settings;
  let cropImage = null,
    cropZoom = 1,
    cropFile = null;
  function openProfileEditor() {
    cropImage = null;
    cropZoom = 1;
    const wrap = el("div");
    wrap.append(modalHead("Modifier mon profil"));
    const form = el("div");
    const file = el("input");
    file.type = "file";
    file.accept = "image/png,image/jpeg,image/webp,image/gif";
    file.hidden = true;
    const crop = el("canvas");
    crop.width = 300;
    crop.height = 300;
    const cropbox = el("div", "cropbox");
    cropbox.append(crop);
    const pick = el("button", "secondary", "Choisir une photo");
    pick.onclick = () => file.click();
    file.onchange = () => {
      const f = file.files[0];
      if (!f) return;
      if (f.size > 3 * 1024 * 1024) {
        toast("Photo limitée à 3 Mo.");
        return;
      }
      if (!/^image\/(png|jpeg|webp|gif)$/.test(f.type)) {
        toast("Format non accepté.");
        return;
      }
      cropFile = f;
      const im = new Image();
      im.onload = () => {
        cropImage = im;
        drawCrop();
      };
      im.src = URL.createObjectURL(f);
    };
    const zoom = el("input");
    zoom.type = "range";
    zoom.min = "1";
    zoom.max = "2.5";
    zoom.step = ".05";
    zoom.value = "1";
    zoom.oninput = () => {
      cropZoom = Number(zoom.value);
      drawCrop();
    };
    function drawCrop() {
      if (!cropImage) return;
      const ctx = crop.getContext("2d"),
        w = cropImage.width,
        h = cropImage.height,
        side = Math.min(w, h) / cropZoom,
        sx = (w - side) / 2,
        sy = (h - side) / 2;
      ctx.clearRect(0, 0, 300, 300);
      ctx.drawImage(cropImage, sx, sy, side, side, 0, 0, 300, 300);
    }
    const f1 = el("div", "field");
    f1.append(el("label", null, "Photo de profil"));
    f1.append(
      pick,
      cropbox,
      zoom,
      el(
        "div",
        "preview-note",
        "Recadrez avec le curseur avant d’enregistrer.",
      ),
    );
    const f2 = el("div", "field");
    f2.append(el("label", null, "Pseudo"));
    const name = el("input");
    name.maxLength = 24;
    name.value = me.name;
    f2.append(name);
    const f3 = el("div", "field");
    f3.append(el("label", null, "À propos de moi"));
    const about = el("textarea");
    about.maxLength = 120;
    about.rows = 2;
    about.value = me.about;
    about.placeholder = "Quelques mots sur vous…";
    f3.append(about);
    const f4 = el("div", "field");
    f4.append(el("label", null, "Statut"));
    const status = el("select");
    status.innerHTML =
      '<option value="online">En ligne</option><option value="away">Absent</option><option value="busy">Occupé</option>';
    status.value = me.status;
    f4.append(status);
    form.append(f1, f2, f3, f4);
    const actions = el("div", "modal-actions");
    const remove = el("button", "secondary", "Supprimer la photo");
    remove.onclick = async () => {
      await saveProfile(name.value, about.value, status.value, "🙂");
      closeModal();
    };
    const cancel = el("button", "secondary", "Annuler");
    cancel.onclick = closeModal;
    const save = el("button", "primary", "Enregistrer");
    save.onclick = async () => {
      let avatar = me.avatar;
      if (cropImage) {
        const blob = await new Promise((r) =>
          crop.toBlob(r, "image/jpeg", 0.88),
        );
        const f = new File([blob], "avatar.jpg", { type: "image/jpeg" });
        try {
          avatar = await upload(f);
        } catch (err) {
          toast(err.message);
          return;
        }
      }
      await saveProfile(name.value, about.value, status.value, avatar);
      closeModal();
    };
    actions.append(remove, cancel, save);
    wrap.append(form, actions);
    modal(wrap);
  }
  async function saveProfile(name, about, status, avatar = me.avatar) {
    try {
      await post("/act", {
        action: "profile",
        channel: current,
        name,
        about,
        status,
        avatar,
      });
      Object.assign(me, { name, about, status, avatar });
      updateOwnProfile();
      toast("Profil mis à jour");
    } catch (e) {
      toast(e.message);
    }
  }
  $("#myProfile").onclick = openProfileEditor;

  function start() {
    if (store.get("theme") === "light")
      document.body.classList.add("lightmode");
    $("#join").hidden = true;
    $("#app").hidden = false;
    updateOwnProfile();
    if (me.admin) $("#myStatus").textContent = "SUPER ADMIN 👑";
    connect();
    input.focus();
  }
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      unread[current] = 0;
      renderChannels();
    }
  });
  window.addEventListener("beforeunload", () => {
    if (es) es.close();
  });
  // Thème clair optionnel, sans modifier la direction sombre par défaut.
  const style = el("style");
  style.textContent =
    "body.lightmode{--bg:#f4f5fb;--panel:#fff;--panel2:#f0f1f8;--panel3:#e7e8f2;--line:#e1e3ee;--text:#22243a;--muted:#737991}body.lightmode .message .body{color:#363951}body.lightmode .profile-strip{background:#f5f5fa}body.lightmode .composer{background:#f0f1f8}body.lightmode .message:hover{background:#00000006}body.lightmode .channel.active{background:#8173f522}";
  document.head.append(style);
  const icon = (n) => icons[n];
  const ownerMode = new URLSearchParams(location.search).get("admin") === "1";
  const invitation =
    new URLSearchParams(location.hash.slice(1)).get("invitation") || "";
  const recovery = el("label", "field", "Code de récupération");
  const rescue = el("input");
  rescue.placeholder = "Code sauvegardé dans tes paramètres";
  rescue.autocomplete = "off";
  recovery.append(rescue);
  $("#joinError").before(recovery);
  let reset = false,
    localTest = false;
  const extra = el("div");
  extra.innerHTML =
    '<div class="field" id="emailBox"><label for="email">E-mail</label><div class="slot">' +
    icons.user +
    '<input type="email" id="email" placeholder="toi@exemple.fr" autocomplete="email"></div></div><div class="field" id="otpBox"><label for="otp">Code de vérification</label><div class="slot">' +
    icons["key-round"] +
    '<input id="otp" placeholder="6 chiffres" autocomplete="one-time-code" inputmode="numeric" maxlength="6"><button class="link" type="button" id="getCode">Obtenir le code</button></div><small id="mailHint"></small></div>';
  $("#joinError").before(extra);
  const forgot = el("button", "link", "Mot de passe oublié ?");
  forgot.type = "button";
  forgot.id = "forgot";
  $("label[for=joinPassword]").after(forgot);
  forgot.onclick = () => {
    reset = true;
    mode(false);
  };
  $("#getCode").onclick = async () => {
    $("#getCode").disabled = true;
    try {
      await post("/code", {
        email: $("#email").value,
        code: $("#code").value,
        purpose: reset ? "reset" : "register",
      });
      $("#mailHint").textContent = localTest
        ? "Test local • lis le code dans le terminal du serveur."
        : "Si cette adresse est admissible, le code arrive par e-mail. Valable 10 min.";
      $("#otp").focus();
    } catch (err) {
      toast(err.message);
    } finally {
      $("#getCode").disabled = false;
    }
  };

  let registering = false;
  function mode(create) {
    registering = create;
    $("#greet").textContent = create ? "Crée ton compte" : "Bon retour !";
    $("#subtitle").textContent = create
      ? "Choisis un pseudo pour rejoindre le salon."
      : "Connecte-toi pour retrouver tes amis.";
    $("#enter span").textContent = create ? "Créer mon compte" : "Se connecter";
    $("footer span").textContent = create
      ? "Déjà un compte ?"
      : "Pas encore de compte ?";
    $("#toggle").textContent = create ? "Se connecter" : "Créer un compte";
    $("#joinPassword").autocomplete = create
      ? "new-password"
      : "current-password";
    $("#joinPassword").placeholder = create
      ? "10 caractères minimum"
      : "Ton mot de passe";
    $("#codeField").hidden = !(create && protectedChat && ownerMode);
    $("#code").required = !$("#codeField").hidden;
    extra.hidden = !ownerMode || !(create || reset);
    recovery.hidden = !reset || ownerMode;
    rescue.required = !recovery.hidden;
    $("#email").disabled = $("#otp").disabled = extra.hidden;
    if (create && !ownerMode) {
      $("#subtitle").textContent = "Un pseudo, un mot de passe et c’est parti.";
    }
    if (create && ownerMode) $("#greet").textContent = "Compte administrateur";
    $("#email").required = $("#otp").required = !extra.hidden;
    $("#joinName").closest(".field").hidden = reset && ownerMode;
    $("#joinName").required = !reset || !ownerMode;
    forgot.hidden = create || reset;
    $("#joinName").maxLength = create || !ownerMode ? 24 : 255;
    $("label[for=joinName]").textContent =
      create || !ownerMode ? "Pseudo" : "Pseudo ou e-mail";
    $("#joinName").placeholder =
      create || !ownerMode ? "Ton pseudo" : "Ton pseudo ou ton e-mail";
    if (reset) {
      $("#greet").textContent = "Réinitialisation";
      $("#subtitle").textContent = "Choisis un nouveau mot de passe.";
      $("#enter span").textContent = "Réinitialiser";
      $("footer span").textContent = "";
      $("#toggle").textContent = "Retour à la connexion";
      $("#joinPassword").autocomplete = "new-password";
    }
    $("#joinError").hidden = true;
  }
  $("#toggle").onclick = () => {
    const next = !reset && !registering;
    reset = false;
    mode(next);
  };
  $("#eye").onclick = () => {
    const hidden = $("#joinPassword").type === "password";
    $("#joinPassword").type = hidden ? "text" : "password";
    $("#eye").innerHTML = icon(hidden ? "eye-off" : "eye");
    $("#eye").title = hidden
      ? "Masquer le mot de passe"
      : "Afficher le mot de passe";
  };
  function expired() {
    es?.close();
    location.reload();
  }
  $("#joinForm").onsubmit = async (e) => {
    e.preventDefault();
    $("#enter").disabled = $("#toggle").disabled = true;
    try {
      const r = await post(
        reset ? "/reset" : registering ? "/register" : "/login",
        {
          otp: $("#otp").value,
          invite: invitation,
          recovery: rescue.value.trim(),
          email:
            reset || registering
              ? ownerMode
                ? $("#email").value
                : ""
              : $("#joinName").value,
          name: $("#joinName").value.trim(),
          password: $("#joinPassword").value,
          code: $("#code").value,
        },
      );
      $("#joinForm").reset();
      if (invitation) history.replaceState(null, "", location.pathname);
      if (reset) {
        reset = false;
        mode(false);
        toast("Mot de passe mis à jour");
        return;
      }
      Object.assign(me, r.me);
      start();
    } catch (err) {
      $("#joinError").hidden = false;
      $("#joinError").textContent = err.message;
    } finally {
      $("#enter").disabled = $("#toggle").disabled = false;
    }
  };
  function picker(m) {
    const wrap = el("div");
    wrap.append(modalHead(m ? "Réagir" : "Choisir un emoji"));
    const grid = el("div", "avatar-choices");
    for (const e of [
      ..."😀😂🤣🥰😍😎🥹😭🥳🫡😅😬🤔🤯😴🤩👍👎👏🙌🙏👌👀💜🔥✨🎉🚀🌙🪐🎮💯🐼🐱🐸🦊",
      "❤️",
    ]) {
      const b = el("button", null, e);
      b.onclick = () => {
        closeModal();
        if (m) act({ action: "react", msgId: m.id, emoji: e });
        else {
          input.setRangeText(
            e,
            input.selectionStart,
            input.selectionEnd,
            "end",
          );
          resizeInput();
          input.focus();
        }
      };
      grid.append(b);
    }
    wrap.append(grid);
    modal(wrap);
  }
  function changePassword() {
    const f = el("form");
    f.append(modalHead("Changer de mot de passe"));
    for (const [id, title] of [
      ["old", "Mot de passe actuel"],
      ["new", "Nouveau mot de passe (10 caractères minimum)"],
    ]) {
      const box = el("label", "field", title),
        i = el("input");
      i.id = id;
      i.type = "password";
      i.required = true;
      i.minLength = 10;
      i.maxLength = 128;
      i.autocomplete = id === "old" ? "current-password" : "new-password";
      box.append(i);
      f.append(box);
    }
    f.append(el("button", "primary", "Enregistrer"));
    f.onsubmit = async (e) => {
      e.preventDefault();
      try {
        await post("/password", {
          old: $("#old").value,
          password: $("#new").value,
        });
        closeModal();
        toast("Mot de passe mis à jour");
      } catch (err) {
        toast(err.message);
      }
    };
    modal(f);
  }
  function celebrate() {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    for (let i = 0; i < 80; i++) {
      const a = el("i", "paper");
      a.style.left = Math.random() * 100 + "%";
      a.style.background = ["#8c78ff", "#ff9cc2", "#6bfadb", "#ffe278"][i % 4];
      document.body.append(a);
      a.animate(
        [
          { transform: "rotate(0)" },
          {
            transform:
              "translate(" +
              (Math.random() * 240 - 120) +
              "px,110vh) rotate(760deg) rotateY(580deg)",
          },
        ],
        { duration: 1500 + Math.random() * 1800, delay: Math.random() * 500 },
      ).onfinish = () => a.remove();
    }
  }
  function help() {
    const w = el("div");
    w.append(modalHead("Commandes"));
    for (const [cmd, label] of [
      ["/confetti", "Lancer des confettis"],
      ["/roll 2d6", "Lancer deux dés"],
      ["/flip", "Pile ou face"],
      ["/8ball ", "Poser une question"],
      ["/choose pizza | sushi", "Tirer au sort"],
      ["/me ", "Décrire une action"],
      ["/shrug", "Hausser les épaules"],
    ]) {
      const b = el("button", "channel", cmd + "   ·   " + label);
      b.onclick = () => {
        closeModal();
        input.value = cmd;
        input.focus();
      };
      w.append(b);
    }
    modal(w);
  }
  $("#help").onclick = help;
  $("#invite").onclick = async () => {
    const w = el("div");
    w.append(modalHead("Inviter des amis"));
    const local = ["localhost", "127.0.0.1"].includes(location.hostname);
    w.append(
      el(
        "p",
        null,
        local
          ? "Cette adresse fonctionne uniquement sur cet ordinateur. En mode Wi-Fi ou Internet, partage l’adresse affichée dans le terminal."
          : "Partage ce lien avec tes amis.",
      ),
    );
    if (!local) {
      const i = el("input");
      i.value =
        location.origin + (me.invite ? "/#invitation=" + me.invite : "");
      i.readOnly = true;
      i.onclick = () => i.select();
      const a = el("div", "field");
      a.append(i);
      w.append(a);
      const b = el("button", "primary", "Copier le lien");
      b.onclick = async () => {
        try {
          await navigator.clipboard.writeText(i.value);
          toast("Lien copié");
        } catch {
          i.select();
        }
      };
      w.append(b);
    }
    if (protectedChat)
      w.append(
        el(
          "p",
          null,
          "Ce lien donne accès aux salons de la classe. Partage-le uniquement avec les invités.",
        ),
      );
    modal(w);
  };
  async function boot() {
    try {
      const r = await (await fetch("/info")).json();
      localTest = r.test;
      if (r.temporary) {
        $(".hint").textContent =
          "Render gratuit • Les fichiers expirent au redémarrage.";
        $("#uploadBtn").title = "Fichier temporaire • 3 Mo max";
        $(".privacy").append(
          " Les fichiers expirent au redémarrage de Render.",
        );
      }
      protectedChat = r.protected;
      if (r.me) {
        Object.assign(me, r.me);
        start();
        return;
      }
    } catch {
      toast("Serveur inaccessible. Recharge la page.");
    }
    $("#join").hidden = false;
    mode(false);
  }
  boot();
})();
