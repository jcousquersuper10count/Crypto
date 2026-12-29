/* VAULT — lecture du PDF d'Investir, chargée seulement à l'import. Tout se passe dans le navigateur : le PDF n'est ni envoyé ni gardé.
   : pages = [[x, y, texte], ...] par page, y vers le bas */
(function () {
'use strict';
const ISIN = /\b([A-Z]{2}[A-Z0-9]{9}\d)\b/;
const nb = s => { const m = String(s).replace(/\s/g, '').match(/^[^\d-]*(-?\d{1,3}(?:\.\d{3})+(?:,\d+)?|-?\d+(?:,\d+)?)/); return m ? +m[1].replace(/\./g, '').replace(',', '.') : null; };
const jour = s => { const m = String(s).match(/(\d{1,2})[-\/](\d{1,2})[-\/](\d{4})/); return m ? `${m[3]}-${m[2].padStart(2, 0)}-${m[1].padStart(2, 0)}` : ''; };
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const carres = s => (s.match(/■/g) || []).length;
const AVIS = 'APP|ATT|AS|AB|VP|VH|ND|A|C|E|V';
function lireNumero(pages) {
  const tout = pages.map(p => p.map(i => i[2]).join(' ')).join(' ').replace(/\s+/g, ' ');
  const m = tout.match(/N[°o]\s*(\d{4})\s*(?:\/\s*|DU\s*)(\d{1,2})(?:er)?\s+([a-zéûA-ZÉÛ]+)\s+(\d{4})/i);
  const mo = m ? MOIS.indexOf(m[3].toLowerCase()) : -1;
  if (mo < 0) return null;
  const r = { num: m[1], date: `${m[4]}-${String(mo + 1).padStart(2, 0)}-${m[2].padStart(2, 0)}`, lignes: [], quotes: {}, etf: null };
  const vus = new Set();
  const add = l => { if (l.isin && l.cours && l.avis && !vus.has(l.isin)) { vus.add(l.isin); r.lignes.push(l); } };
  const isinDe = {}; /* bourses étrangères : nom -> ISIN */
  pages.forEach(p => p.forEach(i => {
    const m = i[2].match(/^(.+?)\.{3,}/); if (!m) return;
    const c = p.find(j => Math.abs(j[1] - i[1]) < 1.5 && i[0] - j[0] > 30 && i[0] - j[0] < 60 && /^[A-Z]{2}[A-Z0-9]{9}\d$/.test(j[2].trim()));
    if (c) isinDe[m[1].trim()] = c[2].trim();
  }));
  pages.forEach(p => {
    const zone = (x0, x1, y0, y1) => p.filter(i => i[0] >= x0 && i[0] < x1 && i[1] >= y0 && i[1] < y1).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
    const txt = (...z) => zone(...z).map(i => i[2]).join(' ').replace(/\s+/g, ' ').trim();
    const tete = p.map(i => i[2]).join(' ');
    const zonesHors = /Valeurs internationales/i.test(tete), etrangeres = /Bourses étrangères/i.test(tete);
    for (const i of p) {
      const t = i[2].trim();
      /* fiches du Cac 40 */
      if (/^[A-Z]{2}[A-Z0-9]{9}\d$/.test(t) && i[0] > 150 && i[0] < 200 && zone(200, 283, i[1] - 5, i[1] + 2).some(j => /^Pond/.test(j[2]))) {
        const y = i[1], titre = txt(30, 160, y - 1, y + 8).replace('*', ''), av = txt(725, 850, y - 1, y + 14);
        const code = /SP[ÉE]CULATIF/.test(av) ? 'AS' : /BAISSE/.test(av) ? 'AB' : /ACHETER/.test(av) ? 'A' : /CONSERVER/.test(av) ? 'C' : /PARTIELLE/.test(av) ? 'VP' : /VENTE|VENDRE/.test(av) ? 'V' : /[ÉE]CART/.test(av) ? 'E' : /APPORTER/.test(av) ? 'APP' : /ATTENDRE/.test(av) ? 'ATT' : 'ND';
        // « 105, » et « 75 » arrivent parfois en deux morceaux : on essaie aussi chaque paire voisine sur la même ligne
        const z = zone(205, 283, y + 10, y + 78).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
        const lus = z.map((j, k) => { const s = z[k + 1]; return /^\d[\d.]*,$/.test(j[2].trim()) && s && Math.abs(s[1] - j[1]) < 2 && /^\d+$/.test(s[2].trim()) ? j[2].trim() + s[2].trim() : j[2].trim(); })
          .filter(t => /^\d[\d.]*(,\d+)?$/.test(t)).map(nb);
        const prec = nb(txt(366, 392, y + 38, y + 44)), va = nb(txt(326, 366, y + 16, y + 22).replace(/\s/g, ''));
        const ctl = prec && va !== null ? +(prec * (1 + va / 100)).toFixed(2) : null;
        // les graduations du graphique tombent parfois dans la même zone : le bon cours est celui qui colle à la variation affichée
        const cours = ctl ? lus.sort((a, b) => Math.abs(a - ctl) - Math.abs(b - ctl))[0] : lus[0];
        const co = txt(815, 860, y + 45, y + 75), pc = txt(808, 850, y + 24, y + 30);
        const m2 = titre.match(/^(.*?)\s*-\s*([A-Z0-9]+)$/) || [0, titre, ''];
        const note = zone(728, 850, y + 30, y + 37).filter(j => /■/.test(j[2]));
        const per = zone(560, 588, y + 55, y + 72).length;
        add({ isin: t, nom: m2[1], tk: m2[2], cours, avis: code, obj: nb(av), depuis: jour(pc), avant: (pc.match(new RegExp(`^(${AVIS})\\b`)) || [, ''])[1],
          opp: note.filter(j => j[0] < 785).reduce((n, j) => n + carres(j[2]), 0) || null, sec: note.filter(j => j[0] >= 785).reduce((n, j) => n + carres(j[2]), 0) || null,
          cons: nb((co.match(/Acheter\s*(\d+)/) || [])[1]), sect: txt(30, 160, y + 8, y + 15), ctl });
      }
      /* cote du SRD : cinq lignes par valeur, l'ISIN est sur la quatrième */
      const s = t.match(/-\s*([A-Z]{2}[A-Z0-9]{9}\d)$/);
      if (s && i[0] < 60 && /SRD/.test(tete)) {
        const y = i[1] - 19.1, titre = txt(30, 134, y - 1.5, y + 2.5).replace('(P)', '').replace(/\s+/g, ' '), av = txt(790, 850, y - 1, y + 5);
        const m2 = titre.match(/^(.*?)\s*-\s*([A-Z0-9]+)$/) || [0, titre, ''];
        const cours = nb(txt(120, 168, y - 1.5, y + 2.5)), prec = nb(txt(120, 168, y + 4, y + 9)), va = nb(txt(168, 226, y - 1.5, y + 2.5).replace(/\s/g, ''));
        const m3 = av.match(new RegExp(`(?:^|\\s)(${AVIS})(?![A-Z])`));
        add({ isin: s[1], nom: m2[1], tk: m2[2], cours, avis: m3 ? m3[1] : '', obj: nb((av.replace(/[^\d.,]/g, ' ').match(/\d[\d.,]*/) || [])[0]),
          depuis: jour(txt(790, 850, y + 14, y + 21)), avant: (txt(790, 838, y + 21, y + 27).match(new RegExp(`(${AVIS})(?![A-Z])`)) || [, ''])[1],
          opp: carres(txt(445, 490, y + 22, y + 28)) || null, sec: carres(txt(315, 352, y + 22, y + 28)) || null,
          cons: nb(txt(720, 742, y - 1, y + 4)), sect: txt(30, 134, y + 4, y + 9), ctl: prec && va !== null ? +(prec * (1 + va / 100)).toFixed(2) : null });
      }
      /* cours des ETF : nom puis ISIN dessous */
      if (/^[A-Z]{2}[A-Z0-9]{9}\d$/.test(t) && !etrangeres && /ETF|MSCI WORLD/.test(tete)) {
        const c = zone(i[0] + 100, i[0] + 135, i[1] - 7.5, i[1] - 3).map(j => nb(j[2])).filter(Boolean)[0];
        const n = zone(i[0] - 2, i[0] + 100, i[1] - 7.5, i[1] - 3)[0];
        if (c && n && / - [A-Z0-9]+ ?-/.test(n[2])) r.quotes[t] = c;
      }
    }
    /* grandes valeurs de la zone euro */
    const ze = zonesHors && p.find(i => /^ZONE EURO$/.test(i[2].trim())), hz = zonesHors && p.find(i => /^EUROPE HORS/.test(i[2].trim()));
    if (ze && hz) for (const x of [36.8, 450.1]) for (const i of zone(x - 1, x + 1, ze[1] + 5, hz[1])) {
      const y = i[1], ti = txt(x - 1, x + 85, y - 1.5, y + 1.5), m2 = ti.match(/^(.*?)\s*-\s*([A-Z0-9.]+)$/);
      const cours = nb(txt(x + 85, x + 117, y - 4, y + 1.5)), av = txt(x + 382, x + 412, y - 4, y + 4);
      const m3 = av.match(new RegExp(`^(${AVIS})(?![A-Z])`));
      if (!m2 || !cours || !m3) continue;
      const o = txt(x + 380, x + 412, y + 7, y + 14.5);
      const cle = m2[1].replace(/\s+(AG|SE|NV|GROUP)$/, '').trim(), k = Object.keys(isinDe).find(n => n.startsWith(cle) || cle.startsWith(n));
      add({ isin: k ? isinDe[k] : 'T:' + m2[2], nom: m2[1], tk: m2[2], cours, avis: m3[1], obj: /%/.test(o) ? null : nb(o), depuis: '', avant: '', opp: null, sec: null, cons: null, sect: txt(x - 1, x + 85, y + 4, y + 8), ctl: null, zone: 1 });
    }
  });
  r.etf = r.quotes['FR001400U5Q4'] || null;
  return r;
}
window.lireNumero = lireNumero;
})();
