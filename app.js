// VAULT v4
const SID='18VynzaZPeJTbdn4Hwxeslre1A8_H7_zdBQu9OWd7E_8',PID='2PACX-1vQHtSe6vE3WSfSsoW15kEaKv75UYpRGM0QJ26_MJlys7ML1NPid2b_Ys6jII04owAH9v4NfOelpVsAm';
const GAS='https://script.google.com/macros/s/AKfycbzGLDquYM-0UENOKExiSd8Yb25Tyn7elzayP0RLHcdGsb7XP1LeOxvGqvk6a6GnZd-2/exec';
const CG='https://api.coingecko.com/api/v3';
const PWD_HASH='cbca90cb9b376770bdd907ce7f989ff150c621a69ccd1283015b0d21183ee86c';
const SHEET_URLS={
sb:[`https://docs.google.com/spreadsheets/d/${SID}/gviz/tq?tqx=out:csv&sheet=Neverless`,`https://docs.google.com/spreadsheets/d/e/${PID}/pub?output=csv&gid=0`],
rc:[`https://docs.google.com/spreadsheets/d/${SID}/gviz/tq?tqx=out:csv&sheet=Revolut_Crypto`],
rr:[`https://docs.google.com/spreadsheets/d/${SID}/gviz/tq?tqx=out:csv&sheet=Revolut_Robo`]};
const CGM={PLUME:'plume',CETUS:'cetus-protocol',BTC:'bitcoin',ETH:'ethereum',SOL:'solana',XRP:'ripple',ADA:'cardano',DOGE:'dogecoin',AVAX:'avalanche-2',LINK:'chainlink',UNI:'uniswap',AAVE:'aave',RENDER:'render-token',FET:'artificial-superintelligence-alliance',ARB:'arbitrum',OP:'optimism',SUI:'sui',TAO:'bittensor',PEPE:'pepe',BONK:'bonk',FLOKI:'floki',JUP:'jupiter-exchange-solana',PYTH:'pyth-network',USDC:'usd-coin',USDT:'tether',GRASS:'grass',ENA:'ethena',TON:'the-open-network',VIRTUAL:'virtuals-protocol',PENDLE:'pendle',LTC:'litecoin',ATOM:'cosmos',MEW:'cat-in-a-dogs-world',DOT:'polkadot',VET:'vechain',PI:'pi-network',HBAR:'hedera-hashgraph',ALGO:'algorand',MNT:'mantle',WLD:'worldcoin-wld',JASMY:'jasmycoin',CORE:'coredaoorg',AIOZ:'aioz-network',CRO:'crypto-com-chain',ZKJ:'polyhedra-network',SEI:'sei-network',DEGEN:'degen-base',ANKR:'ankr',NMR:'numeraire',TURBO:'turbo',CKB:'nervos-network',RSR:'reserve-rights-token',POPCAT:'popcat',MOODENG:'moo-deng',ACT:'act-i-the-ai-prophecy',CAT:'simon-s-cat',SATS:'1000sats',STEEM:'steem',API3:'api3',MOG:'mog-coin',BABYDOGE:'baby-doge-coin',AR:'arweave',AERO:'aerodrome-finance',CAKE:'pancakeswap-token',BCH:'bitcoin-cash',XAU:'pax-gold',COMP:'compound-governance-token',POL:'polygon-ecosystem-token',LUNA:'terra-luna-2',NOT:'notcoin',S:'sonic-svm',W:'wormhole',CFX:'conflux-token',SUPER:'superfarm',L3:'layer3',ELON:'dogelon-mars',RECALL:'recall',GOAT:'goatseus-maximus',CTXC:'cortex',SAMO:'samoyedcoin'};
const ETFY={WELK:'WELK.DE',XDWI:'XDWI.DE',EBUY:'EBUY.DE',AMEL:'AMEL.DE',LYMS:'LYMS.DE',LEMA:'LEMA.DE',PRAJ:'PRAJ.DE',LGQK:'LGQK.DE',LYP5:'LYP5.DE',LYP6:'LYP6.F','79U0':'MUSA.PA',EXW1:'EXW1.DE',EXI2:'EXI2.DE',IS3Q:'IS3Q.DE',IS3K:'IS3K.DE'};
const ETFN={'2B72':'Amundi MSCI EM II',WELK:'Amundi MSCI World Climate',EBUY:'Amundi World Ex-EU',AMEL:'Amundi MSCI EM III',LYMS:'Amundi EM Asia',LEMA:'Amundi EM LatAm',XDWI:'Xtrackers World IT',PRAJ:'Amundi Prime Japan','79U0':'Amundi MSCI USA',LYP5:'Amundi MSCI World',UBUD:'UBS MSCI Japan',LYP6:'Amundi Stoxx EU600',LGQK:'L&G Quality Div',EFRW:'Franklin FTSE Developed World',LYTR:'Amundi US Treasury Bond',LKOR:'Amundi EUR Corp Bond'};

// State
let sbTx=[],rcTx=[],rrTx=[],cryptoH={},etfH={},prices={},etfP={},mktData=[],pHist=[],fgData=null;
let sort={col:'value',dir:'desc'},selPer=7,eurUsd=1.16;
const cur=()=>document.documentElement.dataset.currency||'eur';
const isDark=()=>document.documentElement.dataset.theme==='dark';

