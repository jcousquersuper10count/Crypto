/* VAULT — règles du PEA : positions, décisions, risques, lecture du CSV Trade Republic.
   Fonctions pures, sans accès à la page. Les conseils viennent du dernier numéro d'Investir importé. */
(function () {
'use strict';
const LIB = { A: 'Acheter', AS: 'Achat spéculatif', AB: 'Acheter en baisse', C: 'Conserver', ATT: 'Attendre', V: 'Vendre', VP: 'Vente partielle', VH: 'Vendre en hausse', E: "Rester à l'écart", APP: "Apporter à l'offre", ND: 'Pas d’avis' };
const ACHAT = ['A', 'AS', 'AB'], SORTIE = ['V', 'E', 'VH'];
const ETFS = { IE0002XZSHO1: 'ETF Monde iShares (WPEA)', FR001400U5Q4: 'ETF Monde Amundi (DCAM)', FR0013412020: 'ETF Pays émergents Amundi (PAEEM)' };
const EMERGENTS = 'FR0013412020';
const DEFAUT = { capital: 0, part: null, poche: 2000, ligne: 700, lignes: 3, etf: 'IE0002XZSHO1', potentiel: 15, perte: 25 };
/* foncières cotées (SIIC) : exclues du PEA */
const SIIC = ['FR0000033219', 'FR0010481960', 'FR0010828137', 'FR0000064578', 'FR0000060303', 'FR0010040865', 'FR0000035081', 'FR0000121964', 'FR0010241638', 'FR0013326246'];
const EEE = 'FR DE NL BE LU IT ES PT IE AT FI DK SE NO IS LI GR PL CZ HU SK SI EE LV LT BG RO HR CY MT'.split(' ');
function eligible(l) {
  if (ETFS[l.isin]) return true;
  if (SIIC.includes(l.isin) || /fonci[èe]re/i.test(l.sect || '')) return false;
  return l.isin.startsWith('T:') ? !!l.zone : EEE.includes(l.isin.slice(0, 2));
}
const potentiel = l => l.obj && l.cours ? (l.obj / l.cours - 1) * 100 : null;
const eur = n => n.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: Math.abs(n) >= 1000 ? 0 : 2 });
const jours = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const dfr = d => d ? d.split('-').reverse().join('/') : '';

