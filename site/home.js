const CHARACTERS = [
  ["hero-f", "גיבורת־על"], ["hero-m", "גיבור־על"], ["explorer-f", "חוקרת ארצות"], ["explorer-m", "חוקר ארצות"],
  ["scientist", "מדענית"], ["physicist", "פיזיקאי"], ["football-f", "כדורגלנית"], ["football-m", "כדורגלן"],
  ["singer-f", "זמרת"], ["singer-m", "זמר"], ["engineer-f", "מהנדסת"], ["engineer-m", "מהנדס"],
];
const ICONS = { app: "🎮", video: "🎬", image: "🖼️", link: "🔗" };
const LOOKS = { "גיאוגרפיה": ["🧭", "#bae6fd", "#34d399"], "מתמטיקה": ["➗", "#fde68a", "#fb923c"], "אנגלית": ["🚀", "#c4b5fd", "#6366f1"], "עברית": ["📖", "#fbcfe8", "#f472b6"], "מדעים": ["🔬", "#a7f3d0", "#14b8a6"] };
let chosen = "הכול";
const main = document.getElementById("main");
let server = { enabled: false, content: { tests: {}, items: {} } };

// Text is always set as text, so nothing typed or added is read as HTML.
function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter((c) => c !== null && c !== undefined && c !== false));
  return node;
}
const gradeOfHash = () => ["ד", "ו"].find((g) => decodeURIComponent(location.hash.slice(1)) === g) || "";
const title = (t) => (document.getElementById("title").textContent = t);
const shortDate = (d) => d.split("-").reverse().map(Number).join(".");

function testsOf(grade) {
  const added = server.content;
  const byId = new Map(TESTS.map((t) => [t.id, t]));
  for (const t of Object.values(added.tests)) byId.set(t.id, { items: [], ...byId.get(t.id), ...t });
  return [...byId.values()]
    .filter((t) => t.grade === grade)
    .map((t) => ({ ...t, items: [...(t.items || []), ...(added.items[t.id] || [])] }));
}

function pickGrade() {
  title("לומדים ביחד");
  main.replaceChildren(el("div", { className: "grades" },
    el("a", { href: "#ד" }, el("span", { textContent: "🌱" }), "כיתה ד׳"),
    el("a", { href: "#ו" }, el("span", { textContent: "🚀" }), "כיתה ו׳")),
    el("a", { href: "#הורים", className: "button parent", textContent: "👪 כניסה להורים" }));
}

function welcomeBack(grade, players) {
  title(`כניסה לכיתה ${grade}׳`);
  const other = el("button", { type: "button", textContent: "➕ ילד אחר" });
  other.onclick = () => signIn(grade, true);
  main.replaceChildren(el("div", { className: "box stack" },
    el("b", { textContent: "מי נכנס?" }),
    el("div", { className: "characters" }, ...players.map((player) => {
      const b = el("button", { type: "button" }, el("img", { src: `avatars/avatar-${player.character}.svg`, alt: "" }), el("small", { textContent: player.nickname }));
      b.onclick = async () => { hub.enter(player); render(); await hub.sync(); render(); };
      return b;
    })),
    other,
    el("a", { href: "#", textContent: "→ לכיתה אחרת", className: "muted" })));
}

function signIn(grade, someoneNew) {
  const players = Object.values(hub.known(grade));
  if (players.length && !someoneNew) return welcomeBack(grade, players);
  title(`כניסה לכיתה ${grade}׳`);
  let character = CHARACTERS[0][0];
  const name = el("input", { maxLength: 20, placeholder: "כינוי, לא שם מלא", ariaLabel: "כינוי" });
  const error = el("p", { className: "error", role: "alert" });
  const characters = el("div", { className: "characters" }, ...CHARACTERS.map(([id, label]) => {
    const b = el("button", { type: "button" }, el("img", { src: `avatars/avatar-${id}.svg`, alt: "" }), el("small", { textContent: label }));
    b.ariaPressed = String(id === character);
    b.onclick = () => {
      character = id;
      for (const other of characters.children) other.ariaPressed = String(other === b);
    };
    return b;
  }));
  const form = el("form", { className: "box stack" },
    name,
    el("b", { textContent: "בוחרים דמות:" }), characters, error,
    el("button", { className: "button primary", textContent: "נכנסים" }),
    el("a", { href: "#", textContent: "→ לכיתה אחרת", className: "muted" }));
  form.onsubmit = async (event) => {
    event.preventDefault();
    const nickname = name.value.trim().replace(/\s+/g, " ");
    if (nickname.length < 2) return (error.textContent = "צריך כינוי של שתי אותיות לפחות");
    let user = { grade, nickname, character, progress: hub.known(grade)[nickname]?.progress || {} };
    if (server.enabled) {
      const answer = await hub.call({ action: "save", ...user });
      if (answer.status !== 200) return (error.textContent = answer.error === "invalid" ? "כינוי באותיות ומספרים בלבד" : "אין חיבור כרגע, נסו שוב");
      user.progress = answer.progress;
    }
    hub.enter(user);
    render();
  };
  main.replaceChildren(form);
}