// Lien personnel : …/Crypto/#cle=<clé VAULT> mémorise la clé et ouvre VAULT sans rien demander.
// Le fragment (#…) n'est jamais envoyé au serveur ; il est effacé de l'adresse aussitôt lu.
(function(){const m=location.hash.match(/(?:^#|&)cle=([^&]+)/);if(!m)return;try{localStorage.setItem('vault_key',decodeURIComponent(m[1]));localStorage.setItem('vault_auth','1');}catch(e){}history.replaceState(null,'',location.pathname+location.search);})();

// Password
async function sha256(s){const d=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s));return[...new Uint8Array(d)].map(b=>b.toString(16).padStart(2,'0')).join('');}
async function checkPwd(){const v=document.getElementById('gatePwd').value;if(await sha256(v)===PWD_HASH){localStorage.setItem('vault_auth','1');document.getElementById('gate').style.display='none';document.getElementById('app').style.display='flex';init();}else{document.getElementById('gateErr').textContent='Mot de passe incorrect';}}
document.addEventListener('DOMContentLoaded',()=>{document.getElementById('gatePwd').addEventListener('keydown',e=>{if(e.key==='Enter')checkPwd();});if(localStorage.getItem('vault_auth')==='1'){document.getElementById('gate').style.display='none';document.getElementById('app').style.display='flex';init();}});

// Theme & Currency
function toggleTheme(){const t=isDark()?'light':'dark';document.documentElement.dataset.theme=t;document.getElementById('btnTheme').textContent=t==='dark'?'🌙':'☀️';localStorage.setItem('vault_theme',t);}
function toggleCurrency(){const c=cur()==='eur'?'usd':'eur';document.documentElement.dataset.currency=c;document.getElementById('btnCur').textContent=c==='eur'?'€':'$';localStorage.setItem('vault_cur',c);renderH();renderSum();}
function toggleSidebar(){document.getElementById('sidebar').classList.toggle('collapsed');localStorage.setItem('vault_sb',document.getElementById('sidebar').classList.contains('collapsed')?'1':'0');}
function restorePrefs(){const t=localStorage.getItem('vault_theme')||(matchMedia('(prefers-color-scheme: light)').matches?'light':'dark');document.documentElement.dataset.theme=t;document.getElementById('btnTheme').textContent=t==='dark'?'🌙':'☀️';const c=localStorage.getItem('vault_cur')||'eur';document.documentElement.dataset.currency=c;document.getElementById('btnCur').textContent=c==='eur'?'€':'$';if(localStorage.getItem('vault_sb')==='1')document.getElementById('sidebar').classList.add('collapsed');}

// Navigation
function go(p){document.querySelectorAll('.sb-link').forEach(l=>l.classList.toggle('active',l.dataset.page===p));document.querySelectorAll('.page').forEach(pg=>pg.classList.toggle('active',pg.id==='p-'+p));if(p==='analytics')renderAna();if(p==='market'&&!mktData.length)loadMkt();if(p==='evolution')renderEvo();}

// CSV
function parseCSV(t){const ls=t.split('\n');if(ls.length<2)return[];const h=csvL(ls[0]);return ls.slice(1).filter(l=>l.trim()).map(l=>{const v=csvL(l);const o={};h.forEach((k,i)=>{o[k.trim()]=(v[i]||'').trim();});return o;});}
function csvL(l){const r=[];let c='',q=false;for(const ch of l){if(ch==='"')q=!q;else if(ch===','&&!q){r.push(c);c='';}else c+=ch;}r.push(c);return r;}
const FR_MON={janv:1,'févr':2,fevr:2,mars:3,avr:4,mai:5,juin:6,juil:7,'août':8,aout:8,sept:9,oct:10,nov:11,'déc':12,dec:12};
function frDate(s){const m=/^(\d{1,2})\s+([a-zéèûô]+)\.?\s+(\d{4}),?\s+(\d{1,2}):(\d{2})(?::(\d{2}))?/i.exec((s||'').trim());if(!m)return s;const mo=FR_MON[m[2].toLowerCase()];if(!mo)return s;const z=n=>String(n).padStart(2,'0');return `${m[3]}-${z(mo)}-${z(m[1])}T${z(m[4])}:${m[5]}:${m[6]||'00'}`;}
function pn(s){if(!s)return 0;s=s.replace(/["\u00a0€$ ]/g,'');if(/[eE][+-]/.test(s))return parseFloat(s.replace(',','.'))||0;if(s.includes(',')&&!s.includes('.'))s=s.replace(',','.');return parseFloat(s)||0;}
async function getCSV(urls,lbl){for(const u of urls){try{const r=await fetch(u+(u.includes('?')?'&':'?')+'_='+Date.now(),{cache:'no-store'});if(!r.ok)continue;const t=await r.text();if(t.length>30&&!t.includes('<!DOCTYPE'))return t;}catch(e){}}return null;}

// Holdings
const DUST=2;function isDust(s,q){const p=(typeof prices!=='undefined'&&prices[s])?prices[s].p:0;return p>0&&Math.abs(q*p)<DUST;}
function dropDust(b){for(const s of Object.keys(b))if(isDust(s,b[s]))delete b[s];return b;}
function compSB(tx){return dropDust(compSBraw(tx));}
function compSBraw(tx){const b={},F=new Set(['EUR','USD']);tx.forEach(t=>{const ra=pn(t['Amount received']),rs=t['Asset received']||'';const sa=pn(t['Amount sent']),ss=t['Asset sent']||'';const fa=pn(t['Fee']),fs=t['Asset of the fee']||'';if(ra&&rs&&!F.has(rs))b[rs]=(b[rs]||0)+ra;if(sa&&ss&&!F.has(ss))b[ss]=(b[ss]||0)-sa;if(fa&&fs&&!F.has(fs))b[fs]=(b[fs]||0)-fa;});return b;}
function compRC(tx){const b={};tx.forEach(t=>{const s=(t.Symbol||'').trim(),tp=(t.Type||'').trim().replace(/\u00a0/g,' '),q=pn(t.Quantity);if(!s||!q)return;if(tp==='Achat'||tp.includes('compense')||tp.includes('Apprendre')||tp.includes('staking'))b[s]=(b[s]||0)+q;else if(tp==='Vente'||tp==='Envoi')b[s]=(b[s]||0)-q;});return b;}
function compRR(tx){const b={};tx.forEach(t=>{const tk=(t.Ticker||'').trim(),tp=(t.Type||'').trim(),q=pn(t.Quantity);if(!tk||!q)return;if(tp.includes('BUY')||tp.includes('SPLIT'))b[tk]=(b[tk]||0)+q;else if(tp.includes('SELL'))b[tk]=(b[tk]||0)-q;});return b;}
function merge(){cryptoH={};[compSB(sbTx),compRC(rcTx)].forEach(b=>{for(const[s,q]of Object.entries(b))cryptoH[s]=(cryptoH[s]||0)+q;});for(const s of Object.keys(cryptoH))if(Math.abs(cryptoH[s])<1e-7)delete cryptoH[s];etfH={};for(const[t,q]of Object.entries(compRR(rrTx)))if(q>1e-4)etfH[t]=q;}
function getSrc(s){const a=(compSB(sbTx)[s]||0)>1e-7,b=(compRC(rcTx)[s]||0)>1e-7;return a&&b?'Neverless + Revolut':b?'Revolut':'Neverless';}

// Prices
async function fetchEurUsd(){try{const r=await fetch(`${CG}/simple/price?ids=tether&vs_currencies=eur`);if(r.ok){const d=await r.json();if(d.tether?.eur)eurUsd=1/d.tether.eur;}}catch(e){}}
async function fetchPrices(a){const ids=[],m={};a.forEach(s=>{const id=CGM[s];if(id){ids.push(id);m[id]=s;}});if(!ids.length)return{};const pd={};for(let i=0;i<ids.length;i+=50){try{const r=await fetch(`${CG}/coins/markets?vs_currency=usd&ids=${ids.slice(i,i+50).join(',')}&order=market_cap_desc&sparkline=true&price_change_percentage=24h,7d,30d,1y`);if(r.ok)(await r.json()).forEach(c=>{const s=m[c.id];if(s)pd[s]={p:c.current_price||0,ch24:c.price_change_percentage_24h||0,ch7d:c.price_change_percentage_7d_in_currency||0,ch30d:c.price_change_percentage_30d_in_currency||0,ch1y:c.price_change_percentage_1y_in_currency||0,mc:c.market_cap||0,img:c.image||'',name:c.name||s,rank:c.market_cap_rank||999,ath:c.ath||0,athD:c.ath_date||'',spark:c.sparkline_in_7d?.price||[]};});if(i+50<ids.length)await sleep(1500);}catch(e){}}return pd;}
// Dernier prix connu par ETF, ajusté des divisions d'actions (STOCK SPLIT)
function lastETFPrices(){const lp={},b={};rrTx.forEach(t=>{const tk=(t.Ticker||'').trim(),tp=(t.Type||'').trim(),q=pn(t.Quantity),p=pn((t['Price per share']||'').replace('EUR',''));if(!tk)return;if(tp.includes('SPLIT')&&q&&b[tk]>0){const r=(b[tk]+q)/b[tk];if(lp[tk])lp[tk]/=r;b[tk]+=q;return;}if(p>0)lp[tk]=p;if(tp.includes('BUY'))b[tk]=(b[tk]||0)+q;else if(tp.includes('SELL'))b[tk]=(b[tk]||0)-q;});return lp;}
async function fetchETF(){const lp=lastETFPrices();const out={};let j=null;try{const r=await fetch('data/etf.json?t='+Date.now());if(r.ok)j=await r.json();}catch(e){}
for(const tk of Object.keys(etfH)){out[tk]={eur:lp[tk]||0,name:ETFN[tk]||tk};const q=j&&j.etfs&&j.etfs[tk];
// cotation refusée si elle s'écarte trop du dernier prix payé (mauvais symbole, division non prise en compte)
if(q&&q.price>0&&(!lp[tk]||Math.abs(q.price/lp[tk]-1)<0.4))out[tk]={eur:q.price,name:q.name||ETFN[tk]||tk,ch24:(q.ch1d||0)*100,ch7d:q.ch7d==null?null:q.ch7d*100,ch30d:q.ch30d==null?null:q.ch30d*100,ch1y:q.ch1y==null?null:q.ch1y*100,spark:q.spark||[],date:q.date,live:true};}
etfP=out;}
// Espèces non investies du compte Robo : versements - achats + ventes + dividendes - frais - retraits
function roboCash(){let c=0;rrTx.forEach(t=>{const tp=(t.Type||'').toUpperCase(),a=Math.abs(pn((t['Total Amount']||'').replace('EUR','').replace(/,/g,'')));if(!a)return;if(tp.includes('TOP-UP')||tp.includes('SELL')||tp.includes('DIVIDEND'))c+=a;else if(tp.includes('BUY')||tp.includes('FEE')||tp.includes('WITHDRAW'))c-=a;});return c>0.01?c:0;}
// Prix de revient moyen par ETF, en euros (achats, ventes, divisions d'actions)
function etfPRU(){const q={},c={};rrTx.forEach(t=>{const tk=(t.Ticker||'').trim(),tp=(t.Type||'').trim(),n=pn(t.Quantity),p=pn((t['Price per share']||'').replace('EUR',''));if(!tk||!n)return;if(tp.includes('SPLIT'))q[tk]=(q[tk]||0)+n;else if(tp.includes('BUY')){q[tk]=(q[tk]||0)+n;c[tk]=(c[tk]||0)+n*p;}else if(tp.includes('SELL')&&q[tk]>0){const f=Math.min(1,n/q[tk]);c[tk]=(c[tk]||0)*(1-f);q[tk]-=n;}});const o={};for(const k in q)if(q[k]>1e-6&&c[k]>0)o[k]=c[k]/q[k];return o;}
async function fetchMkt(){try{const r=await fetch(`${CG}/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=50&page=1&sparkline=false&price_change_percentage=24h,7d,30d,1y`);if(!r.ok)return[];const d=await r.json();const has=new Set(d.map(c=>c.id));const ex=[...new Set(Object.keys(cryptoH).filter(s=>cryptoH[s]>1e-7).map(s=>CGM[s]).filter(id=>id&&!has.has(id)))];if(!has.has('grass'))ex.push('grass');if(ex.length){await sleep(1200);try{const r2=await fetch(`${CG}/coins/markets?vs_currency=usd&ids=${ex.join(',')}&sparkline=false&price_change_percentage=24h,7d,30d,1y`);if(r2.ok)d.push(...await r2.json());}catch(e){}}return d;}catch(e){return[];}}
async function fetchFG(){try{const r=await fetch('https://api.alternative.me/fng/?limit=1');if(r.ok){const d=await r.json();if(d.data?.[0])fgData={v:parseInt(d.data[0].value),l:d.data[0].value_classification};}}catch(e){}}
function sleep(ms){return new Promise(r=>setTimeout(r,ms));}

// Display helpers
function cv(usd){return cur()==='eur'?usd/eurUsd:usd;}
function fv(usd){const v=cv(usd);const a=Math.abs(v);const d=a>=1?2:a>=0.01?4:6;const n=v.toLocaleString('fr-FR',{minimumFractionDigits:d,maximumFractionDigits:d});return cur()==='eur'?n+'\u00a0€':'$'+n;}
function fq(v){const f=(d)=>v.toLocaleString('fr-FR',{minimumFractionDigits:0,maximumFractionDigits:d});if(v>=1e6)return(v/1e6).toLocaleString('fr-FR',{maximumFractionDigits:2})+'\u00a0M';if(v>=1000)return f(2);if(v>=1)return f(4);return f(6);}
function fmc(v){if(!v)return'--';if(v>=1e12)return'$'+(v/1e12).toFixed(1)+'T';if(v>=1e9)return'$'+(v/1e9).toFixed(1)+'B';if(v>=1e6)return'$'+(v/1e6).toFixed(1)+'M';return'$'+v.toLocaleString();}
function chClass(v){return v>=0?'green':'red';}
function chText(v){v=+v||0;return(v>=0?'+':'−')+Math.abs(v).toFixed(2).replace('.',',')+'\u00a0%';}

// Sparkline SVG
function sparkSVG(data,w=80,h=28){if(!data||data.length<2)return'';const mn=Math.min(...data),mx=Math.max(...data),rng=mx-mn||1;const pts=data.map((v,i)=>`${(i/(data.length-1))*w},${h-((v-mn)/rng)*h}`);const up=data[data.length-1]>=data[0];const col=up?'var(--green)':'var(--red)';return`<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><polyline points="${pts.join(' ')}" fill="none" stroke="${col}" stroke-width="1.5" stroke-linejoin="round"/></svg>`;}

// All items
function allItems(){const it=[];for(const[s,q]of Object.entries(cryptoH)){if(q<=1e-7)continue;const p=prices[s]||{};it.push({sym:s,qty:q,usd:q*(p.p||0),ch24:p.ch24||0,ch7d:p.ch7d||0,ch30d:p.ch30d||0,ch1y:p.ch1y||0,img:p.img||'',name:p.name||s,type:'crypto',src:getSrc(s),spark:p.spark||[]});}
for(const[tk,q]of Object.entries(etfH)){const e=etfP[tk]||{};it.push({sym:tk,qty:q,usd:q*(e.eur||0)*eurUsd,eur:q*(e.eur||0),priceEUR:e.eur||0,ch24:e.ch24||0,ch7d:e.ch7d||0,ch30d:e.ch30d||0,ch1y:e.ch1y||0,live:!!e.live,img:'',name:e.name||ETFN[tk]||tk,type:'etf',src:'Robo',spark:e.spark||[]});}
if(window.PEA)it.push(...PEA.items());
{const c=roboCash();if(c>0)it.push({sym:'Espèces',qty:c,usd:c*eurUsd,eur:c,priceEUR:1,ch24:0,ch7d:0,ch30d:0,ch1y:0,live:false,img:'',name:'Non investies (Revolut Robo)',type:'etf',src:'Robo',spark:[]});}
return it;}

// Render Holdings
function renderH(){const tb=document.getElementById('holdBody');let it=allItems().filter(i=>i.usd>=10);
it.sort((a,b)=>{let va,vb;switch(sort.col){case'name':return sort.dir==='asc'?a.sym.localeCompare(b.sym):b.sym.localeCompare(a.sym);case'qty':va=a.qty;vb=b.qty;break;case'price':va=a.type==='etf'?(a.priceEUR||0)*eurUsd:(prices[a.sym]?.p||0);vb=b.type==='etf'?(b.priceEUR||0)*eurUsd:(prices[b.sym]?.p||0);break;case'value':va=a.usd;vb=b.usd;break;case'ch24':va=a.ch24;vb=b.ch24;break;case'ch7d':va=a.ch7d;vb=b.ch7d;break;case'ch30d':va=a.ch30d;vb=b.ch30d;break;case'ch1y':va=a.ch1y;vb=b.ch1y;break;default:va=a.usd;vb=b.usd;}return sort.dir==='asc'?va-vb:vb-va;});
const tot=it.reduce((s,i)=>s+i.usd,0);
if(!it.length){tb.innerHTML='<tr><td colspan="10" class="muted center">Aucune position ≥ 10$</td></tr>';return;}
const sc={SwissBorg:'#22c55e',Revolut:'#3b82f6',Multi:'#8b5cf6',Robo:'#f97316',PEA:'#8f74ff'};
tb.innerHTML=it.map(i=>{const al=tot>0?(i.usd/tot*100):0;const e=i.type==='etf';const pr=e?`${i.priceEUR.toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2})}\u00a0€`:fv(prices[i.sym]?.p||0);
const fc=(v,isE)=>isE?'<td class="muted">—</td>':`<td class="${chClass(v)}">${chText(v)}</td>`;
const c=sc[i.src]||'#888';
return`<tr>
<td><div class="asset-cell"><div class="asset-img">${i.img?`<img src="${i.img}" onerror="this.parentElement.textContent='${i.sym.slice(0,2)}'">`:i.sym.slice(0,2)}</div><div class="asset-info"><div class="name">${e?i.sym:i.name}<span class="src-tag" style="background:${c}20;color:${c}">${i.src}</span></div><div class="sym">${e?i.name.substring(0,28):i.sym}</div></div></div></td>
<td class="mono">${fq(i.qty)}</td><td class="mono">${pr}</td><td class="mono" style="font-weight:600">${fv(i.usd)}</td>
${fc(i.ch24,e)}${fc(i.ch7d,e)}${fc(i.ch30d,e)}${fc(i.ch1y,e)}
<td class="spark-cell">${sparkSVG(i.spark)}</td>
<td><div class="alloc-wrap"><div class="alloc-bar"><div class="alloc-fill" style="width:${Math.min(al,100)}%"></div></div><span class="alloc-pct">${al.toFixed(1).replace('.',',')}\u00a0%</span></div></td>
</tr>`;}).join('');}

function sortCol(c){if(sort.col===c)sort.dir=sort.dir==='desc'?'asc':'desc';else{sort.col=c;sort.dir='desc';}document.querySelectorAll('.htable th').forEach(t=>{t.classList.remove('sorted','asc','desc');});const th=document.querySelector(`.htable th[data-col="${c}"]`);if(th){th.classList.add('sorted',sort.dir);}renderH();}

function renderSum(){const it=allItems();const tot=it.reduce((s,i)=>s+i.usd,0);
const cryptoUSD=it.filter(i=>i.type==='crypto').reduce((s,i)=>s+i.usd,0);
const etfEUR=it.filter(i=>i.type==='etf').reduce((s,i)=>s+(i.eur||0),0);
document.getElementById('kpiTotal').textContent=fv(tot);
document.getElementById('kpiBreak').innerHTML=`${fv(cryptoUSD)}<div class="kpi-sub" style="color:var(--fg3);font-size:.8rem;font-weight:400;letter-spacing:0">ETF et PEA : ${Math.round(etfEUR).toLocaleString('fr-FR')}\u00a0€</div>`;
// 24h change
const ci=it.filter(i=>i.type==='crypto'&&i.usd>=10);const ct=ci.reduce((s,i)=>s+i.usd,0);
if(ct>0){const w=ci.reduce((s,i)=>s+(i.ch24*i.usd),0)/ct;document.getElementById('kpiChange').innerHTML=`<span class="${chClass(w)}">${w>=0?'▲':'▼'} ${chText(w)}</span>`;}
// Invested
let inv=0;sbTx.forEach(t=>{if(t.Type==='Deposit'&&['EUR','USD'].includes(t['Asset received']))inv+=pn(t['Amount received'])*(t['Asset received']==='EUR'?eurUsd:1);});
rrTx.forEach(t=>{if((t.Type||'').includes('CASH TOP-UP'))inv+=pn((t['Total Amount']||'').replace(/[^0-9.,]/g,''))*eurUsd;});
rcTx.forEach(t=>{if((t.Type||'').trim()==='Achat')inv+=pn((t.Value||'').replace(/[^0-9.,]/g,''))*eurUsd;});
if(window.PEA)inv+=PEA.investi()*eurUsd;
document.getElementById('kpiInv').textContent=fv(inv);
const pnl=tot-inv;document.getElementById('kpiPnl').innerHTML=`<span class="${chClass(pnl)}">${fv(pnl)}</span>`;
// Best
const best=ci.sort((a,b)=>b.ch24-a.ch24)[0];if(best)document.getElementById('kpiTotal').title=`Best: ${best.sym} ${chText(best.ch24)}`;
// F&G
if(fgData){let c=fgData.v>55?'var(--green)':fgData.v>25?'var(--orange)':'var(--red)';document.getElementById('kpiFG').innerHTML=`<span style="color:${c}">${fgData.v}</span><span style="font-size:0.7rem;color:${c};display:block">${({'Extreme Fear':'Peur extrême','Fear':'Peur','Neutral':'Neutre','Greed':'Avidité','Extreme Greed':'Avidité extrême'})[fgData.l]||fgData.l}</span>`;}}

// Market
function renderMkt(){const g=document.getElementById('mktGrid');if(!mktData.length){g.innerHTML='<p class="muted center">Non disponible</p>';return;}
const owned=new Set(Object.entries(cryptoH).filter(([s,q])=>q>1e-7).map(([s])=>s.toUpperCase()));
const sorted=[...mktData].sort((a,b)=>{const ao=owned.has(a.symbol.toUpperCase())?0:1,bo=owned.has(b.symbol.toUpperCase())?0:1;if(ao!==bo)return ao-bo;return(a.market_cap_rank||999)-(b.market_cap_rank||999);});
g.innerHTML=sorted.map(c=>{const ow=owned.has(c.symbol.toUpperCase());const athD=c.ath_date?new Date(c.ath_date).toLocaleDateString('fr-FR',{day:'2-digit',month:'2-digit',year:'numeric'}):'';
const ch=(k)=>{const v=c['price_change_percentage_'+k+'_in_currency']||(k==='24h'?c.price_change_percentage_24h:0)||0;return`<span class="lbl">${k}</span><span class="${chClass(v)}">${chText(v)}</span>`;};
return`<div class="mkt-card ${ow?'owned':''}" data-name="${c.name.toLowerCase()} ${c.symbol}">
<div class="mkt-top"><div class="mkt-asset"><div class="asset-img"><img src="${c.image}" onerror="this.parentElement.textContent='${c.symbol.slice(0,2).toUpperCase()}'"></div><div><div style="font-weight:600">${c.symbol.toUpperCase()}</div><div style="font-size:0.72rem;color:var(--fg3)">${c.name}</div></div></div><div>${ow?'<span class="mkt-owned">Détenu</span>':''}<span class="mkt-rank">#${c.market_cap_rank||'--'}</span></div></div>
<div class="mkt-price">${fv(c.current_price)}</div>
<div class="mkt-changes">${ch('24h')}${ch('7d')}${ch('30d')}${ch('1y')}</div>
<div class="mkt-ath">ATH: ${fv(c.ath||0)} — ${athD}</div>
<div class="mkt-mcap">MCap: ${fmc(c.market_cap)}</div>
</div>`;}).join('');}
function filterMkt(){const q=document.getElementById('mktSearch').value.toLowerCase();document.querySelectorAll('.mkt-card').forEach(c=>{c.style.display=(c.dataset.name||'').includes(q)?'':'none';});}

// History
function escH(s){return String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));}
function renderHist(){const list=document.getElementById('histList');const tf=document.getElementById('hType').value,af=document.getElementById('hAsset').value;
let all=[];
sbTx.forEach(t=>{const d=t.Date?new Date(t.Date):null;all.push({date:d,type:t.Type||'',src:'SB',rq:pn(t['Amount received']),ra:t['Asset received']||'',sq:pn(t['Amount sent']),sa:t['Asset sent']||'',desc:t.Description||''});});
rcTx.forEach(t=>{let d=null;try{const mo={janv:'Jan','févr':'Feb',mars:'Mar',avr:'Apr',mai:'May',juin:'Jun',juil:'Jul','août':'Aug',sept:'Sep',oct:'Oct',nov:'Nov','déc':'Dec'};let s=(t.Date||'');for(const[f,e]of Object.entries(mo))s=s.replace(f+'.',e).replace(f,e);d=new Date(s);if(isNaN(d))d=null;}catch(e){}const tp=(t.Type||'').trim().replace(/\u00a0/g,' '),sym=(t.Symbol||'').trim(),q=pn(t.Quantity);if(tp==='Achat')all.push({date:d,type:'Trade',src:'RC',rq:q,ra:sym,sq:0,sa:'',desc:t._manual?'Achat · saisi à la main':'Achat'});else if(tp==='Vente')all.push({date:d,type:'Trade',src:'RC',rq:0,ra:'',sq:q,sa:sym,desc:t._manual?'Vente · saisie à la main':'Vente'});else if(tp.includes('compense')||tp.includes('Apprendre'))all.push({date:d,type:'Deposit',src:'RC',rq:q,ra:sym,sq:0,sa:'',desc:tp});else if(tp==='Envoi')all.push({date:d,type:'Trade',src:'RC',rq:0,ra:'',sq:q,sa:sym,desc:'Envoi'});});
rrTx.forEach(t=>{const d=t.Date?new Date(t.Date):null;const tk=(t.Ticker||'').trim(),tp=(t.Type||'').trim(),q=pn(t.Quantity);if(!tk)return;if(tp.includes('BUY'))all.push({date:d,type:'Trade',src:'RR',rq:q,ra:tk,sq:0,sa:'',desc:t._manual?'Achat ETF · saisi à la main':'Achat ETF'});else if(tp.includes('SELL'))all.push({date:d,type:'Trade',src:'RR',rq:0,ra:'',sq:q,sa:tk,desc:t._manual?'Vente ETF · saisie à la main':'Vente ETF'});else if(tp.includes('DIVIDEND'))all.push({date:d,type:'Deposit',src:'RR',rq:0,ra:tk,sq:0,sa:'',desc:'Dividende'});});
if(window.PEA)PEA.operations().forEach(o=>{const d=new Date(o.date+'T12:00:00'),m=o._manual?' · saisi à la main':'';if(o.type==='achat')all.push({date:d,type:'Trade',src:'PEA',rq:o.qte,ra:o.code,sq:0,sa:'',desc:'Achat '+escH(o.nom)+m});else if(o.type==='vente')all.push({date:d,type:'Trade',src:'PEA',rq:0,ra:'',sq:o.qte,sa:o.code,desc:'Vente '+escH(o.nom)+m});else all.push({date:d,type:'Deposit',src:'PEA',rq:o.prix,ra:'EUR',sq:0,sa:'',desc:(o.type==='dividende'?'Dividende '+escH(o.nom):'Versement')+m});});
let f=all.filter(t=>t.date).sort((a,b)=>b.date-a.date);
if(tf!=='all')f=f.filter(t=>t.type===tf);if(af!=='all')f=f.filter(t=>t.ra===af||t.sa===af);f=f.slice(0,200);
if(!f.length){list.innerHTML='<p class="muted center">Aucune transaction</p>';return;}
const sc={SB:'#22c55e',RC:'#3b82f6',RR:'#f97316',PEA:'#8f74ff'};
list.innerHTML=f.map(t=>{const ds=t.date.toLocaleDateString('fr-FR',{day:'2-digit',month:'2-digit',year:'2-digit'});const ts=t.date.toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'});const tc=t.type==='Trade'?'trade':'deposit';const c=sc[t.src]||'#888';
return`<div class="hist-item"><div class="hist-date">${ds}<br>${ts}</div><div class="hist-type ${tc}">${t.type}</div><div class="hist-recv">${t.rq?'+'+fq(t.rq)+' '+t.ra:'—'}</div><div class="hist-sent">${t.sq?'-'+fq(t.sq)+' '+t.sa:'—'}</div><div class="hist-desc"><span style="color:${c};font-size:0.6rem;font-weight:600">${t.src}</span> ${t.desc}</div></div>`;}).join('');}
function popFilter(){const sel=document.getElementById('hAsset');sel.innerHTML='<option value="all">Tous</option>';const a=new Set();sbTx.forEach(t=>{if(t['Asset received'])a.add(t['Asset received']);if(t['Asset sent'])a.add(t['Asset sent']);});rcTx.forEach(t=>{if(t.Symbol)a.add(t.Symbol);});rrTx.forEach(t=>{if(t.Ticker)a.add(t.Ticker);});if(window.PEA)PEA.operations().forEach(o=>a.add(o.code));[...a].filter(x=>!['EUR','USD'].includes(x)).sort().forEach(x=>{const o=document.createElement('option');o.value=x;o.textContent=x;sel.appendChild(o);});}

// Analytics
function renderAna(){const cv=document.getElementById('donutChart');cv.width=460;cv.height=380;const ctx=cv.getContext('2d');
const it=allItems().filter(i=>i.usd>=10).sort((a,b)=>b.usd-a.usd);const tot=it.reduce((s,i)=>s+i.usd,0);if(!tot)return;
const cols=['#4f6ef7','#6c8aff','#22c55e','#f59e0b','#ef4444','#8b5cf6','#06b6d4','#ec4899','#f97316','#14b8a6','#e11d48','#6366f1'];
const cx=cv.width/2,cy=cv.height/2,R=130,iR=R*0.45;ctx.clearRect(0,0,cv.width,cv.height);
let sa=-Math.PI/2;const top=it.slice(0,10);const ov=it.slice(10).reduce((s,i)=>s+i.usd,0);if(ov>0)top.push({sym:'Autres',usd:ov});
top.forEach((i,j)=>{const sl=(i.usd/tot)*Math.PI*2;ctx.beginPath();ctx.arc(cx,cy,R,sa,sa+sl);ctx.arc(cx,cy,iR,sa+sl,sa,true);ctx.closePath();ctx.fillStyle=cols[j%cols.length];ctx.fill();
const p=i.usd/tot;if(p>=0.04){const mid=sa+sl/2,lr=(R+iR)/2;ctx.save();ctx.fillStyle='#fff';ctx.font='bold 10px Inter';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(i.sym,cx+Math.cos(mid)*lr,cy+Math.sin(mid)*lr-5);ctx.font='9px "Geist Mono"';ctx.fillText((p*100).toFixed(1)+'%',cx+Math.cos(mid)*lr,cy+Math.sin(mid)*lr+8);ctx.restore();}
sa+=sl;});
const tCol=isDark()?'#e4e6f0':'#1a1d26';ctx.fillStyle=tCol;ctx.font='bold 16px "Geist Mono"';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(fv(tot),cx,cy);
const leg=document.getElementById('donutLeg');leg.innerHTML=top.map((i,j)=>`<span><i style="background:${cols[j%cols.length]}"></i>${i.sym} ${fv(i.usd)}</span>`).join('');
// Activity
const cv2=document.getElementById('actChart');const c2=cv2.getContext('2d');c2.clearRect(0,0,cv2.width,cv2.height);const mo={};[...sbTx,...rcTx,...rrTx].forEach(t=>{const d=t.Date?new Date(t.Date):null;if(!d||isNaN(d))return;const k=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;mo[k]=(mo[k]||0)+1;});const ms=Object.keys(mo).sort().slice(-12);const vs=ms.map(m=>mo[m]);const mx=Math.max(...vs,1);const p=40,w=cv2.width-p*2,h=cv2.height-p*2;const bw=w/ms.length*0.7,gp=w/ms.length*0.3;
const gridC=isDark()?'#252a3a':'#e0e3ec';c2.strokeStyle=gridC;c2.lineWidth=0.5;for(let i=0;i<=4;i++){const y=p+(h*i/4);c2.beginPath();c2.moveTo(p,y);c2.lineTo(cv2.width-p,y);c2.stroke();}
const lblC=isDark()?'#5f6580':'#9298b0';ms.forEach((m,i)=>{const x=p+i*(bw+gp)+gp/2;const bh=(vs[i]/mx)*h,y=p+h-bh;const g=c2.createLinearGradient(x,y,x,p+h);g.addColorStop(0,'#4f6ef7');g.addColorStop(1,isDark()?'rgba(79,110,247,0.1)':'rgba(79,110,247,0.15)');c2.fillStyle=g;c2.beginPath();c2.roundRect(x,y,bw,bh,[3,3,0,0]);c2.fill();c2.fillStyle=lblC;c2.font='9px "Geist Mono"';c2.textAlign='center';c2.fillText(m.slice(5),x+bw/2,p+h+15);c2.fillText(vs[i],x+bw/2,y-5);});
// Stats
document.getElementById('statGrid').innerHTML=[{v:sbTx.filter(t=>t.Type==='Trade').length+rcTx.filter(t=>['Achat','Vente'].includes((t.Type||'').trim())).length,l:'Trades crypto'},{v:rrTx.filter(t=>(t.Type||'').includes('BUY')||(t.Type||'').includes('SELL')).length,l:'Trades ETF'},{v:Object.keys(cryptoH).filter(s=>cryptoH[s]>1e-7).length,l:'Cryptos'},{v:Object.keys(etfH).length,l:'ETFs'},{v:sbTx.length+rcTx.length+rrTx.length+(window.PEA?PEA.operations().length:0),l:'Opérations'}].map(s=>`<div class="stat-item"><div class="sv">${s.v.toLocaleString()}</div><div class="sl">${s.l}</div></div>`).join('');}

// Upload
function txSig(tab){const a={Neverless:sbTx,Revolut_Crypto:rcTx,Revolut_Robo:rrTx}[tab]||[];return a.length+'|'+JSON.stringify(a[a.length-1]||{});}
// Normalise une cellule pour comparer un fichier importé à ce qui est déjà enregistré
function normCell(v){v=String(v==null?'':v).replace(/^\uFEFF/,'').replace(/\u00a0/g,' ').trim();const n=v.replace(/\s/g,'').replace(',','.');if(/^-?\d+(\.\d+)?([eE][+-]?\d+)?$/.test(n))return String(+(+n).toPrecision(12));return v;}
function rowKey(r,w){const x=[];for(let i=0;i<w;i++)x.push(normCell(r[i]));return x.join('\u0001');}
function dateSpan(rows){const h=(rows[0]||[]).map(x=>String(x).trim());const i=h.indexOf('Date');if(i<0)return null;let lo=Infinity,hi=-Infinity;rows.slice(1).forEach(r=>{const d=Date.parse(frDate(String(r[i]||'')));if(!isNaN(d)){lo=Math.min(lo,d);hi=Math.max(hi,d);}});return lo<Infinity?[new Date(lo),new Date(hi)]:null;}
function diffRows(cur,file){const w=Math.max((cur[0]||[]).length,(file[0]||[]).length);const bag=new Map();cur.slice(1).forEach(r=>{const k=rowKey(r,w);bag.set(k,(bag.get(k)||0)+1);});let same=0,added=0;file.slice(1).forEach(r=>{const k=rowKey(r,w);const n=bag.get(k)||0;if(n>0){same++;bag.set(k,n-1);}else added++;});let gone=0;bag.forEach(n=>gone+=n);return{read:file.length-1,same,added,gone,cur:cur.length-1};}
const pendingUp={};
async function doUpload(tab,input){const f=input.files[0];if(!f)return;const sid={Neverless:'sNev',Revolut_Crypto:'sRC',Revolut_Robo:'sRR'}[tab];const el=document.getElementById(sid);const say=(t,c)=>{el.innerHTML=t;el.style.color=c||'';};
input.value='';
if(window.dataMode!=='key'){say('❌ Import impossible : saisis d\'abord ta clé d\'accès en haut de cette page.','var(--red)');return;}
const text=await f.text();const csvData=text.split(/\r?\n/).filter(l=>l.trim()).map(l=>csvL(l));
const need={Neverless:['Type','Date','Asset received','Amount received'],Revolut_Crypto:['Symbol','Type','Date'],Revolut_Robo:['Date','Ticker','Type','Quantity']}[tab];const head=(csvData[0]||[]).map(h=>h.replace(/^\uFEFF/,'').trim());const miss=need.filter(c=>!head.includes(c));
if(miss.length||csvData.length<2){say('❌ Ce fichier n\'est pas le bon : il manque les colonnes '+miss.join(', ')+'. Exporte le relevé des transactions (pas le relevé de gains et pertes). Rien n\'a été modifié.','var(--red)');return;}
const cur=(window.rawTabs[tab]||[]);const d=diffRows(cur,csvData);const sp=dateSpan(csvData),cs=dateSpan(cur);const fd=x=>x.toLocaleDateString('fr-FR',{day:'numeric',month:'short',year:'numeric'});
pendingUp[tab]=csvData;
const warn=d.gone>0?`<div class="imp-warn">⚠️ <b>${d.gone}</b> ligne${d.gone>1?'s':''} actuellement enregistrée${d.gone>1?'s':''} ne ${d.gone>1?'sont':'figure'} pas dans ce fichier et ${d.gone>1?'seraient supprimées':'serait supprimée'}. Vérifie que l'export couvre bien toute la période.</div>`:'';
say(`<div class="imp-prev"><div class="imp-stats"><span><b>${d.read}</b> lues</span><span><b>${d.added}</b> nouvelles</span><span><b>${d.same}</b> déjà présentes</span><span class="${d.gone?'red':''}"><b>${d.gone}</b> disparues</span></div>
<div class="imp-span">Fichier : ${sp?fd(sp[0])+' → '+fd(sp[1]):'dates illisibles'}${cs?` · Enregistré : ${fd(cs[0])} → ${fd(cs[1])}`:''}</div>${warn}
<div class="imp-btns"><button type="button" class="uz-btn" onclick="confirmUpload('${tab}')">${d.gone?'Remplacer quand même':'Enregistrer'}</button><button type="button" class="imp-cancel" onclick="cancelUpload('${tab}')">Annuler</button></div>
<div class="imp-note">Une sauvegarde de l'onglet actuel est créée avant tout remplacement.</div></div>`);}
function cancelUpload(tab){delete pendingUp[tab];const sid={Neverless:'sNev',Revolut_Crypto:'sRC',Revolut_Robo:'sRR'}[tab];document.getElementById(sid).textContent='Annulé : rien n\'a été modifié.';}
async function confirmUpload(tab){const rows=pendingUp[tab];if(!rows)return;const sid={Neverless:'sNev',Revolut_Crypto:'sRC',Revolut_Robo:'sRR'}[tab];const el=document.getElementById(sid);el.style.color='var(--orange)';el.textContent='⏳ Envoi…';
const j=await gasPost({action:'upload_csv',tabName:tab,csvData:rows});delete pendingUp[tab];
if(j.status!=='ok'){el.style.color='var(--red)';el.textContent='❌ '+(j.status==='denied'?'Clé refusée par le script.':(j.message||'Échec de l\'envoi.'))+' Rien n\'a été modifié.';return;}
el.style.color='var(--green)';el.textContent=`✅ ${j.rows} lignes enregistrées${j.backup?' · ancienne version sauvegardée':''}.`;await refreshAll();}
async function restoreBackup(tab,name){const el=document.getElementById('bkMsg');el.textContent='⏳ Restauration…';const j=await gasPost({action:'restore_backup',tabName:tab,backup:name});el.textContent=j.status==='ok'?`✅ ${tab} restauré (${j.rows} lignes). La version remplacée est elle-même sauvegardée.`:'❌ '+(j.message||'échec');if(j.status==='ok')await refreshAll();}
function saveKey(){const v=document.getElementById('keyInput').value.trim();try{if(v)localStorage.setItem('vault_key',v);else localStorage.removeItem('vault_key');}catch(e){}document.getElementById('keyInput').value='';refreshAll();}
function renderKeyState(){const el=document.getElementById('keyState');if(!el)return;const m=window.dataMode;
el.innerHTML=m==='key'?'<span class="green">● Connecté au script avec ta clé.</span>':m==='denied'?'<span class="red">● Clé refusée.</span> Vérifie-la (fonction creerCle du script).':m==='public'?'<span class="orange">● Données lues en accès public, sans clé.</span> Ta Google Sheet est lisible par tout le monde : voir les étapes ci-dessous.':'<span class="red">● Données verrouillées.</span> Saisis ta clé d\'accès pour les afficher.';
const bk=document.getElementById('bkList');if(bk){const t=window.tabBackups||{};const rows=Object.entries(t).flatMap(([tab,l])=>l.slice(0,3).map(n=>{const m=n.match(/_(\d{4})(\d{2})(\d{2})_(\d{2})(\d{2})/);return`<li><span>${tab.replace('_',' ')} · ${m?`${m[3]}/${m[2]}/${m[1]} ${m[4]}:${m[5]}`:n}</span><button type="button" class="imp-cancel" onclick="restoreBackup('${tab}','${n}')">Restaurer</button></li>`;}));bk.innerHTML=rows.length?rows.join(''):'<li class="muted">Aucune sauvegarde pour l\'instant : elles sont créées à chaque import.</li>';}}
async function logVal(v,n){if(window.dataMode!=='key')return;await gasPost({action:'log_value',valueUSD:v,valueEUR:v/eurUsd,nbAssets:n});}
// Les points enregistrés avec des prix incomplets (bug corrigé le 15/11/2026) sont écartés : valeur < 60 % de la médiane
async function fetchHist(){const j=await gasGet('history');if(!j||j.status!=='ok'||!j.data)return[];let d=j.data.map(x=>({date:new Date(x.date),v:+x.valueUSD})).filter(x=>x.v>0&&!isNaN(x.date)).sort((a,b)=>a.date-b.date);if(d.length>4){const m=[...d.map(x=>x.v)].sort((a,b)=>a-b)[d.length>>1];d=d.filter(x=>x.v>=0.6*m||x.date>=new Date('2026-11-16'));}return d;}
function setPeriod(d){selPer=d;document.querySelectorAll('.pbtn').forEach(b=>b.classList.remove('active'));event.target.classList.add('active');renderEvo();}
function renderEvo(){const cv=document.getElementById('evoChart');const ctx=cv.getContext('2d');ctx.clearRect(0,0,cv.width,cv.height);
const tCol=isDark()?'#e4e6f0':'#1a1d26';const mutCol=isDark()?'#5f6580':'#9298b0';const gridCol=isDark()?'#252a3a':'#e0e3ec';
if(pHist.length<2){ctx.fillStyle=mutCol;ctx.font='14px Inter';ctx.textAlign='center';ctx.fillText('Pas assez de données. Revenez régulièrement.',cv.width/2,cv.height/2-10);ctx.font='12px "Geist Mono"';ctx.fillText(`${pHist.length} point(s)`,cv.width/2,cv.height/2+15);document.getElementById('evoStats').innerHTML='';return;}
let data=[...pHist];if(selPer>0){const cut=new Date();cut.setDate(cut.getDate()-selPer);data=data.filter(d=>d.date>=cut);}
if(data.length<2){ctx.fillStyle=mutCol;ctx.font='14px Inter';ctx.textAlign='center';ctx.fillText('Pas assez de données sur cette période.',cv.width/2,cv.height/2);return;}
const pad={t:30,r:20,b:45,l:70};const w=cv.width-pad.l-pad.r,h=cv.height-pad.t-pad.b;
const vs=data.map(d=>d.v);const mn=Math.min(...vs)*0.95,mx=Math.max(...vs)*1.05,rn=mx-mn||1;
const xS=i=>pad.l+(i/(data.length-1))*w;const yS=v=>pad.t+h-((v-mn)/rn)*h;
ctx.strokeStyle=gridCol;ctx.lineWidth=0.5;for(let i=0;i<=5;i++){const y=pad.t+(h*i/5);const v=mx-(i/5)*rn;ctx.beginPath();ctx.moveTo(pad.l,y);ctx.lineTo(pad.l+w,y);ctx.stroke();ctx.fillStyle=mutCol;ctx.font='10px "Geist Mono"';ctx.textAlign='right';ctx.fillText(fv(v),pad.l-6,y+4);}
const lc=Math.min(data.length,8),sp=Math.max(1,Math.floor(data.length/lc));ctx.fillStyle=mutCol;ctx.font='10px "Geist Mono"';ctx.textAlign='center';for(let i=0;i<data.length;i+=sp)ctx.fillText(data[i].date.toLocaleDateString('fr-FR',{day:'2-digit',month:'2-digit'}),xS(i),pad.t+h+18);
const up=vs[vs.length-1]>=vs[0];const lineC=up?'#22c55e':'#ef4444';
const g=ctx.createLinearGradient(0,pad.t,0,pad.t+h);g.addColorStop(0,(up?'rgba(34,197,94,':'rgba(239,68,68,')+'0.15)');g.addColorStop(1,(up?'rgba(34,197,94,':'rgba(239,68,68,')+'0.02)');
ctx.beginPath();ctx.moveTo(xS(0),pad.t+h);data.forEach((d,i)=>ctx.lineTo(xS(i),yS(d.v)));ctx.lineTo(xS(data.length-1),pad.t+h);ctx.closePath();ctx.fillStyle=g;ctx.fill();
ctx.beginPath();data.forEach((d,i)=>{i===0?ctx.moveTo(xS(i),yS(d.v)):ctx.lineTo(xS(i),yS(d.v));});ctx.strokeStyle=lineC;ctx.lineWidth=2;ctx.lineJoin='round';ctx.stroke();
[0,data.length-1].forEach(i=>{const x=xS(i),y=yS(data[i].v);ctx.beginPath();ctx.arc(x,y,4,0,Math.PI*2);ctx.fillStyle=lineC;ctx.fill();ctx.strokeStyle=isDark()?'#151821':'#fff';ctx.lineWidth=2;ctx.stroke();ctx.fillStyle=tCol;ctx.font='bold 11px Inter';ctx.textAlign=i===0?'left':'right';ctx.fillText(fv(data[i].v),x+(i===0?8:-8),y-8);});
// Stats
const el=document.getElementById('evoStats');const last=data[data.length-1].v;
function ago(d){const cut=new Date();cut.setDate(cut.getDate()-d);let cl=null,md=Infinity;pHist.forEach(p=>{const dd=Math.abs(p.date-cut);if(dd<md){md=dd;cl=p;}});return cl?.v;}
let html='';[{l:'1j',d:1},{l:'7j',d:7},{l:'30j',d:30},{l:'3m',d:90},{l:'6m',d:180},{l:'1an',d:365},{l:'2ans',d:730}].forEach(p=>{const pv=ago(p.d);if(pv&&pv>0){const ch=((last-pv)/pv)*100;html+=`<div class="evo-stat"><div class="ev-label">${p.l}</div><div class="ev-val ${chClass(ch)}">${chText(ch)}</div></div>`;}});
html+=`<div class="evo-stat"><div class="ev-label">Plus haut</div><div class="ev-val">${fv(Math.max(...vs))}</div></div>`;
html+=`<div class="evo-stat"><div class="ev-label">Plus bas</div><div class="ev-val">${fv(Math.min(...vs))}</div></div>`;
el.innerHTML=html;}

// Status
function setS(t,live){document.getElementById('statusTxt').textContent=t;document.querySelector('.dot').classList.toggle('live',!!live);}
function updTime(){document.getElementById('lastUpd').textContent=new Date().toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'});}

// Loading
// Accès aux données : par le script Google avec la clé (données privées), sinon lecture publique (ancien mode)
const vaultKey=()=>{try{return localStorage.getItem('vault_key')||'';}catch(e){return '';}};
window.dataMode='';window.rawTabs={};window.tabBackups={};
function rowsToObjs(rows){if(!rows||rows.length<2)return[];const h=rows[0].map(x=>String(x).replace(/^\uFEFF/,'').trim());return rows.slice(1).filter(r=>r.some(v=>String(v).trim())).map(r=>{const o={};h.forEach((k,i)=>{o[k]=String(r[i]==null?'':r[i]).trim();});return o;});}
async function gasGet(action){const k=vaultKey();if(!k)return null;try{const r=await fetch(`${GAS}?action=${action}&key=${encodeURIComponent(k)}&_=${Date.now()}`,{cache:'no-store'});if(!r.ok)return{status:'error'};return await r.json();}catch(e){return{status:'error'};}}
async function gasPost(body){const k=vaultKey();try{const r=await fetch(GAS,{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify(Object.assign({key:k},body))});return await r.json();}catch(e){return{status:'error',message:'script injoignable'};}}
async function loadSheets(){setS('Données...');window.dataMode='';
const j=await gasGet('read');
if(j&&j.status==='ok'&&j.tabs){window.dataMode='key';window.serverManual=Array.isArray(j.manual)?j.manual:null;window.rawTabs=j.tabs;window.tabBackups=j.backups||{};sbTx=rowsToObjs(j.tabs.Neverless);rcTx=rowsToObjs(j.tabs.Revolut_Crypto).map(t=>(t.Date=frDate(t.Date),t));rrTx=rowsToObjs(j.tabs.Revolut_Robo);}
else{if(j&&j.status==='denied')window.dataMode='denied';
const sb=await getCSV(SHEET_URLS.sb,'SB');if(sb){sbTx=parseCSV(sb);window.dataMode=window.dataMode||'public';}const rc=await getCSV(SHEET_URLS.rc,'RC');if(rc)rcTx=parseCSV(rc).map(t=>(t.Date=frDate(t.Date),t));const rr=await getCSV(SHEET_URLS.rr,'RR');if(rr)rrTx=parseCSV(rr);
if(!sb&&!window.dataMode)window.dataMode='locked';}
if(window.PEA)PEA.charger(j&&j.status==='ok'?j:null);
try{window.applyManual&&applyManual();}catch(e){console.warn(e);}merge();popFilter();renderHist();try{renderKeyState();}catch(e){}return sbTx.length>0||rcTx.length>0||rrTx.length>0||!!(window.PEA&&PEA.operations().length);}
async function loadPrices(){setS('Prix...');const a=Object.entries(cryptoH).filter(([s,q])=>q>1e-7).map(([s])=>s);prices=await fetchPrices(a);window.pricesStale=null;try{const miss=a.filter(k=>!prices[k]&&CGM[k]);if(miss.length){let c=null;try{const r=await fetch('data/prices.json?t='+Date.now());if(r.ok){const j=await r.json();c={t:Date.parse(j.generated),p:j.prices};}}catch(e){}const l=JSON.parse(localStorage.getItem('vault_prices')||'null');if(l&&l.p&&(!c||l.t>c.t))c=l;if(c&&c.p){let n=0;for(const k of miss)if(c.p[k]){prices[k]=c.p[k];n++;}if(n)window.pricesStale=c.t;}}if(Object.keys(prices).length)localStorage.setItem('vault_prices',JSON.stringify({t:window.pricesStale||Date.now(),p:prices}));}catch(e){}if(!Object.keys(etfP).length){const lp=lastETFPrices();for(const tk of Object.keys(etfH))etfP[tk]={eur:lp[tk]||0,name:ETFN[tk]||tk};}dropDust(cryptoH);renderH();renderSum();setS('ETF...');await Promise.all([fetchETF(),window.PEA&&PEA.chargerCotes()]);renderH();renderSum();const ap=document.querySelector('.page.active');if(ap&&ap.id==='p-neverless')renderSource('nev');else if(ap&&ap.id==='p-revcrypto')renderSource('rc');else if(ap&&ap.id==='p-revrobo')renderSourceETF();else if(ap&&ap.id==='p-pea')PEA.rendre();setS('En direct',true);}
async function loadMkt(){setS('Marché...');mktData=await fetchMkt();renderMkt();setS('En direct',true);}
async function refreshAll(){const b=document.querySelector('.topbar-refresh');b.classList.add('spin');await loadSheets();await loadPrices();if(mktData.length)await loadMkt();setS('En direct',true);updTime();b.classList.remove('spin');}

async function init(){restorePrefs();setS('Initialisation...');await Promise.all([fetchFG(),fetchEurUsd()]);
const ok=await loadSheets();if(!ok){setS('Données verrouillées');try{window.renderHome&&window.renderHome();}catch(e){}}if(ok){await loadPrices();const it=allItems();const tot=it.reduce((s,i)=>s+i.usd,0);const held=Object.entries(cryptoH).filter(([k,q])=>q>1e-7&&CGM[k]).map(([k])=>k);const complete=held.every(k=>prices[k]&&prices[k].p>0)&&!window.pricesStale&&Object.keys(etfH).every(k=>(etfP[k]||{}).eur>0);if(tot>0&&complete)logVal(tot,it.filter(i=>i.usd>=10).length);
pHist=await fetchHist();if(pHist.length)document.getElementById('evoStatus').textContent=`${pHist.length} points · Depuis ${pHist[0].date.toLocaleDateString('fr-FR')}`;}
setS('En direct',true);updTime();}

// ============================================================
// PHASE 1-3: Performance, Risk, Strategy, Fiscal
// ============================================================

// Sector classification
const SECTORS={
Layer1:'BTC,ETH,SOL,SUI,ADA,AVAX,DOT,ATOM,TON,HBAR,ALGO,SEI,MNT,CORE,CKB,CFX,S,PI'.split(','),
DeFi:'UNI,AAVE,COMP,PENDLE,CAKE,JUP,AERO,ENA,VIRTUAL'.split(','),
Meme:'DOGE,PEPE,BONK,FLOKI,MEW,MOODENG,BABYDOGE,POPCAT,ELON,CAT,TURBO,MOG,DEGEN,GOAT,SATS'.split(','),
Infra:'LINK,RENDER,AR,AIOZ,FET,TAO,PYTH,ANKR,API3,NMR,WLD'.split(','),
Stable:'USDT,USDC,EURC'.split(','),
ETF_World:'LYP5,WELK,EBUY,XDWI,XDWT,79U0,IS3Q,EXI2,LGQK'.split(','),
ETF_EM:'2B72,AMEL,LYMS,LEMA,AMEM'.split(','),
ETF_Regional:'PRAJ,UBUD,LYP6,EXW1,DBXJ'.split(','),
ETF_Bond:'IS3K'.split(','),
};
function getSector(sym){for(const[sec,list]of Object.entries(SECTORS))if(list.includes(sym))return sec;return'Autre';}

// PRU & P&L calculation from transactions
const STABLE=new Set(['USDC','USDT','EURC','DAI','FDUSD','USDE','PYUSD']);
function computePRU(){
const pruData={}; // {sym: {totalCost, totalQty, sells:[], fees, passive}}
const allTx=[];
// SwissBorg transactions
sbTx.forEach(tx=>{
const d=tx.Date?new Date(tx.Date):null;
const ra=pn(tx['Amount received']),rs=(tx['Asset received']||'').trim();
const sa=pn(tx['Amount sent']),ss=(tx['Asset sent']||'').trim();
const fa=pn(tx['Fee']),fs=(tx['Asset of the fee']||'').trim();
const priceR=pn(tx['USD price of asset received']),priceS=pn(tx['USD price of asset sent']);
if(tx.Type==='Trade'&&ra&&rs&&!['EUR','USD'].includes(rs)){
if(!pruData[rs])pruData[rs]={totalCost:0,totalQty:0,sells:[],fees:0,passive:0};
pruData[rs].totalCost+=ra*priceR;pruData[rs].totalQty+=ra;}
if(tx.Type==='Trade'&&sa&&ss&&!['EUR','USD'].includes(ss)){
if(!pruData[ss])pruData[ss]={totalCost:0,totalQty:0,sells:[],fees:0,passive:0};
const pru=pruData[ss].totalQty>0?pruData[ss].totalCost/pruData[ss].totalQty:0;
// gain réalisé seulement sur la part dont on connaît le coût d'achat ; les stablecoins sont de la trésorerie
const m=STABLE.has(ss)?0:Math.min(sa,Math.max(0,pruData[ss].totalQty));
pruData[ss].sells.push({date:d,qty:sa,sellPrice:priceS,pru,pnl:m>0?(priceS-pru)*m:0,src:'SB',excl:STABLE.has(ss)?0:(sa-m)*priceS});
pruData[ss].totalQty=Math.max(0,pruData[ss].totalQty-sa);pruData[ss].totalCost=pru*pruData[ss].totalQty;}
if(fa&&fs&&!['EUR','USD'].includes(fs)){if(!pruData[fs])pruData[fs]={totalCost:0,totalQty:0,sells:[],fees:0,passive:0};pruData[fs].fees+=fa*(pn(tx['USD price of fee asset'])||0);}
if(tx.Type==='Deposit'&&tx.Description&&(tx.Description.includes('interest')||tx.Description.includes('reward')||tx.Description.includes('staking'))&&ra&&rs&&!['EUR','USD'].includes(rs)){
if(!pruData[rs])pruData[rs]={totalCost:0,totalQty:0,sells:[],fees:0,passive:0};
pruData[rs].passive+=ra*priceR;}
});
// Revolut Crypto
rcTx.forEach(tx=>{
const sym=(tx.Symbol||'').trim(),tp=(tx.Type||'').trim(),q=pn(tx.Quantity);
const val=pn((tx.Value||'').replace(/[^0-9.,]/g,''))*eurUsd; // EUR to USD
const fee=pn((tx.Fees||'').replace(/[^0-9.,]/g,''))*eurUsd;
if(!sym||!q)return;
if(!pruData[sym])pruData[sym]={totalCost:0,totalQty:0,sells:[],fees:0,passive:0};
// Normalize type
const tpClean=tp.replace(/\u00a0/g,' ');
if(tpClean==='Achat'){pruData[sym].totalCost+=val;pruData[sym].totalQty+=q;}
else if(tpClean==='Vente'){const pru=pruData[sym].totalQty>0?pruData[sym].totalCost/pruData[sym].totalQty:0;const m=STABLE.has(sym)?0:Math.min(q,Math.max(0,pruData[sym].totalQty));pruData[sym].sells.push({date:null,qty:q,sellPrice:val/q,pru,pnl:m>0?(val/q-pru)*m:0,src:'RC',excl:STABLE.has(sym)?0:(q-m)*val/q});pruData[sym].totalQty=Math.max(0,pruData[sym].totalQty-q);pruData[sym].totalCost=pru*pruData[sym].totalQty;}
if(fee)pruData[sym].fees+=fee;
if(tpClean.includes('compense')||tpClean.includes('Apprendre')){pruData[sym].passive+=val;pruData[sym].totalQty+=q;}
});
return pruData;
}

// Render Performance page
function renderPerf(){
const pru=computePRU();
let totalUnreal=0,totalReal=0,totalPassive=0,totalFees=0;
const rows=[];
for(const[sym,d]of Object.entries(pru)){
const qty=cryptoH[sym]||0;if(qty<=0.001)continue;
const curPrice=prices[sym]?.p||0;
const avgCost=d.totalQty>0?d.totalCost/d.totalQty:0;
const costBasis=avgCost*qty;const curVal=curPrice*qty;
const unrealPnl=curVal-costBasis;const unrealPct=costBasis>0?((curVal/costBasis)-1)*100:0;
totalUnreal+=unrealPnl;
rows.push({sym,avgCost,curPrice,qty,costBasis,curVal,unrealPnl,unrealPct,name:prices[sym]?.name||sym});
}
for(const d of Object.values(pru)){totalReal+=d.sells.reduce((s,x)=>s+x.pnl,0);totalPassive+=d.passive;totalFees+=d.fees;}
document.getElementById('perfUnreal').innerHTML=`<span class="${chClass(totalUnreal)}">${fv(totalUnreal)}</span>`;
let exN=0,exV=0;for(const d of Object.values(pru))d.sells.forEach(x=>{if(x.excl>0.5){exN++;exV+=x.excl;}});
document.getElementById('perfReal').innerHTML=`<span class="${chClass(totalReal)}">${fv(totalReal)}</span>${exN?`<span class="kpi-sub" style="display:block;font-size:0.72rem;font-weight:400;color:var(--orange)">Résultat partiel : ${exN} vente${exN>1?'s':''} (${fv(exV)}) sans coût d'achat connu, exclue${exN>1?'s':''}</span>`:''}`;
document.getElementById('perfPassive').textContent=fv(totalPassive);
document.getElementById('perfFees').textContent=fv(totalFees);
rows.sort((a,b)=>b.curVal-a.curVal);
document.getElementById('perfBody').innerHTML=rows.filter(r=>r.curVal>=5).map(r=>`<tr>
<td><div class="asset-cell"><div class="asset-img">${r.sym.slice(0,2)}</div><div class="asset-info"><div class="name">${r.name}</div><div class="sym">${r.sym}</div></div></div></td>
<td class="mono">${fv(r.avgCost)}</td><td class="mono">${fv(r.curPrice)}</td><td class="mono">${fq(r.qty)}</td>
<td class="mono">${fv(r.costBasis)}</td><td class="mono">${fv(r.curVal)}</td>
<td class="mono ${chClass(r.unrealPnl)}">${fv(r.unrealPnl)}</td>
<td class="mono ${chClass(r.unrealPct)}">${chText(r.unrealPct)}</td>
</tr>`).join('');
// Benchmark
renderBench();
}

async function renderBench(){
const items=allItems();const totUSD=items.reduce((s,i)=>s+i.usd,0);
// Fetch BTC and S&P500 30d performance
let btc30=0,sp30=0;
try{const r=await fetch(`${CG}/coins/markets?vs_currency=usd&ids=bitcoin&sparkline=false&price_change_percentage=30d`);
if(r.ok){const d=await r.json();btc30=d[0]?.price_change_percentage_30d_in_currency||0;}}catch(e){}
// Our portfolio 30d change (from evolution data)
let port30=0;
if(pHist.length>=2){const cut=new Date();cut.setDate(cut.getDate()-30);const past=pHist.filter(p=>p.date>=cut);if(past.length){port30=((totUSD-past[0].v)/past[0].v)*100;}}
document.getElementById('benchGrid').innerHTML=`
<div class="bench-card"><div class="bench-name">Votre portefeuille (30j)</div><div class="bench-val ${chClass(port30)}">${chText(port30)}</div></div>
<div class="bench-card"><div class="bench-name">Bitcoin (30j)</div><div class="bench-val ${chClass(btc30)}">${chText(btc30)}</div></div>
<div class="bench-card"><div class="bench-name">Écart vs BTC</div><div class="bench-val ${chClass(port30-btc30)}">${chText(port30-btc30)}</div></div>
`;
}

// Risk analysis
function renderRisk(){
const items=allItems().filter(i=>i.usd>=10);
const tot=items.reduce((s,i)=>s+i.usd,0);
if(!tot)return;
// Concentration
items.sort((a,b)=>b.usd-a.usd);
const topPct=items[0]?(items[0].usd/tot*100):0;
const over20=items.filter(i=>i.usd/tot>0.2).length;
// Sectors
const sectorMap={};
items.forEach(i=>{const sec=i.pea?(i.socle?(i.sym==='PAEEM'?'ETF_EM':'ETF_World'):i.action?'Actions_PEA':'Espèces'):getSector(i.sym);sectorMap[sec]=(sectorMap[sec]||0)+i.usd;});
const nbSectors=Object.keys(sectorMap).filter(s=>sectorMap[s]/tot>0.02).length;
// Risk score (0-100, lower=safer)
let score=0;
if(topPct>50)score+=30;else if(topPct>30)score+=20;else if(topPct>20)score+=10;
if(over20>2)score+=15;
const memeRatio=(sectorMap.Meme||0)/tot;if(memeRatio>0.3)score+=25;else if(memeRatio>0.1)score+=10;
const cryptoRatio=items.filter(i=>i.type==='crypto').reduce((s,i)=>s+i.usd,0)/tot;
if(cryptoRatio>0.8)score+=15;else if(cryptoRatio>0.5)score+=5;
if(nbSectors<3)score+=10;
score=Math.min(100,score);
const riskLabel=score>70?'Élevé':score>40?'Modéré':'Faible';
const riskColor=score>70?'var(--red)':score>40?'var(--orange)':'var(--green)';
document.getElementById('riskScore').innerHTML=`<span style="color:${riskColor}">${score}/100 ${riskLabel}</span>`;
document.getElementById('riskTop').textContent=`${items[0]?.sym||'--'} (${topPct.toFixed(1)}%)`;
document.getElementById('riskConc').textContent=over20;
document.getElementById('riskSectors').textContent=nbSectors;
// Sector donut
const cv=document.getElementById('sectorChart');cv.width=460;cv.height=340;const ctx=cv.getContext('2d');ctx.clearRect(0,0,cv.width,cv.height);
const cols=['#4f6ef7','#22c55e','#f59e0b','#ef4444','#8b5cf6','#06b6d4','#ec4899','#f97316','#14b8a6','#6366f1'];
const cx=cv.width/2,cy=cv.height/2,R=120,iR=R*0.45;
const secs=Object.entries(sectorMap).sort((a,b)=>b[1]-a[1]);
let sa=-Math.PI/2;
secs.forEach(([sec,val],j)=>{const sl=(val/tot)*Math.PI*2;ctx.beginPath();ctx.arc(cx,cy,R,sa,sa+sl);ctx.arc(cx,cy,iR,sa+sl,sa,true);ctx.closePath();ctx.fillStyle=cols[j%cols.length];ctx.fill();
const p=val/tot;if(p>=0.05){const mid=sa+sl/2,lr=(R+iR)/2;ctx.save();ctx.fillStyle='#fff';ctx.font='bold 10px Inter';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(sec.replace('ETF_',''),cx+Math.cos(mid)*lr,cy+Math.sin(mid)*lr-4);ctx.font='9px "Geist Mono"';ctx.fillText((p*100).toFixed(0)+'%',cx+Math.cos(mid)*lr,cy+Math.sin(mid)*lr+9);ctx.restore();}sa+=sl;});
document.getElementById('sectorLeg').innerHTML=secs.map(([sec,val],j)=>`<span><i style="background:${cols[j%cols.length]}"></i>${sec.replace('ETF_','')} ${fv(val)} (${(val/tot*100).toFixed(1)}%)</span>`).join('');
// Concentration bar chart
const cv2=document.getElementById('concChart');const c2=cv2.getContext('2d');c2.clearRect(0,0,cv2.width,cv2.height);
const top10=items.slice(0,10);const p=40,w=cv2.width-p*2,h=cv2.height-p*2;
const bw=w/top10.length*0.8,gp=w/top10.length*0.2;
const gridC=isDark()?'#252a3a':'#e0e3ec';c2.strokeStyle=gridC;c2.lineWidth=0.5;
// 20% threshold line
const y20=p+h-(20/100)*h;c2.setLineDash([4,4]);c2.strokeStyle='var(--red)';c2.beginPath();c2.moveTo(p,y20);c2.lineTo(cv2.width-p,y20);c2.stroke();c2.setLineDash([]);
c2.fillStyle=isDark()?'#f87171':'#ef4444';c2.font='10px "Geist Mono"';c2.textAlign='right';c2.fillText('20% seuil',cv2.width-p,y20-4);
const lblC=isDark()?'#5f6580':'#9298b0';
top10.forEach((item,i)=>{const pct=item.usd/tot*100;const x=p+i*(bw+gp)+gp/2;const bh=(pct/100)*h;const y=p+h-bh;
c2.fillStyle=pct>20?'#ef4444':'#4f6ef7';c2.beginPath();c2.roundRect(x,y,bw,bh,[3,3,0,0]);c2.fill();
c2.fillStyle=lblC;c2.font='8px "Geist Mono"';c2.textAlign='center';
c2.fillText(item.sym.slice(0,5),x+bw/2,p+h+12);
c2.fillText(pct.toFixed(1)+'%',x+bw/2,y-4);});
}

// Strategy
function saveStrat(){localStorage.setItem('vault_strat',JSON.stringify({target:document.getElementById('objTarget').value,years:document.getElementById('objYears').value,monthly:document.getElementById('objMonthly').value}));renderObj();}
function loadStrat(){try{const s=JSON.parse(localStorage.getItem('vault_strat')||'{}');if(s.target)document.getElementById('objTarget').value=s.target;if(s.years)document.getElementById('objYears').value=s.years;if(s.monthly)document.getElementById('objMonthly').value=s.monthly;}catch(e){}}
function renderObj(){
const target=parseFloat(document.getElementById('objTarget').value)||0;
const years=parseFloat(document.getElementById('objYears').value)||5;
const monthly=parseFloat(document.getElementById('objMonthly').value)||0;
const el=document.getElementById('objResult');
if(!target){el.innerHTML='Renseignez un objectif.';return;}
const tot=allItems().reduce((s,i)=>s+i.usd,0);
const gap=target-tot;
if(gap<=0){el.innerHTML=`<span class="green">Objectif atteint ! Vous êtes à ${fv(tot)} pour un objectif de ${fv(target)}.</span>`;return;}
const monthsLeft=years*12;
const neededMonthly=monthly>0?null:gap/monthsLeft;
const projectedWithMonthly=tot+monthly*monthsLeft;
const growthNeeded=Math.pow(target/tot,1/years)-1;
el.innerHTML=`Valeur actuelle : <strong>${fv(tot)}</strong> → Objectif : <strong>${fv(target)}</strong> en ${years} ans<br>
Écart : <strong>${fv(gap)}</strong><br>
${monthly>0?`Avec ${fv(monthly*eurUsd)}/mois sans rendement : <strong>${fv(projectedWithMonthly)}</strong> (${projectedWithMonthly>=target?'<span class="green">suffisant</span>':'<span class="red">insuffisant</span>'})`:''}
${!monthly?`Apport mensuel nécessaire (sans rendement) : <strong>${fv(neededMonthly)}</strong>/mois`:''}
<br>Croissance annuelle requise (sans apport) : <strong>${(growthNeeded*100).toFixed(1)}%</strong>`;
}
function updateAlloc(){
const c=parseInt(document.getElementById('allocCrypto').value);
document.getElementById('allocCryptoVal').textContent=c+'%';
document.getElementById('allocETFVal').textContent=(100-c)+'%';
document.getElementById('allocETF').value=100-c;
const items=allItems();const tot=items.reduce((s,i)=>s+i.usd,0);
const cryptoAct=items.filter(i=>i.type==='crypto').reduce((s,i)=>s+i.usd,0);
const etfAct=items.filter(i=>i.type==='etf').reduce((s,i)=>s+i.usd,0);
const cryptoPct=tot>0?(cryptoAct/tot*100):0;
const etfPct=tot>0?(etfAct/tot*100):0;
const el=document.getElementById('allocResult');
const cryptoDiff=c-cryptoPct;const etfDiff=(100-c)-etfPct;
el.innerHTML=`<strong>Actuel :</strong> Crypto ${cryptoPct.toFixed(1)}% / ETF ${etfPct.toFixed(1)}%<br>
<strong>Cible :</strong> Crypto ${c}% / ETF ${100-c}%<br><br>
${Math.abs(cryptoDiff)>5?`<span class="${chClass(cryptoDiff)}">${cryptoDiff>0?'Renforcer':'Réduire'} crypto de ${fv(Math.abs(cryptoDiff/100*tot))}</span><br>`:'Crypto bien équilibré.<br>'}
${Math.abs(etfDiff)>5?`<span class="${chClass(etfDiff)}">${etfDiff>0?'Renforcer':'Réduire'} ETF de ${fv(Math.abs(etfDiff/100*tot))}</span>`:'ETF bien équilibré.'}`;
}

// Price Alerts
function loadAlerts(){try{return JSON.parse(localStorage.getItem('vault_alerts')||'[]');}catch(e){return[];}}
function saveAlerts(a){localStorage.setItem('vault_alerts',JSON.stringify(a));}
function renderAlerts(){
const alerts=loadAlerts();
// Populate select
const sel=document.getElementById('alertAsset');
const existing=new Set([...sel.options].map(o=>o.value));
Object.keys(cryptoH).filter(s=>cryptoH[s]>1e-7&&!existing.has(s)).sort().forEach(s=>{const o=document.createElement('option');o.value=s;o.textContent=s;sel.appendChild(o);});
// List
document.getElementById('alertList').innerHTML=alerts.map((a,i)=>`<div class="alert-row"><span>${a.sym}: ${a.below?'< $'+a.below:''}${a.below&&a.above?' / ':''}${a.above?'> $'+a.above:''}</span><span class="alert-del" onclick="delAlert(${i})">✕</span></div>`).join('');
// Check alerts on current prices
const triggered=[];
alerts.forEach(a=>{const p=prices[a.sym]?.p;if(!p)return;if(a.below&&p<a.below)triggered.push({sym:a.sym,msg:`${a.sym} est à $${p.toFixed(4)} (sous le seuil de $${a.below})`,type:'below'});if(a.above&&p>a.above)triggered.push({sym:a.sym,msg:`${a.sym} est à $${p.toFixed(4)} (au-dessus de $${a.above})`,type:'above'});});
const banner=document.getElementById('alertsBanner');
if(triggered.length){banner.style.display='block';banner.innerHTML=triggered.map(t=>`<div class="alert-item"><span class="alert-icon">⚠️</span>${t.msg}</div>`).join('');}else{banner.style.display='none';}
}
function addAlert(){const sym=document.getElementById('alertAsset').value;const below=parseFloat(document.getElementById('alertBelow').value)||0;const above=parseFloat(document.getElementById('alertAbove').value)||0;if(!sym||((!below)&&(!above)))return;const alerts=loadAlerts();alerts.push({sym,below:below||null,above:above||null});saveAlerts(alerts);document.getElementById('alertBelow').value='';document.getElementById('alertAbove').value='';renderAlerts();}
function delAlert(i){const a=loadAlerts();a.splice(i,1);saveAlerts(a);renderAlerts();}

// Fiscal
function renderFiscal(){
const pru=computePRU();
let totalGains=0;const rows=[];
for(const[sym,d]of Object.entries(pru)){
d.sells.forEach(s=>{totalGains+=s.pnl;rows.push({...s,sym});});}
rows.sort((a,b)=>(b.date||0)-(a.date||0));
const taxDue=Math.max(0,totalGains*0.3);
const items=allItems().filter(i=>i.usd>=10);
const totalUnreal=items.reduce((s,i)=>{const d=pru[i.sym];if(!d||!d.totalQty)return s;return s+(i.usd-(d.totalCost/d.totalQty)*i.qty);},0);
document.getElementById('taxGains').innerHTML=`<span class="${chClass(totalGains)}">${fv(totalGains)}</span>`;
document.getElementById('taxDue').textContent=fv(taxDue);
document.getElementById('taxUnreal').innerHTML=`<span class="${chClass(totalUnreal)}">${fv(totalUnreal)}</span>`;
document.getElementById('taxCount').textContent=rows.length;
document.getElementById('taxBody').innerHTML=rows.slice(0,100).map(r=>{
const ds=r.date?r.date.toLocaleDateString('fr-FR'):'--';
return`<tr><td>${ds}</td><td>${r.sym}</td><td class="mono">${fq(r.qty)}</td><td class="mono">${fv(r.sellPrice)}</td><td class="mono">${fv(r.pru)}</td><td class="mono ${chClass(r.pnl)}">${fv(r.pnl)}</td><td>${r.src}</td></tr>`;}).join('');
}

// Enhanced Holdings with PRU column
const origRenderH=renderH;
renderH=function(){
const tb=document.getElementById('holdBody');const pruData=computePRU();
let it=allItems().filter(i=>i.usd>=10);
it.forEach(i=>{const d=pruData[i.sym];i.pru=d&&d.totalQty>0?d.totalCost/d.totalQty:0;i.pnlPct=i.pru>0?((prices[i.sym]?.p||0)/i.pru-1)*100:0;});
const ep=etfPRU();it.forEach(i=>{if(i.type!=='etf')return;const c=i.pea?i.pruEUR:ep[i.sym];i.pru=c?c*eurUsd:0;i.pnlPct=c?((i.priceEUR||0)/c-1)*100:0;});
it.sort((a,b)=>{let va,vb;switch(sort.col){case'name':return sort.dir==='asc'?a.sym.localeCompare(b.sym):b.sym.localeCompare(a.sym);case'pru':va=a.pru;vb=b.pru;break;case'pnl':va=a.pnlPct;vb=b.pnlPct;break;case'qty':va=a.qty;vb=b.qty;break;case'price':va=a.type==='etf'?(a.priceEUR||0)*eurUsd:(prices[a.sym]?.p||0);vb=b.type==='etf'?(b.priceEUR||0)*eurUsd:(prices[b.sym]?.p||0);break;case'value':va=a.usd;vb=b.usd;break;case'ch24':va=a.ch24;vb=b.ch24;break;case'ch7d':va=a.ch7d;vb=b.ch7d;break;default:va=a.usd;vb=b.usd;}return sort.dir==='asc'?(va||0)-(vb||0):(vb||0)-(va||0);});
const tot=it.reduce((s,i)=>s+i.usd,0);
if(!it.length){tb.innerHTML='<tr><td colspan="10" class="muted center">Aucune position ≥ 10$</td></tr>';return;}
const sc={SwissBorg:'#22c55e',Revolut:'#3b82f6',Multi:'#8b5cf6',Robo:'#f97316',PEA:'#8f74ff'};
tb.innerHTML=it.map(i=>{const al=tot>0?(i.usd/tot*100):0;const e=i.type==='etf';const pr=e?fv((i.priceEUR||0)*eurUsd):fv(prices[i.sym]?.p||0);
const fc=(v,isE)=>isE?'<td class="muted">—</td>':`<td class="${chClass(v)}">${chText(v)}</td>`;
const c=sc[i.src]||'#888';
return`<tr>
<td><div class="asset-cell"><div class="asset-img">${i.img?`<img src="${i.img}" onerror="this.parentElement.textContent='${i.sym.slice(0,2)}'">`:i.sym.slice(0,2)}</div><div class="asset-info"><div class="name">${e?i.sym:i.name}<span class="src-tag" style="background:${c}20;color:${c}">${i.src}</span></div><div class="sym">${e?i.name.substring(0,28):i.sym}</div></div></div></td>
<td class="mono">${fq(i.qty)}</td><td class="mono">${pr}</td><td class="mono" style="font-weight:600">${fv(i.usd)}</td>
<td class="mono">${i.pru>0?fv(i.pru):'—'}</td>
<td class="${i.pru>0?chClass(i.pnlPct):'muted'}">${i.pru>0?chText(i.pnlPct):'—'}</td>
${fc(i.ch24,e&&!i.live)}${fc(i.ch7d,e&&!i.live)}
<td class="spark-cell">${sparkSVG(i.spark)}</td>
<td><div class="alloc-wrap"><div class="alloc-bar"><div class="alloc-fill" style="width:${Math.min(al,100)}%"></div></div><span class="alloc-pct">${al.toFixed(1).replace('.',',')}\u00a0%</span></div></td>
</tr>`;}).join('');
};

// Override go() to render new pages
const origGo=go;
go=function(p){origGo(p);if(p==='performance')renderPerf();if(p==='risk')renderRisk();if(p==='strategy'){loadStrat();renderObj();updateAlloc();renderAlerts();}if(p==='fiscal')renderFiscal();if(p==='neverless')renderSource('nev');if(p==='revcrypto')renderSource('rc');if(p==='revrobo')renderSourceETF();};

// Source-specific views
function renderSource(src){
const sbH=compSB(sbTx);const rcH=compRC(rcTx);
const holdings=src==='nev'?sbH:rcH;
const bodyId=src==='nev'?'nevBody':'rcBody';
const totalId=src==='nev'?'nevTotal':'rcTotal';
let items=[];
for(const[sym,qty]of Object.entries(holdings)){
if(qty<=0.0001)continue;
const p=prices[sym]||{};const valUSD=qty*(p.p||0);
items.push({sym,qty,priceUSD:p.p||0,valUSD,ch24:p.ch24||0,ch7d:p.ch7d||0,name:p.name||sym,img:p.img||''});
}
items.sort((a,b)=>b.valUSD-a.valUSD);
const tot=items.reduce((s,i)=>s+i.valUSD,0);
document.getElementById(totalId).innerHTML=`<span style="font-size:1.3rem;font-weight:700">${fv(tot)}</span>`;
const tb=document.getElementById(bodyId);
if(!items.length){tb.innerHTML='<tr><td colspan="7" class="muted center">Aucune position</td></tr>';return;}
tb.innerHTML=items.filter(i=>i.valUSD>=0.5).map(i=>{
const al=tot>0?(i.valUSD/tot*100):0;
return`<tr>
<td><div class="asset-cell"><div class="asset-img">${i.img?`<img src="${i.img}" onerror="this.parentElement.textContent='${i.sym.slice(0,2)}'">`:i.sym.slice(0,2)}</div><div class="asset-info"><div class="name">${i.name}</div><div class="sym">${i.sym}</div></div></div></td>
<td class="mono">${fq(i.qty)}</td><td class="mono">${fv(i.priceUSD)}</td><td class="mono" style="font-weight:600">${fv(i.valUSD)}</td>
<td class="${chClass(i.ch24)}">${chText(i.ch24)}</td><td class="${chClass(i.ch7d)}">${chText(i.ch7d)}</td>
<td><div class="alloc-wrap"><div class="alloc-bar"><div class="alloc-fill" style="width:${Math.min(al,100)}%"></div></div><span class="alloc-pct">${al.toFixed(1).replace('.',',')}\u00a0%</span></div></td>
</tr>`;}).join('');
}

function renderSourceETF(){
const holdings=compRR(rrTx),ep=etfPRU();let items=[];
for(const[tk,qty]of Object.entries(holdings)){if(qty<=0.0001)continue;const e=etfP[tk]||{};const priceEUR=e.eur||0;
items.push({sym:tk,qty,priceEUR,valEUR:qty*priceEUR,name:e.name||ETFN[tk]||tk,pru:ep[tk]||0,e});}
items.sort((a,b)=>b.valEUR-a.valEUR);
const inv=items.reduce((s,i)=>s+i.valEUR,0),cost=items.reduce((s,i)=>s+i.pru*i.qty,0);const cash=roboCash();if(cash>0)items.push({sym:'Espèces',qty:cash,priceEUR:1,valEUR:cash,name:'Non investies',pru:0,e:{}});
const tot=inv+cash;
const eur=v=>v.toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2})+'\u00a0€';
const g=cost>0?(inv/cost-1)*100:0;
document.getElementById('rrTotal').innerHTML=`<span style="font-size:1.3rem;font-weight:700">${eur(tot)}</span>${cost>0?` <span class="${chClass(g)}" style="font-size:0.85rem">${chText(g)} sur les ETF depuis l'achat</span>`:''}`;
const ch=v=>v==null?'<td class="muted">—</td>':`<td class="${chClass(v)}">${chText(v)}</td>`;
const tb=document.getElementById('rrBody');
if(!items.length){tb.innerHTML='<tr><td colspan="11" class="muted center">Aucune position</td></tr>';return;}
tb.innerHTML=items.map(i=>{const al=tot>0?(i.valEUR/tot*100):0;const pnl=i.pru>0?(i.priceEUR/i.pru-1)*100:null;const L=i.e.live;
return`<tr>
<td><div class="asset-cell"><div class="asset-img">${i.sym.slice(0,2)}</div><div class="asset-info"><div class="name">${i.sym}</div><div class="sym">${String(i.name).substring(0,44)}</div></div></div></td>
<td class="mono">${fq(i.qty)}</td><td class="mono">${eur(i.priceEUR)}</td><td class="mono" style="font-weight:600">${eur(i.valEUR)}</td>
<td class="mono">${i.pru>0?eur(i.pru):'—'}</td>${ch(pnl)}${ch(L?i.e.ch24:null)}${ch(L?i.e.ch7d:null)}${ch(L?i.e.ch30d:null)}
<td class="spark-cell">${sparkSVG(i.e.spark||[])}</td>
<td><div class="alloc-wrap"><div class="alloc-bar"><div class="alloc-fill" style="width:${Math.min(al,100)}%"></div></div><span class="alloc-pct">${al.toFixed(1).replace('.',',')}\u00a0%</span></div></td>
</tr>`;}).join('');
const d=items.map(i=>i.e.date).filter(Boolean).sort().pop();const n=document.getElementById('rrNote');if(n)n.textContent=d?`Cours de clôture du ${new Date(d+'T12:00:00Z').toLocaleDateString('fr-FR',{day:'numeric',month:'long'})}, mis à jour chaque matin. Courbe : 60 dernières séances.`:'Cours du jour indisponibles : dernier prix payé affiché.';
}