function positions(ops) {
  const p = {}; let especes = 0, versements = 0, realise = 0, dividendes = 0;
  for (const o of [...ops].sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : (a.type === 'vente') - (b.type === 'vente'))) {
    const f = o.frais || 0, m = (o.qte || 0) * (o.prix || 0);
    if (o.type === 'versement') { versements += o.prix; continue; }
    if (o.type === 'dividende') { especes += o.prix; dividendes += o.prix; continue; }
    const x = p[o.isin] = p[o.isin] || { isin: o.isin, nom: o.nom, qte: 0, cout: 0, venteLe: '', dernier: null };
    if (o.type === 'achat') { x.qte += o.qte; x.cout += m + f; especes -= m + f; }
    else { const q = Math.min(o.qte, x.qte), c = x.qte ? x.cout * q / x.qte : 0; x.qte -= q; x.cout -= c; realise += q * o.prix - f - c; especes += q * o.prix - f; x.venteLe = o.date; }
    if (x.qte < 1e-6) { x.qte = 0; x.cout = 0; }
    x.dernier = { prix: o.prix, date: o.date };
  }
  return { tous: Object.values(p), lignes: Object.values(p).filter(x => x.qte > 0), flux: especes, versements, realise, dividendes };
}
function coursDe(isin, numeros, manuels, dernier) {
  const c = [];
  if (manuels[isin]) c.push({ prix: manuels[isin].prix, date: manuels[isin].date, src: manuels[isin].src || 'saisi' });
  for (const n of numeros) {
    const l = n.lignes.find(l => l.isin === isin), v = l ? l.cours : (n.quotes || {})[isin];
    if (v) { c.push({ prix: v, date: n.date, src: 'n° ' + n.num }); break; }
  }
  if (dernier) c.push({ prix: dernier.prix, date: dernier.date, src: "ton opération" });
  return c.sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : 0)[0] || null;
}
/* numeros : du plus récent au plus ancien */
function decider({ numeros, ops, manuels, reglages, auj }) {
  const R = { ...DEFAUT, ...reglages }, n = numeros[0], P = positions(ops), out = [];
  const especes = R.capital + P.flux;
  const lignes = P.lignes.map(x => { const c = coursDe(x.isin, numeros, manuels, x.dernier); return { ...x, c, val: x.qte * c.prix, gain: x.qte * c.prix - x.cout, conseil: n ? n.lignes.find(l => l.isin === x.isin) || null : null }; });
  const total = especes + lignes.reduce((s, x) => s + x.val, 0);
  const age = n ? jours(n.date, auj) : null, perime = age === null || age > 10;
  for (const x of lignes) {
    const l = x.conseil, a = { isin: x.isin, nom: x.nom, type: 'GARDER' };
    if (ETFS[x.isin]) { a.journal = x.isin === EMERGENTS ? 'ETF Pays émergents : il complète ton ETF Monde, qui ne couvre que les pays développés.' : 'ETF Monde : le socle de ton PEA.'; a.regle = 'On ne vend pas un ETF de long terme sur un avis hebdomadaire.'; }
    else if (!l) { a.type = 'VÉRIFIER'; a.journal = 'Pas de conseil trouvé dans le dernier numéro importé.'; a.regle = "Sans avis récent, l'outil ne tranche pas : regarde la page de la valeur dans le journal."; }
    else {
      const pot = l.obj ? (l.obj / x.c.prix - 1) * 100 : null, poids = x.val / total * 100;
      a.journal = `${LIB[l.avis]}${l.obj ? ', objectif ' + eur(l.obj) : ''}${l.depuis ? ', avis du ' + dfr(l.depuis) : ''}.`;
      if (SORTIE.includes(l.avis)) { a.type = 'VENDRE'; a.qte = x.qte; a.montant = x.val; a.regle = l.avis === 'E' ? "Le journal déconseille d'y être : l'outil sort de la ligne." : "Avis de vente : l'outil sort de la ligne."; }
      else if (l.avis === 'VP' && !(x.venteLe && x.venteLe >= (l.depuis || n.date))) { a.type = 'ALLÉGER'; a.qte = Math.max(1, Math.floor(x.qte / 2)); a.montant = a.qte * x.c.prix; a.regle = "Vente partielle : l'outil propose de céder la moitié, une seule fois."; }
      else if (l.avis === 'VP') a.regle = 'Tu as déjà allégé depuis cet avis : garde le reste.';
      else if (l.avis === 'APP') { a.type = 'VÉRIFIER'; a.regle = 'Une offre est en cours : réponds dans Trade Republic avant la date limite.'; }
      // achetée au-dessus du plafond : c'est un choix, on ne le défait pas ; on allège seulement une ligne qui a trop grossi
      else if (poids > 10 && x.cout / total > .1) a.regle = `La ligne pèse ${poids.toFixed(0)} % du PEA, au-dessus du plafond de 10 % par action : ne la renforce pas.`;
      else if (poids > 10) { a.type = 'ALLÉGER'; a.qte = Math.max(1, Math.ceil((x.val - total * .1) / x.c.prix)); a.montant = a.qte * x.c.prix; a.regle = `La ligne pèse ${poids.toFixed(0)} % du PEA, au-dessus du plafond de 10 % par action.`; }
      else if (pot !== null && pot <= 0) a.regle = "Le cours a atteint l'objectif : garde, sans racheter, et surveille le prochain numéro.";
      else a.regle = pot !== null ? `Encore ${pot.toFixed(0)} % sous l'objectif : pas de raison de vendre.` : 'Aucun signal de vente.';
    }
    out.push(a);
  }
  let libre = especes;
  const etf = lignes.filter(x => ETFS[x.isin]).reduce((s, x) => s + x.val, 0);
  // 1 € d'activation n'est pas encore un versement à placer
  if (!(R.capital >= 100)) out.push({ type: 'CHOISIR', nom: 'Ton versement', journal: 'Il n\'est pas encore arrivé dans VAULT.', regle: 'Il arrivera tout seul le soir où tu auras synchronisé Parqet. Pour aller plus vite : « ＋ Opération », compte PEA, Versement.' });
  else if (R.part === null) out.push({ type: 'CHOISIR', nom: "Ta part d'actions", journal: "C'est la part du PEA investie en bourse, ETF compris. Le reste attend en espèces.", regle: "Choisis 40, 60, 80 ou 100 % : VAULT calcule le montant à placer sur l'ETF Monde." });
  else {
    // les actions déjà achetées comptent pour leur vrai montant quand elles dépassent leur budget
    const directes = Math.max(R.poche, lignes.filter(x => !ETFS[x.isin]).reduce((s, x) => s + x.val, 0));
    const m = Math.min(R.capital * R.part / 100 - directes - etf, libre);
    if (m >= 100) { out.push({ type: 'ACHETER', isin: R.etf, nom: ETFS[R.etf], montant: m, journal: 'Le socle : environ 1 500 grandes entreprises des pays développés.', regle: `${R.part} % d'actions sur ${eur(R.capital)}, moins ${eur(directes)} ${directes > R.poche ? 'déjà en actions' : 'réservés aux actions'} en direct.` }); libre -= m; }
  }
  const actions = lignes.filter(x => !ETFS[x.isin]), candidats = [];
  let place = R.lignes - actions.length, reste = Math.min(R.poche - actions.reduce((s, x) => s + x.cout, 0), libre);
  if (n) {
    const recents = new Set(P.tous.filter(x => x.venteLe && jours(x.venteLe, auj) < 60).map(x => x.isin));
    candidats.push(...n.lignes.filter(l => l.avis === 'A' && eligible(l) && potentiel(l) >= R.potentiel && l.opp >= 4 && l.sec >= 4 && l.cons >= 60 && !recents.has(l.isin) && !actions.some(x => x.isin === l.isin))
      .sort((a, b) => (b.opp + b.sec) - (a.opp + a.sec) || b.cons - a.cons));
    const secteurs = new Set(actions.map(x => mot(x.conseil)));
    if (!perime && R.capital >= 100) for (const l of candidats) {
      if (place <= 0) break;
      const q = Math.floor((Math.min(R.ligne, reste) - 1) / l.cours);
      if (q < 1 || secteurs.has(mot(l))) continue;
      secteurs.add(mot(l)); place--; reste -= q * l.cours;
      out.push({ type: 'ACHETER', isin: l.isin, nom: l.nom, qte: q, montant: q * l.cours, max: l.obj / (1 + R.potentiel / 100),
        journal: `Acheter, objectif ${eur(l.obj)}${l.depuis ? ', avis du ' + dfr(l.depuis) : ''}. Opportunité ${l.opp}/5, sécurité ${l.sec}/5.`,
        regle: `Potentiel de ${potentiel(l).toFixed(0)} % et ${l.cons} % des analystes à l'achat.` });
    }
  }
  const ordre = ['VENDRE', 'ALLÉGER', 'CHOISIR', 'ACHETER', 'VÉRIFIER', 'GARDER'];
  out.sort((a, b) => ordre.indexOf(a.type) - ordre.indexOf(b.type));
  return { actions: out, lignes, total, especes, P, R, age, perime, candidats };
}
/* règles de risque, reprises de Vault et adaptées au PEA */
function risques(D) {
  const { R, total, lignes, age } = D, act = lignes.filter(x => !ETFS[x.isin]), inv = lignes.reduce((s, x) => s + x.val, 0), out = [];
  const p = total > 0 ? inv / total * 100 : 0, n1 = v => v.toFixed(0) + ' %';
  out.push(R.part === null ? { nom: "Part d'actions", etat: 'attente', txt: 'Cible à choisir' } : { nom: "Part d'actions", etat: p > R.part + 5 ? 'alerte' : 'ok', txt: `${n1(p)} pour une cible de ${n1(R.part)}` });
  const g = act.map(x => ({ x, v: total > 0 ? x.val / total * 100 : 0 })).sort((a, b) => b.v - a.v)[0];
  out.push({ nom: 'Poids par action', etat: g && g.v > 10 ? 'alerte' : 'ok', txt: g ? `Au plus ${n1(g.v)}, limite 10 %` : 'Aucune action, limite 10 %' });
  const c = act.reduce((s, x) => s + x.cout, 0);
  out.push({ nom: 'Budget en direct', etat: c > R.poche * 1.01 ? 'alerte' : 'ok', txt: `${eur(c)} sur ${eur(R.poche)}` });
  const b = act.map(x => ({ x, v: x.gain / x.cout * 100 })).sort((a, b) => a.v - b.v)[0];
  out.push({ nom: 'Perte par action', etat: b && b.v <= -R.perte ? 'alerte' : 'ok', txt: b && b.v <= -R.perte ? `${b.x.nom} : ${n1(b.v)}, relis l'avis du journal` : `Aucune au-delà de −${R.perte} %` });
  out.push({ nom: 'Journal à jour', etat: age === null || age > 10 ? 'alerte' : 'ok', txt: age === null ? 'Aucun numéro' : age === 0 ? "Paru aujourd'hui" : `Paru il y a ${age} jour${age > 1 ? 's' : ''}` });
  return out;
}
function mot(l) { return l ? (l.sect || '').toLowerCase().normalize('NFD').replace(/[^a-z ]/g, '').split(' ')[0] || l.isin : ''; }

