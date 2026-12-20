// 全界アリーナAT — app shell: save data, screens, gacha, growth, missions, reset
(() => {
'use strict';
const CH = window.CHARS, enemies = window.ENEMIES;
const { STAGES, DIFF, EL, css, byId } = ZA.data;
const AU = ZA.audio, rewards = ZA.rewards;
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const stars = (n, max = 3) => '★'.repeat(n) + '☆'.repeat(Math.max(0, max - n));
const rs = r => '★'.repeat(r);
const LV_MAX = 50, START_GEMS = 3000, LOGIN_GEMS = 300;
const KEY = 'zenkai_arena_at_v1';

/* ============ SAVE ============ */
const fresh = () => ({ v:3, gems:START_GEMS, owned:{[rewards.starter]:rewards.newAlly()}, leader:rewards.starter, sortie:rewards.starter,
  rewards:rewards.restore(),
  cleared:{}, stars:{}, claimed:[], items:{ book:0, training:0 }, acc:[], accSeq:1, rank:{ lv:1, exp:0 }, chests:[], title:'', tower:{ best:0 }, raid:{ week:-1, best:0, got:[] }, daily:null, lastLogin:'', loginDays:0, set:{ bgm:.55, sfx:.75 },
  stats:{ wins:0, battles:0, kills:0, bosses:0, sp:0, pulls:0, endlessBest:0, maxHit:0, gemsSpent:0, towerRuns:0, raidRuns:0, expWins:0, raidBest:0, dailyDone:0, muts:0, breaks:0, treasures:0 } });
let S;
function normalize(x){ x = Object.assign(fresh(), x || {}); x.stats = Object.assign(fresh().stats, x.stats || {});
  x.owned = Object.fromEntries(CH.filter(c => x.owned?.[c.id]).map(c => [c.id, x.owned[c.id]]));
  if (!Object.keys(x.owned).length) x.owned = fresh().owned;
  x.v = 3;
  x.rewards = rewards.restore(x.rewards);
  x.items = Object.assign({ book:0, training:0 }, x.items || {}); x.acc = Array.isArray(x.acc) ? x.acc : []; x.rank = Object.assign({ lv:1, exp:0 }, x.rank || {}); x.chests = x.chests || [];
  x.accSeq = Math.max(x.accSeq || 1, ...x.acc.map(a => a.id + 1)); for (const id in x.owned) { const o = x.owned[id]; o.sk = o.sk || 1; o.eq = Array.isArray(o.eq) ? o.eq : [null, null]; }
  if (!x.owned[x.leader]) x.leader = Object.keys(x.owned)[0]; if (!x.owned[x.sortie]) x.sortie = x.leader; return x; }
function load(){
  let raw = null; try { raw = localStorage.getItem(KEY); } catch(e) {}
  if (!raw) { S = fresh(); return; }
  try { S = normalize(JSON.parse(raw)); }
  catch(e) { try { localStorage.setItem(KEY + '_broken_' + Date.now(), raw); } catch(_) {} S = fresh(); } // never silently drop an unreadable save
}
function save(){
  S.savedAt = Date.now();
  try { localStorage.setItem(KEY, JSON.stringify(S)); }
  catch(e) { toast('保存できません。設定から引き継ぎコードを控えてください'); }
}
load();
AU.setVol(S.set.bgm, S.set.sfx);
const GFX = { auto:'自動', high:'高', mid:'中', low:'低' };
const gfxLevel = v => v && v !== 'auto' ? v : (matchMedia('(pointer:coarse)').matches || innerWidth < 820 ? 'mid' : 'high');
ZA.Battle.setQuality(gfxLevel(S.set.gfx));
const systemMotion=matchMedia('(prefers-reduced-motion: reduce)');
function applyComfort(){
  const reduced=S.set.motion ?? systemMotion.matches;
  document.body.classList.toggle('quiet',reduced);
  document.body.classList.toggle('left-hand',!!S.set.left);
  ZA.Battle.setReducedMotion(reduced);
}
applyComfort();
systemMotion.addEventListener?.('change', applyComfort);
for(let i=0;i<34;i++){
  const star=document.createElement('i');
  star.style.cssText=`left:${(i*37)%100}%;top:${(i*23)%105}%;--s:${5+i%11}px;--time:${4+i%5}s;--delay:-${i*1.27}s`;
  $('.sky').append(star);
}

/* ============ GROWTH ============ */
const needExp = lv => Math.round(24 * Math.pow(lv, 1.45) + 30);
function statsOf(c, o = S.owned[c.id] || { lv:1, dupe:0 }){
  const k = (.55 + .45 * (o.lv - 1) / (LV_MAX - 1)) * (1 + .04 * o.dupe), m = key => 1 + accSum(o, key) + bondSum(key);
  return { hp:Math.round(c.hp * k * m('hp')), atk:Math.round(c.atk * k * m('atk')), def:Math.round(c.def * k * m('def')) };
}
/* ---- skill level (スキルの書) ---- */
const SK_MAX = 5, SK_COST = [0, 3, 6, 10, 16]; // books needed to go from lv i to i+1
const skOf = o => (o && o.sk) || 1;
const skTxt = lv => `スキル威力+${(lv - 1) * 10}% ・ CT-${(lv - 1) * 3}%`;

/* ---- accessories ---- */
const ACC_ST = {
  atk:{ n:'攻撃', pre:'剛力の', main:[.06,.14], sub:[.02,.05] }, hp:{ n:'HP', pre:'生命の', main:[.08,.18], sub:[.03,.06] },
  def:{ n:'防御', pre:'堅牢の', main:[.08,.18], sub:[.03,.06] }, crit:{ n:'会心率', pre:'会心の', main:[.05,.10], sub:[.02,.04] },
  skill:{ n:'スキル威力', pre:'秘術の', main:[.08,.18], sub:[.03,.06] }, cdr:{ n:'CT短縮', pre:'迅雷の', main:[.05,.10], sub:[.02,.04] },
  spd:{ n:'移動速度', sub:[.03,.06] }, dmg:{ n:'与ダメージ', sub:[.02,.05] }, dr:{ n:'被ダメージ軽減', sub:[.02,.04] },
};
const ACC_MAIN = ['atk','hp','def','crit','skill','cdr'], ACC_SUB = Object.keys(ACC_ST);
const ACC_R = { 1:{ n:'N', noun:'チャーム', s:.55 }, 2:{ n:'R', noun:'リング', s:.75 }, 3:{ n:'SR', noun:'アミュレット', s:1 }, 4:{ n:'UR', noun:'ティアラ', s:1.3 } };
const ACC_LV_MAX = 5, ACC_CAP = 150;
const accUpCost = a => [30, 60, 100, 160, 240][a.lv] * a.r;
const accSell = a => 10 * a.r * a.r * (1 + a.lv);
const accName = a => ACC_ST[a.main.k].pre + ACC_R[a.r].noun;
const accMainV = a => a.main.v * (1 + .12 * a.lv);
const pct = v => `+${Math.round(v * 1000) / 10}%`;
const rnd = (a, b) => a + Math.random() * (b - a);
function makeAcc(r){
  const s = ACC_R[r].s, mk = ACC_MAIN[Math.floor(Math.random() * ACC_MAIN.length)], M = ACC_ST[mk];
  const subs = []; const pool = ACC_SUB.filter(k => k !== mk);
  while (subs.length < r - 1) { const k = pool.splice(Math.floor(Math.random() * pool.length), 1)[0]; const R = ACC_ST[k].sub; subs.push({ k, v:+(rnd(R[0], R[1]) * s).toFixed(3) }); }
  return { id:S.accSeq++, r, main:{ k:mk, v:+(rnd(M.main[0], M.main[1]) * s).toFixed(3) }, subs, lv:0 };
}
// rarity roll: base weights shifted upward by `luck` (0 = early game, ~3 = endgame)
function rollR(luck = 0, minR = 1){ const w = { 1:50, 2:35 + luck * 4, 3:12 * (1 + luck * .6), 4:2.5 * (1 + luck * 1.1) };
  for (let r = 1; r < minR; r++) w[r] = 0; let t = Object.values(w).reduce((a, b) => a + b, 0), x = Math.random() * t;
  for (const r of [1,2,3,4]) { x -= w[r]; if (x <= 0) return r; } return 4; }
// returns the accessory, or the gems it turned into when the bag is full
function giveAcc(r){ if (S.acc.length >= ACC_CAP) { const g = 10 * r * r; S.gems += g; return { full:true, gems:g, r }; } const a = makeAcc(r); S.acc.push(a); return a; }
const accById = id => S.acc.find(a => a.id === id);
const accOwner = id => Object.keys(S.owned).find(cid => (S.owned[cid].eq || []).includes(id));
function accSum(o, k){ let v = 0; for (const id of (o && o.eq) || []) { const a = id && accById(id); if (!a) continue; if (a.main.k === k) v += accMainV(a); for (const s of a.subs) if (s.k === k) v += s.v; } return v; }
const accLines = a => [`<b>${ACC_ST[a.main.k].n} ${pct(accMainV(a))}</b>`, ...a.subs.map(s => `${ACC_ST[s.k].n} ${pct(s.v)}`)].join('<br>');
const accChip = a => `<span class="acc-ic r${a.r}">${ACC_R[a.r].n}</span>`;

/* ---- bonds: owning many of one tribe powers up everyone ---- */
const BONDS = [{tribe:'天鳥界',name:'天鳥界の絆',k:'hp',th:[2],v:[.05]}];
const bondHave = B => Object.keys(S.owned).filter(id => byId[id] && byId[id].tribe === B.tribe).length;
const bondTier = B => B.th.filter(t => bondHave(B) >= t).length;
function bondSum(k){ let v = 0; for (const B of BONDS) if (B.k === k) { const t = bondTier(B); if (t) v += B.v[t - 1]; } return v; }

/* ---- combat mods passed into the battle ---- */
function modsOf(c, o){
  const out = []; const add = (k, v) => { if (v) out.push({ k, v }); };
  const sk = skOf(o); add('skill', (sk - 1) * .1); add('cdr', (sk - 1) * .03);
  for (const k of ['crit','skill','cdr','spd','dmg','dr']) add(k, accSum(o, k) + bondSum(k));
  return out;
}

/* ---- player rank ---- */
const RANK_MAX = 99, needRank = lv => Math.round(60 * Math.pow(lv, 1.35) + 60);
function rankReward(lv){ const r = { gems:50 + Math.floor(lv / 10) * 25, books:1 + Math.floor(lv / 10), acc:lv % 10 === 0 ? 4 : lv % 5 === 0 ? 3 : 0 }; return r; }
function giveRankExp(amt){
  const R = S.rank, before = R.lv, rewards = []; if (R.lv >= RANK_MAX) return { before, after:R.lv, rewards };
  R.exp += amt; while (R.lv < RANK_MAX && R.exp >= needRank(R.lv)) { R.exp -= needRank(R.lv); R.lv++; const w = rankReward(R.lv); S.gems += w.gems; S.items.book += w.books; const ac = w.acc ? giveAcc(w.acc) : null; rewards.push({ lv:R.lv, ...w, accObj:ac }); }
  return { before, after:R.lv, rewards };
}

/* ---- titles: every claimed mission tier becomes a title ---- */
const titleList = () => MISSIONS.filter(m => S.claimed.includes(m.id)).map(m => m.name);

function giveExp(id, amt){
  const o = S.owned[id]; const before = o.lv; if (o.lv >= LV_MAX) return { before, after:o.lv, ups:0 };
  o.exp += amt; while (o.lv < LV_MAX && o.exp >= needExp(o.lv)) { o.exp -= needExp(o.lv); o.lv++; }
  if (o.lv >= LV_MAX) o.exp = 0; return { before, after:o.lv, ups:o.lv - before };
}

/* ============ UTIL UI ============ */
function toast(t){ document.querySelector('.toast')?.remove(); const d = document.createElement('div'); d.setAttribute('role','status'); d.className = 'toast'; d.textContent = t; document.body.appendChild(d); setTimeout(() => d.remove(), 2300); }
function gemsTxt(){ return `<span class="gem"></span>${S.gems.toLocaleString()}`; }
function refreshGems(){ $('#h-gems').innerHTML = gemsTxt(); $$('.gems').forEach(e => e.innerHTML = gemsTxt()); }
function modal(html, onMount){ const ov = $('#ov'); ov.innerHTML = `<div class="modal">${html}</div>`; ov.scrollTop=0; ov.hidden = false; onMount && onMount(ov);
  ov.setAttribute('aria-label',ov.querySelector('h3')?.textContent || '確認');
  ov.firstElementChild.tabIndex=-1;
  ov.firstElementChild.focus({preventScroll:true}); }
function closeModal(){ $('#ov').hidden = true; $('#ov').innerHTML = ''; }
ZA.skillRows = c => `
  <div class="sk"><span class="k n">通常</span><p>${c.normal}(${c.type}・射程${c.range})</p></div>
  <div class="sk"><span class="k a">アクティブ</span><p><strong>${c.s1.name}</strong><span class="ct num">CT ${c.s1.ct}秒</span><br>${c.s1.desc}</p></div>
  <div class="sk"><span class="k p">パッシブ</span><p><strong>${c.ps.name}</strong><br>${c.ps.desc}</p></div>
  <div class="sk"><span class="k s">スペシャル</span><p><strong>${c.sp.name}</strong><br>${c.sp.desc}</p></div>
  ${c.weapon ? `<div class="sk"><span class="k s">専用武器</span><p><strong>${c.weapon.name}</strong><br>${c.weapon.desc}。スペシャルで1個ずつ貯め、専用武器ボタン（L）で1個ずつ連続使用できます。加速は使うたびに残り8秒に戻ります。復活予約は1回分までで、HPが0になると最大HPの30%で復活して消費します。</p></div>` : ''}`;
document.addEventListener('click', e => { const b = e.target.closest('button'); if (b && !b.closest('#hud')) AU.sfx(b.hasAttribute('data-back') ? 'back' : 'click'); }, true);

/* ============ NAV ============ */
const SCREENS = ['title','home','quest','chars','gacha','mis','set'];
let cur = 'title';
function go(name){
  cur = name; closeModal();
  SCREENS.forEach(s => $('#s-' + s).hidden = s !== name);
  $('#s-'+name).scrollTop=0;
  refreshGems();
  if (name === 'home') { renderHome(); AU.bgm('home'); }
  if (name === 'quest') { renderQuest(); AU.bgm('home'); }
  if (name === 'chars') { renderChars(); AU.bgm('home'); }
  if (name === 'gacha') { renderGacha(); AU.bgm('gacha'); }
  if (name === 'mis') { renderMissions(); AU.bgm('home'); }
  if (name === 'set') { renderSettings(); AU.bgm('home'); }
}
$$('[data-back]').forEach(b => b.onclick = () => go('home'));
$('#n-quest').onclick = () => {
  if(qTab==='main'){
    const next=STAGES.findIndex((st,i)=>unlocked(qDiff,i)&&!cl(qDiff,i));
    if(next>=0)qCh=STAGES[next].ch;
  }
  go('quest');
  $('#q-body [aria-pressed="true"]')?.scrollIntoView({block:'nearest',inline:'nearest'});
}; $('#n-gacha').onclick = () => go('gacha'); $('#n-chars').onclick = () => go('chars'); $('#n-mis').onclick = () => go('mis');
$('#h-set').onclick = () => go('set'); $('#c-bond').onclick = () => bondModal(); $('#h-pick').onclick = () => { go('gacha'); };

$('#guide').onclick=()=>{
  const side=S.set.left?'右':'左';
  modal(`<h3>遊び方</h3><div class="news">
    <div><b>移動と攻撃</b>画面の${side}側をドラッグして移動。攻撃を長押しすると近くの敵を自動で狙います。赤い予告の外へ回避しましょう。</div>
    <div><b>スキルと必殺技</b>スキルは秒数が消えたら再使用できます。必殺技はゲージが100%になったら発動できます。</div>
    <div><b>フルリーアの専用武器</b>必殺技で武器を1個獲得。好きなときに1個ずつ使えます。加速は8秒間、復活予約は消費するまで1回分だけ残ります。</div>
    <div><b>キーボード</b>WASD・矢印で移動、Jで攻撃、Spaceで回避、Kでスキル、Iで必殺技、Lで武器、Escで一時停止。</div>
    <div><b>設定</b>左右の操作を入れ替えたり、演出を控えめにできます。</div>
    </div><div class="acts"><button class="go" id="guide-play">出撃キャラで試し撃ち</button><button class="ghost" id="guide-ok">閉じる</button></div>`,()=>{
      $('#guide-ok').onclick=closeModal;
      $('#guide-play').onclick=()=>{closeModal();practice(S.sortie)};
    });
};
document.addEventListener('keydown',e=>{
  if(e.defaultPrevented)return;
  const ov=$('#ov');
  if(e.key==='Tab'&&!ov.hidden){
    const buttons=[...ov.querySelectorAll('button:not(:disabled),textarea,a[href],input')];
    if(!buttons.length)return;
    if(e.shiftKey&&(document.activeElement===buttons[0]||document.activeElement===ov.firstElementChild)){
      e.preventDefault();buttons.at(-1).focus();
    }else if(!e.shiftKey&&document.activeElement===buttons.at(-1)){
      e.preventDefault();buttons[0].focus();
    }
  }
  if(ZA.Battle.active()||e.repeat)return;
  if(e.key==='Enter'&&cur==='title'&&ov.hidden&&document.activeElement===document.body) $('.tap').click();
  if(e.key!=='Escape')return;
  if(!$('#gfx').hidden){$('#gfx .skip, #reward-close')?.click();return}
  if(!ov.hidden){
    ov.querySelector('#guide-ok,#rates-close,#pk-x,#so-x,#rs-x,#rs-x2,#tr-x,#tt-x,#ac-x,#nw-ok,#lb-ok,#r-q,#bd-x')?.click();
  }else if(cur!=='title'&&cur!=='home')go('home');
});
/* ============ TITLE ============ */
const fives = enemies.filter(c => c.rar === 5);

let titleBusy = false;
$('#s-title').addEventListener('click', async () => {
  if (titleBusy) return; titleBusy = true; AU.init(); AU.bgm('title');
  const tap = $('#s-title .tap'); tap.textContent = 'セーブデータを確認中…';
  AU.setVol(S.set.bgm, S.set.sfx); go('home'); loginBonus(); if ($('#ov').hidden) showNews(); titleBusy = false; tap.textContent = 'TAP TO START';

});
AU.bgm('title');

function today(){ const d = new Date(); return `${d.getFullYear()}-${d.getMonth()+1}-${d.getDate()}`; }
function showNews(){
  if (S.newsGacha) return; S.newsGacha = 1; save();
  modal(`<h3 style="font-size:22px">天鳥界のふたり</h3><div class="news">
    <div><b>ちいさな姫 フルリーア</b>弾幕を放って後ろにジャンプ。攻撃が当たるたびにHPを回復します。</div>
    <div><b>翠晶覚醒 ばぼちゃん</b>正面に雷を放ちます。必殺技で敵を足止めしてから狙いましょう。</div>
    <div><b>天鳥界ガチャ</b>初回は10連無料。ほかのゲームの記録からもプレイポイントが貯まります。</div>
    <div><b>遊び方</b>クエストで出撃キャラを選択。左側をドラッグして移動し、右の攻撃ボタンを長押しで連続攻撃。</div></div>
    <div class="acts"><button class="go" id="nw-ok">OK</button></div>`, () => $('#nw-ok').onclick = closeModal);
}
function loginBonus(){
  if (S.lastLogin === today()) return;
  S.lastLogin = today(); S.loginDays++; const day = ((S.loginDays - 1) % 7) + 1; const amt = day === 7 ? 1000 : LOGIN_GEMS;
  S.gems += amt; save(); refreshGems(); AU.sfx('coin');
  modal(`<h3>ログインボーナス</h3><p>累計 ${S.loginDays} 日目</p>
    <div class="login">${[1,2,3,4,5,6,7].map(i=>`<i class="${i<=day?'on':''}">${i}日<span>${i===7?'1000':'300'}</span></i>`).join('')}</div>
    <div class="big num"><span class="gem"></span>${amt}</div><div class="acts"><button class="go" id="lb-ok">受け取る</button></div>`,
    () => $('#lb-ok').onclick = () => { closeModal(); showNews(); });
}

/* ============ HOME ============ */
function rankBadge(c){
  return `<img class="rank-badge" src="${c.rankImage}" alt="${c.rank}" title="${c.rank}ランク">`;
}
function cardBadges(c){
  return `<span class="el" style="background:${css(c.el)}">${c.elements.join('・')}</span>${rankBadge(c)}`;
}
function renderHome(){
  syncGames();
  $('#leader-art').src=byId[S.leader].portrait;
  const c = byId[S.leader], o = S.owned[S.leader];
  $('#h-rank').innerHTML = `<span class="rk-l">RANK</span><b>${S.rank.lv}</b><span class="rk-b"><i style="width:${S.rank.lv >= RANK_MAX ? 100 : S.rank.exp / needRank(S.rank.lv) * 100}%"></i></span>`;
  $('#h-plate').innerHTML = `<button class="ttl-b" id="h-title">${S.title ? `「${S.title}」` : '称号を選ぶ ›'}</button><div class="nm">${c.name}</div>
    <div class="row"><span class="tag" style="background:${css(c.el)};color:var(--ink)">${c.elements.join("・")}</span>${rankBadge(c)}<span class="tag num">Lv.${o.lv}</span>${o.dupe?`<span class="tag num" style="color:var(--gold)">凸${o.dupe}</span>`:''}</div>
    <div class="lvbar"><i style="width:${o.lv>=LV_MAX?100:o.exp/needExp(o.lv)*100}%"></i></div>
    <button class="ghost chg" id="h-chg">ホームキャラを変更</button>`;
  $('#h-title').onclick = titleModal;
  $('#h-chg').onclick = () => pickChar('ホームに表示するキャラ', id => { S.leader = id; save(); go('home'); });
  $('#h-pick').innerHTML = `<div class="ttl">天鳥界</div><div class="imgs">${CH.map(c=>`<img src="${c.portrait}" alt="">`).join('')}</div><div class="nms">ガチャ ${rewards.balance(S).available}回 ›</div>`;
  const n = missionsReady(); $('#mis-badge').hidden = !n; $('#mis-badge').textContent = n;
  const cr = chestsReady(); $('#q-badge').hidden = !cr; $('#q-badge').textContent = cr;
}
function pickChar(title, cb){
  const ids = Object.keys(S.owned).sort((a,b) => byId[b].rar - byId[a].rar || S.owned[b].lv - S.owned[a].lv);
  modal(`<h3 style="font-size:20px">${title}</h3><div class="pick-grid">${ids.map(id => { const c = byId[id];
    return `<button class="card c${c.rar}" data-id="${id}">${cardBadges(c)}<img src="${c.portrait}" alt=""><span class="lv num">Lv${S.owned[id].lv}</span><span class="nm">${c.name}</span></button>`; }).join('')}</div>
    <div class="acts"><button class="ghost" id="pk-x">閉じる</button></div>`, ov => {
      ov.querySelectorAll('[data-id]').forEach(b => b.onclick = () => { closeModal(); cb(b.dataset.id); });
      $('#pk-x').onclick = closeModal; });
}

/* ============ QUEST ============ */
const { CHAPTERS, RULES, THEMES, stageX, recLv, kFor, BEATS } = ZA.data;
let qTab = 'main', qDiff = 0, qCh = 0;
const key = (d, i) => `${d}-${i}`;
const cl = (d, i) => !!S.cleared[key(d, i)];
function unlocked(d, i){ if (d === 0) return i === 0 || cl(0, i-1); return cl(d-1, i) && (i === 0 || cl(d, i-1)); }
const chOpen = ch => ch === 0 || cl(0, ch * 8 - 1);
const endlessOpen = () => cl(0, 2);
const towerOpen = () => cl(0, 7);
const raidOpen = () => cl(0, 4);
const recTxt = lv => lv > LV_MAX ? `${LV_MAX}+凸` : lv;
const firstGems = (d, i) => Math.round([100, 200, 300][d] * (1 + STAGES[i].ch * .25) / 10) * 10;
const ruleTags = rs => rs.map(r => `<span class="rule" title="${RULES[r].desc}">${RULES[r].name}</span>`).join('');
const seedRand = seed => { let s = seed >>> 0; return () => ((s = Math.imul(s ^ s >>> 15, 1 | s) + 0x6D2B79F5 | 0, (s ^ s >>> 7) >>> 0) / 4294967296); };
const dayNum = () => { const d = new Date(); return Math.floor(new Date(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); };
function poolIds(fn, el, exclude = []){ let p = enemies.filter(fn).filter(c => !exclude.includes(c.id)); if (p.length < 4) p = enemies.filter(c => c.el === el && !exclude.includes(c.id)); return p.map(c => c.id); }

// ---- plans ----
function stagePlan(i, d){
  const st = STAGES[i], x = stageX(i), pool = poolIds(st.pool, st.el, [st.boss, st.boss2]);
  const n1 = Math.min(8, 3 + Math.floor(x / 2)), n2 = Math.min(9, 4 + Math.floor(x / 2));
  return { title:`${DIFF[d].name} ${st.ch+1}-${i%8+1} ${st.name}`, theme:THEMES[st.theme] ? st.theme : 0, el:st.el, k:kFor(x, DIFF[d]), rules:st.rules, mut:Math.min(.24, (i < 2 && !d ? 0 : .05) + x * .012 + d * .05), treasure:.35,
    waves:[{ n:n1, pool }, { n:n2, pool }, { n:2, pool, bosses:[st.boss, st.boss2].filter(Boolean) }] };
}
const DAY_EL = ['全','光','火','水','土','風','闇'];
const DAY_TIERS = [{ name:'初級', x:1.5, exp:300 }, { name:'中級', x:7, exp:800 }, { name:'上級', x:13, exp:1800 }];
function dayPlan(t){
  const el = DAY_EL[new Date().getDay()], T = DAY_TIERS[t], r = seedRand(dayNum() * 7 + t);
  const pool = enemies.filter(c => (el === '全' || c.el === el) && c.rar <= 4).map(c => c.id);
  const bp = enemies.filter(c => (el === '全' || c.el === el) && c.rar >= 4); const boss = bp[Math.floor(r() * bp.length)].id;
  const theme = { 火:5, 水:0, 風:1, 土:2, 光:3, 闇:4, 全:6 }[el];
  return { title:`曜日クエスト ${T.name}`, theme, el:el === '全' ? '光' : el, k:kFor(T.x), rules:[], mut:.08 + t * .05, treasure:.5, waves:[{ n:4, pool }, { n:2, pool, bosses:[boss] }] };
}
const TOWER_MAX = 100, AFFIX = ['fast','regen','explode','elite','swarm','bulky','healcut','timed'];
function towerFloor(f){
  const r = seedRand(f * 131 + 7), boss = f % 10 === 0, x = 5 + f * .16;
  const nAff = Math.min(3, Math.floor(f / 12)); const rules = [];
  while (rules.length < nAff) { const a = AFFIX[Math.floor(r() * AFFIX.length)]; if (!rules.includes(a) && !(boss && a === 'timed')) rules.push(a); }
  const fives5 = enemies.filter(c => c.rar === 5); const b1 = fives5[Math.floor(r() * fives5.length)];
  const el = boss ? b1.el : EL[Math.floor(r() * 6)];
  const pool = enemies.filter(c => c.rar <= (f < 30 ? 4 : 5) && (f > 60 || c.el === el || r() < .3)).map(c => c.id);
  const bosses = boss ? [b1.id, ...(f % 50 === 0 ? [fives5[(fives5.indexOf(b1) + 7) % fives5.length].id] : [])] : null;
  return { title:`深淵の塔 ${f}階`, theme:Math.floor(r() * THEMES.length), el, k:kFor(x, { hp:1 + f * .025, atk:1 + f * .012 }), rules, boss, mut:Math.min(.35, .1 + f * .003), treasure:.3,
    waves: boss ? [{ n:3, pool }, { n:2, pool, bosses }] : [{ n:4 + Math.floor(f / 20), pool }, { n:5 + Math.floor(f / 20), pool }],
    f, gems: boss ? 250 : 40, rec: Math.round(1 + x * 2.7 + f * .25) };
}
const RAID_TIERS = [10000, 30000, 60000, 100000, 160000, 250000, 400000], RAID_REW = [80, 100, 150, 200, 250, 300, 400];
function raidBoss(){ return fives[((weekNo() * 5 + 7) % fives.length + fives.length) % fives.length]; }
function raidPlan(){
  const b = raidBoss(), pool = enemies.filter(c => c.el === b.el && c.rar <= 4).map(c => c.id);
  return { title:'週間ボス', theme:{ 火:5, 水:0, 風:1, 土:2, 光:3, 闇:4 }[b.el], el:b.el, k:kFor(10, { hp:1, atk:1.3 }), rules:[], raid:{ time:90 },
    waves:[{ n:2, pool:pool.length ? pool : enemies.filter(c => c.rar <= 4).map(c => c.id), bosses:[b.id] }] };
}
function raidState(){ if (S.raid.week !== weekNo()) S.raid = { week:weekNo(), best:0, got:[] }; return S.raid; }

// ---- render ----
function renderQuest(){
  dailyRoll();
  const tabs = [['main','メイン',true],['day','曜日',true],['tower','深淵の塔',towerOpen()],['raid','週間ボス',raidOpen()],['endless','無限回廊',endlessOpen()]];
  $('#q-tabs').innerHTML = tabs.map(([k,t,ok]) => `<button data-t="${k}" aria-pressed="${k===qTab}" ${ok?'':'class="lk"'}>${t}${ok?'':' 🔒'}</button>`).join('');
  $$('#q-tabs button').forEach(b => b.onclick = () => { qTab = b.dataset.t; renderQuest(); });
  const B = $('#q-body');
  if (qTab === 'main') return renderMain(B);
  if (qTab === 'day') return renderDay(B);
  if (qTab === 'tower') return towerOpen() ? renderTower(B) : (B.innerHTML = lockBox('ノーマル 1-8「対消滅の果て」をクリアすると挑戦できます。'));
  if (qTab === 'raid') return raidOpen() ? renderRaid(B) : (B.innerHTML = lockBox('ノーマル 1-5「Zランクの沼地」をクリアすると挑戦できます。'));
  if (qTab === 'endless') return endlessOpen() ? renderEndless(B) : (B.innerHTML = lockBox('ノーマル 1-3「シェッキ星の古代遺跡」をクリアすると挑戦できます。'));
}
const lockBox = t => `<div class="box"><h4>まだ挑戦できません</h4><p>${t}</p></div>`;
function renderMain(B){
  if (!chOpen(qCh)) qCh = 0;
  const done = CHAPTERS.map((_, ch) => STAGES.filter((s, i) => s.ch === ch && cl(qDiff, i)).length);
  B.innerHTML = `<div class="chaps">${CHAPTERS.map((c, ch) => `<button data-c="${ch}" aria-pressed="${ch===qCh}" ${chOpen(ch)?'':'disabled'}><small>第${ch+1}章</small>${chOpen(ch)?c.name:'？？？'}<i class="num">${done[ch]}/8</i></button>`).join('')}</div>
    <div class="diffs">${DIFF.map((d, i) => `<button data-d="${i}" aria-pressed="${i===qDiff}">${d.name}</button>`).join('')}</div>
    ${chestRow()}
    <div class="stages" id="q-list"></div>`;
  B.querySelectorAll('[data-chest]').forEach(b => b.onclick = () => claimChest(+b.dataset.chest));
  B.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { qCh = +b.dataset.c; renderQuest(); });
  B.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { qDiff = +b.dataset.d; renderQuest(); });
  const L = $('#q-list');
  STAGES.forEach((st, i) => {
    if (st.ch !== qCh) return;
    const b = byId[st.boss], ok = unlocked(qDiff, i), k = key(qDiff, i), sc = S.stars[k] || 0;
    const btn = document.createElement('button'); btn.className = 'stg'; btn.style.setProperty('--c', css(st.el)); btn.disabled = !ok;
    if(ok&&!cl(qDiff,i))btn.classList.add('next-stage');
    btn.innerHTML = `<img src="${b.portrait}" alt=""><div><div class="t">${st.ch+1}-${i%8+1} ${st.name}</div><div class="m">ボス ${b.name}${st.boss2?` & ${byId[st.boss2].name}`:''} ・ <span style="color:${css(st.el)}">${st.el}</span> ・ 推奨Lv${recTxt(recLv(stageX(i), qDiff))}</div>${st.rules.length?`<div class="rules-row">${ruleTags(st.rules)}</div>`:''}</div>
      <div><div class="stars">${stars(sc)}</div>${cl(qDiff,i)?'':`<div class="first"><span class="gem"></span>初回${firstGems(qDiff,i)}</div>`}</div>
      ${ok?'':`<div class="lock">${qDiff===0?`前のステージをクリアで解放`:`${DIFF[qDiff-1].name}の同じステージ${i%8?`と${DIFF[qDiff].name}の前のステージ`:''}をクリアで解放`}</div>`}`;
    btn.onclick = () => sortie({ mode:'main', stage:i, diff:qDiff }, stagePlan(i, qDiff), `推奨Lv ${recTxt(recLv(stageX(i), qDiff))}`);
    L.appendChild(btn);
  });
}
function renderDay(B){
  const wd = new Date().getDay(), el = DAY_EL[wd], left = S.daily.expLeft;
  B.innerHTML = `<div class="hero-card day" style="--c:${el==='全'?'var(--gold)':css(el)}"><div><div class="kick">${'日月火水木金土'[wd]}曜日の経験値クエスト</div><h3>${el==='全'?'全属性':el+'属性'}の試練</h3>
      <p>勝利すると出撃キャラが大量の経験値を獲得します。挑戦は1日3回まで(勝利時のみ消費)、毎日0時に回復します。</p></div><div class="big num">${left}<small>/3 回</small></div></div>
    <div class="weekrow">${['日','月','火','水','木','金','土'].map((d,i)=>`<span class="${i===wd?'on':''}">${d}<b style="color:${DAY_EL[i]==='全'?'var(--gold)':css(DAY_EL[i])}">${DAY_EL[i]}</b></span>`).join('')}</div>
    <div class="stages">${DAY_TIERS.map((T, t) => `<button class="stg" data-t="${t}" style="--c:${el==='全'?'#ffd166':css(el)}" ${left?'':'disabled'}><div class="tier">${T.name}</div><div><div class="t">${T.name}の試練</div><div class="m">推奨Lv${recTxt(recLv(T.x,0))} ・ 報酬 <b style="color:var(--gold)">${T.exp}EXP</b></div></div><div></div>${left?'':'<div class="lock">今日の挑戦回数を使い切りました</div>'}</button>`).join('')}</div>`;
  B.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { const t = +b.dataset.t; sortie({ mode:'day', tier:t }, dayPlan(t), `推奨Lv ${recTxt(recLv(DAY_TIERS[t].x,0))}`); });
}
function renderTower(B){
  const best = S.tower.best, f = Math.min(TOWER_MAX, best + 1), P = towerFloor(f), done = best >= TOWER_MAX;
  const nexts = []; for (let i = f; i < Math.min(TOWER_MAX, f + 9) + 1; i++) nexts.push(towerFloor(i));
  B.innerHTML = `<div class="hero-card tower"><div><div class="kick">ENDGAME ・ 全${TOWER_MAX}階</div><h3>深淵の塔</h3>
      <p>1階ずつ登る高難度コンテンツ。上の階ほど敵が強くなり、特殊ルールが重なります。10階ごとにボス、初回突破で石を獲得。</p></div>
      <div class="big num">${best}<small>階まで突破</small></div></div>
    ${done?'<div class="box"><h4>全階制覇！</h4><p>深淵の塔をすべて突破しました。</p></div>':`
    <button class="floor-go" id="tw-go"><div><div class="kick">次の挑戦</div><div class="t num">${f}階${P.boss?' ・ ボス階':''}</div>
      <div class="m">推奨Lv${recTxt(P.rec)} ・ 初回 <span class="gem"></span>${P.gems}${P.boss?` ・ ボス ${P.waves[1].bosses.map(id=>byId[id].name).join(' & ')}`:''}</div>
      ${P.rules.length?`<div class="rules-row">${ruleTags(P.rules)}</div>`:''}</div><span class="arrow">挑戦 ›</span></button>`}
    <div class="floors">${nexts.map(F => { return `<div class="fl ${F.boss?'b':''}"><b class="num">${F.f}階</b><span>${F.boss?'ボス':'通常'}</span><span class="num"><span class="gem"></span>${F.gems}</span></div>`; }).join('')}</div>`;
  $('#tw-go') && ($('#tw-go').onclick = () => sortie({ mode:'tower', floor:f }, P, `推奨Lv ${recTxt(P.rec)}`));
}
function renderRaid(B){
  const R = raidState(), b = raidBoss();
  const nextMon = (() => { const d = new Date(); const add = (8 - d.getDay()) % 7 || 7; d.setDate(d.getDate() + add); d.setHours(0,0,0,0); return d; })();
  const days = Math.ceil((nextMon - new Date()) / 864e5);
  B.innerHTML = `<div class="hero-card raid" style="--c:${css(b.el)}"><img src="${b.portrait}" alt=""><div><div class="kick">WEEKLY ・ あと${days}日で交代</div><h3>${b.name}</h3>
      <p>90秒間でどれだけダメージを与えられるかを競うスコアアタック。20秒ごとにボスの攻撃が上がります。到達したスコアに応じて今週の報酬を獲得。</p>
      <div class="num" style="font-weight:800;margin-top:6px">今週の最高 <span style="color:var(--gold)">${R.best.toLocaleString()}</span></div></div></div>
    <div class="tiers">${RAID_TIERS.map((t, i) => `<div class="ti ${R.got.includes(i)?'on':''}"><span class="num">${t.toLocaleString()}</span><b class="num"><span class="gem"></span>${RAID_REW[i]}</b>${R.got.includes(i)?'<i>獲得済</i>':''}</div>`).join('')}</div>
    <button class="go" id="rd-go" style="max-width:420px;width:100%;margin:0 auto">挑戦する</button>`;
  $('#rd-go').onclick = () => sortie({ mode:'raid' }, raidPlan(), `弱点:${Object.keys(BEATS).find(k => BEATS[k] === b.el)}属性`);
}
function renderEndless(B){
  B.innerHTML = `<div class="hero-card endl"><div><div class="kick">SURVIVAL</div><h3>無限回廊</h3><p>倒れるまで続くウェーブ戦。5ウェーブごとにボスが現れます。記録を更新すると1ウェーブにつき石20個。</p></div>
    <div class="big num">${S.stats.endlessBest}<small>ウェーブ</small></div></div>
    <button class="go" id="en-go" style="max-width:420px;width:100%;margin:0 auto">挑戦する</button>`;
  $('#en-go').onclick = () => sortie({ mode:'endless', endless:true }, null, '');
}
function sortie(opts, plan, note){
  const draw = () => {
    const c = byId[S.sortie], o = S.owned[S.sortie], st = statsOf(c);
    let match = '';
    if (plan) { const sel = plan.el;
      match = BEATS[c.el] === sel ? `<span class="match" style="color:var(--ok)">有利:${c.el}は${sel}に強い</span>` : BEATS[sel] === c.el && !['光','闇'].includes(c.el) ? `<span class="match" style="color:var(--danger)">不利:${sel}は${c.el}に強い</span>` : `<span class="match" style="color:var(--muted)">相性:普通(敵:${sel})</span>`; }
    modal(`<h3 style="font-size:20px">${plan ? plan.title : '無限回廊'}</h3>
      <div class="sortie"><img src="${c.portrait}" alt=""><div><div class="n">${c.name}</div><div class="m num">Lv.${o.lv} ・ HP ${st.hp} ・ 攻撃 ${st.atk} ・ 防御 ${st.def}</div>${match}</div></div>
      ${plan&&plan.rules.length?`<div class="rules-row" style="justify-content:center">${plan.rules.map(r=>`<span class="rule">${RULES[r].name}:${RULES[r].desc}</span>`).join('')}</div>`:''}
      ${plan&&ZA.data.terrainInfo?`<div class="terr-row">${ZA.data.terrainInfo(plan.theme).map(t=>`<span>${t}</span>`).join('')}</div>`:''}
      ${note?`<p>${note}</p>`:''}
      <div class="acts"><button class="go" id="so-go">出撃</button><button class="ghost" id="so-chg">出撃キャラを変更</button><button class="ghost" id="so-x">やめる</button></div>`, () => {
        $('#so-go').onclick = () => { closeModal(); launch(opts, plan); };
        $('#so-chg').onclick = () => pickChar('出撃キャラを選択', id => { S.sortie = id; save(); draw(); });
        $('#so-x').onclick = closeModal; });
  };
  draw();
}
function launch(opts, plan){
  const c = byId[S.sortie];
  if (!plan && !opts.endless) plan = opts.mode === 'main' ? stagePlan(opts.stage, opts.diff) : opts.mode === 'day' ? dayPlan(opts.tier) : opts.mode === 'tower' ? towerFloor(opts.floor) : raidPlan();
  if (opts.mode === 'day' && S.daily.expLeft <= 0) { toast('今日の曜日クエストは終了しました'); go('quest'); return; }
  SCREENS.forEach(s => $('#s-' + s).hidden = true);
  S.stats.battles++; if (opts.mode === 'tower') S.stats.towerRuns++; if (opts.mode === 'raid') S.stats.raidRuns++; save();
  ZA.Battle.start({ ...opts, plan, char:c, stats:statsOf(c), mods:modsOf(c, S.owned[c.id]), lv:S.owned[c.id].lv });
}
function practice(id){
  const c = byId[id], o = S.owned[id] || { lv:LV_MAX, dupe:0 }, pool = enemies.filter(x => x.rar <= 3 && x.id !== id).map(x => x.id);
  const plan = { title:'トレーニング', practice:true, theme:{ 火:5, 水:0, 風:1, 土:2, 光:3, 闇:4 }[c.el], el:c.el, k:{ hp:3, atk:0, def:.6 }, rules:[], waves:[{ n:4, pool }] };
  SCREENS.forEach(s => $('#s-' + s).hidden = true);
  ZA.Battle.start({ mode:'practice', plan, char:c, stats:statsOf(c, o), mods:modsOf(c, o), lv:o.lv });
}
function rollDrops(r, mode, o){
  const D = { books:0, accs:[], tgems:0 };
  const luck = mode === 'main' ? stageX(o.stage) * .22 + o.diff * 1.2 : mode === 'tower' ? .5 + o.floor * .035 : mode === 'day' ? o.tier * .8 : mode === 'endless' ? (r.wave || 0) * .08 : 1.5;
  const acc = (minR = 1, bonus = 0) => D.accs.push(giveAcc(rollR(luck + bonus, minR)));
  if (mode === 'main' && r.win) { D.books += 1 + o.diff; if (Math.random() < .5 + o.diff * .15) acc(); }
  if (mode === 'day' && r.win) D.books += [1, 2, 3][o.tier];
  if (mode === 'tower' && r.win) { const boss = o.floor % 10 === 0; D.books += 1 + Math.floor(o.floor / 25); if (boss || Math.random() < .35) acc(boss ? 3 : 1); }
  if (mode === 'raid') D.books += Math.min(5, 1 + Math.floor((r.score || 0) / 60000));
  if (mode === 'endless') { D.books += Math.floor((r.wave || 0) / 3); if ((r.wave || 0) >= 5) acc(); }
  for (let i = 0; i < (r.muts || 0); i++) { if (Math.random() < .3) D.books++; if (Math.random() < .12) acc(); }
  for (let i = 0; i < (r.breaks || 0); i++) if (Math.random() < .5) D.books++;
  for (let i = 0; i < (r.treasure || 0); i++) { D.books += 2; D.tgems += 80; acc(2, 1); }
  S.items.book += D.books; return D;
}
const dropTag = a => a.full ? `<span class="drop">バッグが満杯 → 石${a.gems}</span>` : `<span class="drop acc r${a.r}">${accChip(a)}${accName(a)}</span>`;
const dropsHtml = D => (D.books || D.accs.length) ? `<div class="drops">${D.books ? `<span class="drop book"><i class="bk"></i>スキルの書 ×${D.books}</span>` : ''}${D.accs.map(dropTag).join('')}</div>` : '';
ZA.Battle.onEnd = r => {
  if (r.opts.mode === 'practice') { cPick = r.opts.char.id; go('chars'); return; }
  const o = r.opts, c = byId[S.sortie], mode = o.mode || (o.endless ? 'endless' : 'main');
  S.stats.kills += r.kills; S.stats.bosses += r.bosses; S.stats.sp += r.spUses; S.stats.maxHit = Math.max(S.stats.maxHit, r.maxHit);
  S.stats.muts += r.muts || 0; S.stats.breaks += r.breaks || 0; S.stats.treasures += r.treasure || 0;
  dailyRoll();
  if (r.retire) { save(); go('quest'); return; }
  let exp = 0, gems = 0, lines = [], sc = 0, head, color, rows = [], next = null;
  const T = `${Math.floor(r.time/60)}:${String(Math.floor(r.time%60)).padStart(2,'0')}`;
  if (mode === 'endless') {
    const w = Math.max(0, r.wave); exp = 20 * w + 10; S.daily.endBest = Math.max(S.daily.endBest || 0, w);
    if (w > S.stats.endlessBest) { const g = (w - S.stats.endlessBest) * 20; gems += g; lines.push([`最高記録更新(${w}ウェーブ)`, g]); S.stats.endlessBest = w; }
    head = '回廊 終了'; color = 'var(--aqua)'; rows = [['到達ウェーブ', w]];
  } else if (mode === 'raid') {
    const R = raidState(); exp = Math.min(800, 100 + Math.round(r.score / 400)); if (r.score > R.best) R.best = r.score; S.stats.raidBest = Math.max(S.stats.raidBest || 0, r.score);
    RAID_TIERS.forEach((t, i) => { if (r.score >= t && !R.got.includes(i)) { R.got.push(i); gems += RAID_REW[i]; lines.push([`スコア ${t.toLocaleString()} 到達`, RAID_REW[i]]); } });
    head = r.win ? 'TIME UP' : '戦闘不能'; color = 'var(--gold)'; rows = [['スコア', r.score.toLocaleString()], ['今週の最高', R.best.toLocaleString()]];
  } else if (mode === 'tower') {
    exp = Math.round((60 + o.floor * 6) * (r.win ? 1 : .3));
    if (r.win) { S.stats.wins++; if (o.floor > S.tower.best) { S.tower.best = o.floor; const P = towerFloor(o.floor); gems += P.gems; lines.push([`${o.floor}階 初回突破`, P.gems]); } if (o.floor < TOWER_MAX) next = { mode:'tower', floor:o.floor + 1 }; }
    head = r.win ? `${o.floor}階 突破` : '敗北…'; color = r.win ? 'var(--gold)' : 'var(--danger)'; rows = [['階層', `${o.floor}階`]];
  } else if (mode === 'day') {
    const t = DAY_TIERS[o.tier]; exp = r.win ? t.exp : Math.round(t.exp * .1);
    if (r.win) { S.stats.wins++; S.stats.expWins = (S.stats.expWins || 0) + 1; S.daily.expLeft = Math.max(0, S.daily.expLeft - 1); }
    head = r.win ? 'CLEAR' : '敗北…'; color = r.win ? 'var(--gold)' : 'var(--danger)'; rows = [['クエスト', `曜日 ${t.name}`], ['残り挑戦回数', `${S.daily.expLeft}/3`]];
  } else {
    const k = key(o.diff, o.stage), x = stageX(o.stage);
    exp = Math.round((40 + 26 * x) * (1 + o.diff * .9) * (r.win ? 1 : .3));
    if (r.win) {
      S.stats.wins++;
      sc = 1 + (r.hpR >= .5 ? 1 : 0) + (r.time <= 95 + x * 12 ? 1 : 0);
      if (!cl(o.diff, o.stage)) { S.cleared[k] = 1; const g = firstGems(o.diff, o.stage); gems += g; lines.push(['初回クリア', g]); }
      const prev = S.stars[k] || 0; if (sc > prev) { const add = (sc - prev) * 30; gems += add; lines.push([`★獲得 +${sc-prev}`, add]); S.stars[k] = sc; }
      if (o.stage < STAGES.length - 1 && unlocked(o.diff, o.stage + 1)) next = { mode:'main', stage:o.stage + 1, diff:o.diff };
    }
    head = r.win ? 'STAGE CLEAR' : '敗北…'; color = r.win ? 'var(--gold)' : 'var(--danger)'; rows = [['ステージ', `${DIFF[o.diff].name} ${STAGES[o.stage].ch+1}-${o.stage%8+1}`]];
  }
  if (r.win && ['main','day','tower'].includes(mode)) rows.push(['プレイポイント','+100 pt']);
  const D = rollDrops(r, mode, o); if (D.tgems) { gems += D.tgems; lines.push(['お宝の精', D.tgems]); }
  S.gems += gems;
  const rk = giveRankExp(Math.min(400, Math.round(25 + exp * .3))), rkPct = S.rank.lv >= RANK_MAX ? 100 : S.rank.exp / needRank(S.rank.lv) * 100;
  if (r.muts) rows.push(['変異種 撃破', r.muts]); if (r.breaks) rows.push(['ボスブレイク', r.breaks]); if (r.treasure) rows.push(['お宝の精', '撃破！']);
  const o2 = S.owned[c.id]; const fromPct = o2.lv >= LV_MAX ? 100 : o2.exp / needExp(o2.lv) * 100;
  const g = giveExp(c.id, exp); save();
  const toPct = o2.lv >= LV_MAX ? 100 : o2.exp / needExp(o2.lv) * 100;
  AU.bgm('home');
  rows.push(['タイム', T], ['撃破', r.kills], ['最大ダメージ', r.maxHit.toLocaleString()]);
  const ready = missionsReady();
  modal(`<h3 style="color:${color}">${head}</h3>
    ${mode==='main'&&r.win?`<div class="big">${stars(sc)}</div>`:''}
    <div class="rows num">${rows.map(([a,b])=>`<span>${a}</span><b>${b}</b>`).join('')}</div>
    <div class="rew"><div class="exp"><span>${c.name}</span><span class="num">Lv.${g.after}</span><div class="b"><i id="xpb" style="width:${g.ups?0:fromPct}%"></i></div><span class="num">+${exp}EXP</span></div>
      ${g.ups?`<div class="lvup">LEVEL UP! Lv.${g.before} → Lv.${g.after}</div>`:''}
      ${lines.map(([t,v])=>`<div class="line"><span>${t}</span><span class="num"><span class="gem"></span>${v}</span></div>`).join('')}
      ${dropsHtml(D)}
      <div class="exp rk"><span>ランク</span><span class="num">${S.rank.lv}</span><div class="b"><i style="width:${rkPct}%"></i></div></div>
      ${rk.rewards.map(w=>`<div class="lvup">RANK UP! ランク${w.lv} ・ 石${w.gems} ・ 書×${w.books}${w.acc?` ・ ${ACC_R[w.acc].n}アクセ`:''}</div>`).join('')}</div>
    ${mode==='main'&&r.win?'<p>★条件:クリア / 残りHP50%以上 / 目標タイム以内</p>':''}
    ${ready?'<p style="color:var(--ok)">受け取れるミッション報酬があります</p>':''}
    <div class="acts">${next?`<button class="go" id="r-next">${mode==='tower'?'次の階へ':'次のステージへ'}</button>`:''}
      <button class="${next?'ghost':'go'}" id="r-retry" ${mode==='day'&&!S.daily.expLeft?'disabled':''}>もう一度</button><button class="ghost" id="r-q">クエスト選択へ</button><button class="ghost" id="r-h">ホームへ</button></div>`, () => {
      $('#ov .modal').classList.add('battle-result', r.win?'victory':'complete');
      requestAnimationFrame(() => requestAnimationFrame(() => { const b = $('#xpb'); if (b) b.style.width = toPct + '%'; }));
      if (g.ups || rk.rewards.length) setTimeout(() => AU.sfx('levelup'), 500); if (gems) setTimeout(() => AU.sfx('coin'), 900);
      $('#r-next') && ($('#r-next').onclick = () => { closeModal(); launch(next); });
      $('#r-retry').onclick = () => { closeModal(); launch(o); };
      $('#r-q').onclick = () => { closeModal(); go('quest'); };
      $('#r-h').onclick = () => { closeModal(); go('home'); };
    });
  SCREENS.forEach(s => $('#s-' + s).hidden = s !== 'quest'); cur = 'quest'; renderQuest(); refreshGems();

};

