/* VAULT — compte PEA (Trade Republic) : positions, cours, conseils d'Investir, décisions, import.
   Rien de personnel n'est dans ce dépôt public : les opérations (onglet PEA), les conseils des derniers
   numéros (onglet Investir) et les réglages sont dans la Google Sheet privée, lus avec la clé.
   Tant que le script Google n'est pas à jour, ils restent dans ce navigateur puis sont envoyés d'eux-mêmes.
   Cours : data/pea.json (clôture, chaque matin), sinon le dernier numéro d'Investir, sinon le dernier prix payé. */
(function () {
  'use strict';
  const R = window.PeaRegles, $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const LS = 'vault_pea', ISIN = /^[A-Z]{2}[A-Z0-9]{9}\d$/;
  const COLS = ['Id', 'Date', 'Type', 'ISIN', 'Nom', 'Quantite', 'Prix', 'Frais'];
  const COLI = ['Num', 'Date', 'ISIN', 'Nom', 'Ticker', 'Cours', 'Avis', 'Objectif', 'Depuis', 'Avant', 'Opportunite', 'Securite', 'Consensus', 'Secteur', 'Zone'];
  const CLEI = ['num', 'date', 'isin', 'nom', 'tk', 'cours', 'avis', 'obj', 'depuis', 'avant', 'opp', 'sec', 'cons', 'sect', 'zone'];
  const NUMI = new Set(['cours', 'obj', 'opp', 'sec', 'cons', 'zone']);
  const GARDES = 4; // numéros d'Investir conservés
  const TYPES = { achat: 'Achat', vente: 'Vente', dividende: 'Dividende', versement: 'Versement' };
  let univ = {}, parTicker = {}, cotes = {}, ops = [], numeros = [], regl = {}, manuels = [], script = false, attente = null, cache = null;

  const univP = fetch('data/pea_univers.json').then(r => r.ok ? r.json() : {}).catch(() => ({})).then(u => {
    univ = u; Object.entries(u).forEach(([i, v]) => { parTicker[v[0]] = i; });
  });
  const nomDe = (isin, defaut) => univ[isin] ? univ[isin][1] : defaut || isin;
  const tkDe = isin => univ[isin] ? univ[isin][0] : isin;
  const auj = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
  const local = () => { try { return JSON.parse(localStorage.getItem(LS) || '{}') || {}; } catch (e) { return {}; } };
  const garder = o => { try { localStorage.setItem(LS, JSON.stringify(Object.assign(local(), o))); } catch (e) {} };

  /* ---------- lignes de la feuille ⇄ objets ---------- */
  const opsVers = l => [COLS].concat(l.map(o => [o.id, o.date, o.type, o.isin, o.nom, o.qte, o.prix, o.frais || 0].map(String)));
  const opsDe = rows => rowsToObjs(rows).map(t => ({ id: t.Id, date: t.Date, type: t.Type, isin: t.ISIN, nom: t.Nom, qte: +t.Quantite || 0, prix: +t.Prix || 0, frais: +t.Frais || 0 }))
    .filter(o => TYPES[o.type] && /^\d{4}-\d\d-\d\d$/.test(o.date));
  const numVers = ns => [COLI].concat(ns.flatMap(n => n.lignes.concat(Object.entries(n.quotes || {}).filter(([i]) => R.ETFS[i]).map(([isin, cours]) => ({ isin, nom: '', cours })))
    .map(l => CLEI.map(k => k === 'num' ? n.num : k === 'date' ? n.date : l[k] == null ? '' : String(l[k])))));
  function numDe(rows) {
    const par = {};
    rowsToObjs(rows).forEach(t => {
      const n = par[t.Num] = par[t.Num] || { num: t.Num, date: t.Date, lignes: [], quotes: {} }, l = {};
      CLEI.slice(2).forEach((k, i) => { const v = t[COLI[i + 2]]; l[k] = NUMI.has(k) ? (v === '' || v == null ? null : +v) : v || ''; });
      if (l.avis) n.lignes.push(l); else if (l.cours) n.quotes[l.isin] = l.cours;
    });
    return trier(Object.values(par));
  }
  const trier = ns => ns.sort((a, b) => a.date < b.date ? 1 : -1).slice(0, GARDES);
  const unir = (a, b) => { const vus = new Set(a.map(o => o.id)); return a.concat(b.filter(o => !vus.has(o.id))); };

  /* ---------- chargement ; appelé par loadSheets avec la réponse du script, ou null sans clé ---------- */
  function charger(j) {
    const l = local();
    script = !!(j && j.tabs && Array.isArray(j.tabs.PEA));
    ops = script ? opsDe(j.tabs.PEA) : l.ops || [];
    numeros = script ? numDe(j.tabs.Investir || []) : trier(l.numeros || []);
    regl = (script && j.peaReglages) || l.regl || {};
    if (script) {
      const envoi = [];
      if (l.aEnvoyer && (l.ops || []).length) { ops = unir(ops, l.ops); envoi.push(() => gasPost({ action: 'upload_csv', tabName: 'PEA', csvData: opsVers(ops) })); }
      if (l.aEnvoyer && (l.numeros || []).length) { const vus = new Set(numeros.map(n => n.num)); numeros = trier(numeros.concat(l.numeros.filter(n => !vus.has(n.num)))); envoi.push(() => gasPost({ action: 'upload_csv', tabName: 'Investir', csvData: numVers(numeros) })); }
      if (l.aEnvoyer && l.regl && !j.peaReglages) { regl = l.regl; envoi.push(() => gasPost({ action: 'pea_reglages', reglages: regl })); }
      if (l.aEnvoyer) (async () => { let ok = true; for (const f of envoi) { const r = await f(); ok = ok && r && r.status === 'ok'; } if (ok) garder({ aEnvoyer: false }); })();
      garder({ ops, numeros, regl });
    }
    cache = null;
  }
  async function enregistrer(quoi) {
    if (!script) { garder({ ops, numeros, regl, aEnvoyer: true }); return true; }
    if (quoi !== 'regl') { // l'onglet est réécrit en entier : on repart de ce qu'un autre appareil a pu y ajouter
      const j = await gasGet('read');
      if (!j || j.status !== 'ok' || !Array.isArray(j.tabs.PEA)) return 'script injoignable';
      if (quoi === 'ops') ops = unir(ops, opsDe(j.tabs.PEA));
      else { const vus = new Set(numeros.map(n => n.num)); numeros = trier(numeros.concat(numDe(j.tabs.Investir || []).filter(n => !vus.has(n.num)))); }
      cache = null;
    }
    const r = quoi === 'ops' ? await gasPost({ action: 'upload_csv', tabName: 'PEA', csvData: opsVers(ops) })
      : quoi === 'numeros' ? await gasPost({ action: 'upload_csv', tabName: 'Investir', csvData: numVers(numeros) })
      : await gasPost({ action: 'pea_reglages', reglages: regl });
    if (r && r.status === 'ok') { garder({ ops, numeros, regl }); return true; }
    return (r && r.message) || 'script injoignable';
  }

  async function chargerCotes() {
    await univP;
    try { const r = await fetch('data/pea.json?t=' + Date.now()); if (r.ok) cotes = (await r.json()).titres || {}; } catch (e) {}
    cache = null;
  }

  /* ---------- calcul ---------- */
  function etat() {
    if (cache && cache.j === auj()) return cache;
    const tous = ops.concat(manuels), P = R.positions(tous), cours = {};
    P.tous.forEach(x => {
      const c = cotes[x.isin], ref = x.dernier && x.dernier.prix;
      // cotation refusée si elle s'écarte trop du dernier prix payé (mauvais symbole, division du titre)
      if (c && c.price > 0 && (!ref || Math.abs(c.price / ref - 1) < 0.4 || R.jours(x.dernier.date, c.date) > 365)) cours[x.isin] = { prix: c.price, date: c.date, src: 'cours' };
    });
    const D = R.decider({ numeros, ops: tous, manuels: cours, reglages: Object.assign({}, regl, { capital: P.versements }), auj: auj() });
    D.lignes.forEach(x => { x.nom = nomDe(x.isin, x.nom); x.tk = tkDe(x.isin); x.q = cours[x.isin] ? cotes[x.isin] : null; });
    D.actions.forEach(a => { if (a.isin && a.type !== 'CHOISIR') a.nom = nomDe(a.isin, a.nom); });
    // sans versement saisi, les espèces sont inconnues : on ne compte que les titres
    const especes = P.versements > 0 ? Math.max(0, D.especes) : 0;
    return cache = { j: auj(), D, P, tous, especes, titres: D.lignes.reduce((s, x) => s + x.val, 0), total: D.lignes.reduce((s, x) => s + x.val, 0) + especes, decouvert: P.versements > 0 && D.especes < -1 ? -D.especes : 0 };
  }
  const actif = () => ops.length + manuels.length > 0;

  function items() {
    if (!actif()) return [];
    const E = etat();
    const out = E.D.lignes.map(x => {
      const q = x.q, p = v => v == null ? 0 : v * 100;
      return { sym: x.tk, isin: x.isin, qty: x.qte, usd: x.val * eurUsd, eur: x.val, priceEUR: x.c.prix, pruEUR: x.cout / x.qte, ch24: q ? p(q.ch1d) : 0, ch7d: q ? p(q.ch7d) : 0, ch30d: q ? p(q.ch30d) : 0, ch1y: q ? p(q.ch1y) : 0,
        live: !!q, date: q ? q.date : '', img: '', name: x.nom, type: 'etf', src: 'PEA', pea: true, socle: !!R.ETFS[x.isin], action: !R.ETFS[x.isin], spark: q ? q.spark || [] : [] };
    });
    if (E.especes > 0.01) out.push({ sym: 'Espèces', qty: E.especes, usd: E.especes * eurUsd, eur: E.especes, priceEUR: 1, pruEUR: 0, ch24: 0, ch7d: 0, ch30d: 0, ch1y: 0, live: false, date: '', img: '', name: 'Non investies (PEA)', type: 'etf', src: 'PEA', pea: true, spark: [] });
    return out;
  }
  // argent versé ; à défaut de versement saisi, ce qui a été dépensé en achats, net des ventes
  const investi = () => { if (!actif()) return 0; const P = etat().P; return P.versements > 0 ? P.versements : Math.max(0, -P.flux + P.dividendes); };

  /* ---------- page PEA ---------- */
  const badge = { VENDRE: 'sell', 'ALLÉGER': 'sell', ACHETER: 'buy', GARDER: 'keep', 'VÉRIFIER': 'warn', CHOISIR: 'warn' };
  const mot = { VENDRE: 'Vendre', 'ALLÉGER': 'Alléger', ACHETER: 'Acheter', GARDER: 'Garder', 'VÉRIFIER': 'Vérifier', CHOISIR: 'À choisir' };
  const combien = a => [a.qte ? `${fq(a.qte)} titre${a.qte > 1 ? 's' : ''}` : '', a.montant ? R.eur(a.montant) : ''].filter(Boolean).join(' · ');
  const joursFr = d => new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });

  function rendre() {
    if (!$('p-pea')) return;
    const E = etat(), D = E.D, n = numeros[0];
    const eur = v => v.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
    const cout = D.lignes.reduce((s, x) => s + x.cout, 0), g = cout > 0 ? (E.titres / cout - 1) * 100 : 0;
    $('peTotal').innerHTML = actif() ? `<span style="font-size:1.3rem;font-weight:700">${eur(E.total)}</span>${cout > 0 ? ` <span class="${chClass(g)}" style="font-size:.85rem">${chText(g)} sur les titres depuis l'achat</span>` : ''}` : '';
    $('peEtat').innerHTML = script ? '' : `<div class="imp-warn">${window.dataMode === 'key' ? 'Le script Google n\'est pas encore à jour : ton PEA n\'est gardé que sur cet appareil. Une fois le script mis à jour, il sera envoyé dans ta feuille privée.' : 'Sans clé d\'accès, ton PEA n\'est gardé que sur cet appareil.'}</div>`;
    const ch = v => v == null ? '<td class="muted">—</td>' : `<td class="${chClass(v)}">${chText(v)}</td>`;
    const L = items().sort((a, b) => b.eur - a.eur);
    $('peBody').innerHTML = L.length ? L.map(i => {
      const al = E.total > 0 ? i.eur / E.total * 100 : 0, c = i.live ? cotes[i.isin] : null, k = f => c && c[f] != null ? c[f] * 100 : null;
      return `<tr><td><div class="asset-cell"><div class="asset-img">${esc(i.sym.slice(0, 2))}</div><div class="asset-info"><div class="name">${esc(i.sym === 'Espèces' ? i.sym : i.name)}</div><div class="sym">${esc(i.sym === 'Espèces' ? 'Non investies' : i.sym)}</div></div></div></td>
        <td class="mono">${fq(i.qty)}</td><td class="mono">${eur(i.priceEUR)}</td><td class="mono" style="font-weight:600">${eur(i.eur)}</td><td class="mono">${i.pruEUR ? eur(i.pruEUR) : '—'}</td>
        ${ch(i.pruEUR ? (i.priceEUR / i.pruEUR - 1) * 100 : null)}${ch(k('ch1d'))}${ch(k('ch7d'))}${ch(k('ch30d'))}<td class="spark-cell">${sparkSVG(i.spark)}</td>
        <td><div class="alloc-wrap"><div class="alloc-bar"><div class="alloc-fill" style="width:${Math.min(al, 100)}%"></div></div><span class="alloc-pct">${al.toFixed(1).replace('.', ',')} %</span></div></td></tr>`;
    }).join('') : '<tr><td colspan="11" class="muted center">Aucune opération. Commence par ton versement, avec « ＋ Opération », compte PEA.</td></tr>';
    const src = D.lignes.map(x => x.c), d = src.map(c => c.date).sort()[0];
    $('peNote').textContent = (d ? `Cours les plus anciens du ${joursFr(d)}. ` : '') + (E.P.dividendes ? `Dividendes reçus : ${eur(E.P.dividendes)}. ` : '') + (E.P.realise ? `Gain réalisé sur les ventes : ${eur(E.P.realise)}. ` : '')
      + (E.decouvert ? `Les achats dépassent les versements saisis de ${eur(E.decouvert)} : il manque sans doute un versement ou une vente.` : '');

    const aFaireIci = D.actions.filter(a => a.type !== 'GARDER' || !D.actions.some(b => b.type === 'ACHETER' && b.isin === a.isin));
    $('peActions').innerHTML = aFaireIci.map(a => `<li class="pe-a"><span class="hm-badge ${badge[a.type]}">${mot[a.type]}</span><div><b>${esc(a.nom)}</b>${combien(a) ? `<span class="pe-q">${combien(a)}</span>` : ''}<small>${esc(a.journal)}</small><small>${esc(a.regle)}${a.max ? ` Ne pas payer plus de ${eur(a.max)}.` : ''}</small>
      ${a.type === 'CHOISIR' && E.P.versements > 0 ? `<div class="pe-parts">${[40, 60, 80].map(p => `<button type="button" class="hm-link" onclick="PEA.part(${p})">${p} %</button>`).join('')}</div>` : ''}</div></li>`).join('')
      + (D.perime && n ? '<li class="pe-a"><span class="hm-badge warn">Journal</span><div><b>Aucun achat d\'action proposé</b><small>Le dernier numéro importé a plus de 10 jours. Importe celui de la semaine.</small></div></li>' : '');
    const rk = R.risques(D), ko = rk.filter(r => r.etat === 'alerte').length;
    $('peRisques').innerHTML = `<div class="rk"><div class="rk-head"><div class="rk-score ${ko ? 'ko' : 'ok'}"><b>${rk.filter(r => r.etat === 'ok').length}/${rk.length}</b><span>règles respectées</span></div><button type="button" class="hm-link" onclick="PEA.reglages()">Modifier</button></div>
      <ul class="rk-list">${rk.map(r => `<li class="${r.etat === 'ok' ? 'ok' : 'ko'}"><i aria-hidden="true">${r.etat === 'ok' ? '✓' : '!'}</i><div><b>${esc(r.nom)}</b><small>${esc(r.txt)}</small></div></li>`).join('')}</ul></div>`;
    $('peNum').textContent = n ? `N° ${n.num} du ${joursFr(n.date)}, ${n.lignes.length} conseils lus.` : 'Aucun numéro importé.';
    $('peChgH').hidden = !n;
    $('peChgH').textContent = numeros[1] ? `Ce qui change depuis le n° ${numeros[1].num}` : 'Avis changés depuis un mois';
    const A = v => R.LIB[v] || v;
    $('peChg').innerHTML = R.changements(numeros).slice(0, 12).map(c => `<li><b>${esc(nomDe(c.l.isin, c.l.nom))}</b><span>${c.objAvant ? `objectif ${eur(c.objAvant)} → ${eur(c.l.obj)}` : `${c.avant ? esc(A(c.avant)) + ' → ' : ''}${esc(A(c.l.avis))}${c.l.obj ? ', objectif ' + eur(c.l.obj) : ''}`}</span></li>`).join('') || (n ? '<li class="muted">Aucun changement d\'avis.</li>' : '');
    chercher();
  }
  function chercher() {
    const n = numeros[0], box = $('peRes'); if (!box) return;
    $('peQ').hidden = !n;
    const q = $('peQ').value.trim().toLowerCase();
    if (!n || q.length < 2) { box.innerHTML = ''; return; }
    const l = n.lignes.filter(l => `${l.nom} ${nomDe(l.isin, '')} ${l.tk} ${l.isin} ${l.sect}`.toLowerCase().includes(q)).slice(0, 12);
    box.innerHTML = l.map(l => { const p = R.potentiel(l); return `<li><b>${esc(nomDe(l.isin, l.nom))}</b><span>${esc(R.LIB[l.avis] || l.avis)} · cours ${R.eur(l.cours)}${l.obj ? ` · objectif ${R.eur(l.obj)} (${chText(p)})` : ''}${l.opp ? ` · opportunité ${l.opp}/5` : ''}${l.sec ? ` · sécurité ${l.sec}/5` : ''}${R.eligible(l) ? '' : ' · hors PEA'}</span></li>`; }).join('') || '<li class="muted">Aucune valeur trouvée dans ce numéro.</li>';
  }

  /* une ligne par décision à prendre, pour l'accueil */
  function aFaire() {
    if (!actif() && !numeros.length) return [];
    const D = etat().D, out = D.actions.filter(a => a.type !== 'GARDER').map(a => ({ b: 'warn', l: 'PEA', t: `PEA : ${mot[a.type].toLowerCase()} ${a.type === 'CHOISIR' ? '· ' : ''}${esc(a.nom)}`, d: esc([combien(a), a.regle].filter(Boolean).join('. ')), go: 'pea' }));
    if (D.perime) out.push({ b: 'warn', l: 'PEA', t: numeros.length ? 'PEA : numéro d\'Investir à importer' : 'PEA : aucun numéro d\'Investir importé', d: 'Les conseils sur les actions ne sont pas à jour.', go: 'pea' });
    return out;
  }

  /* ---------- réglages ---------- */
  async function sauverRegl(o) {
    const avant = regl; regl = Object.assign({}, regl, o); cache = null;
    const r = await enregistrer('regl');
    if (r !== true) { regl = avant; cache = null; }
    maj(); return r;
  }
  function reglages() {
    let d = $('peDlg'); const V = Object.assign({}, R.DEFAUT, regl);
    if (!d) { d = document.createElement('dialog'); d.id = 'peDlg'; d.className = 'mo-dlg'; document.body.appendChild(d); }
    const f = (k, l, h) => `<label>${l}<input type="number" min="0" step="any" name="${k}" value="${V[k] == null ? '' : V[k]}" ${k === 'part' ? 'max="100"' : 'required'}><small>${h}</small></label>`;
    d.innerHTML = `<form method="dialog" style="padding:1.3rem 1.4rem 1.2rem;display:grid;gap:.9rem"><div class="mo-head"><h3>Mes règles pour le PEA</h3><button type="button" class="mo-x" onclick="this.closest('dialog').close()" aria-label="Fermer">✕</button></div>
      <div class="mo-grid rk-grid">${f('part', 'Part d\'actions (%)', 'ETF Monde compris, le reste en espèces')}${f('poche', 'Budget actions en direct (€)', 'pris sur la part d\'actions')}${f('ligne', 'Montant par action (€)', 'au plus, à l\'achat')}${f('lignes', 'Nombre d\'actions', 'au plus, en direct')}${f('potentiel', 'Potentiel minimal (%)', 'écart entre le cours et l\'objectif')}${f('perte', 'Alerte de perte (%)', 'par rapport à ton prix d\'achat')}</div>
      <p class="mo-err" role="alert"></p><div class="mo-actions"><button type="submit" class="uz-btn">Enregistrer</button></div></form>`;
    d.querySelector('form').onsubmit = async ev => {
      ev.preventDefault(); const o = {};
      new FormData(ev.target).forEach((v, k) => { if (v !== '') o[k] = +v; });
      const r = await sauverRegl(o);
      if (r === true) d.close(); else d.querySelector('.mo-err').textContent = 'Non enregistré : ' + r + '.';
    };
    d.showModal();
  }

  /* ---------- import d'Investir ---------- */
  const script_ = src => new Promise((ok, ko) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => ko({ fr: 'Le lecteur de PDF n\'a pas pu se charger. Vérifie ta connexion.' }); document.head.appendChild(s); });
  async function investir(input) {
    const f = input.files[0]; input.value = ''; if (!f) return;
    const dire = (t, c) => { const e = $('sInv'); e.textContent = t; e.style.color = c || ''; };
    try {
      dire('Ouverture du PDF…');
      if (!window.pdfjsLib) await script_('vendor/pdfjs/pdf.min.js');
      if (!window.lireNumero) await script_('pea-lecture.js');
      pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdfjs/pdf.worker.min.js';
      const d = await pdfjsLib.getDocument({ data: new Uint8Array(await f.arrayBuffer()), verbosity: 0, isEvalSupported: false }).promise, pages = [];
      for (let i = 1; i <= d.numPages; i++) {
        dire(`Lecture de la page ${i} sur ${d.numPages}…`);
        const p = await d.getPage(i), c = await p.getTextContent();
        pages.push(c.items.filter(t => t.str.trim()).map(t => [t.transform[4], p.view[3] - t.transform[5], t.str])); p.cleanup();
      }
      d.destroy();
      const n = window.lireNumero(pages);
      if (!n) throw { fr: 'Ce PDF n\'est pas reconnu comme un numéro d\'Investir. Rien n\'a été enregistré.' };
      if (n.lignes.length < 60) throw { fr: `Seulement ${n.lignes.length} conseils lus dans le n° ${n.num} : la mise en page a sans doute changé. Rien n'a été enregistré.` };
      await univP;
      const loin = n.lignes.filter(l => l.ctl && Math.abs(l.ctl / l.cours - 1) > .01).length;
      n.lignes = n.lignes.map(l => { const o = {}; CLEI.slice(2).forEach(k => { o[k] = l[k] == null ? null : l[k]; }); if (/^T:/.test(o.isin) && parTicker[o.isin.slice(2)]) o.isin = parTicker[o.isin.slice(2)]; return o; });
      const avant = numeros;
      if (avant.length >= GARDES && n.date < avant[avant.length - 1].date) throw { fr: `Le n° ${n.num} est plus ancien que les ${GARDES} numéros déjà gardés. Rien n'a été modifié.` };
      numeros = trier(avant.filter(x => x.num !== n.num).concat({ num: n.num, date: n.date, lignes: n.lignes, quotes: n.quotes })); cache = null;
      dire('Enregistrement…');
      const r = await enregistrer('numeros');
      if (r !== true) { numeros = avant; cache = null; throw { fr: 'Non enregistré : ' + r + '.' }; }
      maj();
      dire(`N° ${n.num} enregistré : ${n.lignes.length} conseils lus.${loin ? ` ${loin} cours à vérifier, ils ne collent pas à la variation affichée.` : ''}`, 'var(--green)');
    } catch (x) { console.error(x); dire(x.fr || 'Ce PDF n\'a pas pu être lu. Vérifie qu\'il s\'ouvre et qu\'il n\'est pas protégé.', 'var(--red)'); }
  }

  /* ---------- import du CSV de Trade Republic : on ajoute les opérations nouvelles, sans rien effacer ---------- */
  async function csv(input) {
    const f = input.files[0]; input.value = ''; if (!f) return;
    const el = $('sPEA'), dire = (t, c) => { el.textContent = t; el.style.color = c || ''; };
    await univP;
    let r; try { r = R.lireCSV(await f.text()); } catch (e) { r = { erreur: 'fichier illisible' }; }
    if (r.erreur) return dire('Import impossible. ' + r.erreur, 'var(--red)');
    if (!r.ops.length) return dire('Aucune opération reconnue dans ce fichier.');
    proposer(r.ops, null, el);
  }
  // retire ce qui est déjà noté : même identifiant, ou même titre, même sens, même quantité à 3 jours près (autre source)
  function nouvelles(l) {
    const ids = new Set(ops.map(o => o.id)), pris = new Set(), v = o => o.qte || o.prix;
    l.forEach(o => { if (ids.has(o.id)) pris.add(o.id); });
    return l.filter(o => {
      if (ids.has(o.id)) return false;
      ids.add(o.id);
      const j = ops.find(x => !pris.has(x.id) && x.id.slice(0, 3) !== o.id.slice(0, 3) && x.isin === o.isin && x.type === o.type && Math.abs(R.jours(x.date, o.date)) <= 3 && Math.abs(v(x) / v(o) - 1) < .01);
      if (j) pris.add(j.id);
      return !j;
    });
  }
  /* liste à cocher ; ignores : identifiants déjà écartés (Parqet), ou null pour un fichier */
  function proposer(liste, ignores, el) {
    const pea = o => /\bpea\b/i.test(o.compte), distingue = liste.some(pea), non = new Set(ignores || []);
    const neuf = nouvelles(liste.filter(o => (!distingue || pea(o)) && !non.has(o.id))).sort((a, b) => a.date < b.date ? 1 : -1);
    el.style.color = '';
    if (!neuf.length) { el.textContent = 'Rien de nouveau : tout est déjà enregistré.'; return; }
    attente = { neuf, el };
    el.innerHTML = `<div class="imp-prev"><div class="imp-span">${neuf.length} opération${neuf.length > 1 ? 's' : ''} nouvelle${neuf.length > 1 ? 's' : ''}. ${distingue ? 'Celles du PEA sont cochées.' : 'Rien n\'indique lesquelles viennent du PEA : coche seulement celles du PEA.'}</div>
      <ul class="pe-csv">${neuf.map((o, i) => `<li><label><input type="checkbox" value="${i}" ${pea(o) ? 'checked' : ''}><span><b>${TYPES[o.type]} ${esc(o.type === 'versement' ? '' : nomDe(o.isin, o.nom))}</b><small>${R.dfr(o.date)} · ${o.qte ? `${fq(o.qte)} à ${R.eur(o.prix)}` : R.eur(o.prix)}${o.compte ? ' · ' + esc(o.compte) : ''}</small></span></label></li>`).join('')}</ul>
      <div class="imp-btns"><button type="button" class="uz-btn" onclick="PEA.csvOk()">Ajouter au PEA</button>${ignores ? '<button type="button" class="imp-cancel" onclick="PEA.ecarter()">Écarter les non cochées</button>' : ''}<button type="button" class="imp-cancel" onclick="PEA.csvNon()">Annuler</button></div></div>`;
  }
  async function ecarter() {
    const { neuf, el } = attente, ids = [...el.querySelectorAll('input:not(:checked)')].map(i => neuf[+i.value].id);
    if (!ids.length) return;
    const r = await gasPost({ action: 'parqet_ignorer', ids });
    if (!r || r.status !== 'ok') { el.style.color = 'var(--red)'; el.textContent = 'Non enregistré : ' + ((r && r.message) || 'serveur injoignable') + '.'; return; }
    el.querySelectorAll('input:not(:checked)').forEach(i => i.closest('li').remove());
    if (!el.querySelector('input')) { attente = null; el.textContent = 'Ces opérations ne seront plus proposées.'; }
  }
  async function csvOk() {
    const { neuf, el } = attente, choix = [...el.querySelectorAll('input:checked')].map(i => neuf[+i.value]);
    if (!choix.length) return;
    const avant = ops; ops = ops.concat(choix.map(({ compte, ...o }) => o)); cache = null;
    el.textContent = 'Envoi…';
    const r = await enregistrer('ops');
    if (r !== true) { ops = avant; cache = null; el.style.color = 'var(--red)'; el.textContent = 'Rien n\'a été enregistré : ' + r + '.'; return; }
    attente = null; el.style.color = 'var(--green)'; el.textContent = `${choix.length} opération${choix.length > 1 ? 's' : ''} ajoutée${choix.length > 1 ? 's' : ''} au PEA.`;
    if (window.recomputeManual) await window.recomputeManual(); else maj();
  }
  function csvNon() { if (attente) attente.el.textContent = 'Annulé : rien n\'a été modifié.'; attente = null; }

  /* ---------- saisie à la main (manual.js) ---------- */
  // texte saisi (code, ISIN ou nom) → ISIN, ou null
  function trouver(s) {
    s = String(s || '').trim(); const S = s.toUpperCase();
    if (ISIN.test(S)) return S;
    if (parTicker[S]) return parTicker[S];
    const e = Object.entries(univ).find(([, v]) => v[1].toUpperCase() === S);
    if (e) return e[0];
    for (const n of numeros) { const l = n.lignes.find(l => ISIN.test(l.isin) && (l.nom.toUpperCase() === S || l.tk === S)); if (l) return l.isin; }
    return null;
  }
  const SENS = { buy: 'achat', sell: 'vente', dep: 'versement', div: 'dividende' };
  function saisies(list) {
    manuels = list.map(e => { const type = SENS[e.side], somme = e.side === 'dep' || e.side === 'div';
      return { id: 'm-' + e.id, date: new Date(e.date).toLocaleDateString('sv-SE'), type, isin: type === 'versement' ? '' : e.sym, nom: type === 'versement' ? 'Versement' : nomDe(e.sym), qte: somme ? 0 : +e.qty, prix: somme ? +e.qty : +e.price, frais: +e.fee || 0, _manual: e.id }; });
    cache = null;
  }
  const reelles = () => ops.map(o => ({ sym: o.type === 'versement' ? 'EUR' : o.isin, side: Object.keys(SENS).find(k => SENS[k] === o.type), qty: o.qte || o.prix, t: Date.parse(o.date) }));
  const detenu = isin => { const x = R.positions(ops.concat(manuels)).tous.find(x => x.isin === isin); return x ? x.qte : 0; };
  const prix = isin => { if (cotes[isin]) return cotes[isin].price; const l = numeros[0] && numeros[0].lignes.find(l => l.isin === isin); return l ? l.cours : 0; };

  function maj() { try { renderH(); renderSum(); } catch (e) { console.warn(e); } rendre(); }

  window.PEA = { charger, chargerCotes, items, investi, rendre, chercher, aFaire, reglages, part: p => sauverRegl({ part: p }), investir, csv, proposer, ecarter, csvOk, csvNon, trouver, saisies, reelles, detenu, prix,
    options: () => Object.values(univ).map(v => v[1]), nom: nomDe, code: tkDe, pretScript: () => script,
    operations: () => ops.concat(manuels).map(o => Object.assign({}, o, { nom: o.type === 'versement' ? o.nom : nomDe(o.isin, o.nom), code: o.type === 'versement' ? 'EUR' : tkDe(o.isin) })) };
  const prev = window.go;
  window.go = function (p) { prev(p); if (p === 'pea') rendre(); };
})();