function changements(numeros) {
  const [n, p] = numeros; if (!n) return [];
  if (!p) return n.lignes.filter(l => l.depuis && jours(l.depuis, n.date) <= 31).sort((a, b) => a.depuis < b.depuis ? 1 : -1).map(l => ({ l, avant: l.avant, le: l.depuis }));
  const r = [];
  for (const l of n.lignes) { const o = p.lignes.find(x => x.isin === l.isin); if (!o) continue; if (o.avis !== l.avis) r.push({ l, avant: o.avis, le: l.depuis }); else if (o.obj && l.obj && o.obj !== l.obj) r.push({ l, objAvant: o.obj }); }
  return r;
}
/* export CSV de Trade Republic, ou tout CSV avec des colonnes reconnaissables */
function lireCSV(txt) {
  txt = txt.replace(/^\uFEFF/, ''); const tete = txt.split('\n')[0], sep = [';', ',', '\t'].sort((a, b) => tete.split(b).length - tete.split(a).length)[0];
  const rows = []; let r = [], c = '', q = false;
  for (let i = 0; i < txt.length; i++) { const ch = txt[i]; if (q) { if (ch === '"') { if (txt[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += ch; } else if (ch === '"') q = true; else if (ch === sep) { r.push(c); c = ''; } else if (ch === '\n') { r.push(c.replace(/\r$/, '')); rows.push(r); r = []; c = ''; } else c += ch; }
  if (c || r.length) { r.push(c); rows.push(r); }
  const H = rows.shift().map(x => x.trim().toLowerCase()), col = (...n) => { for (const k of n) { const i = H.indexOf(k); if (i >= 0) return i; } return -1; };
  const I = { date: col('date', 'datetime', 'datum'), type: col('type', 'typ', 'transaction_type'), isin: col('symbol', 'isin'), nom: col('name', 'nom', 'libellé'), qte: col('shares', 'quantity', 'quantité', 'anteile'), prix: col('price', 'prix', 'cours', 'kurs'), montant: col('amount', 'montant', 'betrag'), frais: col('fee', 'fees', 'frais'), taxe: col('tax', 'taxe'), id: col('transaction_id', 'id'), compte: col('account_type', 'compte') };
  const manque = ['date', 'type', 'isin', 'qte', 'prix'].filter(k => I[k] < 0); if (manque.length) return { erreur: 'Colonnes introuvables : ' + manque.join(', ') + '. Colonnes du fichier : ' + H.join(', ') };
  const num = v => { v = String(v || '').replace(/[\s€]/g, ''); if (/,\d+$/.test(v)) v = v.replace(/\./g, '').replace(',', '.'); return Math.abs(+v || 0); };
  const ops = [];
  rows.forEach((x, k) => {
    const g = i => i >= 0 ? (x[i] || '').trim() : '', t = g(I.type).toLowerCase(), isin = g(I.isin).toUpperCase();
    const type = /dividend/.test(t) ? 'dividende' : /sell|vente|verkauf/.test(t) ? 'vente' : /buy|achat|kauf|savings/.test(t) ? 'achat' : /inbound|deposit|versement|einzahlung/.test(t) ? 'versement' : null;
    if (!type || (type !== 'versement' && !/^[A-Z]{2}[A-Z0-9]{9}\d$/.test(isin))) return;
    const somme = type === 'dividende' || type === 'versement';
    const d = g(I.date), date = /^\d{4}-/.test(d) ? d.slice(0, 10) : d.slice(0, 10).split(/[./]/).reverse().join('-');
    const o = { date, type, isin: type === 'versement' ? '' : isin, nom: type === 'versement' ? 'Versement' : g(I.nom) || isin, qte: somme ? 0 : num(g(I.qte)), prix: somme ? num(g(I.montant)) : num(g(I.prix)), frais: somme ? 0 : num(g(I.frais)) + num(g(I.taxe)), compte: g(I.compte) };
    o.id = 'tr-' + (g(I.id) || [date, type, isin, o.qte, o.prix].join('_')).replace(/[^A-Za-z0-9_.-]/g, '').slice(0, 120);
    if (/^\d{4}-\d\d-\d\d$/.test(date) && (somme ? o.prix : o.qte && o.prix)) ops.push(o);
  });
  return { ops, comptes: [...new Set(ops.map(o => o.compte).filter(Boolean))] };
}
window.PeaRegles = { LIB, ACHAT, SORTIE, ETFS, DEFAUT, eligible, potentiel, eur, dfr, jours, positions, decider, risques, changements, lireCSV };
})();