/* ============ DAILY ============ */
const delta = k => (S.stats[k] || 0) - (S.daily.base[k] || 0);
const DAILY_POOL = [
  { id:'dWin',  name:'バトルに3回勝利する', goal:3,  val:()=>delta('wins'),    rew:60 },
  { id:'dKill', name:'敵を60体倒す',         goal:60, val:()=>delta('kills'),   rew:60 },
  { id:'dSp',   name:'必殺技を5回使う',       goal:5,  val:()=>delta('sp'),      rew:50 },
  { id:'dPull', name:'ガチャを1回引く',       goal:1,  val:()=>delta('pulls'),   rew:50 },
  { id:'dBoss', name:'ボスを3体倒す',         goal:3,  val:()=>delta('bosses'),  rew:60 },
  { id:'dExp',  name:'曜日クエストに1回勝利', goal:1,  val:()=>delta('expWins'), rew:80 },
  { id:'dTow',  name:'深淵の塔に1回挑戦',     goal:1,  val:()=>delta('towerRuns'), rew:80, need:towerOpen },
  { id:'dRaid', name:'週間ボスに1回挑戦',     goal:1,  val:()=>delta('raidRuns'),  rew:80, need:raidOpen },
  { id:'dMut',  name:'変異種を5体倒す',       goal:5,  val:()=>delta('muts'),   rew:60 },
  { id:'dBrk',  name:'ボスを1回ブレイクする', goal:1,  val:()=>delta('breaks'), rew:60 },
  { id:'dEnd',  name:'無限回廊で5ウェーブ到達', goal:5, val:()=>S.daily.endBest || 0, rew:60, need:endlessOpen },
];
const DAILY_BONUS = 150;
function dailyRoll(){
  const t = today(); if (S.daily && S.daily.date === t) return;
  const r = seedRand(dayNum() * 97 + 3), avail = DAILY_POOL.filter(m => !m.need || m.need()), ids = [];
  while (ids.length < Math.min(4, avail.length)) { const m = avail[Math.floor(r() * avail.length)]; if (!ids.includes(m.id)) ids.push(m.id); }
  S.daily = { date:t, base:{ ...S.stats }, ids, claimed:[], bonus:false, expLeft:3, endBest:0 }; save();
}
const dailyList = () => S.daily.ids.map(id => DAILY_POOL.find(m => m.id === id)).filter(Boolean);
const dReady = m => !S.daily.claimed.includes(m.id) && m.val() >= m.goal;
const bonusReady = () => !S.daily.bonus && dailyList().every(m => S.daily.claimed.includes(m.id));

