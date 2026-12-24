#!/usr/bin/env node
/* VAULT — serveur personnel, sans dépendance (Node 20 ou plus).
   Remplace la Google Sheet : il sert le site, garde les données dans un dossier, et répond aux mêmes
   demandes que le script Google (apps-script/Code.gs). Rien n'est servi sans connexion, pas même le site.

   Variables : PORT (8080), ECOUTE (0.0.0.0), DONNEES (./donnees), SITE (dossier parent),
   DEPOT_DATA (adresse des fichiers publics calculés chaque matin ; vide = copie locale),
   PARQET_CLIENT_ID (facultatif), ADRESSE (adresse publique https, nécessaire à Parqet). */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');

const ENV = process.env;
const DONNEES = path.resolve(ENV.DONNEES || path.join(__dirname, 'donnees'));
const SITE = path.resolve(ENV.SITE || path.join(__dirname, '..'));
const DEPOT = ENV.DEPOT_DATA ?? 'https://raw.githubusercontent.com/jcousquersuper10count/Crypto/main/data/';
const PARQET = (ENV.PARQET_API || 'https://connect.parqet.com').replace(/\/$/, '');
const ADRESSE = (ENV.ADRESSE || '').replace(/\/$/, '');
const TABS = ['Neverless', 'Revolut_Crypto', 'Revolut_Robo', 'PEA', 'Investir'];
const VERSIONS = 20, JOURS = 30, MAX_LIGNES = 50000, MAX_CORPS = 25e6, DUREE = 90 * 864e5;

/* ---------- fichiers : écriture complète puis remplacement, jamais de fichier à moitié écrit ---------- */
const F = (...p) => path.join(DONNEES, ...p);
for (const d of ['', 'versions', 'jours', 'cache']) fs.mkdirSync(F(d), { recursive: true, mode: 0o700 });
const lire = (nom, defaut) => {
  let t; try { t = fs.readFileSync(F(nom + '.json'), 'utf8'); } catch (e) { if (e.code === 'ENOENT') return defaut; throw e; }
  return JSON.parse(t); // un fichier abîmé doit arrêter la demande, pas passer pour vide
};
function ecrire(nom, v) {
  const f = F(nom + '.json'), tmp = `${f}.${process.pid}.tmp`, d = fs.openSync(tmp, 'w', 0o600);
  try { fs.writeFileSync(d, JSON.stringify(v)); fs.fsyncSync(d); } finally { fs.closeSync(d); }
  fs.renameSync(tmp, f);
}

/* ---------- versions d'un onglet, et copie complète par jour ---------- */
const versions = tab => fs.readdirSync(F('versions')).filter(n => n.startsWith(`_svg_${tab}_`)).map(n => n.slice(0, -5)).sort().reverse();
const horodatage = () => new Date().toLocaleString('sv-SE', { timeZone: 'Europe/Paris' }).replace(/[-:]/g, '').replace(' ', '_');
function versionner(tab) {
  const r = lire('onglet_' + tab, []); if (!r.length) return null;
  let nom = `_svg_${tab}_${horodatage()}`; while (fs.existsSync(F('versions', nom + '.json'))) nom += 'b';
  ecrire('versions/' + nom, r);
  versions(tab).slice(VERSIONS).forEach(n => fs.unlinkSync(F('versions', n + '.json')));
  return nom;
}
const PRIVES = ['manuel', 'reglages_pea', 'instantane', 'preferences', 'historique', 'parqet_ignores'];
const tout = () => ({ vault: 1, date: new Date().toISOString(), onglets: Object.fromEntries(TABS.map(t => [t, lire('onglet_' + t, [])])), ...Object.fromEntries(PRIVES.map(k => [k, lire(k, null)])) });
function copieDuJour() {
  const n = 'jours/' + horodatage().slice(0, 8);
  if (!fs.existsSync(F(n + '.json'))) ecrire(n, tout());
  fs.readdirSync(F('jours')).filter(x => x.endsWith('.json')).sort().reverse().slice(JOURS).forEach(x => fs.unlinkSync(F('jours', x)));
}