const SECTIONS = [["🎮 אפליקציות", ["app"]], ["🎬 סרטוני הסבר", ["video"]], ["📄 דפים ומסמכים", ["image", "link"]]];
const heading = (t) => `הכנה ${t.type === "הערכה חלופית" ? "להערכה חלופית" : t.type === "בוחן" ? "לבוחן" : "למבחן"} · ${t.date ? shortDate(t.date) : "תאריך יתעדכן"}`;
const today = () => new Date().toLocaleDateString("sv");
// Coming tests first by date, then those without a date, then past ones (latest first).
const rank = (t) => (!t.date ? 1 : t.date >= today() ? 0 : 2);
const byDate = (a, b) => rank(a) - rank(b) || (rank(a) === 2 ? -1 : 1) * (a.date || "").localeCompare(b.date || "");

// "New" stays beside an added item for the child's first two visits after it appeared.
const visit = new Map();
const opened = new Set(); // tests the child has open, kept while the page redraws
function isNew(item, user) {
  if (!item.added) return false;
  if (!visit.has(item.id)) {
    const key = `hub.seen.${user.grade}.${user.nickname}`;
    const seen = hub.read(key, {});
    visit.set(item.id, (seen[item.id] || 0) < 2);
    hub.write(key, { ...seen, [item.id]: (seen[item.id] || 0) + 1 });
  }
  return visit.get(item.id);
}

// The first page or frame of a file shared from Google Drive, Docs, Slides or YouTube.
// A file that is not shared by link has no picture, and the card keeps its icon.
function previewOf(address) {
  let url;
  try { url = new URL(address, location.href); } catch { return ""; }
  const host = url.hostname.replace(/^www\.|^m\./, "");
  const id = (pattern, text = url.pathname) => pattern.exec(text)?.[1];
  if (host === "youtu.be" || host === "youtube.com") {
    const video = host === "youtu.be" ? id(/^\/([\w-]{11})/) : url.searchParams.get("v") || id(/^\/(?:shorts|embed|live)\/([\w-]{11})/);
    return /^[\w-]{11}$/.test(video || "") ? `https://i.ytimg.com/vi/${video}/hqdefault.jpg` : "";
  }
  if (host === "drive.google.com" || host === "docs.google.com") {
    const file = id(/\/d\/([\w-]{20,})/) || id(/^([\w-]{20,})$/, url.searchParams.get("id") || "");
    return file ? `https://drive.google.com/thumbnail?id=${file}&sz=w640` : "";
  }
  return "";
}

function card(item, test, note, extra, fresh) {
  const [icon, from, to] = LOOKS[test.subject] || ["⭐", "#e2e8f0", "#94a3b8"];
  const link = el("a", { href: item.url },
    el("div", { className: "art", style: `background:linear-gradient(135deg,${from},${to})`, textContent: item.kind === "app" ? icon : ICONS[item.kind] || "🔗" }),
    el("div", { className: "text" },
      el("b", {}, fresh && el("span", { className: "new", textContent: "חדש" }), item.title),
      el("small", { textContent: `${test.subject} · כיתה ${test.grade}׳` })));
  if (/^https:/.test(item.url) || item.url.startsWith("/")) Object.assign(link, { target: "_blank", rel: "noopener" });
  // Each card shows its own picture; the test's picture stays on the test's button.
  const picture = item.thumb || (item.kind === "image" ? item.url : previewOf(item.url));
  if (picture) {
    const art = link.firstChild, icon = art.textContent;
    const img = el("img", { src: picture, alt: "", referrerPolicy: "no-referrer" });
    img.onerror = () => { art.textContent = icon; };
    art.replaceChildren(img);
  }
  return el("div", { className: "card" }, link, (note || extra) && el("div", { className: "foot" }, note, extra));
}