/* ============ CHARS ============ */
let cEl = '全', cRar = 0, cOwn = 'all', cPick = null;
function chipRow(host, items, curV, on){ host.innerHTML = ''; items.forEach(([v,label,col]) => { const b = document.createElement('button'); b.className = 'chip'; b.setAttribute('aria-pressed', v === curV); b.innerHTML = (col ? `<span class="dot" style="background:${col}"></span>` : '') + label; b.onclick = () => on(v); host.appendChild(b); }); }
function renderChars(){
  if (!cPick) cPick = S.leader;
  const own = Object.keys(S.owned).length;
  $('#c-count').textContent = `所持 ${own} / ${CH.length}`;
  $('#c-bond').innerHTML = `絆 <b class="num">${BONDS.reduce((a, B) => a + bondTier(B), 0)}</b>`;
  const g = $('#c-grid'); g.innerHTML = '';
  CH.slice()
    .sort((a,b) => (!!S.owned[b.id]) - (!!S.owned[a.id]) || b.rar - a.rar || ((S.owned[b.id]||{}).lv||0) - ((S.owned[a.id]||{}).lv||0))
    .forEach(c => { const o = S.owned[c.id];
      const b = document.createElement('button'); b.className = `card c${c.rar}${o ? '' : ' locked'}`; b.setAttribute('aria-current', c.id === cPick);
      b.innerHTML = `${cardBadges(c)}<img loading="lazy" src="${c.portrait}" alt="">${o?`<span class="lv num">Lv${o.lv}</span>`:''}<span class="nm">${o?c.name:'？？？'}</span>`;
      b.onclick = () => { cPick = c.id; renderChars(); if (matchMedia('(max-width:880px)').matches) $('#s-chars').scrollTo({ top:0, behavior:'smooth' }); };
      g.appendChild(b); });
  renderDetail();
}
const TYPE_TRAIT = { 近接:'近接特性：被ダメージ-25%・通常攻撃でHP吸収・敵へ自動で踏み込む・3段目は一瞬無敵', 遠距離:'遠距離特性：離れた位置から安全に攻撃できる(通常攻撃の威力は控えめ)', 範囲:'範囲特性：狙った地点の敵をまとめて攻撃' };
function renderDetail(){
  const c = byId[cPick], o = S.owned[c.id], st = statsOf(c, o || { lv:LV_MAX, dupe:0 });
  const max = { hp:3000, atk:780, def:780 };
  $('#c-detail').innerHTML = `
    <div class="hero"><div class="pic${o?'':' locked'}"><img src="${c.portrait}" alt=""></div>
      <div>${o ? `<div class="reading">${c.reading}</div>` : ''}<h3>${o?c.name:'未所持のキャラ'}</h3><div class="tags"><span class="tag" style="background:${css(c.el)};color:var(--ink)">${c.elements.join("・")}</span>${rankBadge(c)}<span class="tag">${c.type}</span><span class="tag num">コスト ${c.cost.toFixed(1)}</span>${c.tribe?`<span class="tag">${c.tribe}</span>`:''}</div><div style="font-size:11px;color:var(--muted);margin-top:6px;line-height:1.5">${c.faction} ・ アリーナ相性は${c.el}属性<br>${TYPE_TRAIT[c.type]||''}</div></div></div>
    ${o?`<div class="lvrow num"><span>Lv.${o.lv}</span><div class="b"><i style="width:${o.lv>=LV_MAX?100:o.exp/needExp(o.lv)*100}%"></i></div><span style="font-size:11px;color:var(--muted)">${o.lv>=LV_MAX?'MAX':`次まで ${needExp(o.lv)-o.exp}`}</span></div>
      <div class="lvrow"><span>限界突破</span><div class="pips">${[1,2,3,4,5].map(i=>`<i class="${i<=o.dupe?'on':''}"></i>`).join('')}</div><span style="font-size:11px;color:var(--muted)">全能力 +${o.dupe*4}%</span></div>`
      :`<p style="margin:0;font-size:12px;color:var(--muted)">下の能力はLv.${LV_MAX}時の値です。</p>`}
    <div class="stats num">
      <span>HP</span><span class="sb"><i style="width:${st.hp/max.hp*100}%"></i></span><b>${st.hp}</b>
      <span>攻撃</span><span class="sb"><i style="width:${st.atk/max.atk*100}%"></i></span><b>${st.atk}</b>
      <span>防御</span><span class="sb"><i style="width:${st.def/max.def*100}%"></i></span><b>${st.def}</b>
      <span>速度</span><span class="sb"><i style="width:${c.spd*20}%"></i></span><b>${c.spd}</b>
    </div>
    <details class="base">
      <summary>天鳥界の基礎能力 <b class="num">合計 ${c.total}</b></summary>
      <div class="base-stats">${Object.entries(c.base).map(([k,v])=>`<span>${k} <b class="num">${v}</b></span>`).join('')}</div>
      <div class="origin">出身　${[c.galaxy,c.system,c.planet,c.faction].join(' › ')}</div>
    </details>
    ${o ? growHtml(c, o) : ''}
    <div class="skills">${ZA.skillRows(c)}</div>
    <button class="ghost" id="cd-try">試し撃ち(スキル演出を確認)</button>
  ${o?`<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><button class="ghost" id="cd-home" ${S.leader===c.id?'disabled':''}>${S.leader===c.id?'ホーム表示中':'ホームに表示'}</button><button class="go" id="cd-sortie" style="font-size:15px;padding:11px">${S.sortie===c.id?'出撃キャラ':'出撃キャラにする'}</button></div>`:''}`;
  $('#cd-try').onclick = () => practice(c.id);
  if (o) bindGrow(c, o, () => { refreshGems(); renderChars(); });
  if (o) { $('#cd-home').onclick = () => { S.leader = c.id; save(); toast('ホームキャラを変更しました'); renderDetail(); };
    $('#cd-sortie').onclick = () => { S.sortie = c.id; save(); toast(`${c.name} を出撃キャラにしました`); renderDetail(); }; }
}


