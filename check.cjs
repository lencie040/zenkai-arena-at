const fs = require('node:fs');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const html = fs.readFileSync('index.html','utf8');
const ctx = {window:{}};
for(const [,src] of html.matchAll(/<script src="([^"]+)"/g)){
  const code = new vm.Script(fs.readFileSync(src,'utf8'), {filename:src});
  if (['chars.js','enemies.js'].includes(src)) code.runInNewContext(ctx);
}
const {CHARS,ENEMIES} = ctx.window;
assert(CHARS.length && ENEMIES.length);
for(const c of CHARS){
  assert(fs.existsSync(c.rankImage),c.rank);
  assert(c.reading && c.galaxy && c.system && c.planet && c.faction,c.name);
  assert(Number.isFinite(c.cost),c.name);
  assert.equal(c.total,Object.values(c.base).reduce((sum, value) => sum + value, 0));
}
const ids = new Set();
for(const c of [...CHARS,...ENEMIES]){
  assert(!ids.has(c.id),c.id);
  ids.add(c.id);
  for(const url of [c.portrait,c.sprite]) assert(fs.existsSync(url),url);
  for(const k of ['hp','atk','def','spd']) assert(c[k]>0,c.name+k);
}
const stageLines = fs.readFileSync('js/battle.js','utf8').split('\n').filter(l=>l.trim().startsWith('S_('));
for(const line of stageLines){
  for(const [,id] of line.matchAll(/'([0-9]{4}|EV-[0-9]{3})'/g)) assert(ENEMIES.some(c=>c.id===id),id);
}
assert.equal(stageLines.length,40);
console.log(CHARS.length+' allies, '+ENEMIES.length+' enemy templates, '+stageLines.length+' stages checked');

// 連携記録の再読込や、途中まで引いたボックスの引き継ぎで二重付与しない。
ctx.window.ZA = {};
vm.runInNewContext(fs.readFileSync('js/rewards.js','utf8'),ctx);
const R = ctx.window.ZA.rewards;
const state = {
  owned:{[R.starter]:R.newAlly()}, items:{book:0, training:0},
  rewards:R.restore(), stats:{wins:0, pulls:0}
};
assert.equal(R.balance(state).available,10);
assert.deepEqual(Array.from(R.open(state,1,()=>0), r=>r.id),['at0001']);
state.rewards=R.restore(JSON.parse(JSON.stringify(state.rewards)));
assert.equal(R.open(state,10).length,0);
const records = {
  'kt.played':{a:{n:1},b:{n:1}},
  'zenkai_kiseki_at_save_v1':{stages:{a:{n:3,h:0}}},
  'ocdungeon_save_v1':{stats:{runs:2}},
  'ekiyomi-scores':{a:{count:10}},
  'sf:best:a:normal':{fc:true},
  'pokapoka-railway-save-v1':{stats:{totalPassengers:1000}},
  'zenkai-rpg-save-v1':{stats:{kills:20}},
  'orbit-drift-v1':{records:[{clear:true},{clear:false}]}
};
const store = {
  get length(){return Object.keys(records).length},
  key:i=>Object.keys(records)[i],
  getItem:k=>JSON.stringify(records[k] ?? null)
};
assert.equal(R.sync(state.rewards,store),800);
assert.equal(R.sync(state.rewards,store),0);
records['kt.played'].a.n=0;
assert.equal(R.sync(state.rewards,store),0);
records['kt.played'].a.n=3;
assert.equal(R.sync(state.rewards,store),100);
state.stats.wins++;
assert.equal(R.balance(state).available,19);
const batch=R.open(state,10,()=>0);
assert.equal(batch.length,10);
assert.equal(batch[9].id,'at0001');
assert.equal(state.owned.at0001.dupe,1);
assert.equal(state.owned.at0002.dupe,2);
assert.equal(state.items.book,8);
assert.equal(state.items.training,3);
state.owned.at0002.dupe=5;
assert(R.open(state,1,()=>0)[0].converted);
assert.equal(state.items.book,11);
assert.equal(state.owned.at0002.dupe,5);
assert.equal(R.balance(state).available,8);
console.log('8 game links, box progress, materials and duplicate rewards checked');
