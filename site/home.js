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

function signIn(grade) {
  title(`כניסה לכיתה ${grade}׳`);
  const saved = hub.read("hub.guest." + grade, null);
  let character = saved?.character || CHARACTERS[0][0];
  const name = el("input", { maxLength: 20, placeholder: "כינוי, לא שם מלא", value: saved?.nickname || "", ariaLabel: "כינוי" });
  const code = el("input", { placeholder: "קוד כיתה", ariaLabel: "קוד כיתה" });
  const pin = el("input", { type: "password", inputMode: "numeric", maxLength: 4, placeholder: "קוד אישי, 4 ספרות", ariaLabel: "קוד אישי" });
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
    name, server.enabled && code, server.enabled && pin,
    el("b", { textContent: "בוחרים דמות:" }), characters, error,
    el("button", { className: "button primary", textContent: "נכנסים" }),
    el("a", { href: "#", textContent: "→ לכיתה אחרת", className: "muted" }));
  form.onsubmit = async (event) => {
    event.preventDefault();
    const nickname = name.value.trim().replace(/\s+/g, " ");
    if (nickname.length < 2) return (error.textContent = "צריך כינוי של שתי אותיות לפחות");
    let user = { grade, nickname, character, progress: saved?.nickname === nickname ? saved.progress : {} };
    if (server.enabled) {
      const auth = { grade, nickname, character, code: code.value.trim(), pin: pin.value };
      const answer = await hub.call({ action: "login", ...auth });
      if (answer.status !== 200) {
        const why = { code: "קוד הכיתה לא נכון", pin: "הכינוי תפוס או שהקוד האישי לא נכון", locked: "יותר מדי ניסיונות. נסו בעוד רבע שעה", invalid: "כינוי באותיות ומספרים, וקוד של 4 ספרות" };
        return (error.textContent = why[answer.error] || "אין חיבור כרגע, נסו שוב");
      }
      user = { ...auth, progress: answer.progress };
    }
    hub.enter(user);
    render();
  };
  main.replaceChildren(form);
}

const testLine = (t) => [t.title, t.date && `📅 ${shortDate(t.date)}`].filter(Boolean).join(" · ");

function card(item, test, note, extra) {
  const [icon, from, to] = LOOKS[test.subject] || ["⭐", "#e2e8f0", "#94a3b8"];
  const link = el("a", { href: item.url },
    el("div", { className: "art", style: `background:linear-gradient(135deg,${from},${to})`, textContent: item.kind === "app" ? icon : ICONS[item.kind] || "🔗" }),
    el("div", { className: "text" },
      el("b", { textContent: item.title }),
      el("small", { textContent: `${test.subject} · כיתה ${test.grade}׳` }),
      el("small", { textContent: testLine(test) })));
  if (/^https:/.test(item.url) || item.url.startsWith("/")) Object.assign(link, { target: "_blank", rel: "noopener" });
  return el("div", { className: "card" }, link, (note || extra) && el("div", { className: "foot" }, note, extra));
}

function catalog(tests, makeCard) {
  const subjects = ["הכול", ...new Set(tests.map((t) => t.subject))];
  if (!subjects.includes(chosen)) chosen = "הכול";
  const search = el("input", { type: "search", className: "search", placeholder: "🔎 חיפוש לפי נושא, למשל: שברים", ariaLabel: "חיפוש" });
  const chips = el("div", { className: "chips" }, ...subjects.map((subject) => {
    const b = el("button", { type: "button", textContent: subject });
    b.onclick = () => { chosen = subject; show(); };
    return b;
  }));
  const about = el("div");
  const grid = el("div", { className: "cards" });
  const show = () => {
    for (const b of chips.children) b.ariaPressed = String(b.textContent === chosen);
    const words = search.value.trim().split(/\s+/).filter(Boolean);
    const found = tests.filter((t) => chosen === "הכול" || t.subject === chosen);
    // What the test covers is shown once a subject is picked.
    about.replaceChildren(...(chosen === "הכול" ? [] : found.map((t) => el("div", { className: "box" },
      el("b", { textContent: testLine(t) }),
      t.material && el("div", { className: "muted", textContent: `החומר: ${t.material}` })))));
    const cards = found.flatMap((t) => t.items
      .filter((i) => words.every((w) => `${t.subject} ${t.title} ${t.material} ${i.title}`.includes(w)))
      .map((i) => makeCard(i, t)));
    grid.replaceChildren(...(cards.length ? cards : [el("p", { textContent: "לא נמצא. נסו מילה אחרת." })]));
  };
  search.oninput = show;
  show();
  return [search, chips, about, grid];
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
  leave.onclick = async () => { await hub.sync(); hub.leave(); chosen = "הכול"; render(); };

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
    const node = card(item, test, el("span", { className: "muted grow", textContent: note }), mark);
    if (complete) node.classList.add("done");
    return node;
  };

  const today = new Date().toLocaleDateString("sv");
  // Coming tests first by date, then those without a date, then past ones.
  const rank = (t) => (!t.date ? 1 : t.date >= today ? 0 : 2);
  tests.sort((a, b) => rank(a) - rank(b) || (a.date || "").localeCompare(b.date || ""));
  main.replaceChildren(
    el("div", { className: "box stack" },
      el("div", { className: "row" },
        el("img", { className: "avatar", src: `avatars/avatar-${user.character}.svg`, alt: "" }),
        el("div", { className: "grow" }, el("b", { textContent: user.nickname }), el("div", { textContent: `⭐ ${points} נקודות · ✅ ${done} מתוך ${items.length}` })),
        leave),
      bar(items.length ? done / items.length : 0)),
    ...catalog(tests, itemCard));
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