/* ============ GROWTH UI (skill lv / accessories / bonds) ============ */
function growHtml(c, o){
  const sk = skOf(o), cost = SK_COST[sk];
  const slot = i => { const a = o.eq[i] && accById(o.eq[i]);
    return a ? `<button class="slot r${a.r}" data-slot="${i}">${accChip(a)}<span><b>${accName(a)}${a.lv ? ` +${a.lv}` : ''}</b><small>${ACC_ST[a.main.k].n} ${pct(accMainV(a))}${a.subs.length ? ` ほか${a.subs.length}` : ''}</small></span></button>`
             : `<button class="slot empty" data-slot="${i}"><span class="plus">＋</span><span><b>アクセサリー${i + 1}</b><small>タップして装備</small></span></button>`; };
  return `<div class="grow">
    <div class="gr-row"><span class="lb">スキルLv</span><div class="pips">${[1,2,3,4,5].map(i => `<i class="${i <= sk ? 'on' : ''}"></i>`).join('')}</div>
      <span class="v">${sk > 1 ? skTxt(sk) : 'Lv.1'}</span>
      <button class="mini" id="cd-sk" ${sk >= SK_MAX || S.items.book < cost ? 'disabled' : ''}>${sk >= SK_MAX ? 'MAX' : `強化 <i class="bk"></i>${cost}`}</button></div>
    <div class="have">所持 <i class="bk"></i>スキルの書 ×${S.items.book}</div>
    <div class="gr-row"><span class="lb">経験の書</span><span class="num">×${S.items.training}</span>
      <button class="mini" id="cd-exp" ${o.lv>=LV_MAX || !S.items.training?'disabled':''}>${o.lv>=LV_MAX?'MAX':'1冊使う ＋500 EXP'}</button></div>
    <div class="slots">${slot(0)}${slot(1)}</div></div>`;
}
function bindGrow(c, o, rerender){
  $('#cd-exp').onclick = () => {
    if (!S.items.training || o.lv >= LV_MAX) return;
    S.items.training--;
    giveExp(c.id,500);
    save(); AU.sfx('levelup'); rerender(); toast(`${c.name}　Lv.${o.lv}（+500 EXP）`);
  };
  const b = $('#cd-sk'); if (b) b.onclick = () => { const sk = skOf(o), cost = SK_COST[sk]; if (sk >= SK_MAX || S.items.book < cost) return;
    S.items.book -= cost; o.sk = sk + 1; save(); AU.sfx('levelup'); toast(`${c.name} のスキルがLv.${o.sk}になりました`); rerender(); };
  $$('#c-detail [data-slot]').forEach(el => el.onclick = () => accModal(c, o, +el.dataset.slot, rerender));
}
let accSel = null, accSort = 'r';
function accModal(c, o, slot, after){
  const close = () => { closeModal(); after && after(); };
  const draw = () => {
    const cur = o.eq[slot]; if (accSel && !accById(accSel)) accSel = null; if (accSel == null) accSel = cur || null;
    const list = [...S.acc].sort((a, b) => accSort === 'r' ? b.r - a.r || b.lv - a.lv || b.id - a.id : ACC_MAIN.indexOf(a.main.k) - ACC_MAIN.indexOf(b.main.k) || b.r - a.r);
    const sel = accSel && accById(accSel), own = sel && accOwner(sel.id), cheap = S.acc.filter(a => a.r <= 2 && !accOwner(a.id));
    modal(`<h3 style="font-size:20px">${c.name} ・ アクセサリー${slot + 1}</h3>
      ${sel ? `<div class="acc-sel r${sel.r}">${accChip(sel)}<div><b>${accName(sel)}${sel.lv ? ` +${sel.lv}` : ''}</b><div class="st">${accLines(sel)}</div>${own ? `<div class="ow">${own === c.id ? 'このキャラが装備中' : `${byId[own].name} が装備中`}</div>` : ''}</div></div>
        <div class="acc-acts">${cur === sel.id ? `<button class="ghost" id="ac-off">外す</button>` : `<button class="go" id="ac-on">装備する</button>`}
          <button class="ghost" id="ac-up" ${sel.lv >= ACC_LV_MAX || S.gems < accUpCost(sel) ? 'disabled' : ''}>${sel.lv >= ACC_LV_MAX ? '強化MAX' : `強化 <span class="gem"></span>${accUpCost(sel)}`}</button>
          <button class="ghost" id="ac-sell" ${own ? 'disabled' : ''}>売却 <span class="gem"></span>${accSell(sel)}</button></div>`
        : `<p>${S.acc.length ? '一覧から選んでください' : 'アクセサリーはまだありません。ボスやお宝の精、変異種、章の★報酬、ランクアップで手に入ります。'}</p>`}
      <div class="acc-bar"><span class="num">${S.acc.length} / ${ACC_CAP}</span><button class="chip" id="ac-sort">${accSort === 'r' ? 'レア順' : '種類順'}</button>${cheap.length ? `<button class="chip" id="ac-bulk">N・R未装備を売却(${cheap.length})</button>` : ''}</div>
      <div class="acc-list">${list.map(a => { const ow = accOwner(a.id); return `<button class="acc-item r${a.r}${a.id === accSel ? ' on' : ''}" data-a="${a.id}">${accChip(a)}<span><b>${accName(a)}${a.lv ? ` +${a.lv}` : ''}</b><small>${ACC_ST[a.main.k].n} ${pct(accMainV(a))}</small></span>${ow ? `<img src="${byId[ow].portrait}" alt="">` : ''}</button>`; }).join('')}</div>
      <div class="acts"><button class="ghost" id="ac-x">閉じる</button></div>`, ov => {
        ov.querySelectorAll('[data-a]').forEach(b => b.onclick = () => { accSel = +b.dataset.a; draw(); });
        $('#ac-x').onclick = () => { accSel = null; close(); };
        $('#ac-sort').onclick = () => { accSort = accSort === 'r' ? 'k' : 'r'; draw(); };
        $('#ac-bulk') && ($('#ac-bulk').onclick = () => { const g = cheap.reduce((t, a) => t + accSell(a), 0); S.acc = S.acc.filter(a => !cheap.includes(a)); S.gems += g; save(); AU.sfx('coin'); toast(`${cheap.length}個を売却して石${g}を獲得`); refreshGems(); draw(); });
        $('#ac-on') && ($('#ac-on').onclick = () => { const ow = accOwner(sel.id); if (ow) S.owned[ow].eq = S.owned[ow].eq.map(x => x === sel.id ? null : x); o.eq[slot] = sel.id; save(); AU.sfx('pickup'); accSel = null; close(); });
        $('#ac-off') && ($('#ac-off').onclick = () => { o.eq[slot] = null; save(); accSel = null; close(); });
        $('#ac-up') && ($('#ac-up').onclick = () => { const cst = accUpCost(sel); if (S.gems < cst || sel.lv >= ACC_LV_MAX) return; S.gems -= cst; S.stats.gemsSpent += cst; sel.lv++; save(); AU.sfx('levelup'); refreshGems(); draw(); });
        $('#ac-sell') && ($('#ac-sell').onclick = () => { if (accOwner(sel.id)) return; const g = accSell(sel); S.acc = S.acc.filter(a => a !== sel); S.gems += g; accSel = null; save(); AU.sfx('coin'); refreshGems(); draw(); });
      });
  };
  draw();
}
function bondModal(){
  modal(`<h3 style="font-size:22px">絆ボーナス</h3><p>天鳥界の2人がそろうと、<b>全キャラ</b>が強くなります。</p>
    <div class="bonds">${BONDS.map(B => { const h = bondHave(B), t = bondTier(B), all = CH.filter(c => c.tribe === B.tribe).length;
      return `<div class="bd ${t ? 'on' : ''}"><div class="h"><b>${B.name}</b><span class="num">${B.tribe} ${h}/${all}</span></div>
        <div class="tiers">${B.th.map((th, i) => `<span class="${i < t ? 'on' : ''}">${th}体 ${ACC_ST[B.k].n}${pct(B.v[i])}</span>`).join('')}</div></div>`; }).join('')}</div>
    <div class="acts"><button class="ghost" id="bd-x">閉じる</button></div>`, () => $('#bd-x').onclick = closeModal);
}