/* ---------- mêmes actions que le script Google ---------- */
const KO = message => ({ status: 'error', message });
const sansPiege = o => o && typeof o === 'object' && !Array.isArray(o);
const actions = {
  read: () => ({ status: 'ok', tabs: Object.fromEntries(TABS.map(t => [t, lire('onglet_' + t, [])])), backups: Object.fromEntries(TABS.map(t => [t, versions(t)])), manual: lire('manuel', []), peaReglages: lire('reglages_pea', null), preferences: lire('preferences', {}) }),
  history: () => ({ status: 'ok', data: lire('historique', []) }),
  snapshot: () => ({ status: 'ok', snap: lire('instantane', null) }),
  ping: () => ({ status: 'ok' }),
};
const ecritures = {
  upload_csv(b) {
    const r = b.csvData;
    if (!TABS.includes(b.tabName)) return KO('onglet inconnu');
    if (!Array.isArray(r) || r.length < 2 || !r.every(Array.isArray)) return KO('fichier vide');
    if (r.length > MAX_LIGNES) return KO('fichier trop grand');
    const l = Math.max(...r.map(x => x.length)), backup = versionner(b.tabName);
    ecrire('onglet_' + b.tabName, r.map(x => Array.from({ length: l }, (_, i) => x[i] == null ? '' : String(x[i]))));
    return { status: 'ok', rows: r.length - 1, backup };
  },
  restore_backup(b) {
    if (!TABS.includes(b.tabName) || !versions(b.tabName).includes(b.backup)) return KO('sauvegarde introuvable');
    const r = lire('versions/' + b.backup, []), backup = versionner(b.tabName);
    ecrire('onglet_' + b.tabName, r);
    return { status: 'ok', rows: r.length - 1, backup };
  },
  log_value(b) {
    const usd = +b.valueUSD, eur = +b.valueEUR;
    if (!(usd > 0) || !isFinite(usd) || !isFinite(eur)) return KO('valeur invalide');
    const h = lire('historique', []); h.push({ date: new Date().toISOString(), valueUSD: usd, valueEUR: eur, nbAssets: +b.nbAssets || 0 });
    ecrire('historique', h); return { status: 'ok' };
  },
  manual_save(b) {
    const ok = Array.isArray(b.list) && b.list.length <= 5000 && b.list.every(e => e && typeof e.id === 'string' && /^[a-z0-9]{1,40}$/i.test(e.id) && [...TABS.slice(0, 4)].includes(e.acct)
      && (['buy', 'sell'].includes(e.side) || (e.acct === 'PEA' && ['dep', 'div'].includes(e.side))) && /^[A-Z0-9.]{1,15}$/.test(e.sym) && +e.qty > 0 && +e.price >= 0 && !isNaN(Date.parse(e.date)));
    if (!ok) return KO('opération invalide');
    ecrire('manuel', b.list); return { status: 'ok', n: b.list.length };
  },
  pea_reglages(b) {
    if (!sansPiege(b.reglages)) return KO('réglages invalides');
    const o = {}; for (const k of ['part', 'poche', 'ligne', 'lignes', 'potentiel', 'perte']) if (Number.isFinite(b.reglages[k]) && b.reglages[k] >= 0) o[k] = b.reglages[k];
    ecrire('reglages_pea', o); return { status: 'ok' };
  },
  snapshot_save(b) {
    if (!sansPiege(b.snap) || !Array.isArray(b.snap.positions)) return KO('instantané invalide');
    ecrire('instantane', b.snap); return { status: 'ok' };
  },
  // réglages gardés jusqu'ici dans chaque navigateur
  preferences(b) {
    if (!sansPiege(b.preferences)) return KO('préférences invalides');
    const o = lire('preferences', {});
    for (const k of ['vault_rules', 'vault_strat', 'vault_alerts']) if (k in b.preferences) { const v = b.preferences[k]; if (v === null) delete o[k]; else if (typeof v === 'string' && v.length < 20000) o[k] = v; }
    ecrire('preferences', o); return { status: 'ok' };
  },
  parqet_ignorer(b) {
    if (!Array.isArray(b.ids) || !b.ids.every(i => typeof i === 'string' && i.length < 150)) return KO('liste invalide');
    ecrire('parqet_ignores', [...new Set(lire('parqet_ignores', []).concat(b.ids))].slice(-5000)); return { status: 'ok' };
  },
  parqet: () => parqetLire(),
  parqet_oublier() { ecrire('parqet', null); return { status: 'ok' }; },
  reprise: b => reprise(b),
  importer_copie: b => importerCopie(b.copie, b.remplacer === true),
};

