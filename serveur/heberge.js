/* VAULT hébergé chez soi : ajouté par serveur.js, jamais chargé sur GitHub Pages.
   Les demandes au script Google vont au serveur, avec la session à la place de la clé. */
(function () {
  'use strict';
  const sortir = () => { location.replace('/connexion'); return new Promise(() => {}); };
  window.gasGet = async a => { try { const r = await fetch(`/api?action=${a}`, { cache: 'no-store' }); if (r.status === 401) return sortir(); return await r.json(); } catch (e) { return { status: 'error' }; } };
  window.gasPost = async b => { try { const r = await fetch('/api', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }); if (r.status === 401) return sortir(); return await r.json(); } catch (e) { return { status: 'error', message: 'serveur injoignable' }; } };
  window.getCSV = async () => null; // plus aucune lecture de la Google Sheet
  try { localStorage.setItem('vault_auth', '1'); localStorage.removeItem('vault_key'); } catch (e) {}

  /* règles, objectif et alertes de prix : partagés entre les appareils */
  const PARTAGES = ['vault_rules', 'vault_strat', 'vault_alerts'], pose = Storage.prototype.setItem, ote = Storage.prototype.removeItem;
  const envoi = (k, v) => { if (PARTAGES.includes(k)) gasPost({ action: 'preferences', preferences: { [k]: v } }); };
  Storage.prototype.setItem = function (k, v) { const avant = this.getItem(k); pose.call(this, k, v); if (this === localStorage && avant !== String(v)) envoi(k, String(v)); };
  Storage.prototype.removeItem = function (k) { const avant = this.getItem(k); ote.call(this, k); if (this === localStorage && avant !== null) envoi(k, null); };
  const lire = window.gasGet;
  window.gasGet = async a => { const j = await lire(a); if (a === 'read' && j.status === 'ok') PARTAGES.forEach(k => { const v = (j.preferences || {})[k]; if (v == null) ote.call(localStorage, k); else pose.call(localStorage, k, v); }); return j; };

  /* page Importer : le serveur remplace la clé et la Google Sheet */
  const $ = id => document.getElementById(id);
  const boite = document.querySelector('.imp-key');
  if (boite) {
    boite.innerHTML = `<div><h3>Mon serveur</h3><p class="muted">Tes données sont sur ton serveur. Il garde les 20 dernières versions de chaque compte et une copie complète par jour, pendant 30 jours.</p><div id="keyState" hidden></div><p class="imp-state" id="heMsg" role="status"></p></div>
      <div class="he-b"><a class="uz-btn" href="/copie" download>Télécharger une copie</a><button type="button" class="imp-cancel" id="heGoogle">Reprendre ma Google Sheet</button><button type="button" class="imp-cancel" id="heCopie">Remettre une copie</button><button type="button" class="imp-cancel" id="heSortir">Se déconnecter</button><input type="file" id="heFic" accept=".json" hidden></div>`;
    const st = document.createElement('style'); st.textContent = '.he-b{display:flex;flex-wrap:wrap;gap:.5rem;justify-content:flex-end;align-items:center}.he-b a{text-decoration:none}@media(max-width:800px){.he-b{justify-content:flex-start}}'; document.head.appendChild(st);
    const dire = (t, c) => { $('heMsg').textContent = t; $('heMsg').style.color = c || ''; };
    const faire = async b => {
      dire('Copie en cours…');
      let j = await gasPost(b);
      if (j.status === 'existe') { if (!confirm('Ce serveur contient déjà des données. Les remplacer ? Une copie de l\'état actuel est gardée.')) return dire('Rien n\'a été modifié.'); j = await gasPost(Object.assign({ remplacer: true }, b)); }
      if (j.status !== 'ok') return dire('Échec : ' + (j.message || 'serveur injoignable') + '.', 'var(--red)');
      const n = j.bilan.reduce((s, x) => s + x.lignes, 0), ok = j.bilan.every(x => x.identique);
      await refreshAll();
      dire(ok ? `Reprise terminée et vérifiée : ${n} lignes (${j.bilan.map(x => `${x.onglet.replace('_', ' ')} ${x.lignes}`).join(', ')}), ${j.manuel} saisie${j.manuel > 1 ? 's' : ''} à la main, ${j.historique} points d'historique.` : 'Attention : une partie des lignes relues ne correspond pas. Garde ta Google Sheet et signale-le.', ok ? 'var(--green)' : 'var(--red)');
    };
    $('heGoogle').onclick = () => { const cle = prompt('Colle ta clé Vault actuelle. Elle sert une seule fois et n\'est pas gardée.'); if (cle) faire({ action: 'reprise', cle }); };
    $('heCopie').onclick = () => $('heFic').click();
    $('heFic').onchange = async ev => { const f = ev.target.files[0]; ev.target.value = ''; if (!f) return; let copie; try { copie = JSON.parse(await f.text()); } catch (e) { return dire('Ce fichier n\'est pas une copie de Vault.', 'var(--red)'); } faire({ action: 'importer_copie', copie }); };
    $('heSortir').onclick = async () => { await fetch('/deconnexion', { method: 'POST' }); try { ['vault_pea', 'vault_manual', 'vault_snap_t'].forEach(k => ote.call(localStorage, k)); } catch (e) {} sortir(); };
  }
  document.querySelectorAll('.imp-bk .muted').forEach(p => { if (/Google Sheet/.test(p.textContent)) p.textContent = 'Les 20 dernières versions de chaque compte sont gardées sur ton serveur.'; });

  /* Parqet : proposer au PEA les opérations nouvelles */
  const T = { buy: 'achat', sell: 'vente', dividend: 'dividende' }, ISIN = /^[A-Z]{2}[A-Z0-9]{9}\d$/, jour = t => { const d = new Date(t); return isNaN(d) ? '' : d.toLocaleDateString('sv-SE', { timeZone: 'Europe/Paris' }); };
  // chaque opération a une ligne miroir côté espèces (holdingAssetType « cash »), écartée ici
  const versOps = l => l.filter(a => T[a.type] && a.holdingAssetType === 'security' && a.asset && ISIN.test(a.asset.isin || '') && (a.currency || 'EUR') === 'EUR').map(a => {
    const type = T[a.type], div = type === 'dividende';
    return { id: 'pq-' + String(a.id).replace(/[^\w-]/g, '').slice(0, 100), date: jour(a.datetime), type, isin: a.asset.isin, nom: a.asset.isin, qte: div ? 0 : Math.abs(+a.shares || 0), prix: Math.abs(+(div ? a.amountNet ?? a.amount : a.price) || 0), frais: div ? 0 : Math.abs(+a.fee || 0) + Math.abs(+a.tax || 0), compte: a.portefeuille || '' };
  }).filter(o => o.date && o.prix > 0 && (o.type === 'dividende' || o.qte > 0));
  const place = document.createElement('div'); place.className = 'rk'; place.style.marginBottom = '1.4rem';
  place.innerHTML = '<div class="rk-head"><b>Parqet</b><button type="button" class="uz-btn" id="pqLire">Lire Parqet</button></div><div class="uz-status" id="sPq" role="status"></div>';
  const etat = $('peEtat'); if (etat) etat.after(place);
  async function lireParqet() {
    const el = $('sPq'); el.textContent = 'Lecture…';
    const j = await gasPost({ action: 'parqet' });
    if (j.status === 'non_configure') { el.textContent = 'Parqet n\'est pas encore configuré sur le serveur (voir serveur/LISEZMOI.md).'; return; }
    if (j.status === 'a_connecter') { el.innerHTML = 'Autorise Vault à lire Parqet, en lecture seule. <a class="hm-link" style="text-decoration:none;display:inline-block" href="/parqet/connecter">Connecter Parqet</a>'; return; }
    if (j.status !== 'ok') { el.textContent = (j.message || 'Lecture impossible') + '.'; return; }
    PEA.proposer(versOps(j.activites), j.ignores, el);
  }
  $('pqLire').onclick = lireParqet;
  const m = location.search.match(/parqet=(ok|echec)/);
  if (m) { history.replaceState(null, '', '/'); addEventListener('load', () => setTimeout(() => { go('pea'); if (m[1] === 'ok') lireParqet(); else $('sPq').textContent = 'Parqet n\'a pas accepté la connexion. Réessaie.'; }, 1500)); }
})();
