// The Marketplace page: lists what's in Alfie's Marketplace, straight from its catalogue on GitHub, with
// "Open in Alfie" links (alfie://market/<id>) that open the listing in the app. Like the app, it only shows a
// catalogue signed by Alfie's curator key (when the browser can check Ed25519 signatures).
(() => {
  const BASE = 'https://raw.githubusercontent.com/AlfieWorldSupport/alfie-marketplace/main/';
  const STATS = 'https://raw.githubusercontent.com/AlfieWorldSupport/alfie-marketplace/stats/stats.json';
  // Same as CURATOR_KEYS in the app (Ed25519 public key, SPKI DER, base64).
  const CURATOR_KEYS = ['MCowBQYDK2VwAyEANEYgbTxU4HXXo2ABlgtoltwhXdSleQUkhJ7g/2bvGIA='];
  const KINDS = { skill: 'Skill', character: 'Character', accessory: 'Accessory', animation: 'Animation', voice: 'Voice', personality: 'Personality' };
  const ICONS = { skill: '✦', character: '☺', accessory: '✿', animation: '❖', voice: '♪', personality: '❋' };

  const $ = (s) => document.querySelector(s);
  const grid = $('#grid');
  const status = $('#status');
  let items = [];
  let stats = {};
  let kind = 'all';

  const b64 = (s) => Uint8Array.from(atob(s.trim()), (c) => c.charCodeAt(0));
  const short = (n) => (n < 1000 ? String(n) : n < 10000 ? `${Math.floor(n / 100) / 10}k` : `${Math.floor(n / 1000)}k`);

  async function signed(bytes, sigText) {
    try {
      const sig = b64(sigText);
      for (const k of CURATOR_KEYS) {
        const key = await crypto.subtle.importKey('spki', b64(k), { name: 'Ed25519' }, false, ['verify']);
        if (await crypto.subtle.verify({ name: 'Ed25519' }, key, sig, bytes)) return true;
      }
      return false;
    } catch {
      // This browser can't check Ed25519 signatures: list it anyway (Alfie checks everything before installing).
      return null;
    }
  }

  async function load() {
    try {
      const [cat, sig] = await Promise.all([fetch(`${BASE}catalogue.json`, { cache: 'no-cache' }), fetch(`${BASE}catalogue.sig`, { cache: 'no-cache' })]);
      if (!cat.ok || !sig.ok) throw new Error('missing');
      const bytes = new Uint8Array(await cat.arrayBuffer());
      const ok = await signed(bytes, await sig.text());
      if (ok === false) {
        status.textContent = "The Marketplace list isn't signed by Alfie's curator right now, so nothing is shown.";
        return;
      }
      const c = JSON.parse(new TextDecoder().decode(bytes));
      items = [...(c.items ?? []), ...(c.extras ?? [])].filter((i) => i && typeof i.id === 'string' && KINDS[i.kind]);
      try {
        const s = await fetch(STATS, { cache: 'no-cache' });
        if (s.ok) stats = (await s.json()).items ?? {};
      } catch {
        /* the numbers are optional */
      }
      status.textContent = '';
      render();
    } catch {
      status.textContent = "Couldn't load the Marketplace. Check your connection and refresh.";
    }
  }

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }

  function render() {
    const q = $('#search').value.trim().toLowerCase();
    const shown = items.filter((i) => (kind === 'all' || i.kind === kind) && (!q || `${i.name} ${i.summary} ${i.author} ${(i.tags ?? []).join(' ')}`.toLowerCase().includes(q)));
    grid.replaceChildren();
    if (!shown.length) grid.append(el('p', 'small', items.length ? 'Nothing matches.' : 'Nothing here yet.'));
    for (const i of shown) {
      const card = el('article', 'card market-card');
      const pic = el('div', 'market-pic');
      if (i.image && /^[A-Za-z0-9][\w./-]*$/.test(i.image)) {
        const img = el('img');
        img.src = BASE + i.image;
        img.alt = '';
        img.loading = 'lazy';
        pic.append(img);
      } else pic.append(el('span', 'market-icon', ICONS[i.kind]));
      card.append(pic);
      const body = el('div', 'market-body');
      body.append(el('h3', '', i.name));
      body.append(el('p', 'small', `${KINDS[i.kind]} · ${i.author || 'Unknown maker'}${i.mature ? ' · Mature' : ''}`));
      body.append(el('p', 'market-summary', i.summary));
      const s = stats[i.id];
      if (s) {
        const line = el('p', 'small market-stats');
        if (s.rating) line.append(el('span', 'star', '★'), ` ${Number(s.rating).toFixed(1)} (${s.ratings}) · `);
        line.append(`${short(s.downloads ?? 0)} download${s.downloads === 1 ? '' : 's'}`);
        body.append(line);
      }
      const actions = el('div', 'market-actions');
      const open = el('a', 'button', 'Open in Alfie');
      open.href = `alfie://market/${encodeURIComponent(i.id)}`;
      actions.append(open);
      body.append(actions);
      card.append(body);
      grid.append(card);
    }
  }

  $('#search').addEventListener('input', render);
  for (const b of document.querySelectorAll('.kind-chips button')) {
    b.addEventListener('click', () => {
      kind = b.dataset.kind;
      for (const x of document.querySelectorAll('.kind-chips button')) x.setAttribute('aria-pressed', String(x === b));
      render();
    });
  }
  load();
})();
