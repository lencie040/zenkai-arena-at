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