/* ============ CHAPTER ★ CHESTS ============ */
const CH_TH = [8, 16, 24];
const chStars = (d, ch) => STAGES.reduce((a, s, i) => a + (s.ch === ch ? (S.stars[key(d, i)] || 0) : 0), 0);
const chestRew = (d, ch, j) => ({ gems:Math.round([100, 150, 300][j] * (d + 1) * (1 + ch * .25) / 10) * 10, books:[2 + d, 1 + d, 4 + d * 2][j], acc:j ? Math.min(4, (j === 1 ? 2 : 3) + d) : 0 });
const chestsReady = () => { let n = 0; for (let d = 0; d < DIFF.length; d++) for (let ch = 0; ch < CHAPTERS.length; ch++) CH_TH.forEach((t, j) => { if (chStars(d, ch) >= t && !S.chests.includes(`${d}-${ch}-${j}`)) n++; }); return n; };
function chestRow(){
  const tot = chStars(qDiff, qCh);
  return `<div class="chest-row"><div class="ct"><b class="num">★ ${tot}</b><small>/ 24 ・ 第${qCh + 1}章 ${DIFF[qDiff].name}の★報酬</small></div>
    <div class="cbar"><i style="width:${tot / 24 * 100}%"></i>${CH_TH.map(t => `<em style="left:${t / 24 * 100}%"></em>`).join('')}</div>
    <div class="cbx">${CH_TH.map((t, j) => { const k = `${qDiff}-${qCh}-${j}`, got = S.chests.includes(k), ok = tot >= t, w = chestRew(qDiff, qCh, j);
      return `<button class="chest ${got ? 'got' : ok ? 'ok' : ''}" data-chest="${j}" ${!ok || got ? 'disabled' : ''} title="石${w.gems}・書×${w.books}${w.acc ? `・${ACC_R[w.acc].n}アクセ` : ''}"><i class="cb-ic"></i><span>★${t}</span><small>${got ? '受取済' : ok ? '受け取る' : `石${w.gems}`}</small></button>`; }).join('')}</div></div>`;
}
function claimChest(j){
  const k = `${qDiff}-${qCh}-${j}`; if (S.chests.includes(k) || chStars(qDiff, qCh) < CH_TH[j]) return;
  const w = chestRew(qDiff, qCh, j); S.chests.push(k); S.gems += w.gems; S.items.book += w.books; const a = w.acc ? giveAcc(w.acc) : null; save(); AU.sfx('coin'); refreshGems();
  modal(`<h3>★${CH_TH[j]} 報酬</h3><div class="rew"><div class="line"><span>石</span><span class="num"><span class="gem"></span>${w.gems}</span></div>${dropsHtml({ books:w.books, accs:a ? [a] : [] })}</div>
    <div class="acts"><button class="go" id="cs-ok">OK</button></div>`, () => $('#cs-ok').onclick = () => { closeModal(); renderQuest(); });
}

