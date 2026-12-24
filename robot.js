/* VAULT — onglet Robot : trading fictif automatique (kronos/robot.py, toutes les 4 heures).
   Données : data/robot.json (état et journal), data/robot_test.json (test sur l'historique), data/screener.json (radar). */
(function () {
  const $ = id => document.getElementById(id);
  let D = null, T = null, R = null, win = 'Depuis 2021', charge = false;
  const COL = { tendance: 'hsl(186 70% 58%)', elan: 'hsl(330 75% 66%)', btc: 'hsl(36 85% 60%)', monde: 'var(--fg3)' };
  const NOM = { tendance: 'Robot tendance', elan: 'Robot élan', btc: 'Bitcoin conservé', monde: 'ETF Monde conservé' };
  const REGLE = {
    tendance: 'Parmi les 10 plus grosses cryptos, achète celles qui sont au-dessus de leur moyenne 50 jours. 10 % chacune.',
    elan: 'Achète les 5 cryptos en plus forte hausse sur 30 jours, 20 % chacune. Rien si le Bitcoin est sous sa moyenne 50 jours. C\'est la règle du Radar.'
  };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const eur = (v, d = 2) => v.toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d }) + ' €';
  const pct = (v, d = 1) => (v == null ? '—' : (v >= 0 ? '+' : '−') + Math.abs(v * 100).toFixed(d).replace('.', ',') + ' %');
  const cls = v => v >= 0 ? 'green' : 'red';
  const quand = s => new Date(s).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const jour = s => new Date(s.length > 10 ? s : s + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });

  function lignes(series) {
    const petit = innerWidth < 760, w = petit ? 400 : 760, h = 230;
    const ks = Object.keys(series), all = ks.flatMap(k => series[k]);
    const ts = all.map(p => Date.parse(p[0])), vs = all.map(p => p[1]);
    const t0 = Math.min(...ts), t1 = Math.max(...ts), lo = Math.min(...vs, 1) * .98, hi = Math.max(...vs, 1) * 1.02;
    const P = { l: 48, r: petit ? 142 : 178, t: 10, b: 22 }, X = t => P.l + (t1 > t0 ? (t - t0) / (t1 - t0) : 0) * (w - P.l - P.r), Y = v => P.t + (hi - v) / (hi - lo) * (h - P.t - P.b);
    const grid = [lo, 1, hi].map(v => `<line x1="${P.l}" x2="${w - P.r}" y1="${Y(v)}" y2="${Y(v)}" class="ag-grid${v === 1 ? ' base' : ''}"/>`).join('')
      + [lo, 1, hi].filter((v, i) => i === 1 || Math.abs(Y(v) - Y(1)) > 12).map(v => `<text x="${P.l - 6}" y="${Y(v) + 3}" text-anchor="end">${pct(v - 1, 0)}</text>`).join('');
    const pl = ks.map(k => `<polyline fill="none" stroke="${COL[k]}" stroke-width="2" ${k === 'btc' || k === 'monde' ? 'stroke-dasharray="4 3"' : ''} points="${series[k].map(p => X(Date.parse(p[0])).toFixed(1) + ',' + Y(p[1]).toFixed(1)).join(' ')}"/>`).join('');
    const ends = ks.map(k => { const v = series[k][series[k].length - 1][1]; return { k, v, y: Y(v) }; }).sort((a, b) => a.y - b.y);
    for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 14) ends[i].y = ends[i - 1].y + 14;
    const trop = ends.length ? Math.max(0, ends[ends.length - 1].y - (h - P.b)) : 0;
    const lab = ends.map(e => `<text x="${w - P.r + 6}" y="${(e.y - trop + 3.5).toFixed(1)}" class="ag-end" fill="${COL[e.k]}">${NOM[e.k].replace(' conservé', '')} ${pct(e.v - 1)}</text>`).join('');
    const fm = t => new Date(t).toLocaleDateString('fr-FR', t1 - t0 > 2e10 ? { month: 'short', year: '2-digit' } : { day: 'numeric', month: 'short' });
    return `<svg viewBox="0 0 ${w} ${h}" class="ag-svg" role="img" aria-label="${ends.map(e => NOM[e.k] + ' ' + pct(e.v - 1)).join(', ')}">${grid}${pl}${lab}<text x="${P.l}" y="${h - 4}">${fm(t0)}</text><text x="${w - P.r}" y="${h - 4}" text-anchor="end">${fm(t1)}</text></svg>`;
  }

  function carte(k) {
    const b = D.robots[k], cap = D.capital_eur, r = b.valeur_eur / cap - 1, fx = D.usd_par_euro, stop = -D.regles.protection;
    const pos = Object.entries(b.pos).map(([s, p]) => ({ s, v: p.q * p.prix / fx, g: p.q * p.prix / p.cout - 1, m: 1 - p.haut * (1 - stop) / p.prix })).sort((x, y) => y.v - x.v);
    const li = pos.length ? pos.map(p => `<tr><td><b>${esc(p.s)}</b></td><td>${eur(p.v, 0)}</td><td class="${cls(p.g)}">${pct(p.g)}</td><td>${pct(-p.m)}</td></tr>`).join('') : '';
    return `<article class="ag-card" style="--c:${COL[k]}">
      <header><i></i><h4>${NOM[k]}</h4><span class="ag-val">${eur(b.valeur_eur)} <em class="${cls(r)}">${pct(r)}</em></span></header>
      <p class="ag-tgt">${REGLE[k]}</p>
      ${li ? `<div class="ag-tw"><table class="ag-t rb-pos"><thead><tr><th>Position</th><th>Valeur</th><th>Gain</th><th>Baisse avant vente</th></tr></thead><tbody>${li}</tbody></table></div>` : '<p class="muted">Aucune position : tout est en dollars stables.</p>'}
      <small class="muted">En réserve : ${eur(b.usd / fx, 0)} · ${b.ordres} ordre${b.ordres > 1 ? 's' : ''} · frais payés ${eur(b.couts_usd / fx)} · pire recul ${pct(b.pire)}${b.clos ? ` · ${b.gagnants} vente${b.gagnants > 1 ? 's' : ''} gagnante${b.gagnants > 1 ? 's' : ''} sur ${b.clos}` : ''}</small>
      ${b.limite ? `<p class="ag-warn">Ta limite de −20 % a été touchée le ${jour(b.limite)}. Avec de l'argent réel, l'essai se serait arrêté là.</p>` : ''}
    </article>`;
  }

  function journal() {
    const ev = Object.keys(D.robots).flatMap(k => D.robots[k].journal.map((e, i) => ({ ...e, k, i }))).sort((a, b) => b.t.localeCompare(a.t) || b.i - a.i).slice(0, 40);
    if (!ev.length) return '<p class="muted">Aucun ordre pour l\'instant.</p>';
    return `<div class="ag-tw"><table class="ag-t rb-j"><thead><tr><th>Quand</th><th>Robot</th><th>Ordre</th><th>Montant</th><th>Gain</th><th>Raison</th></tr></thead><tbody>${ev.map(e => `<tr><td>${quand(e.t)}</td><td><i class="ag-dot" style="background:${COL[e.k]}"></i>${NOM[e.k].replace('Robot ', '')}</td>
      <td>${e.sens === 'attente' ? 'Attendre' : `<span class="mo-side ${e.sens === 'achat' ? 'buy' : 'sell'}">${e.sens === 'achat' ? 'Achat' : 'Vente'}</span> ${esc(e.s)}`}</td><td>${e.usd != null ? eur(e.usd / D.usd_par_euro, 0) : '—'}</td><td class="${e.gain != null ? cls(e.gain) : ''}">${e.gain != null ? pct(e.gain) : '—'}</td><td>${esc(e.motif === 'protection' ? 'a perdu 20 % depuis son plus haut' : e.motif)}</td></tr>`).join('')}</tbody></table></div>`;
  }

  function analyse() {
    if (!R) return '';
    const C = R.cryptos, L = Object.keys(C), fav = L.filter(s => C[s].ecart50 > 0).length;
    const tenus = new Set(D ? Object.keys(D.robots.elan.pos) : []);
    const top = L.filter(s => C[s].var30 != null).sort((a, b) => C[b].var30 - C[a].var30).slice(0, 8);
    const etat = s => tenus.has(s) ? '<span class="rd-st l">Achetée</span>' : !(C[s].ecart50 > 0) ? '<span class="rd-st d">Écartée : sous sa moyenne</span>' : C[s].jours < 120 ? '<span class="rd-st d">Écartée : trop récente</span>'
      : R.listes.A.includes(s) ? (R.btc_tendance ? '<span class="rd-st c">Sélectionnée</span>' : '<span class="rd-st d">Bloquée : Bitcoin en baisse</span>') : '<span class="rd-st c">En réserve</span>';
    return `<section class="ag-panel"><h3>Ce que le robot regarde</h3><p class="sub">${L.length} cryptos analysées ce matin, dont ${fav} au-dessus de leur moyenne 50 jours. Bitcoin : tendance ${R.btc_tendance ? 'favorable' : 'défavorable'} (${pct(C.BTC && C.BTC.ecart50)} par rapport à sa moyenne). Les 8 plus fortes hausses sur 30 jours :</p>
      <div class="ag-tw"><table class="ag-t rb-pos"><thead><tr><th>Crypto</th><th>30 jours</th><th>Face à la moyenne</th><th>Décision du robot élan</th></tr></thead><tbody>${top.map(s => `<tr><td><b>${esc(s)}</b> <small class="muted">${esc(C[s].nom)}</small></td><td class="${cls(C[s].var30)}">${pct(C[s].var30, 0)}</td><td class="${cls(C[s].ecart50)}">${pct(C[s].ecart50, 0)}</td><td>${etat(s)}</td></tr>`).join('')}</tbody></table></div></section>`;
  }

  function essai() {
    if (!T) return '';
    const P = T.periodes[win], ks = ['tendance', 'elan', 'btc'], dep = T.departs, s = {};
    ks.forEach(k => s[k] = P.res[k].courbe);
    const tabs = Object.keys(T.periodes).map(w => `<button type="button" class="pbtn${w === win ? ' active' : ''}" onclick="rbWin('${w}')">${esc(w)}</button>`).join('');
    const rows = ks.map(k => `<tr><td><i class="ag-dot" style="background:${COL[k]}"></i>${NOM[k]}</td>${Object.values(T.periodes).map(p => `<td class="${cls(p.res[k].rendement)}">${pct(p.res[k].rendement, 0)}</td>`).join('')}<td class="red">${pct(P.res[k].recul_max, 0)}</td><td>${dep[k].gagnants} sur ${dep[k].n}</td><td class="${cls(dep[k].mediane)}">${pct(dep[k].mediane, 0)}</td></tr>`).join('');
    return `<section class="ag-panel"><div class="ag-ph"><h3>Test sur l'historique</h3><div class="ag-tabs">${tabs}</div></div>
      <p class="sub">Mêmes règles, rejouées jour par jour jusqu'au ${jour(T.fin)}, frais de 0,3 % par ordre. Le test compte aussi les cryptos qui ont disparu depuis, comme LUNA ou FTT. La colonne « 6 mois gagnants » compte ${dep.btc.n} essais de 6 mois, démarrés chaque mois depuis mars 2021.</p>
      ${lignes(s)}
      <div class="ag-tw"><table class="ag-t rb-pos"><thead><tr><th>Méthode</th>${Object.keys(T.periodes).map(w => `<th>${esc(w)}</th>`).join('')}<th>Pire recul (${esc(win.toLowerCase())})</th><th>6 mois gagnants</th><th>Résultat médian à 6 mois</th></tr></thead><tbody>${rows}</tbody></table></div>
      <p class="sub">Un bon score passé ne garantit rien. Ici, le passé dit surtout qu'il ne faut pas confier d'argent réel à ces règles.</p></section>`;
  }

  function render() {
    const root = $('rbRoot'); if (!root) return;
    const intro = `<p class="ag-warn"><b>Argent fictif.</b> Le robot ne peut passer aucun ordre réel et n'a accès à aucun compte.${T ? ` Sur l'historique depuis 2021, aucun des deux robots n'aurait gagné d'argent : ${pct(T.periodes['Depuis 2021'].res.tendance.rendement, 0)} pour la tendance, ${pct(T.periodes['Depuis 2021'].res.elan.rendement, 0)} pour l'élan. Le suivi ci-dessous montre ce qu'il en est en conditions réelles.` : ''}</p>`;
    if (!D) {
      $('rbMeta').textContent = charge ? 'En attente du premier passage' : 'Chargement…';
      root.innerHTML = charge ? intro + '<div class="rd-hero empty"><h3>Le robot n\'a pas encore démarré</h3><p>Il démarre avec 1 000 € fictifs à son premier passage automatique, puis revient toutes les 4 heures.</p></div>' + analyse() + essai() : '';
      return;
    }
    const age = (Date.now() - Date.parse(D.dernier)) / 36e5, C = D.courbe, cap = D.capital_eur, s = {};
    ['tendance', 'elan', 'btc', 'monde'].forEach((k, i) => s[k] = C.map(p => [p[0], p[i + 1] / cap]));
    $('rbMeta').textContent = `Dernier passage le ${quand(D.dernier)} · ${D.passages} passage${D.passages > 1 ? 's' : ''} depuis le ${jour(D.debut)}`;
    root.innerHTML = `${age > 12 ? `<p class="ag-warn">Le robot n'est pas passé depuis ${Math.round(age)} heures. Les chiffres ci-dessous datent de son dernier passage.</p>` : ''}${intro}
      <div class="ag-cards">${Object.keys(D.robots).map(carte).join('')}</div>
      <section class="ag-panel"><h3>${eur(cap, 0)} fictifs depuis le ${jour(D.debut)}</h3>${C.length > 1 ? lignes(s) : '<p class="muted">La courbe apparaîtra au deuxième passage.</p>'}
        <p class="sub">Le robot achète et vend aux prix affichés par Neverless, écart compris. Il faudra au moins six mois pour commencer à juger.</p></section>
      <section class="ag-panel"><h3>Journal des ordres</h3>${journal()}</section>
      ${analyse()}${essai()}`;
  }

  async function load() {
    const j = async f => { try { const r = await fetch(f + '?t=' + Date.now(), { cache: 'no-store' }); return r.ok ? await r.json() : null; } catch (e) { return null; } };
    const [d, t, r] = await Promise.all(['data/robot.json', 'data/robot_test.json', 'data/screener.json'].map(j));
    D = d || D; T = t || T; R = r || R; charge = true;
    render();
  }
  window.rbWin = w => { win = w; render(); };
  window.reloadRobot = load;
  const prevGo = window.go;
  window.go = function (p) { prevGo(p); if (p === 'robot') load(); };
})();
