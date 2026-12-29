/* VAULT — compte PEA (Trade Republic) : positions, cours, conseils d'Investir, décisions, import.
   Rien de personnel n'est dans ce dépôt public. Les opérations, les réglages et le dernier numéro d'Investir
   sont gardés avec les opérations en attente de VAULT, dans les propriétés du script Google, lues avec la clé :
   deux lignes spéciales (vault-pea et vault-investir) que ce script accepte sans avoir à être modifié.
   Les opérations du PEA vues par Parqet y arrivent d'elles-mêmes (.github/workflows/pea.yml).
   Cours : data/pea.json (clôture, chaque matin), sinon le dernier numéro d'Investir, sinon le dernier prix payé. */
(function () {
  'use strict';
  const R = window.PeaRegles, $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const LS = 'vault_pea', ISIN = /^[A-Z]{2}[A-Z0-9]{9}\d$/;
  const CLEI = ['isin', 'nom', 'tk', 'cours', 'avis', 'obj', 'depuis', 'avant', 'opp', 'sec', 'cons', 'sect', 'zone'];
  const BOITE = 'vault-pea', BOITEI = 'vault-investir', MAX = 8500; // limite du script Google, toutes opérations en attente comprises
  const GARDES = 4; // numéros d'Investir conservés
  const TYPES = { achat: 'Achat', vente: 'Vente', dividende: 'Dividende', versement: 'Versement' };
  let univ = {}, parTicker = {}, cotes = {}, ops = [], numeros = [], regl = {}, non = [], lu = '', avecCle = false, attente = null, cache = null;

  const univP = fetch('data/pea_univers.json').then(r => r.ok ? r.json() : {}).catch(() => ({})).then(u => {
    univ = u; Object.entries(u).forEach(([i, v]) => { parTicker[v[0]] = i; });
  });
  const nomDe = (isin, defaut) => univ[isin] ? univ[isin][1] : defaut || isin;
  const tkDe = isin => univ[isin] ? univ[isin][0] : isin;
  const auj = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
  const local = () => { try { return JSON.parse(localStorage.getItem(LS) || '{}') || {}; } catch (e) { return {}; } };
  const garder = o => { try { localStorage.setItem(LS, JSON.stringify(Object.assign(local(), o))); } catch (e) {} };

  /* ---------- lignes spéciales ⇄ objets ---------- */
  const LETTRE = { achat: 'a', vente: 'v', dividende: 'd', versement: 's' }, DELETTRE = Object.fromEntries(Object.entries(LETTRE).map(([k, v]) => [v, k]));
  const speciale = e => e.id === BOITE || e.id === BOITEI;
  // le script ne connaît que les trois comptes d'origine : la ligne en emprunte un, à 0 €, et porte ses données à part
  const ligne = (id, o) => Object.assign({ id, acct: 'Revolut_Robo', side: 'buy', sym: 'PEA', qty: 1, price: 0, date: new Date().toISOString() }, o);
  const opsVers = l => l.map(o => [o.id, o.date, LETTRE[o.type], o.isin, univ[o.isin] || o.type === 'versement' ? '' : o.nom, o.qte, o.prix, o.frais || 0]);
  const opsDe = l => (l || []).map(([id, date, t, isin, nom, qte, prix, frais]) => ({ id: String(id), date, type: DELETTRE[t], isin, nom: nom || (t === 's' ? 'Versement' : ''), qte: +qte || 0, prix: +prix || 0, frais: +frais || 0 }))
    .filter(o => TYPES[o.type] && /^\d{4}-\d\d-\d\d$/.test(o.date));
  const flux = async (octets, f) => new Uint8Array(await new Response(new Blob([octets]).stream().pipeThrough(f)).arrayBuffer());
  // colonne par colonne, sans ce que data/pea_univers.json sait déjà ; du secteur, les règles ne lisent que le premier mot
  const sect = s => /fonci[èe]re/i.test(s || '') ? 'FONCIÈRE' : String(s || '').split(' ')[0];
  async function presser(n) {
    const t = JSON.stringify([n.num, n.date, CLEI.map(k => n.lignes.map(l => (k === 'nom' || k === 'tk') && univ[l.isin] ? '' : k === 'sect' ? sect(l.sect) : l[k] == null ? '' : l[k])), Object.fromEntries(Object.entries(n.quotes || {}).filter(([i]) => R.ETFS[i]))]);
    const o = await flux(new TextEncoder().encode(t), new CompressionStream('deflate'));
    let s = ''; o.forEach(c => { s += String.fromCharCode(c); });
    return btoa(s);
  }
  async function depresser(z) {
    const o = await flux(Uint8Array.from(atob(z), c => c.charCodeAt(0)), new DecompressionStream('deflate'));
    const [num, date, cols, quotes] = JSON.parse(new TextDecoder().decode(o));
    await univP;
    const vide = (k, u) => k === 'nom' && u ? u[1] : k === 'tk' && u ? u[0] : ['nom', 'tk', 'sect', 'avant', 'depuis'].includes(k) ? '' : null;
    return { num, date, quotes, lignes: cols[0].map((isin, i) => Object.fromEntries(CLEI.map((k, c) => [k, cols[c][i] === '' ? vide(k, univ[isin]) : cols[c][i]]))) };
  }
  const trier = ns => ns.sort((a, b) => a.date < b.date ? 1 : -1).slice(0, GARDES);
  const unir = (a, b) => { const vus = new Set(a.map(o => o.id)); return a.concat(b.filter(o => !vus.has(o.id))); };

  /* fusionne ce que le script contient avec ce que cet appareil connaît ; les opérations supprimées (non) le restent */
  function fusionner(manual, avecRegl) {
    const e = (manual || []).find(x => x.id === BOITE) || {};
    non = [...new Set(non.concat(e.non || []))];
    ops = unir(opsDe(e.ops), ops).filter(o => !non.includes(o.id));
    if (avecRegl && e.regl) regl = e.regl;
    if ((e.lu || '') > lu) lu = e.lu;
    cache = null;
  }

  /* ---------- chargement ; appelé par loadSheets avec la réponse du script, ou null sans clé ---------- */
  async function charger(j) {
    const l = local();
    avecCle = !!(j && Array.isArray(j.manual));
    ops = l.ops || []; regl = l.regl || {}; non = l.non || []; lu = l.lu || ''; numeros = trier(l.numeros || []); cache = null;
    if (!avecCle) return;
    fusionner(j.manual, !l.aEnvoyer);
    garder({ ops, regl, non, lu });
    const e = j.manual.find(x => x.id === BOITEI), a = (j.manual.find(x => x.id === BOITE) || {}).ops || [];
    if (e && !numeros.some(n => n.num === e.num)) {
      try { numeros = trier(numeros.concat(await depresser(e.z))); cache = null; garder({ numeros }); maj(); } catch (x) { console.warn(x); }
    }
    if (l.aEnvoyer || ops.length > a.length) { const r = await enregistrer(); if (r !== true) console.warn('PEA non envoyé : ' + r); }
  }
  async function enregistrer() {
    garder({ ops, numeros, regl, non, lu, aEnvoyer: true });
    if (!avecCle) return true;
    await univP;
    const j = await gasGet('read'); // un autre appareil ou Parqet a pu ajouter des opérations entre-temps
    if (!j || j.status !== 'ok' || !Array.isArray(j.manual)) return 'script injoignable';
    fusionner(j.manual, false);
    const reste = j.manual.filter(e => !speciale(e)), base = reste.concat(ligne(BOITE, { ops: opsVers(ops), regl, non: non.slice(-60), lu }));
    let liste = base;
    const inv = j.manual.find(e => e.id === BOITEI);
    if (numeros[0] && (!inv || numeros[0].date >= inv.jour)) {
      try { liste = base.concat(ligne(BOITEI, { num: numeros[0].num, jour: numeros[0].date, z: await presser(numeros[0]) })); } catch (x) { console.warn(x); if (inv) liste = base.concat(inv); }
    } else if (inv) liste = base.concat(inv);
    // les opérations passent avant le journal, qui reste alors sur cet appareil
    if (JSON.stringify(liste).length > MAX) liste = base;
    const r = await gasPost({ action: 'manual_save', list: liste });
    if (r && r.status === 'ok') { garder({ ops, numeros, regl, non, lu, aEnvoyer: false }); return true; }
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
    const tous = ops, P = R.positions(tous), cours = {};
    P.tous.forEach(x => {
      const c = cotes[x.isin], ref = x.dernier && x.dernier.prix;
      // cotation refusée si elle s'écarte trop du dernier prix payé (mauvais symbole, division du titre)
      if (c && c.price > 0 && (!ref || Math.abs(c.price / ref - 1) < 0.4 || R.jours(x.dernier.date, c.date) > 365)) cours[x.isin] = { prix: c.price, date: c.date, src: 'cours' };
    });
    const D = R.decider({ numeros, ops: tous, manuels: cours, reglages: Object.assign({}, regl, { capital: Math.max(P.versements, -P.flux, regl.prevu || 0) }), auj: auj() });
    D.lignes.forEach(x => { x.nom = nomDe(x.isin, x.nom); x.tk = tkDe(x.isin); x.q = cours[x.isin] ? cotes[x.isin] : null; });
    D.actions.forEach(a => { if (a.isin && a.type !== 'CHOISIR') a.nom = nomDe(a.isin, a.nom); });
    // sans versement saisi, les espèces sont inconnues : on ne compte que les titres
    const reste = P.versements + P.flux, especes = P.versements > 0 ? Math.max(0, reste) : 0;
    return cache = { j: auj(), D, P, tous, especes, titres: D.lignes.reduce((s, x) => s + x.val, 0), total: D.lignes.reduce((s, x) => s + x.val, 0) + especes, decouvert: P.versements >= 100 && reste < -1 && !lu ? -reste : 0 };
  }
  const actif = () => ops.length > 0;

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
  // argent versé ; si les versements connus ne couvrent pas les achats, ce qui a été dépensé, net des ventes
  const investi = () => { if (!actif()) return 0; const P = etat().P; return Math.max(P.versements, 0, -P.flux + (P.versements > 0 ? 0 : P.dividendes)); };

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
    $('peEtat').innerHTML = avecCle ? '' : '<div class="imp-warn">Sans clé d\'accès, ton PEA n\'est gardé que sur cet appareil.</div>';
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
      ${a.type === 'CHOISIR' && E.P.versements > 0 ? `<div class="pe-parts">${[40, 60, 80, 100].map(p => `<button type="button" class="hm-link" onclick="PEA.part(${p})">${p} %</button>`).join('')}</div>` : ''}</div></li>`).join('')
      + (D.perime && n ? '<li class="pe-a"><span class="hm-badge warn">Journal</span><div><b>Aucun achat d\'action proposé</b><small>Le dernier numéro importé a plus de 10 jours. Importe celui de la semaine.</small></div></li>' : '');
    $('peOpsN').textContent = `Opérations (${ops.length})`;
    $('peOps').innerHTML = ops.slice().sort((a, b) => a.date < b.date ? 1 : -1).map(o => `<li><span><b>${TYPES[o.type]}${o.type === 'versement' ? '' : ' ' + esc(nomDe(o.isin, o.nom))}</b> · ${o.qte ? `${fq(o.qte)} à ${eur(o.prix)}` : eur(o.prix)}<small>${R.dfr(o.date)} · ${{ pq: 'lue dans Parqet', tr: 'importée', m: 'saisie à la main' }[source(o)] || ''}</small></span><button type="button" class="mo-del" onclick="PEA.supprimer('${esc(o.id)}',this)">Supprimer</button></li>`).join('') || '<li class="muted">Aucune opération.</li>';
    $('peLu').textContent = lu ? `Parqet lu le ${new Date(lu).toLocaleString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}. Après un ordre, synchronise Parqet : il arrive ici le soir même. Une opération supprimée ici ne revient pas.` : '';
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
    const r = await enregistrer();
    if (r !== true) { regl = avant; cache = null; }
    maj(); return r;
  }
  function reglages() {
    let d = $('peDlg'); const V = Object.assign({}, R.DEFAUT, regl);
    if (!d) { d = document.createElement('dialog'); d.id = 'peDlg'; d.className = 'mo-dlg'; document.body.appendChild(d); }
    const f = (k, l, h) => `<label>${l}<input type="number" min="0" step="any" name="${k}" value="${V[k] == null ? '' : V[k]}" ${k === 'part' ? 'max="100"' : 'required'}><small>${h}</small></label>`;
    d.innerHTML = `<form method="dialog" style="padding:1.3rem 1.4rem 1.2rem;display:grid;gap:.9rem"><div class="mo-head"><h3>Mes règles pour le PEA</h3><button type="button" class="mo-x" onclick="this.closest('dialog').close()" aria-label="Fermer">✕</button></div>
      <div class="mo-grid rk-grid">${f('prevu', 'Montant prévu sur le PEA (€)', 'versé ou non : les poids sont calculés dessus')}${f('part', 'Part d\'actions (%)', 'ETF Monde compris, le reste en espèces')}${f('poche', 'Budget actions en direct (€)', 'pris sur la part d\'actions')}${f('ligne', 'Montant par action (€)', 'au plus, à l\'achat')}${f('lignes', 'Nombre d\'actions', 'au plus, en direct')}${f('potentiel', 'Potentiel minimal (%)', 'écart entre le cours et l\'objectif')}${f('perte', 'Alerte de perte (%)', 'par rapport à ton prix d\'achat')}</div>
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
      if (!window.lireNumero) await script_('pea-lecture.js?v=202612291430');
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
      n.lignes = n.lignes.map(l => { const o = {}; CLEI.forEach(k => { o[k] = l[k] == null ? null : l[k]; }); if (/^T:/.test(o.isin) && parTicker[o.isin.slice(2)]) o.isin = parTicker[o.isin.slice(2)]; return o; });
      const avant = numeros;
      if (avant.length >= GARDES && n.date < avant[avant.length - 1].date) throw { fr: `Le n° ${n.num} est plus ancien que les ${GARDES} numéros déjà gardés. Rien n'a été modifié.` };
      numeros = trier(avant.filter(x => x.num !== n.num).concat({ num: n.num, date: n.date, lignes: n.lignes, quotes: n.quotes })); cache = null;
      dire('Enregistrement…');
      const r = await enregistrer();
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
    proposer(r.ops, el);
  }
  // retire ce qui est déjà noté : même identifiant, ou même titre, même sens, même quantité à 3 jours près (autre source)
  const source = o => o.id.split('-')[0]; // tr : CSV, pq : Parqet, m : saisie
  function nouvelles(l) {
    const ids = new Set(ops.map(o => o.id)), pris = new Set(), v = o => o.qte || o.prix;
    l.forEach(o => { if (ids.has(o.id)) pris.add(o.id); });
    return l.filter(o => {
      if (ids.has(o.id)) return false;
      ids.add(o.id);
      const j = ops.find(x => !pris.has(x.id) && source(x) !== source(o) && x.isin === o.isin && x.type === o.type && Math.abs(R.jours(x.date, o.date)) <= 3 && Math.abs(v(x) / v(o) - 1) < .01);
      if (j) pris.add(j.id);
      return !j;
    });
  }
  function proposer(liste, el) {
    const pea = o => /\bpea\b/i.test(o.compte), distingue = liste.some(pea);
    const neuf = nouvelles(liste.filter(o => !distingue || pea(o))).sort((a, b) => a.date < b.date ? 1 : -1);
    el.style.color = '';
    if (!neuf.length) { el.textContent = 'Rien de nouveau : tout est déjà enregistré.'; return; }
    attente = { neuf, el };
    el.innerHTML = `<div class="imp-prev"><div class="imp-span">${neuf.length} opération${neuf.length > 1 ? 's' : ''} nouvelle${neuf.length > 1 ? 's' : ''}. ${distingue ? 'Celles du PEA sont cochées.' : 'Rien n\'indique lesquelles viennent du PEA : coche seulement celles du PEA.'}</div>
      <ul class="pe-csv">${neuf.map((o, i) => `<li><label><input type="checkbox" value="${i}" ${pea(o) ? 'checked' : ''}><span><b>${TYPES[o.type]} ${esc(o.type === 'versement' ? '' : nomDe(o.isin, o.nom))}</b><small>${R.dfr(o.date)} · ${o.qte ? `${fq(o.qte)} à ${R.eur(o.prix)}` : R.eur(o.prix)}${o.compte ? ' · ' + esc(o.compte) : ''}</small></span></label></li>`).join('')}</ul>
      <div class="imp-btns"><button type="button" class="uz-btn" onclick="PEA.csvOk()">Ajouter au PEA</button><button type="button" class="imp-cancel" onclick="PEA.csvNon()">Annuler</button></div></div>`;
  }
  async function csvOk() {
    const { neuf, el } = attente, choix = [...el.querySelectorAll('input:checked')].map(i => neuf[+i.value]);
    if (!choix.length) return;
    const avant = ops; ops = ops.concat(choix.map(({ compte, ...o }) => o)); non = non.filter(i => !choix.some(o => o.id === i)); cache = null;
    el.textContent = 'Envoi…';
    const r = await enregistrer();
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
  // e : saisie de la fenêtre « ＋ Opération » ; renvoie true ou un message
  async function ajouter(e) {
    const type = SENS[e.side], somme = e.side === 'dep' || e.side === 'div', avant = ops;
    ops = ops.concat({ id: 'm-' + e.id, date: new Date(e.date).toLocaleDateString('sv-SE'), type, isin: type === 'versement' ? '' : e.sym, nom: type === 'versement' ? 'Versement' : nomDe(e.sym), qte: somme ? 0 : +e.qty, prix: somme ? +e.qty : +e.price, frais: +e.fee || 0 });
    cache = null;
    const r = await enregistrer();
    if (r !== true) { ops = avant; cache = null; garder({ ops, aEnvoyer: false }); }
    return r;
  }
  async function supprimer(id, b) {
    if (b.dataset.sur !== '1') { b.dataset.sur = '1'; b.textContent = 'Confirmer'; return; }
    b.disabled = true;
    const avant = [ops, non];
    ops = ops.filter(o => o.id !== id); non = non.concat(id); cache = null;
    const r = await enregistrer();
    if (r !== true) { [ops, non] = avant; cache = null; garder({ ops, non, aEnvoyer: false }); b.disabled = false; b.textContent = 'Non enregistré, réessayer'; return; }
    if (window.recomputeManual) await window.recomputeManual();
    maj();
  }
  const detenu = isin => { const x = R.positions(ops).tous.find(x => x.isin === isin); return x ? x.qte : 0; };
  const prix = isin => { if (cotes[isin]) return cotes[isin].price; const l = numeros[0] && numeros[0].lignes.find(l => l.isin === isin); return l ? l.cours : 0; };

  function maj() { try { renderH(); renderSum(); } catch (e) { console.warn(e); } rendre(); }

  window.PEA = { charger, chargerCotes, items, investi, rendre, chercher, aFaire, reglages, part: p => sauverRegl({ part: p }), investir, csv, csvOk, csvNon, trouver, ajouter, supprimer, speciale, detenu, prix,
    options: () => Object.values(univ).map(v => v[1]), nom: nomDe, code: tkDe,
    operations: () => ops.map(o => Object.assign({}, o, { nom: o.type === 'versement' ? o.nom : nomDe(o.isin, o.nom), code: o.type === 'versement' ? 'EUR' : tkDe(o.isin) })) };
  const prev = window.go;
  window.go = function (p) { prev(p); if (p === 'pea') rendre(); };
})();
