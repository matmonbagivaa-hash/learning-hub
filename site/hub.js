// Shared by the home page and the apps: who is playing, what was done, and sending it to the server.
(function () {
  const read = (key, fallback) => {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
  };
  const write = (key, value) => {
    try { value === null ? localStorage.removeItem(key) : localStorage.setItem(key, JSON.stringify(value)); } catch {}
  };
  const sum = (list) => list.reduce((a, b) => a + (Number(b) || 0), 0);
  // How many points each app's saved state is worth.
  const SCORES = {
    "english-6": () => read("engG6", {}).stars,
    "math-6": () => read("mofet6-v1", {}).pts,
    "fractions-kingdom": () => read("frac4", {}).coins,
    "fractions-champ": () => read("fr2", {}).coins,
    hebrew: () => sum(Object.values(read("hb4", {}))) * 20,
    "lashon-4": () => Object.keys(read("lashon4", {}).done || {}).length * 2,
    "science-4": () =>
      Math.max(0, ...(read("sci-app-v3", {}).profiles || []).map(
        (p) => Object.values(p.best || {}).filter((v) => v > 0).length * 30)),
  };
  const APP_KEYS = ["engG6", "goatx", "sci-app-v3", "hb4", "hb4m", "fr2", "fr1", "frac4", "mofet6-v1", "lashon4"];
  const me = () => read("hub.me", null);

  /** The saved progress, raised to what the apps now show. */
  function collect() {
    const user = me();
    if (!user) return null;
    const progress = user.progress || {};
    for (const [id, points] of Object.entries(SCORES)) {
      const now = Math.floor(Number(points()) || 0);
      if (now > (progress[id]?.points || 0)) progress[id] = { ...progress[id], points: now };
    }
    user.progress = progress;
    write("hub.me", user);
    return user;
  }

  async function call(body) {
    try {
      const res = await fetch("/.netlify/functions/hub", { method: "POST", body: JSON.stringify(body), keepalive: body.action === "save" });
      return { status: res.status, ...(await res.json()) };
    } catch {
      return { status: 0 };
    }
  }

  async function sync() {
    const user = collect();
    if (!user) return user;
    const { nickname, grade, character, progress } = user;
    const answer = await call({ action: "save", nickname, grade, character, progress });
    if (answer.status === 200) { user.progress = answer.progress; write("hub.me", user); }
    return user;
  }

  // Each child's app progress is put aside on leaving, so a shared device does not mix them.
  const stashKey = (user) => `hub.stash.${user.grade}.${user.nickname}`;
  // Everyone who played on this device, so they come back with one tap.
  function known(grade) {
    const old = read("hub.guest." + grade, null);
    return { ...(old ? { [old.nickname]: old } : {}), ...read("hub.known." + grade, {}) };
  }
  function enter(user) {
    if (read("hub.parent", false)) {
      for (const k of APP_KEYS) localStorage.removeItem(k);
      write("hub.parent", null);
    }
    for (const [k, v] of Object.entries(read(stashKey(user), {}))) localStorage.setItem(k, v);
    write("hub.me", user);
  }
  function leave() {
    const user = me();
    if (!user) return;
    const stash = {};
    for (const k of APP_KEYS) {
      const v = localStorage.getItem(k);
      if (v !== null) { stash[k] = v; localStorage.removeItem(k); }
    }
    write(stashKey(user), stash);
    write("hub.known." + user.grade, { ...known(user.grade), [user.nickname]: user });
    write("hub.me", null);
  }

  window.hub = { known, me, collect, sync, call, enter, leave, read, write };
  addEventListener("visibilitychange", () => document.visibilityState === "hidden" && sync());
})();