/* ---------- reprise de la Google Sheet : on lit tout d'abord, on écrit ensuite, puis on relit pour comparer ---------- */
const adresseGoogle = () => { try { return (fs.readFileSync(path.join(SITE, 'app.js'), 'utf8').match(/const GAS='([^']+)'/) || [])[1] || ''; } catch (e) { return ''; } };
async function reprise(b) {
  const u = ENV.GAS_URL || adresseGoogle(), cle = String(b.cle || '').trim();
  if (!u || !cle) return KO('clé Vault manquante');
  const demander = async a => {
    let r; try { r = await fetch(`${u}?${new URLSearchParams({ action: a, key: cle })}`, { signal: AbortSignal.timeout(90000) }); r = await r.json(); } catch (e) { throw Object.assign(new Error('la Google Sheet ne répond pas'), { fr: 1 }); }
    if (r.status === 'denied') throw Object.assign(new Error('clé refusée par le script Google'), { fr: 1 });
    if (r.status !== 'ok') throw Object.assign(new Error('réponse inattendue du script Google'), { fr: 1 });
    return r;
  };
  let L, H, S;
  try { L = await demander('read'); H = await demander('history'); S = await demander('snapshot'); } catch (e) { return KO(e.fr ? e.message + '. Rien n\'a été modifié.' : 'lecture impossible'); }
  if (!L.tabs || !Array.isArray(H.data)) return KO('réponse incomplète du script Google. Rien n\'a été modifié.');
  return importerCopie({ vault: 1, onglets: L.tabs, manuel: L.manual || [], reglages_pea: L.peaReglages || null, historique: H.data, instantane: S.snap || null,
    preferences: S.snap && S.snap.regles ? { vault_rules: JSON.stringify(S.snap.regles) } : null }, b.remplacer === true);
}
function importerCopie(c, remplacer) {
  if (!sansPiege(c) || c.vault !== 1 || !sansPiege(c.onglets)) return KO('ce fichier n\'est pas une copie de Vault');
  const T = TABS.filter(t => Array.isArray(c.onglets[t]) && c.onglets[t].length > 1);
  if (!T.every(t => c.onglets[t].every(Array.isArray))) return KO('copie abîmée');
  if (!T.length && !(c.manuel || []).length) return KO('rien à reprendre : tous les onglets sont vides');
  if (!remplacer && (TABS.some(t => lire('onglet_' + t, []).length > 1) || lire('manuel', []).length)) return { status: 'existe', message: 'Ce serveur contient déjà des données.' };
  ecrire('jours/avant_reprise_' + horodatage(), tout());
  const bilan = [];
  for (const t of T) {
    versionner(t); ecrire('onglet_' + t, c.onglets[t].map(r => r.map(v => v == null ? '' : String(v))));
    bilan.push({ onglet: t, lignes: c.onglets[t].length - 1, identique: JSON.stringify(lire('onglet_' + t)) === JSON.stringify(c.onglets[t].map(r => r.map(v => v == null ? '' : String(v)))) });
  }
  if (Array.isArray(c.manuel)) ecrire('manuel', c.manuel);
  if (Array.isArray(c.historique)) {
    const h = new Map(); lire('historique', []).concat(c.historique).forEach(x => { if (x && +x.valueUSD > 0) h.set(String(x.date), x); });
    ecrire('historique', [...h.values()].sort((a, b) => Date.parse(a.date) - Date.parse(b.date)));
  }
  for (const k of ['reglages_pea', 'instantane', 'preferences', 'parqet_ignores']) if (c[k]) ecrire(k, c[k]);
  return { status: 'ok', bilan, manuel: (c.manuel || []).length, historique: (c.historique || []).length };
}

/* ---------- Parqet : API officielle, lecture seule (OAuth 2 avec PKCE) ---------- */
const attenteOauth = new Map();
async function jeton(params) {
  const r = await fetch(PARQET + '/oauth2/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: ENV.PARQET_CLIENT_ID, ...params }), signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw Object.assign(new Error('jeton'), { code: r.status });
  const j = await r.json(), avant = lire('parqet', null) || {};
  ecrire('parqet', { acces: j.access_token, renouveler: j.refresh_token || avant.renouveler || null, fin: Date.now() + (+j.expires_in || 300) * 1000 });
  return j.access_token;
}
let renouvellement = null;
function acces() {
  const p = lire('parqet', null); if (!p) throw Object.assign(new Error('absent'), { code: 401 });
  if (p.fin > Date.now() + 60000) return p.acces;
  if (!p.renouveler) throw Object.assign(new Error('expiré'), { code: 401 });
  // un seul renouvellement à la fois : le jeton peut ne servir qu'une fois
  return renouvellement = renouvellement || jeton({ grant_type: 'refresh_token', refresh_token: p.renouveler }).finally(() => { renouvellement = null; });
}
async function pq(chemin) {
  const r = await fetch(PARQET + chemin, { headers: { Authorization: 'Bearer ' + await acces() }, signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw Object.assign(new Error('Parqet ' + r.status), { code: r.status });
  return r.json();
}
async function parqetLire() {
  if (!ENV.PARQET_CLIENT_ID || !ADRESSE) return { status: 'non_configure' };
  if (!lire('parqet', null)) return { status: 'a_connecter' };
  try {
    const l = await pq('/portfolios'), P = Array.isArray(l) ? l : l.items || l.portfolios || [], out = [];
    for (const p of P) {
      let cursor = null, n = 0;
      do {
        const j = await pq(`/portfolios/${encodeURIComponent(p.id)}/activities?limit=500${cursor ? '&cursor=' + encodeURIComponent(cursor) : ''}`);
        (j.activities || []).forEach(a => out.push(Object.assign({}, a, { portefeuille: p.name })));
        cursor = j.cursor || null;
      } while (cursor && ++n < 40);
    }
    return { status: 'ok', activites: out, ignores: lire('parqet_ignores', []) };
  } catch (e) {
    if ([400, 401].includes(e.code)) return { status: 'a_connecter' };
    console.error('Parqet :', e.message); return KO('Parqet ne répond pas');
  }
}

/* ---------- connexion ---------- */
const h256 = s => crypto.createHash('sha256').update(s).digest('hex');
const pareil = (a, b) => { a = Buffer.from(h256(String(a))); b = Buffer.from(h256(String(b))); return crypto.timingSafeEqual(a, b); };
const deriver = (mdp, sel) => new Promise((ok, ko) => crypto.scrypt(mdp, sel, 64, { N: 32768, r: 8, p: 1, maxmem: 64e6 }, (e, k) => e ? ko(e) : ok(k.toString('hex'))));
let codeInstall = null;
if (!lire('compte', null)) {
  codeInstall = crypto.randomBytes(5).toString('hex');
  console.log(`\nPremière ouverture : code d'installation ${codeInstall}\n`);
}
let echecs = 0, bloque = 0;
function session(q) {
  const c = ((q.headers.cookie || '').match(/(?:^|;\s*)vault_session=([a-f0-9]{64})/) || [])[1]; if (!c) return null;
  const s = lire('sessions', {}), k = h256(c); return s[k] > Date.now() ? k : null;
}
const securise = q => !!q.socket.encrypted || q.headers['x-forwarded-proto'] === 'https';
function ouvrir(q, r) {
  const c = crypto.randomBytes(32).toString('hex'), s = lire('sessions', {}), t = Date.now();
  for (const k in s) if (s[k] < t) delete s[k];
  s[h256(c)] = t + DUREE; ecrire('sessions', s);
  r.setHeader('Set-Cookie', `vault_session=${c}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${DUREE / 1000}${securise(q) ? '; Secure' : ''}`);
}
async function connexion(q, r, b) {
  if (Date.now() < bloque) return KO('Trop d\'essais : attends une minute.');
  const rate = m => { if (++echecs >= 5) { bloque = Date.now() + 60000; echecs = 0; } return KO(m); };
  const mdp = String(b.mdp || '').slice(0, 1000), c = lire('compte', null);
  if (!c) {
    if (!pareil(b.code || '', codeInstall)) return rate('Code d\'installation incorrect.');
    if (mdp.length < 10) return KO('Choisis au moins 10 caractères.');
    const sel = crypto.randomBytes(16).toString('hex'); ecrire('compte', { sel, cle: await deriver(mdp, sel) }); codeInstall = null;
  } else if (!pareil(await deriver(mdp, c.sel), c.cle)) return rate('Mot de passe incorrect.');
  echecs = 0; ouvrir(q, r); return { status: 'ok' };
}

/* ---------- fichiers publics calculés chaque matin par GitHub, avec copie de secours ---------- */
const recents = {};
async function donneePublique(nom) {
  const f = F('cache', nom), local = path.join(SITE, 'data', nom);
  if (DEPOT && !(recents[nom] > Date.now() - 15 * 6e4)) {
    try { const x = await fetch(DEPOT + nom, { signal: AbortSignal.timeout(10000) }); if (x.ok) { const t = await x.text(); JSON.parse(t); fs.writeFileSync(f + '.tmp', t); fs.renameSync(f + '.tmp', f); } recents[nom] = Date.now(); } catch (e) { recents[nom] = Date.now() - 13 * 6e4; }
  }
  for (const p of [f, local]) try { return fs.readFileSync(p); } catch (e) {}
  return null;
}

/* ---------- HTTP ---------- */
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const corps = q => new Promise((ok, ko) => { let n = 0; const a = []; q.on('data', d => { n += d.length; if (n > MAX_CORPS) { ko(new Error('trop grand')); q.destroy(); } else a.push(d); }); q.on('end', () => { try { ok(JSON.parse(Buffer.concat(a).toString() || '{}')); } catch (e) { ko(e); } }); q.on('error', ko); });
const envoyer = (r, code, type, v) => { r.statusCode = code; r.setHeader('Content-Type', type); r.end(v); };
const json = (r, v, code = 200) => envoyer(r, code, MIME['.json'], JSON.stringify(v));
const aller = (r, ou) => { r.statusCode = 302; r.setHeader('Location', ou); r.end(); };
const memeSite = q => { const o = q.headers.origin; if (!o) return false; try { const h = new URL(o).host; return h === (q.headers['x-forwarded-host'] || q.headers.host) || (ADRESSE && o === ADRESSE); } catch (e) { return false; } };

async function traiter(q, r) {
  const u = new URL(q.url, 'http://x'), p = u.pathname;
  r.setHeader('X-Content-Type-Options', 'nosniff'); r.setHeader('X-Frame-Options', 'DENY'); r.setHeader('Referrer-Policy', 'same-origin'); r.setHeader('Cache-Control', 'no-store');
  if (securise(q)) r.setHeader('Strict-Transport-Security', 'max-age=31536000');
  if (p === '/sante') return json(r, { status: 'ok' });
  if (p === '/connexion' && q.method === 'GET') return envoyer(r, 200, MIME['.html'], fs.readFileSync(path.join(__dirname, 'connexion.html'), 'utf8').replace('data-etat=""', `data-etat="${lire('compte', null) ? 'entrer' : 'creer'}"`));
  if (p === '/icone.png' || p === '/manifeste.webmanifest') return envoyer(r, 200, MIME[path.extname(p)], fs.readFileSync(path.join(__dirname, p.slice(1))));
  if (q.method === 'POST' && !memeSite(q)) return json(r, KO('demande refusée'), 403);
  if (p === '/connexion' && q.method === 'POST') return json(r, await connexion(q, r, await corps(q)));

  const s = session(q);
  if (!s) return p === '/api' ? json(r, { status: 'denied' }, 401) : p === '/' || p === '/index.html' ? aller(r, '/connexion') : json(r, { status: 'denied' }, 401);
  if (p === '/api') {
    const get = q.method === 'GET', b = get ? null : await corps(q), a = get ? u.searchParams.get('action') : b.action, T = get ? actions : ecritures;
    if (!Object.hasOwn(T, a)) return json(r, KO('action inconnue'));
    if (!get) copieDuJour();
    return json(r, await T[a](b));
  }
  if (q.method === 'POST') {
    if (p === '/deconnexion') { const x = lire('sessions', {}); delete x[s]; ecrire('sessions', x); r.setHeader('Set-Cookie', 'vault_session=; Path=/; Max-Age=0'); return json(r, { status: 'ok' }); }
    return json(r, KO('inconnu'), 404);
  }
  if (p === '/copie') { r.setHeader('Content-Disposition', `attachment; filename="vault-${horodatage().slice(0, 8)}.json"`); return json(r, tout()); }
  if (p === '/parqet/connecter') {
    if (!ENV.PARQET_CLIENT_ID || !ADRESSE) return aller(r, '/');
    const v = crypto.randomBytes(48).toString('base64url'), etat = crypto.randomBytes(24).toString('base64url');
    for (const [k, x] of attenteOauth) if (x.t < Date.now() - 6e5) attenteOauth.delete(k);
    attenteOauth.set(etat, { v, s, t: Date.now() });
    return aller(r, `${PARQET}/oauth2/authorize?${new URLSearchParams({ client_id: ENV.PARQET_CLIENT_ID, redirect_uri: ADRESSE + '/parqet/retour', response_type: 'code', scope: 'portfolio:read', state: etat, code_challenge: crypto.createHash('sha256').update(v).digest('base64url'), code_challenge_method: 'S256' })}`);
  }
  if (p === '/parqet/retour') {
    const e = u.searchParams.get('state'), x = attenteOauth.get(e); attenteOauth.delete(e);
    let ok = false;
    if (x && x.s === s && u.searchParams.get('code')) try { await jeton({ grant_type: 'authorization_code', code: u.searchParams.get('code'), redirect_uri: ADRESSE + '/parqet/retour', code_verifier: x.v }); ok = true; } catch (err) { console.error('Parqet : connexion refusée', err.code || err.message); }
    return aller(r, '/?parqet=' + (ok ? 'ok' : 'echec'));
  }
  if (q.method !== 'GET' && q.method !== 'HEAD') return json(r, KO('inconnu'), 405);
  // le site : seulement les fichiers de page, à la racine, dans data/ et vendor/
  if (p === '/' || p === '/index.html') {
    const t = fs.readFileSync(path.join(SITE, 'index.html'), 'utf8').replace(/<script src="signals\.js/, '<script src="heberge.js"></script>\n$&').replace('</head>', '<link rel="manifest" href="manifeste.webmanifest"><link rel="apple-touch-icon" href="icone.png"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="theme-color" content="#0c0b18">\n</head>');
    return envoyer(r, 200, MIME['.html'], t);
  }
  if (p === '/heberge.js') return envoyer(r, 200, MIME['.js'], fs.readFileSync(path.join(__dirname, 'heberge.js')));
  let m = p.match(/^\/data\/([a-z_]+\.json)$/);
  if (m) { const d = await donneePublique(m[1]); return d ? envoyer(r, 200, MIME['.json'], d) : json(r, {}, 404); }
  if (/^\/([a-z-]+\.(js|css)|vendor\/pdfjs\/[a-z.]+\.js)$/.test(p)) try { r.setHeader('Cache-Control', 'private, no-cache'); return envoyer(r, 200, MIME[path.extname(p)], fs.readFileSync(path.join(SITE, p))); } catch (e) {}
  return json(r, KO('introuvable'), 404);
}
const serveur = http.createServer((q, r) => traiter(q, r).catch(e => { console.error(e.message); if (!r.headersSent) json(r, KO('erreur du serveur'), 500); else r.end(); }));
serveur.listen(+ENV.PORT || 8080, ENV.ECOUTE || '0.0.0.0', () => console.log(`VAULT écoute sur le port ${serveur.address().port}, données dans ${DONNEES}`));
copieDuJour(); setInterval(copieDuJour, 36e5).unref();
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => serveur.close(() => process.exit(0)) && setTimeout(() => process.exit(0), 3000).unref());
