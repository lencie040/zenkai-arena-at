// 同じオリジンのゲームの進行記録だけを読み、受け取り済みの最高値を保持する。
(() => {
'use strict';
const count = n => Number.isSafeInteger(n) && n > 0 ? n : 0;
const sum = (records, value) => Object.values(records || {}).reduce((n, r) => n + count(value(r)), 0);
const games = [
  ['kasane_taiko','重ね太鼓','演奏1回',50, read => sum(read('kt.played'), r => r?.n)],
  ['zenkai-kiseki-at','全界軌跡AT','各難易度の初クリア',100, read =>
    sum(read('zenkai_kiseki_at_save_v1')?.stages, r => Number(!!r?.n) + Number(!!r?.h))],
  ['oc-mystery-dungeon','オリキャラ不思議のダンジョン','冒険1回',50, read => read('ocdungeon_save_v1')?.stats?.runs],
  ['ekiyomi-dash','駅読みダッシュ！','各ベストの正解数＋1',10, read => sum(read('ekiyomi-scores'), r => r?.count)],
  ['super-feather','Super Feather','新規記録1譜面',100, (read, store) => {
    let n = 0;
    for (let i = 0; i < store.length; i++) {
      const key = store.key(i);
      if (key?.startsWith('sf:best:') && read(key)) n++;
    }
    return n;
  }],
  ['pokapoka-railway','ぽかぽか鉄道カンパニー','累計乗客100人',10, read =>
    Math.floor(count(read('pokapoka-railway-save-v1')?.stats?.totalPassengers) / 100)],
  ['zenkai-rpg','ZENKAI RPG','敵1体撃破',5, read => read('zenkai-rpg-save-v1')?.stats?.kills],
  ['orbit-drift','ORBIT DRIFT','ステージ初クリア',100, read => sum(read('orbit-drift-v1')?.records, r => Number(!!r?.clear))]
].map(([id, name, unit, points, measure]) => ({id, name, unit, points, measure}));

const box = { at0001:1, at0002:2, book:4, training:3 };
const size = Object.values(box).reduce((n, v) => n + v, 0);
const starter = 'at0002';
const newAlly = () => ({ lv:1, exp:0, dupe:0, sk:1, eq:[null,null] });
function restore(data){
  const best = {};
  for (const game of games) best[game.id] = count(data?.best?.[game.id]);
  const left = {};
  for (const [id, n] of Object.entries(box)) left[id] = Math.min(n, count(data?.left?.[id]));
  if (!Object.values(left).some(Boolean)) Object.assign(left, box);
  return { best, left, opened:count(data?.opened) };
}
function sync(rewards, store){
  let added = 0;
  const read = key => JSON.parse(store.getItem(key));
  for (const game of games) {
    try {
      const n = count(game.measure(read, store));
      if (n > rewards.best[game.id]) {
        added += (n - rewards.best[game.id]) * game.points;
        rewards.best[game.id] = n;
      }
    } catch { /* 他作品に壊れた記録があっても既得分を保持する。 */ }
  }
  return added;
}
// ポイントは消費しない。初回10枠に加え、累計100ptごとに1枠ずつ開放。
function balance(s){
  const linked = games.reduce((n, g) => n + s.rewards.best[g.id] * g.points, 0);
  const points = linked + count(s.stats.wins) * 100;
  return { linked, points, available:Math.max(0, size + Math.floor(points / 100) - s.rewards.opened) };
}
function open(s, n, random = Math.random){
  if ((n !== 1 && n !== size) || n > balance(s).available) return [];
  const results = [], r = s.rewards;
  for (let i = 0; i < n; i++) {
    const remaining = Object.values(r.left).reduce((a,b) => a+b, 0);
    let pick = Math.floor(random() * remaining);
    const id = Object.keys(box).find(k => (pick -= r.left[k]) < 0);
    r.left[id]--;
    if (remaining === 1) r.left = { ...box };
    r.opened++;
    s.stats.pulls++;
    const result = { id };
    if (id === 'book') s.items.book += 2;
    else if (id === 'training') s.items.training++;
    else if (!s.owned[id]) {
      s.owned[id] = newAlly();
      result.fresh = true;
    } else if (s.owned[id].dupe < 5) {
      result.dupe = ++s.owned[id].dupe;
    } else {
      s.items.book += 3;
      result.converted = true;
    }
    results.push(result);
  }
  return results;
}
window.ZA.rewards = { games, box, size, starter, newAlly, restore, sync, balance, open };
})();