/* ============ TITLES ============ */
function titleModal(){
  const L = titleList();
  modal(`<h3 style="font-size:22px">称号</h3><p>ミッションを達成すると、その名前を称号としてホームに飾れます。</p>
    <div class="titles">${['', ...L].map(t => `<button class="chip" data-t="${t}" aria-pressed="${S.title === t}">${t || 'なし'}</button>`).join('')}</div>
    ${L.length ? '' : '<p>まだ称号がありません。ミッション画面で報酬を受け取ると増えます。</p>'}
    <div class="acts"><button class="ghost" id="tt-x">閉じる</button></div>`, ov => {
      ov.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { S.title = b.dataset.t; save(); closeModal(); renderHome(); });
      $('#tt-x').onclick = closeModal; });
}

/* ============ GACHA ============ */
function weekNo(){ const d = new Date(); return Math.floor((d - new Date(2026, 0, 5)) / (7 * 864e5)); }
function syncGames(){
  try {
    const added = rewards.sync(S.rewards, localStorage);
    if (added) save();
    return added;
  } catch { return 0; }
}
function refreshLinked(){
  if (document.hidden || !['home','gacha'].includes(cur)) return;
  const added = syncGames();
  if (!added) return;
  if (cur === 'home') renderHome();
  else renderGacha();
  toast(`他のゲームの記録から +${added.toLocaleString()} pt`);
}
window.addEventListener('pageshow', refreshLinked);
window.addEventListener('focus', refreshLinked);
document.addEventListener('visibilitychange', refreshLinked);
const material = {
  book: {name:'スキルの書', detail:'×2', icon:'<i class="bk"></i>'},
  training: {name:'経験の書', detail:'+500 EXP', icon:'<i class="bk training"></i>'}
};
function renderGacha(){
  syncGames();
  const { available, points, linked } = rewards.balance(S);
  const left = S.rewards.left;
  const remaining = Object.values(left).reduce((n,v) => n+v, 0);
  const list = $('#summon');
  list.innerHTML = `
    <div class="gbanner">
      <div class="info">
        <div class="kick">天鳥界　/　BOX ${Math.floor(S.rewards.opened / rewards.size)+1}</div>
        <h3>氷の姫と翠晶の雷</h3>
        ${CH.map(c=>`<div class="lineup">${rankBadge(c)} ${c.name}</div>`).join('')}
        <p>同じキャラは自動で限界突破。5凸後はスキルの書3冊に変わります。</p>
      </div>
      <div class="art"><div class="rays"></div>${CH.map(c=>`<img src="${c.portrait}" alt="">`).join('')}</div>
    </div>
    <div class="box-left"><b>残り ${remaining}/10</b>
      <span class="r5">SS ×${left.at0001}</span><span class="r4">S ×${left.at0002}</span>
      <span>素材 ×${left.book+left.training}</span></div>
    <div class="pulls">
      <button class="pull one" data-open="1" ${available<1?'disabled':''}>1回引く</button>
      <button class="pull ten" data-open="10" ${available<10?'disabled':''}>10連ガチャ</button>
    </div>
    <div class="ginfo"><b>引ける回数　${available.toLocaleString()}回</b><button class="chip" id="rates">中身と提供割合</button></div>
    <div class="link-panel">
      <div class="point-head"><h3>プレイポイント</h3><b class="num">${points.toLocaleString()} pt</b></div>
      <div class="pity"><div class="b"><i style="width:${points%100}%"></i></div>次の1回まで ${100-points%100} pt</div>
      <p>初回は無料で10回。累計100 ptごとに1回追加されます。アリーナの勝利は1勝100 ptです。</p>
      <div class="point-head"><b>他のゲームで獲得　${linked.toLocaleString()} pt</b><button id="sync-games" class="chip">記録を更新</button></div>
      <p>同じブラウザで遊んで戻ると、保存された記録の増加分を自動で加算します。過去の記録も対象です。</p>
      <div class="game-links">${rewards.games.map(g=>`
        <a href="https://lencie040.github.io/${g.id}/" target="_blank" rel="noopener">
          <span>${g.name}<small>${g.unit}で${g.points} pt</small></span>
          <b>${(S.rewards.best[g.id]*g.points).toLocaleString()} pt ↗</b>
        </a>`).join('')}</div>
    </div>`;
  $('#sync-games').onclick = () => {
    const added = syncGames();
    renderGacha();
    toast(added ? `+${added.toLocaleString()} pt` : '新しい記録はありません');
  };
  $('#rates').onclick = () => {
    modal(`<h3>ボックスの中身</h3><table class="rates"><tr><th>報酬</th><th>残り</th><th>次の1回</th></tr>
      ${Object.entries(left).map(([id,n])=>`<tr><td>${material[id] ? material[id].name+material[id].detail : byId[id].rank+' '+byId[id].name}</td><td>${n}/${rewards.box[id]}</td><td>${(100*n/remaining).toFixed(1)}%</td></tr>`).join('')}</table>
      <p>残っている枠から均等に抽選します。空になると次のボックスに進みます。10連の途中でも切り替わります。</p>
      <p>強化素材はキャラ画面で使えます。限界突破は1段階ごとにHP・攻撃・防御が4%上がります。</p>
      <button class="ghost" id="rates-close">閉じる</button>`,()=>$('#rates-close').onclick=closeModal);
  };
  list.querySelectorAll('[data-open]').forEach(button => button.onclick = () => {
    if (!button.isConnected || !$('#gfx').hidden) return;
    dailyRoll();
    const results = rewards.open(S, +button.dataset.open);
    if (!results.length) return;
    save();
    renderGacha();
    showRewards(results);
  });
}
function showRewards(results){
  const fx = $('#gfx');
  fx.hidden = false;
  $('#s-gacha').inert = true;
  function reveal(){
    clearTimeout(timer);
    AU.sfx('levelup');
    fx.innerHTML = `<div class="reveal">
      <h2>獲得した報酬</h2>
      <div class="res ${results.length===1?'one':''}">
        ${results.map((r,i)=>{
          const m = material[r.id], c = byId[r.id];
          const label = m ? m.detail : r.fresh ? '新しく加入' : r.converted ? 'スキルの書 ×3' : `限界突破 +${r.dupe}`;
          return `<div class="gc g${m?3:c.rar}" style="--delay:${i*45}ms">
            <div class="f">${m ? m.icon : `<img src="${c.portrait}" alt=""><b class="dup">${c.rank}</b>`}
              <div class="n">${m ? m.name : c.name.split(' ').pop()}</div><div class="s">${label}</div>
            </div></div>`;
        }).join('')}
      </div>
      <div class="acts"><button class="ghost" id="reward-close">閉じる</button><button class="go" id="reward-grow">キャラを育成</button></div>
    </div>`;
    fx.scrollTop=0;
    const close = () => { fx.hidden=true; fx.innerHTML=''; $('#s-gacha').inert=false; };
    $('#reward-close').onclick=close;
    $('#reward-grow').onclick=()=>{
      close();
      cPick=results.find(r=>r.fresh)?.id || results.find(r=>!material[r.id])?.id || S.sortie;
      go('chars');
    };
    $('#reward-close').focus({preventScroll:true});
  }
  fx.innerHTML='<div class="swirl"></div><div class="portal"></div><div class="crystal"></div><button class="skip ghost">スキップ</button>';
  const timer=setTimeout(reveal,1500);
  $('#gfx .skip').onclick=reveal;
  $('#gfx .skip').focus({preventScroll:true});
  if (document.body.classList.contains('quiet')) reveal();
}

