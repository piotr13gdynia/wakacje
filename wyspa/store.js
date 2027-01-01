// Zapis wysp i rekordów. W przeglądarce trafia do localStorage, a gdy gra działa jako artefakt Claude,
// także do prywatnej pamięci oglądającego, więc wyspa czeka też na innym komputerze.
globalThis.WY = globalThis.WY || {};

(() => {
  const KEY = 'superzoo-wyspa-', wait = (ms) => new Promise((ok) => setTimeout(() => ok(null), ms));
  const local = {
    ok: true,
    get(n) { try { return JSON.parse(localStorage.getItem(KEY + n)); } catch { this.ok = false; return null; } },
    set(n, v) { try { localStorage.setItem(KEY + n, JSON.stringify(v)); return true; } catch { this.ok = false; return false; } },
  };
  let dir = null; // kolekcja w chmurze, dostępna dopiero po połączeniu
  const online = (async () => {
    if (!globalThis.claude || !claude.use) return null;
    const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]), id = user && (await user.id());
    return db && id ? (dir = db.collection('data/users/' + id)) : null;
  })().catch(() => null);

  const known = {}, queue = {}, busy = {}; // known: nazwy, których treść w chmurze już znamy
  async function push(n) {
    if (busy[n] || !queue[n]) return;
    busy[n] = true;
    while (queue[n]) { const v = queue[n]; queue[n] = null; try { await dir.doc('wyspa-' + n).set(v); } catch { known[n] = false; break; } await wait(1500); }
    busy[n] = false;
  }

  WY.store = {
    // Zwraca nowszą z dwóch wersji. Na chmurę czeka najwyżej kilka sekund.
    async load(n) {
      const here = local.get(n);
      const snap = await Promise.race([online.then((d) => d && d.doc('wyspa-' + n).get()).catch(() => null), wait(5000)]);
      if (!snap || (!snap.exists && snap.metadata && snap.metadata.fromCache)) return here;
      known[n] = true;
      const there = snap.exists ? snap.data() : null;
      return there && (!here || (there.t || 0) > (here.t || 0)) ? there : here;
    },
    // Do chmury pisze tylko wtedy, gdy wcześniej udało się ją przeczytać. Dzięki temu nie nadpisze nowszej wyspy.
    save(n, v) {
      const doc = { ...v, t: Date.now() }, ok = local.set(n, doc);
      if (dir && known[n]) { queue[n] = doc; push(n); return true; }
      return ok;
    },
  };
})();