function catalog(tests, makeCard, hasNew = () => false) {
  const subjects = [...new Set([...tests].sort(byDate).map((t) => t.subject))];
  if (!subjects.includes(chosen)) chosen = "הכול";
  const search = el("input", { type: "search", className: "search", placeholder: "🔎 חיפוש לפי נושא, למשל: שברים", ariaLabel: "חיפוש" });
  const chips = el("div", { className: "chips" }, ...["הכול", ...subjects].map((subject) => {
    const b = el("button", { type: "button", textContent: subject });
    b.onclick = () => { chosen = subject; show(); };
    return b;
  }));
  const list = el("div");
  const show = () => {
    for (const b of chips.children) b.ariaPressed = String(b.textContent === chosen);
    const words = search.value.trim().split(/\s+/).filter(Boolean);
    const has = (t, i) => words.every((w) => `${t.subject} ${heading(t)} ${t.title} ${t.material} ${i?.title || ""}`.includes(w));
    // Each subject is divided by its tests, each under its own heading and date.
    const blocks = subjects.filter((s) => chosen === "הכול" || s === chosen).flatMap((subject) => {
      const groups = tests.filter((t) => t.subject === subject).sort(byDate).flatMap((t) => {
        const items = t.items.filter((i) => has(t, i));
        if (!items.length && (t.items.length || !has(t))) return [];
        // Each test is a button; its apps and materials show only once it is opened.
        const group = el("details", { className: "group", open: opened.has(t.id) || words.length > 0 },
          el("summary", {},
            t.image && el("img", { className: "cover", src: t.image, alt: "" }),
            el("span", { className: "grow", textContent: heading(t) }),
            hasNew(t) && el("span", { className: "new", textContent: "חדש" }),
            rank(t) === 2 && el("span", { className: "tag past", textContent: "עבר" })),
          el("p", { className: "muted", textContent: [t.title, t.material].filter(Boolean).join(" — ") }),
          ...SECTIONS.flatMap(([name, kinds]) => {
            const mine = items.filter((i) => kinds.includes(i.kind));
            return mine.length ? [el("h4", { textContent: name }), el("div", { className: "cards" }, ...mine.map((i) => makeCard(i, t)))] : [];
          }),
          !items.length && el("p", { textContent: "בקרוב יתווספו חומרים." }));
        // A search opens tests by itself, which should not be remembered.
        group.ontoggle = () => !words.length && opened[group.open ? "add" : "delete"](t.id);
        return [group];
      });
      return groups.length ? [el("h2", { className: "subject", textContent: `${LOOKS[subject]?.[0] || "⭐"} ${subject}` }), ...groups] : [];
    });
    list.replaceChildren(...(blocks.length ? blocks : [el("p", { textContent: "לא נמצא. נסו מילה אחרת." })]));
  };
  search.oninput = show;
  show();
  return [search, chips, list];
}

function parentPage() {
  title("להורים");
  // What a parent tries out here must not be counted for the next child.
  hub.write("hub.parent", true);
  const all = [...testsOf("ד"), ...testsOf("ו")];
  main.replaceChildren(
    el("div", { className: "row links" },
      el("a", { href: "#", className: "button", textContent: "→ חזרה" }),
      el("a", { href: "admin.html", className: "button", textContent: "⚙️ ניהול (עם סיסמה)" })),
    ...catalog(all, (i, t) => card(i, t)));
}

function classPage(grade, user) {
  title("מה לומדים היום?");
  const progress = user.progress || {};
  const tests = testsOf(grade);
  const items = tests.flatMap((t) => t.items);
  const isDone = (i) => !!progress[i.id]?.done || (!!i.goal && (progress[i.id]?.points || 0) >= i.goal);
  // Reaching an app's goal is recorded, so the parent's table shows it too.
  let reached = false;
  for (const i of items)
    if (isDone(i) && !progress[i.id]?.done) { progress[i.id] = { points: 0, ...progress[i.id], done: true }; reached = true; }
  if (reached) { hub.write("hub.me", { ...user, progress }); hub.sync(); }

  const points = Object.values(progress).reduce((a, p) => a + (p.points || 0) + (p.done ? 50 : 0), 0);
  const done = items.filter(isDone).length;
  const bar = (value) => el("div", { className: "bar" }, el("i", { style: `width:${Math.round(value * 100)}%` }));
  const leave = el("button", { textContent: "יציאה" });
  leave.onclick = async () => { await hub.sync(); hub.leave(); visit.clear(); opened.clear(); chosen = "הכול"; render(); };

  const itemCard = (item, test) => {
    const mine = progress[item.id] || {};
    const complete = isDone(item);
    const mark = !complete && el("button", { textContent: "סיימתי ✔" });
    if (mark) mark.onclick = () => {
      progress[item.id] = { points: 0, ...mine, done: true };
      hub.write("hub.me", { ...user, progress });
      hub.sync();
      render();
    };
    const note = [complete ? "✅ הושלם" : "", mine.points ? `⭐ ${mine.points} נקודות` : "", item.goal && !complete ? `יעד: ${item.goal}` : ""].filter(Boolean).join(" · ");
    const node = card(item, test, el("span", { className: "muted grow", textContent: note }), mark, isNew(item, user));
    if (complete) node.classList.add("done");
    return node;
  };

  main.replaceChildren(
    el("div", { className: "box stack" },
      el("div", { className: "row" },
        el("img", { className: "avatar", src: `avatars/avatar-${user.character}.svg`, alt: "" }),
        el("div", { className: "grow" }, el("b", { textContent: user.nickname }), el("div", { textContent: `⭐ ${points} נקודות · ✅ ${done} מתוך ${items.length}` })),
        leave),
      bar(items.length ? done / items.length : 0)),
    ...catalog(tests, itemCard, (t) => t.items.map((i) => isNew(i, user)).includes(true)));
}

function render() {
  if (decodeURIComponent(location.hash) === "#הורים") return parentPage();
  const user = hub.collect();
  const grade = gradeOfHash();
  if (user && (!grade || grade === user.grade)) return classPage(user.grade, user);
  if (!grade) return pickGrade();
  if (user) hub.leave();
  signIn(grade);
}

addEventListener("hashchange", render);
addEventListener("pageshow", (e) => e.persisted && render());
(async () => {
  const answer = await hub.call({ action: "status" });
  if (answer.status === 200) server = answer;
  render();
  if (await hub.sync()) render();
})();