/* ============ MISSIONS ============ */
const owned5 = () => Object.keys(S.owned).filter(id => byId[id].rar === 5).length;
const clearedCount = d => STAGES.filter((_, i) => cl(d, i)).length;
const starTotal = () => Object.values(S.stars).reduce((a, b) => a + b, 0);
const maxLv = () => Math.max(...Object.values(S.owned).map(o => o.lv));
const maxDupe = () => Math.max(...Object.values(S.owned).map(o => o.dupe));
const ROMAN = ['Ⅰ','Ⅱ','Ⅲ','Ⅳ','Ⅴ','Ⅵ','Ⅶ','Ⅷ'];
function tiers(id, name, desc, val, goals, rews){ return goals.map((g, i) => ({ id:`${id}${g}`, name:`${name} ${ROMAN[i]}`, desc:desc(g), goal:g, val, rew:rews[i] })); }
const MISSIONS = [
  ...tiers('win','歴戦',g=>`バトルに${g}回勝利する`,()=>S.stats.wins,[1,10,50,200,500],[100,200,400,800,1500]),
  ...tiers('kill','討伐',g=>`敵を合計${g}体倒す`,()=>S.stats.kills,[50,300,1000,5000,15000],[100,200,400,800,1500]),
  ...tiers('boss','ボスハンター',g=>`ボスを${g}体倒す`,()=>S.stats.bosses,[3,15,50,150],[150,300,600,1200]),
  ...tiers('sp','必殺の使い手',g=>`必殺技を${g}回使う`,()=>S.stats.sp,[10,50,200,600],[100,200,400,800]),
  ...tiers('pull','強化の達人',g=>`ガチャを${g}回引く`,()=>S.stats.pulls,[1,5,10,20,40],[150,300,500,800,1200]),
  ...tiers('own','図鑑',g=>`キャラを${g}体集める`,()=>Object.keys(S.owned).length,[2],[100]),
  ...tiers('five','輝く星',g=>`SSランクのキャラを${g}体集める`,owned5,[1],[100]),
  ...tiers('nrm','ノーマル制覇',g=>`ノーマルを${g}ステージクリア`,()=>clearedCount(0),[4,8,16,24,32,40],[200,400,500,600,700,1000]),
  ...tiers('hrd','ハード制覇',g=>`ハードを${g}ステージクリア`,()=>clearedCount(1),[4,8,16,24,32,40],[400,800,800,900,1000,1500]),
  ...tiers('hel','ヘル制覇',g=>`ヘルを${g}ステージクリア`,()=>clearedCount(2),[4,8,16,24,32,40],[800,1500,1200,1300,1500,3000]),
  ...tiers('star','星集め',g=>`ステージの★を合計${g}個集める`,starTotal,[12,36,72,180,360],[200,500,1000,1500,3000]),
  ...tiers('end','無限回廊',g=>`無限回廊で${g}ウェーブに到達`,()=>S.stats.endlessBest,[5,10,20,30,50],[100,200,400,800,1500]),
  ...tiers('tow','深淵の塔',g=>`深淵の塔を${g}階まで突破`,()=>S.tower.best,[10,30,50,70,100],[200,400,800,1200,3000]),
  ...tiers('raid','週間ボス',g=>`週間ボスで${g.toLocaleString()}ダメージを出す`,()=>S.stats.raidBest||0,[30000,100000,250000,400000],[150,300,600,1000]),
  ...tiers('dday','皆勤賞',g=>`デイリーミッションを${g}日コンプリート`,()=>S.stats.dailyDone||0,[3,7,30,100],[200,500,1500,3000]),
  ...tiers('lv','育成',g=>`いずれかのキャラをLv.${g}にする`,maxLv,[10,30,50],[100,300,600]),
  ...tiers('dupe','限界突破',g=>`いずれかのキャラを${g}凸にする`,maxDupe,[1,5],[100,500]),
  ...tiers('mut','変異種ハンター',g=>`変異種を${g}体倒す`,()=>S.stats.muts||0,[10,50,200,600],[100,200,400,800]),
  ...tiers('brk','ブレイカー',g=>`ボスを${g}回ブレイクする`,()=>S.stats.breaks||0,[3,20,80,250],[100,200,400,800]),
  ...tiers('tre','お宝ハンター',g=>`お宝の精を${g}体倒す`,()=>S.stats.treasures||0,[1,10,30,80],[100,200,400,800]),
  ...tiers('rank','ランク',g=>`プレイヤーランク${g}になる`,()=>S.rank.lv,[5,10,20,40,60,99],[100,200,400,600,1000,3000]),
  ...tiers('skl','スキル研究',g=>`いずれかのキャラのスキルをLv.${g}にする`,()=>Math.max(...Object.values(S.owned).map(skOf)),[2,3,5],[100,200,500]),
  ...tiers('acc','細工師',g=>`アクセサリーを+${g}まで強化する`,()=>Math.max(0,...S.acc.map(a=>a.lv)),[1,3,5],[100,200,400]),
  ...tiers('bond','絆',g=>`絆ボーナスを合計${g}段階発動する`,()=>BONDS.reduce((a,B)=>a+bondTier(B),0),[1],[100]),
  ...tiers('hit','一撃',g=>`1回で${g.toLocaleString()}ダメージを与える`,()=>S.stats.maxHit,[2000,6000,15000,40000],[100,200,400,800]),
];
const mReady = m => !S.claimed.includes(m.id) && m.val() >= m.goal;
const missionsReady = () => { dailyRoll(); return MISSIONS.filter(mReady).length + dailyList().filter(dReady).length + (bonusReady() ? 1 : 0); };
function renderMissions(){
  dailyRoll();
  const now = new Date(), mid = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1), mins = Math.ceil((mid - now) / 6e4);
  const dl = dailyList(), dDone = dl.filter(m => S.daily.claimed.includes(m.id)).length;
  const row = (m, done, ready, cls, fn) => { const v = Math.min(m.val(), m.goal);
    return `<div class="mi ${done?'done':ready?'ready':''}"><div><div class="t">${m.name}</div>${m.desc?`<div class="d">${m.desc}</div>`:''}<div class="pb"><i style="width:${v/m.goal*100}%"></i></div></div>
      <div>${ready?`<button class="claim" data-${cls}="${m.id}"><span class="gem"></span>${m.rew} 受取</button>`:`<div class="rw num">${done?'受取済み':`<span class="gem"></span>${m.rew}`}<div style="font-size:11px;color:var(--muted)">${v.toLocaleString()} / ${m.goal.toLocaleString()}</div></div>`}</div></div>`; };
  const list = [...MISSIONS].sort((a,b) => (S.claimed.includes(a.id)) - (S.claimed.includes(b.id)) || mReady(b) - mReady(a));
  $('#m-list').innerHTML = `<div class="msec"><h3>デイリー</h3><span class="num">リセットまで ${Math.floor(mins/60)}時間${mins%60}分</span></div>
    ${dl.map(m => row(m, S.daily.claimed.includes(m.id), dReady(m), 'd')).join('')}
    <div class="mi bonus ${S.daily.bonus?'done':bonusReady()?'ready':''}"><div><div class="t">デイリーコンプリート</div><div class="d">今日のデイリーをすべて受け取る(${dDone}/${dl.length})</div><div class="pb"><i style="width:${dDone/dl.length*100}%"></i></div></div>
      <div>${bonusReady()?`<button class="claim" id="d-bonus"><span class="gem"></span>${DAILY_BONUS} 受取</button>`:`<div class="rw num">${S.daily.bonus?'受取済み':`<span class="gem"></span>${DAILY_BONUS}`}</div>`}</div></div>
    <div class="msec"><h3>ミッション</h3><span class="num">${S.claimed.length} / ${MISSIONS.length} 達成</span></div>
    ${list.map(m => row(m, S.claimed.includes(m.id), mReady(m), 'm')).join('')}`;
  $$('[data-m]').forEach(b => b.onclick = () => claim([MISSIONS.find(m => m.id === b.dataset.m)]));
  $$('[data-d]').forEach(b => b.onclick = () => claim([], [DAILY_POOL.find(m => m.id === b.dataset.d)]));
  $('#d-bonus') && ($('#d-bonus').onclick = claimBonus);
  $('#m-all').disabled = !missionsReady();
}
function claimDaily(ms){ let sum = 0; ms.forEach(m => { if (dReady(m)) { S.daily.claimed.push(m.id); sum += m.rew; } }); return sum; }
function claimBonus(){ if (!bonusReady()) return 0; S.daily.bonus = true; S.stats.dailyDone = (S.stats.dailyDone || 0) + 1; S.gems += DAILY_BONUS; save(); AU.sfx('coin'); toast(`デイリーコンプリート！石 ${DAILY_BONUS}`); renderMissions(); refreshGems(); return DAILY_BONUS; }
function claim(ms, dms = []){
  let sum = 0; ms.forEach(m => { if (mReady(m)) { S.claimed.push(m.id); sum += m.rew; } }); sum += claimDaily(dms);
  if (bonusReady()) { S.daily.bonus = true; S.stats.dailyDone = (S.stats.dailyDone || 0) + 1; sum += DAILY_BONUS; }
  if (!sum) return; S.gems += sum; save(); AU.sfx('coin'); toast(`石 ${sum} を受け取りました`); renderMissions(); refreshGems();
}
$('#m-all').onclick = () => claim(MISSIONS.filter(mReady), dailyList().filter(dReady));

