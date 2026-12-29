const $ = (id) => document.getElementById(id);
let password = "";
let data = { rows: [], content: { tests: {}, items: {} } };

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter(Boolean));
  return node;
}

function tests() {
  const byId = new Map(TESTS.map((t) => [t.id, t]));
  for (const t of Object.values(data.content.tests)) byId.set(t.id, { ...byId.get(t.id), ...t });
  return [...byId.values()];
}

async function send(body) {
  const answer = await hub.call({ ...body, password });
  const why = { denied: "סיסמה לא נכונה", locked: "יותר מדי ניסיונות. נסה בעוד רבע שעה", url: "הקישור צריך להתחיל ב-https", image: "התמונה גדולה מדי או לא נתמכת", invalid: "חסרים פרטים" };
  $("error").textContent = answer.status === 200 ? "" : why[answer.error] || "לא הצליח, נסה שוב";
  if (answer.status !== 200) return false;
  data = answer;
  draw();
  return true;
}

function draw() {
  $("door").hidden = true;
  $("panel").hidden = false;
  const rows = data.rows.map((r) => {
    const remove = el("button", { type: "button", textContent: "מחיקה" });
    remove.onclick = () => confirm(`למחוק את ${r.nickname}?`) && send({ action: "remove", nickname: r.nickname, grade: r.grade });
    return el("tr", {}, ...[r.nickname, r.grade + "׳", r.points, r.done, new Date(r.updated).toLocaleDateString("he-IL")].map((v) => el("td", { textContent: v })), el("td", {}, remove));
  });
  $("table").replaceChildren(rows.length
    ? el("table", {}, el("tr", {}, ...["כינוי", "כיתה", "נקודות", "הושלמו", "עדכון", ""].map((h) => el("th", { textContent: h }))), ...rows)
    : el("p", { textContent: "עוד לא נכנסו ילדים." }));
  const options = () => tests().map((t) => el("option", { value: t.id, textContent: `כיתה ${t.grade}׳ · ${t.title}` }));
  const chosen = $("test").value;
  $("test").replaceChildren(...options());
  if (chosen) $("test").value = chosen;
  const editing = $("which").value;
  $("which").replaceChildren(el("option", { value: "", textContent: "מבחן חדש" }), ...options());
  $("which").value = editing;
  drawAdded();
}

function drawAdded() {
  const testId = $("test").value;
  $("added").replaceChildren(...(data.content.items[testId] || []).map((i) => {
    const remove = el("button", { type: "button", textContent: "הסרה" });
    remove.onclick = () => send({ action: "removeItem", testId, itemId: i.id });
    return el("div", { className: "row item" }, el("a", { className: "grow", href: i.url, target: "_blank", rel: "noopener", textContent: i.title }), remove);
  }));
}

/** Shrinks a photo so it fits what the server takes. */
async function smaller(file) {
  const picture = await createImageBitmap(file);
  const scale = Math.min(1, 1400 / Math.max(picture.width, picture.height));
  const canvas = el("canvas", { width: picture.width * scale, height: picture.height * scale });
  canvas.getContext("2d").drawImage(picture, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.85);
}

$("door").onsubmit = (e) => {
  e.preventDefault();
  password = $("password").value;
  send({ action: "table" });
};
$("test").onchange = drawAdded;
// Only pictures are uploaded as files; everything else is a link.
const HINTS = { video: "סרטון מוסיפים כקישור: העלו ל-YouTube (לא רשום) או ל-Drive (כל מי שיש לו קישור) והדביקו כאן.", image: "בחרו קובץ תמונה, או הדביקו קישור לתמונה.", app: "הדביקו את כתובת האפליקציה.", link: "הדביקו קישור למסמך, למשל מ-Drive בשיתוף לכל מי שיש לו קישור." };
function showKind() {
  $("hint").textContent = HINTS[$("kind").value];
  $("file").hidden = $("kind").value !== "image";
}
$("kind").onchange = showKind;
showKind();
$("add").onsubmit = async (e) => {
  e.preventDefault();
  const kind = $("kind").value;
  const file = $("file").files[0];
  const body = { action: "addItem", testId: $("test").value, item: { kind, title: $("name").value, url: $("url").value.trim() } };
  if (kind === "image" && file) body.image = await smaller(file);
  if (await send(body)) $("name").value = $("url").value = $("file").value = "";
};
function showCover(url) {
  $("preview").hidden = $("noCoverRow").hidden = !url;
  if (url) $("preview").src = url;
  $("cover").value = "";
  $("noCover").checked = false;
}
$("which").onchange = () => {
  const t = tests().find((x) => x.id === $("which").value) || { grade: "ד" };
  for (const key of ["grade", "subject", "title", "date", "material"]) $(key).value = t[key] || "";
  $("type").value = t.type || "מבחן";
  showCover(t.image);
};
$("edit").onsubmit = async (e) => {
  e.preventDefault();
  const test = { id: $("which").value };
  for (const key of ["grade", "subject", "type", "title", "date", "material"]) test[key] = $(key).value;
  if (!test.subject.trim()) return ($("error").textContent = "חסר מקצוע");
  const before = new Set(tests().map((t) => t.id));
  const file = $("cover").files[0];
  const body = { action: "saveTest", test, removeImage: $("noCover").checked };
  if (file) body.image = await smaller(file);
  send(body).then((ok) => {
    if (!ok) return;
    // A new test is picked for the next step, adding its materials.
    const id = test.id || tests().find((t) => !before.has(t.id))?.id;
    $("test").value = id;
    $("which").value = id;
    drawAdded();
    showCover(data.content.tests[id]?.image);
  });
};
hub.call({ action: "status" }).then((a) => ($("off").hidden = !!a.enabled));