/* ============ SETTINGS / RESET ============ */
function renderSettings(){
  const motion=$('#v-motion'), left=$('#v-left');
  motion.checked=S.set.motion ?? systemMotion.matches;
  left.checked=!!S.set.left;
  motion.onchange=left.onchange=e=>{
    S.set[e.target===left?'left':'motion']=e.target.checked;
    applyComfort(); save();
  };
  const qg = $('#q-gfx'); qg.innerHTML = Object.entries(GFX).map(([k, t]) => `<button class="chip" data-g="${k}" aria-pressed="${(S.set.gfx || 'auto') === k}">${t}${k === 'auto' ? `(${GFX[gfxLevel('auto')]})` : ''}</button>`).join('');
  qg.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { S.set.gfx = b.dataset.g; save(); ZA.Battle.setQuality(gfxLevel(S.set.gfx)); renderSettings(); });
  $('#cloud-st').textContent = 'このブラウザに自動保存します。端末を変えるときは、下の引き継ぎコードを使ってください。';
  const b = $('#v-bgm'), s = $('#v-sfx');
  b.value = Math.round(S.set.bgm * 100); s.value = Math.round(S.set.sfx * 100);
  const upd = () => { S.set.bgm = b.value / 100; S.set.sfx = s.value / 100; $('#v-bgm-n').textContent = b.value; $('#v-sfx-n').textContent = s.value; AU.setVol(S.set.bgm, S.set.sfx); save(); };
  b.oninput = upd; s.oninput = upd; s.onchange = () => AU.sfx('coin'); upd();
  const st = S.stats;
  $('#st-rec').innerHTML = [['プレイヤーランク',S.rank.lv],['スキルの書',S.items.book],['アクセサリー',`${S.acc.length} / ${ACC_CAP}`],['所持キャラ',`${Object.keys(S.owned).length} / ${CH.length}`],['SS所持',owned5()],['勝利数',st.wins],['撃破数',st.kills],['ボス撃破',st.bosses],['変異種撃破',st.muts||0],['ブレイク',st.breaks||0],['お宝の精',st.treasures||0],['ガチャ回数',S.rewards.opened],['プレイポイント',rewards.balance(S).points],['無限回廊 最高',st.endlessBest],['深淵の塔',`${S.tower.best}階`],['週間ボス 最高',(st.raidBest||0).toLocaleString()],['最大ダメージ',st.maxHit.toLocaleString()],['ログイン日数',S.loginDays]]
    .map(([a,v]) => `<span>${a}</span><b>${v}</b>`).join('');
}
$('#tr-copy').onclick = () => {
  const code = 'ZAT.' + btoa(unescape(encodeURIComponent(JSON.stringify(S)))); const ta = $('#tr-text'); ta.value = code;
  (navigator.clipboard ? navigator.clipboard.writeText(code) : Promise.reject()).then(() => toast('引き継ぎコードをコピーしました'), () => { ta.focus(); ta.select(); toast('コードを選択しました。コピーして保管してください'); });
};
$('#tr-load').onclick = () => {
  const v = $('#tr-text').value.trim(); let x = null;
  try { if (!v.startsWith('ZAT.')) throw 0; x = normalize(JSON.parse(decodeURIComponent(escape(atob(v.slice(4)))))); } catch(e) { toast('コードを読み取れませんでした'); return; }
  modal(`<h3 style="font-size:22px">このデータで上書きしますか？</h3><p>コードのデータ:キャラ ${Object.keys(x.owned).length}体・石 ${x.gems.toLocaleString()}・クリア ${Object.keys(x.cleared).length}ステージ<br>今のデータ:キャラ ${Object.keys(S.owned).length}体・石 ${S.gems.toLocaleString()}・クリア ${Object.keys(S.cleared).length}ステージ</p>
    <div class="acts"><button class="go" id="tr-ok">上書きする</button><button class="ghost" id="tr-x">やめる</button></div>`, () => {
    $('#tr-x').onclick = closeModal;
    $('#tr-ok').onclick = () => { S = x; applyComfort(); ZA.Battle.setQuality(gfxLevel(S.set.gfx)); cPick=null; S.resetAt = Date.now(); save(); closeModal(); AU.setVol(S.set.bgm, S.set.sfx); $('#tr-text').value = ''; toast('データを読み込みました'); go('home'); };
  });
};
$('#reset').onclick = () => {
  modal(`<h3 style="font-size:22px">本当に初期化しますか？</h3><p>所持キャラ ${Object.keys(S.owned).length}体・石 ${S.gems.toLocaleString()}・クリア記録・ミッション進行がすべて消えます。初期化後は石 ${START_GEMS} からのスタートです。</p>
    <div class="acts"><button class="danger" id="rs-1">初期化する</button><button class="ghost" id="rs-x">やめる</button></div>`, () => {
    $('#rs-x').onclick = closeModal;
    $('#rs-1').onclick = () => modal(`<h3 style="font-size:22px">最終確認</h3><p>この操作は取り消せません。</p><div class="acts"><button class="danger" id="rs-2">完全に初期化する</button><button class="ghost" id="rs-x2">やめる</button></div>`, () => {
      $('#rs-x2').onclick = closeModal;
      $('#rs-2').onclick = () => { try { localStorage.removeItem(KEY); } catch(e) {} S = fresh(); S.resetAt = Date.now(); AU.setVol(S.set.bgm, S.set.sfx); save(); closeModal(); cPick = null;
        applyComfort(); go('title'); AU.bgm('title'); toast('データを初期化しました'); };
    });
  });
};

/* ============ BOOT ============ */
refreshGems();
})();
