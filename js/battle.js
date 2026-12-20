// 全界アリーナAT — 3D battle engine
window.ZA = window.ZA || {};
(() => {
'use strict';
const CH = window.ENEMIES;
const byId = Object.fromEntries([...CH, ...window.CHARS].map(c => [c.id, c]));
/* ---- mob enemies: ordinary foes are generic monsters; only bosses are characters ---- */
const MOB_ROLE = { grunt:{ type:'近接', range:'近', hp:2400, atk:480, def:480, spd:2, normal:'体当たり' }, runner:{ type:'近接', range:'近', hp:1750, atk:540, def:380, spd:4, normal:'突進' },
  shooter:{ type:'遠距離', range:'中', hp:1750, atk:600, def:400, spd:3, normal:'弾を撃つ' }, caster:{ type:'範囲', range:'中', hp:1750, atk:600, def:400, spd:3, normal:'魔法' } };
const MOB_DEF = { fire:['火',['ひだるま','ほのおイタチ','ひのこ'],'shooter'], water:['水',['しずくスライム','はねざかな','あわクラゲ'],'caster'], wind:['風',['わたげもこ','かぜツバメ','はっぱぼうや'],'shooter'],
  earth:['土',['いわゴーレム','どろモグラ','きのこまどう'],'caster'], light:['光',['ほしもち','ひかりウサギ','てんしだま'],'shooter'], dark:['闇',['かげぼうし','やみコウモリ','ひとつめおばけ'],'caster'] };
const mkMob = (id, name, el, role) => { const R = MOB_ROLE[role], sk = { name:'', desc:'', ct:9 };
  return { id:'mob_' + id, name, el, rar:3, ...R, s1:sk, s2:sk, sp:{ name:'', desc:'' }, ps:{ name:'', desc:'' }, tribe:'', faction:'', sprite:`img/mob/${id}.png`, portrait:`img/mob/${id}.png`, mob:true }; };
const MOBS = {};
for (const k in MOB_DEF) { const [el, names, rk] = MOB_DEF[k]; MOBS[el] = { grunt:mkMob(k + '_grunt', names[0], el, 'grunt'), runner:mkMob(k + '_runner', names[1], el, 'runner'), ranged:mkMob(k + '_ranged', names[2], el, rk) }; }
const TREASURE_MOB = { ...mkMob('treasure', 'お宝の精', '光', 'runner') };
// stage pools are still written in terms of characters; each one becomes the mob of the same element and fighting style
const mobFor = c => c.mob ? c : MOBS[c.el][c.type === '近接' ? (c.spd >= 4 ? 'runner' : 'grunt') : 'ranged'];
const $ = s => document.querySelector(s);
const AU = () => ZA.audio;
const EL = ['火','水','風','土','光','闇'];
const ELC = {火:0xff7a4d,水:0x3fa7ff,風:0x43d38e,土:0xd1a15f,光:0xffd84a,闇:0xa07cff};
const css = k => '#' + ELC[k].toString(16).padStart(6, '0');
const BEATS = {火:'風',風:'土',土:'水',水:'火',光:'闇',闇:'光'};
const elemMul = (a, d) => BEATS[a] === d ? 1.3 : (BEATS[d] === a && a !== '光' && a !== '闇') ? 0.8 : 1;
let reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;

/* ============ THEMES / STAGES ============ */
const THEMES = [
 {ground:['#f6e6bf','#ecd7a6'],sky:['#7cc8ff','#e6f6ff'],prop:'rock',far:'#a7d8f0',mote:0xffffff, sun:[0xfff4e0,.75],hemi:[0xdff3ff,0xb8a27a,.78],tint:[1,1,1],weather:'spray',decor:['bubble','rock'],water:0x4fb6e8,grass:0x9fd6a0},
 {ground:['#d3f0df','#bde6cd'],sky:['#8fd8ff','#f2fff7'],prop:'crystal',far:'#bfe8d6',mote:0xc8ffe0, sun:[0xffffff,.7],hemi:[0xe6fff0,0x9fcfb0,.85],tint:[1,1,1],weather:'feather',decor:['feather','leaf'],grass:0x7fcf96},
 {ground:['#cdb48c','#bba176'],sky:['#e9a86b','#fbe6c3'],prop:'pillar',far:'#d9b48a',mote:0xffe1a8, sun:[0xffc58a,.85],hemi:[0xffe0c0,0x8a6a5a,.72],tint:[1,.96,.9],weather:'ember',decor:['rock','rune'],grass:0xb89a6a},
 {ground:['#c2e6aa','#acd892'],sky:['#9fe0b4','#f7ffe8'],prop:'tree',far:'#9fcf9a',mote:0xfff6a0, sun:[0xfff6d8,.7],hemi:[0xe8ffe0,0x6f9a6a,.82],tint:[1,1,.97],weather:'petal',decor:['petal','leaf'],grass:0x6fbf6a},
 {ground:['#6f6790','#605880'],sky:['#1e1840','#5c4c8c'],prop:'crystal',far:'#3c3266',mote:0xb48cff, sun:[0xb9a8ff,.6],hemi:[0x7a6ab8,0x2a2040,.8],tint:[.88,.86,1],weather:'firefly',decor:['wisp','rock'],grass:0x4a4078},
 {ground:['#ffd9e2','#ffc6d4'],sky:['#ffb3c7','#fff1d6'],prop:'candy',far:'#ffc9d6',mote:0xffffff, sun:[0xfff0f6,.7],hemi:[0xfff0f8,0xd8a8c0,.85],tint:[1,1,1],weather:'confetti',decor:['candy','star'],grass:0xffa8c4},
 {ground:['#fff3c8','#f6e3a4'],sky:['#ffe08a','#fffbea'],prop:'pillar',far:'#f2e2b0',mote:0xffe680, sun:[0xfff2c0,.78],hemi:[0xfffbe8,0xc8b880,.78],tint:[1,1,.96],weather:'sparkle',decor:['sparkle','petal'],grass:0xe8d890},
 {ground:['#2f2b56','#26234c'],sky:['#05040f','#2a2160'],prop:'crystal',far:'#1a1640',mote:0xff6bd0, sun:[0xff9be8,.55],hemi:[0x5a4aa8,0x120f2e,.75],tint:[.9,.86,1],weather:'void',decor:['rune','void'],grass:0x3a2f6a},
 {ground:['#e8f4ff','#d6e9fb'],sky:['#9cc4ff','#f4f9ff'],prop:'crystal',far:'#c9def5',mote:0xffffff, sun:[0xeaf4ff,.7],hemi:[0xeef5ff,0xa8b8d0,.8],tint:[.97,.99,1.03],weather:'snow',decor:['snow','shard'],grass:0xe8f2ff},
];
const RULES = {
  fast:{name:'俊足',desc:'敵の移動速度+35%'}, regen:{name:'再生',desc:'敵が毎秒HP1%回復'}, explode:{name:'自爆',desc:'敵が倒れると周囲が爆発'},
  elite:{name:'精鋭',desc:'雑魚敵のHP+70%・攻撃+20%'}, swarm:{name:'大群',desc:'敵の数が1.5倍'}, duo:{name:'双璧',desc:'ボスが2体'},
  timed:{name:'制限時間',desc:'120秒以内に全滅させる'}, healcut:{name:'回復半減',desc:'自分の回復量が半分'}, bulky:{name:'重装',desc:'敵の防御+40%'},
};
const CHAPTERS = [
 {name:'はじまりの全界', rar:4},
 {name:'零古峰の異変', rar:4},
 {name:'お菓子と妖精の国', rar:4},
 {name:'祭りの全界', rar:5},
 {name:'全界の果て', rar:5},
];
const S_ = (ch,name,el,boss,theme,pool,rules=[],boss2=null)=>({ch,name,el,boss,boss2,theme,pool,rules});
const STAGES = [
 S_(0,'クミ海軍の浜辺','水','0187',0,c=>c.tribe==='クマノミ'&&c.rar<=4),
 S_(0,'零峰の空中庭園','風','0552',1,c=>c.el==='風'),
 S_(0,'シェッキ星の古代遺跡','土','0175',2,c=>c.el==='土'&&c.rar<=4),
 S_(0,'妖精の森','光','0271',3,c=>c.el==='光'||c.tribe==='おもち'),
 S_(0,'Zランクの沼地','闇','0333',4,c=>c.el==='闇'||c.tribe==='いるるん'),
 S_(0,'お菓子工房','火','0666',5,c=>c.tribe==='ぐだ'||c.el==='火'||/菓|糖|チョコ|まかろん|ばにら/.test(c.name)),
 S_(0,'神域','光','0777',6,c=>c.rar>=4&&c.el!=='闇'),
 S_(0,'対消滅の果て','闇','1000',7,c=>c.rar>=5),
 S_(1,'零峰の麓','風','0023',1,c=>c.faction==='零峰'||c.el==='風'),
 S_(1,'古代の参道','土','0160',2,c=>c.el==='土'&&c.rar<=4),
 S_(1,'クドミ海軍前線','土','0152',0,c=>/クドミ|クミ/.test(c.faction)),
 S_(1,'雪翼の渓谷','風','0165',8,c=>c.faction==='シェッキ星'||c.el==='風',['fast']),
 S_(1,'埖々芥々の森','土','0163',3,c=>c.el==='土'||c.tribe==='おもち'),
 S_(1,'白き雷の祭壇','風','0186',6,c=>c.el==='風'&&c.rar<=4),
 S_(1,'憶界の海溝','水','0261',0,c=>c.el==='水'&&c.rar<=4,['swarm']),
 S_(1,'零古峰・頂','土','0150',2,c=>c.el==='土'||c.faction==='零古峰',['bulky']),
 S_(2,'キタコタ商店街','闇','0038',5,c=>c.tribe==='ぐだ'||c.faction==='キタコタ'),
 S_(2,'もちもち平原','土','0162',3,c=>c.tribe==='おもち'||c.el==='土'),
 S_(2,'飴界の入口','水','0266',8,c=>c.el==='水'||c.el==='光',['regen']),
 S_(2,'妖精の泉','光','0248',3,c=>c.el==='光'),
 S_(2,'Zランク墓所・深部','闇','0229',4,c=>c.el==='闇'||c.tribe==='いるるん',['explode']),
 S_(2,'原点の糖蜜工場','水','0179',5,c=>c.faction==='原点(オリジン)'||c.tribe==='クマノミ'),
 S_(2,'たろうの食卓','火','0472',5,c=>/食|菓|糖|まかろん|ばにら|らむね|もち/.test(c.name+c.tribe)||c.tribe==='ぐだ',['swarm']),
 S_(2,'幼界の玉座','光','0271',3,c=>c.el==='光',['elite'],'0300'),
 S_(3,'聖夜の広場','水','EV-001',8,c=>c.rar>=3&&c.el==='水'),
 S_(3,'クリスマスの雪原','土','EV-002',8,c=>c.el==='土',['elite']),
 S_(3,'真夏の砂浜','水','EV-003',0,c=>c.el==='水'),
 S_(3,'バレンタインの工房','土','EV-004',5,c=>c.tribe==='ぐだ'||c.el==='火',['regen']),
 S_(3,'1.5周年記念祭','風','EV-005',6,c=>c.rar>=4),
 S_(3,'冬服の帰り道','水','EV-006',8,c=>c.el==='水'||c.el==='土',['fast']),
 S_(3,'渚の神域','水','EV-007',6,c=>c.el==='水'||c.el==='光',['healcut']),
 S_(3,'チョコ作りの厨房','火','EV-010',5,c=>c.rar>=4,['elite'],'EV-004'),
 S_(4,'びっくり箱の迷宮','水','EV-008',4,c=>c.rar>=4,['explode']),
 S_(4,'ホワイトデーの約束','光','EV-009',5,c=>c.rar>=4,['fast']),
 S_(4,'バニーの舞台','光','EV-011',6,c=>c.rar>=4,['swarm']),
 S_(4,'断罪の時計塔','闇','0333',4,c=>c.rar>=4,['bulky','regen']),
 S_(4,'仢約の厨房','火','0666',5,c=>c.rar>=4,['healcut','fast']),
 S_(4,'神域・最奥','光','0777',6,c=>c.rar>=5,['elite']),
 S_(4,'対消滅の特異点','闇','1000',7,c=>c.rar>=5,['explode','swarm']),
 S_(4,'多元軌跡の果て','水','3152',7,c=>c.rar>=5,['elite','regen'],'0175'),
];
// power curve: steep in chapter 1, gentler afterwards
const stageX = i => i < 8 ? i : 7 + (i - 7) * .35;
const DIFF = [
  {name:'ノーマル',hp:1,atk:1,add:0},
  {name:'ハード',hp:2.1,atk:1.55,add:12},
  {name:'ヘル',hp:3.8,atk:2.2,add:26},
];
const recLv = (x, d) => Math.round(1 + x * 2.7 + DIFF[d].add);
const kFor = (x, dm={hp:1,atk:1}) => ({ hp:.2*(1+.24*x)*dm.hp, atk:.24*(1+.13*x)*dm.atk, def:.6+.045*x });
ZA.data = { STAGES, CHAPTERS, RULES, THEMES, DIFF, EL, ELC, css, byId, BEATS, stageX, recLv, kFor };

/* ============ THREE ============ */
const canvas = $('#gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputEncoding = THREE.sRGBEncoding;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(38, 1, .1, 400);
const hemi = new THREE.HemisphereLight(0xffffff, 0x8a88b8, .9); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffffff, .6); sun.position.set(8, 16, 10); scene.add(sun);
/* ---- quality, selective bloom, shadows ---- */
const BLOOM = 1;
const QSET = {
  high:{ pr:2,   shadow:2048, bloom:true,  half:false, fx:1,   weather:240, decor:1,  msaa:true  },
  mid: { pr:1.5, shadow:1024, bloom:true,  half:true,  fx:.7,  weather:150, decor:.7, msaa:false },
  low: { pr:1,   shadow:0,    bloom:false, half:true,  fx:.45, weather:70,  decor:.4, msaa:false },
};
const Q = { level:'high', ...QSET.high };
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
sun.shadow.bias = -.0006; sun.shadow.normalBias = .03;
Object.assign(sun.shadow.camera, { left:-17, right:17, top:17, bottom:-17, near:1, far:70 });
scene.add(sun.target);
var bloomComposer = null, finalComposer = null;
const hasPost = !!(THREE.EffectComposer && THREE.UnrealBloomPass && THREE.RenderPass && THREE.ShaderPass);
function bloomify(o){ o.traverse(x => x.layers.enable(BLOOM)); return o; }
function postRT(w, h, msaa){
  const opt = { minFilter:THREE.LinearFilter, magFilter:THREE.LinearFilter, format:THREE.RGBAFormat, type:renderer.capabilities.isWebGL2 ? THREE.HalfFloatType : THREE.UnsignedByteType };
  return msaa && renderer.capabilities.isWebGL2 && THREE.WebGLMultisampleRenderTarget ? new THREE.WebGLMultisampleRenderTarget(w, h, opt) : new THREE.WebGLRenderTarget(w, h, opt);
}
function buildPost(){
  for (const c of [bloomComposer, finalComposer]) {
    if (!c) continue;
    for (const pass of c.passes) { pass.dispose?.(); pass.material?.dispose(); }
    c.renderTarget1.dispose(); c.renderTarget2.dispose();
  }
  bloomComposer = finalComposer = null;
  if (!hasPost || !Q.bloom) return;
  const w = innerWidth, h = innerHeight, pr = renderer.getPixelRatio(), bs = Q.half ? .5 : 1;
  bloomComposer = new THREE.EffectComposer(renderer, postRT(w * pr * bs, h * pr * bs, false)); bloomComposer.renderToScreen = false;
  bloomComposer.setPixelRatio(pr * bs); bloomComposer.setSize(w, h);
  bloomComposer.addPass(new THREE.RenderPass(scene, camera));
  bloomComposer.addPass(new THREE.UnrealBloomPass(new THREE.Vector2(w * bs, h * bs), .62, .45, .14));
  finalComposer = new THREE.EffectComposer(renderer, postRT(w * pr, h * pr, Q.msaa));
  finalComposer.setPixelRatio(pr); finalComposer.setSize(w, h);
  finalComposer.addPass(new THREE.RenderPass(scene, camera));
  const mix = new THREE.ShaderPass(new THREE.ShaderMaterial({
    uniforms:{ baseTexture:{ value:null }, bloomTexture:{ value:bloomComposer.renderTarget2.texture }, vig:{ value:.24 }, sat:{ value:1.1 } },
    vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform sampler2D baseTexture,bloomTexture;uniform float vig,sat;varying vec2 vUv;
      void main(){vec3 c=texture2D(baseTexture,vUv).rgb+texture2D(bloomTexture,vUv).rgb;
        c=pow(c,vec3(1.06));float l=dot(c,vec3(.299,.587,.114));c=mix(vec3(l),c,sat);vec2 d=vUv-.5;c*=1.-vig*dot(d,d)*2.4;
        gl_FragColor=linearToOutputTexel(vec4(c,1.));}` }), 'baseTexture');
  mix.needsSwap = true; finalComposer.addPass(mix);
}
function renderScene(){
  if (!finalComposer){ renderer.render(scene, camera); return; }
  const fog = scene.fog; scene.fog = null; camera.layers.set(BLOOM); bloomComposer.render();
  scene.fog = fog; camera.layers.set(0); finalComposer.render();
}
function resize(){ const w=innerWidth,h=innerHeight; renderer.setSize(w,h,false); camera.aspect=w/h; camera.updateProjectionMatrix(); if(bloomComposer||Q.bloom)buildPost(); }
addEventListener('resize', resize);
function setQuality(level){
  Object.assign(Q, QSET[level] || QSET.high, { level });
  renderer.setPixelRatio(Math.min(devicePixelRatio, Q.pr));
  renderer.shadowMap.enabled = Q.shadow > 0; sun.castShadow = Q.shadow > 0;
  if (Q.shadow){ sun.shadow.mapSize.set(Q.shadow, Q.shadow); if (sun.shadow.map){ sun.shadow.map.dispose(); sun.shadow.map = null; } }
  scene.traverse(o => { if (o.material) [].concat(o.material).forEach(m => m.needsUpdate = true); });
  resize();
  if (typeof world !== 'undefined' && world && world.userData.theme) buildWeather(world.userData.theme);
}
renderer.setPixelRatio(Math.min(devicePixelRatio, Q.pr)); resize();
ZA.gfx = { renderer, scene, camera };

const loader = new THREE.TextureLoader(); const texCache = {};
function getTex(src){ if(!texCache[src]){ const t=loader.load(src); t.encoding=THREE.sRGBEncoding; t.anisotropy=4; texCache[src]=t; } return texCache[src]; }
const planeGeo = new THREE.PlaneGeometry(1,1); planeGeo.translate(0,.5,0);
const OUT = 1.1; const outlineGeo = new THREE.PlaneGeometry(OUT,OUT); outlineGeo.translate(0,.5,0);
const discGeo = new THREE.CircleGeometry(1,32); discGeo.rotateX(-Math.PI/2);
const ringGeo = new THREE.RingGeometry(.86,1,56); ringGeo.rotateX(-Math.PI/2);
const sphereGeo = new THREE.SphereGeometry(1,12,10);
const SHARED = new Set([planeGeo,outlineGeo,discGeo,ringGeo,sphereGeo]);
function canvasTex(w,h,draw){ const c=document.createElement('canvas'); c.width=w; c.height=h; draw(c.getContext('2d'),w,h); const t=new THREE.CanvasTexture(c); return t; }
const GLOW = canvasTex(64,64,(g)=>{const r=g.createRadialGradient(32,32,0,32,32,32);r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(.3,'rgba(255,255,255,.65)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,64,64)});
const STAR = canvasTex(64,64,(g)=>{g.translate(32,32);g.fillStyle='#fff';g.beginPath();for(let i=0;i<8;i++){const a=i/8*Math.PI*2,r=i%2?6:30;g.lineTo(Math.cos(a)*r,Math.sin(a)*r)}g.fill();const r=g.createRadialGradient(0,0,0,0,0,20);r.addColorStop(0,'rgba(255,255,255,.9)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(-32,-32,64,64)});
const toonGrad = canvasTex(4,1,(g)=>{['#777','#aaa','#ddd','#fff'].forEach((c,i)=>{g.fillStyle=c;g.fillRect(i,0,1,1)})}); toonGrad.minFilter=toonGrad.magFilter=THREE.NearestFilter;
const toon = color => new THREE.MeshToonMaterial({ color, gradientMap: toonGrad });

// outline material: dilated silhouette of the sprite's alpha
function outlineMat(map, color){
  return new THREE.ShaderMaterial({
    uniforms:{ map:{value:map}, color:{value:new THREE.Color(color).convertSRGBToLinear()}, k:{value:OUT}, r:{value:.018}, opacity:{value:1} },
    vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform sampler2D map;uniform vec3 color;uniform float k,r,opacity;varying vec2 vUv;
      float A(vec2 p){if(p.x<0.||p.y<0.||p.x>1.||p.y>1.)return 0.;return texture2D(map,p).a;}
      void main(){vec2 u=(vUv-.5)*k+.5;if(u.x<0.||u.y<0.||u.x>1.||u.y>1.)discard;float a=0.;
        for(int i=0;i<12;i++){float t=float(i)/12.*6.2832;a=max(a,A(u+vec2(cos(t),sin(t))*r));}
        if(a<.35)discard;gl_FragColor=vec4(color,opacity);gl_FragColor=linearToOutputTexel(gl_FragColor);}`,
    transparent:true, side:THREE.DoubleSide, depthWrite:true });
}

/* ============ SKY / WORLD ============ */
const skyMat = new THREE.ShaderMaterial({ side:THREE.BackSide, depthWrite:false, uniforms:{top:{value:new THREE.Color()},bot:{value:new THREE.Color()}},
  vertexShader:`varying vec3 vP;void main(){vP=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`uniform vec3 top,bot;varying vec3 vP;void main(){float h=smoothstep(-.15,.6,vP.y);gl_FragColor=vec4(mix(bot,top,h),1.);gl_FragColor=linearToOutputTexel(gl_FragColor);}` });
const sky = new THREE.Mesh(new THREE.SphereGeometry(200,32,16), skyMat); scene.add(sky);
function setSky(top, bot){ skyMat.uniforms.top.value.set(top).convertSRGBToLinear(); skyMat.uniforms.bot.value.set(bot).convertSRGBToLinear(); }
setSky('#1c1a3d','#3a3591');

const OWN = new WeakSet();
const ARENA = 19; let world = null, motes = null, weather = null, clouds = [], waterTex = null, curTint = [1,1,1];
function disposeTree(o){ o.traverse(x=>{ if(x.geometry&&!SHARED.has(x.geometry))x.geometry.dispose(); if(x.material){ [].concat(x.material).forEach(m=>{ if(m.map&&OWN.has(m.map))m.map.dispose(); m.dispose(); }); } }); }
const CLOUD = canvasTex(256,128,(g,w,h)=>{ for(let i=0;i<14;i++){ const x=40+Math.random()*176, y=50+Math.random()*40, r=22+Math.random()*30; const q=g.createRadialGradient(x,y,0,x,y,r); q.addColorStop(0,'rgba(255,255,255,.9)'); q.addColorStop(1,'rgba(255,255,255,0)'); g.fillStyle=q; g.fillRect(0,0,w,h); } });
function buildWorld(st){
  if (world) { scene.remove(world); disposeTree(world); }
  world = new THREE.Group(); world.userData.theme = st; scene.add(world); clouds = []; waterTex = null;
  setSky(st.sky[0], st.sky[1]);
  scene.fog = new THREE.Fog(st.sky[1], 40, 125);
  sun.color.setHex(st.sun ? st.sun[0] : 0xffffff); sun.intensity = st.sun ? st.sun[1] : .6;
  if (st.hemi){ hemi.color.setHex(st.hemi[0]); hemi.groundColor.setHex(st.hemi[1]); hemi.intensity = st.hemi[2]; }
  curTint = st.tint || [1,1,1];
  const col = new THREE.Color(ELC[st.el]);
  // floor
  const tex = canvasTex(1024,1024,(g,w)=>{
    g.fillStyle=st.ground[0];g.fillRect(0,0,w,w);
    const n=16,s=w/n;for(let y=0;y<n;y++)for(let x=0;x<n;x++){if((x+y)%2){g.fillStyle=st.ground[1];g.fillRect(x*s,y*s,s,s)}
      const q=g.createLinearGradient(x*s,y*s,x*s+s,y*s+s); q.addColorStop(0,'rgba(255,255,255,.10)'); q.addColorStop(.5,'rgba(255,255,255,0)'); q.addColorStop(1,'rgba(0,0,0,.06)'); g.fillStyle=q; g.fillRect(x*s,y*s,s,s);}
    g.strokeStyle='rgba(255,255,255,.14)';g.lineWidth=1.5;for(let i=0;i<=n;i++){g.beginPath();g.moveTo(i*s,0);g.lineTo(i*s,w);g.stroke();g.beginPath();g.moveTo(0,i*s);g.lineTo(w,i*s);g.stroke()}
    for(let i=0;i<2600;i++){g.fillStyle=`rgba(${Math.random()<.5?'255,255,255':'0,0,0'},${Math.random()*.05})`;const r=1+Math.random()*4;g.fillRect(Math.random()*w,Math.random()*w,r,r)}
    g.save();g.translate(w/2,w/2);g.strokeStyle='rgba(255,255,255,.38)';g.lineWidth=6;
    for(const r of[w*.42,w*.34]){g.beginPath();g.arc(0,0,r,0,7);g.stroke()}
    for(let i=0;i<6;i++){g.rotate(Math.PI/3);g.beginPath();g.moveTo(0,w*.34);g.lineTo(0,w*.42);g.stroke()}
    g.lineWidth=3;g.setLineDash([10,14]);g.beginPath();g.arc(0,0,w*.2,0,7);g.stroke();
    // Etched compass rose and inlaid edge markers, baked once with the floor.
    g.setLineDash([]);
    for(let i=0;i<16;i++){
      g.rotate(Math.PI/8);
      const tip=w*(i%2?.117:.173);
      g.beginPath();g.moveTo(0,tip);g.lineTo(-14,42);g.lineTo(0,23);g.lineTo(14,42);g.closePath();
      g.fillStyle='rgba(33,53,103,.13)';g.fill();
      g.beginPath();g.moveTo(0,tip);g.lineTo(-14,42);g.lineTo(0,23);
      g.fillStyle='rgba(255,255,255,.42)';g.fill();
      g.beginPath();g.moveTo(0,w*.38-13);g.lineTo(8,w*.38);g.lineTo(0,w*.38+13);g.lineTo(-8,w*.38);g.closePath();g.fill();
    }
    g.strokeStyle='rgba(34,47,90,.16)';g.lineWidth=2;
    for(const r of [.19,.33,.43,.47]){g.beginPath();g.arc(0,0,w*r,0,Math.PI*2);g.stroke()}
    g.restore();
    const v=g.createRadialGradient(w/2,w/2,w*.32,w/2,w/2,w*.5);v.addColorStop(0,'rgba(0,0,0,0)');v.addColorStop(1,'rgba(0,0,0,.22)');g.fillStyle=v;g.fillRect(0,0,w,w);
  });
  tex.encoding = THREE.sRGBEncoding; tex.anisotropy = 8; OWN.add(tex);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(ARENA+1,96), new THREE.MeshLambertMaterial({ map:tex, color:0xdde4fa }));
  floor.rotation.x = -Math.PI/2; floor.receiveShadow = true; world.add(floor);
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(ARENA+1.3,ARENA+2.2,1.6,96,1,true), toon(new THREE.Color(st.ground[1]).multiplyScalar(.82)));
  plinth.position.y = -.8; plinth.receiveShadow = true; world.add(plinth);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(ARENA+1.15,.22,8,128), new THREE.MeshBasicMaterial({ color:col })); rim.rotation.x = Math.PI/2; rim.position.y = .05; world.add(rim);
  const glow = new THREE.Mesh(new THREE.RingGeometry(ARENA+.4,ARENA+2.4,96), new THREE.MeshBasicMaterial({ color:col, transparent:true, opacity:.22, depthWrite:false, blending:THREE.AdditiveBlending }));
  glow.rotation.x = -Math.PI/2; glow.position.y = .03; world.add(glow);
  // rim lanterns
  for (let i=0;i<12;i++){ const a=i/12*Math.PI*2; const l=new THREE.Mesh(new THREE.OctahedronGeometry(.32), new THREE.MeshBasicMaterial({ color:col.clone().lerp(new THREE.Color(0xffffff),.5) }));
    l.position.set(Math.cos(a)*(ARENA+1.15), .55, Math.sin(a)*(ARENA+1.15)); l.userData.spin = .8 + Math.random(); world.add(bloomify(l)); }
  // lower ground or water
  if (st.water){
    waterTex = canvasTex(256,256,(g,w)=>{ g.fillStyle='#'+st.water.toString(16).padStart(6,'0'); g.fillRect(0,0,w,w);
      for(let i=0;i<70;i++){ g.strokeStyle=`rgba(255,255,255,${.12+Math.random()*.25})`; g.lineWidth=2+Math.random()*2; const x=Math.random()*w,y=Math.random()*w,l=10+Math.random()*30; g.beginPath(); g.moveTo(x,y); g.quadraticCurveTo(x+l/2,y-4,x+l,y); g.stroke(); } });
    OWN.add(waterTex); waterTex.encoding = THREE.sRGBEncoding; waterTex.wrapS = waterTex.wrapT = THREE.RepeatWrapping; waterTex.repeat.set(26,26);
    const wat = new THREE.Mesh(new THREE.CircleGeometry(170,64), new THREE.MeshLambertMaterial({ map:waterTex })); wat.rotation.x = -Math.PI/2; wat.position.y = -1.3; wat.receiveShadow = true; world.add(wat);
    const foam = new THREE.Mesh(new THREE.RingGeometry(ARENA+2.1,ARENA+3.2,96), new THREE.MeshBasicMaterial({ color:0xffffff, transparent:true, opacity:.55, depthWrite:false })); foam.rotation.x=-Math.PI/2; foam.position.y=-1.25; foam.userData.foam=1; world.add(foam);
  } else {
    const lowG = new THREE.Mesh(new THREE.CircleGeometry(170,64), new THREE.MeshLambertMaterial({ color:new THREE.Color(st.far) }));
    lowG.rotation.x = -Math.PI/2; lowG.position.y = -1.6; lowG.receiveShadow = true; world.add(lowG);
  }
  // grass tufts / spikes around the plinth
  const tufts = Math.round(420 * Q.decor), tg = new THREE.ConeGeometry(.14, .9, 4); tg.translate(0,.45,0);
  const tm = new THREE.InstancedMesh(tg, toon(st.grass || 0x9fd6a0), tufts), d = new THREE.Object3D(), tc = new THREE.Color();
  for (let i=0;i<tufts;i++){ const a=Math.random()*Math.PI*2, r=ARENA+2.6+Math.pow(Math.random(),1.6)*16;
    d.position.set(Math.cos(a)*r, st.water?-1.3:-1.6, Math.sin(a)*r); d.rotation.set((Math.random()-.5)*.5,Math.random()*3,(Math.random()-.5)*.5); d.scale.setScalar(.6+Math.random()*1.1); d.updateMatrix(); tm.setMatrixAt(i,d.matrix);
    tm.setColorAt(i, tc.setHex(st.grass||0x9fd6a0).offsetHSL((Math.random()-.5)*.04,0,(Math.random()-.5)*.12)); }
  if (!st.water) world.add(tm); else { tg.dispose(); tm.material.dispose(); }
  // floor decals
  const dec = (st.decor || []).slice(0,2);
  dec.forEach((gname, j) => { const n = Math.round(26 * Q.decor), mat = new THREE.MeshLambertMaterial({ map:gtex(gname), transparent:true, opacity:.55, alphaTest:.25, depthWrite:false });
    mat.userData.keep = false; const g = new THREE.PlaneGeometry(1,1); g.rotateX(-Math.PI/2); const im = new THREE.InstancedMesh(g, mat, n);
    for (let i=0;i<n;i++){ const a=Math.random()*Math.PI*2, r=3+Math.sqrt(Math.random())*(ARENA-3.5); d.position.set(Math.cos(a)*r,.015+j*.002,Math.sin(a)*r); d.rotation.set(0,Math.random()*6.3,0); d.scale.setScalar(.45+Math.random()*.6); d.updateMatrix(); im.setMatrixAt(i,d.matrix); }
    im.receiveShadow = true; world.add(im); });
  // distant silhouettes
  for (let i=0;i<30;i++){ const a=i/30*Math.PI*2+Math.random()*.2, r=72+Math.random()*34, h=10+Math.random()*26;
    const m=new THREE.Mesh(st.prop==='tree'?new THREE.ConeGeometry(6+Math.random()*5,h,7):st.prop==='crystal'?new THREE.OctahedronGeometry(h*.4):new THREE.ConeGeometry(10+Math.random()*8,h,5),
      new THREE.MeshBasicMaterial({ color:new THREE.Color(st.far).lerp(new THREE.Color(st.sky[1]),.2+.25*(r-72)/34) }));
    m.position.set(Math.cos(a)*r, h/2-2, Math.sin(a)*r); if(st.prop==='crystal')m.scale.y=2; world.add(m); }
  // clouds
  const night = (st.hemi && st.hemi[2] < .81 && st.sky[0].match(/^#[0-3]/));
  for (let i=0;i<10;i++){ const c = new THREE.Sprite(new THREE.SpriteMaterial({ map:CLOUD, transparent:true, depthWrite:false, opacity:night?.25:.8, color:new THREE.Color(st.sky[1]).lerp(new THREE.Color(0xffffff),.6), fog:false }));
    const a=Math.random()*Math.PI*2, r=90+Math.random()*50; c.position.set(Math.cos(a)*r, 22+Math.random()*22, Math.sin(a)*r); c.scale.set(40+Math.random()*30, 16+Math.random()*10, 1); c.userData.a=a; c.userData.r=r; c.userData.v=(.004+Math.random()*.006)*(Math.random()<.5?1:-1); world.add(c); clouds.push(c); }
  // props
  for (let i=0;i<22;i++){
    const a=i/22*Math.PI*2+.13, r=ARENA+3.5+Math.random()*6, x=Math.cos(a)*r, z=Math.sin(a)*r; let m, glowy=false;
    const tint = col.clone().lerp(new THREE.Color(0xffffff),.35+Math.random()*.3);
    if (st.prop==='pillar'){ m=new THREE.Group(); const h=4+Math.random()*5; const p=new THREE.Mesh(new THREE.CylinderGeometry(.7,.8,h,12),toon(0xf3ead8)); p.position.y=h/2-1.6; const cap=new THREE.Mesh(new THREE.BoxGeometry(2,.5,2),toon(0xf8f1e2)); cap.position.y=h-1.4; m.add(p); if(Math.random()<.7)m.add(cap); }
    else if (st.prop==='tree'){ m=new THREE.Group(); const tr=new THREE.Mesh(new THREE.CylinderGeometry(.25,.4,2,8),toon(0x8a6a4a)); tr.position.y=-.6; m.add(tr);
      for(let k=0;k<3;k++){const cn=new THREE.Mesh(new THREE.ConeGeometry(1.8-k*.4,2,9),toon(new THREE.Color(0x6cc07a).offsetHSL(Math.random()*.04,0,k*.04)));cn.position.y=.8+k*1.1;m.add(cn)} m.scale.setScalar(.9+Math.random()*.7); }
    else if (st.prop==='crystal'){ glowy=true; m=new THREE.Group(); for(let k=0;k<3;k++){const c=new THREE.Mesh(new THREE.OctahedronGeometry(.6+Math.random()*.8),new THREE.MeshBasicMaterial({color:tint}));c.scale.y=2.2;c.position.set((Math.random()-.5)*2,.4,(Math.random()-.5)*2);c.rotation.z=(Math.random()-.5)*.6;m.add(c)} }
    else if (st.prop==='candy'){ m=new THREE.Group(); const s=new THREE.Mesh(new THREE.CylinderGeometry(.12,.12,3.4,6),toon(0xffffff)); s.position.y=-.2; const b=new THREE.Mesh(new THREE.TorusGeometry(.8,.45,10,20),toon([0xff8fb1,0xffd166,0x8fd6ff,0xb59cff][i%4])); b.position.y=1.9; m.add(s,b); m.rotation.y=Math.random()*3; }
    else { m=new THREE.Mesh(new THREE.DodecahedronGeometry(1+Math.random()*1.3),toon(0xa6aec0)); m.position.y=-.9; m.scale.y=.75; }
    m.position.x=x; m.position.z=z; m.traverse(o=>{ o.castShadow=true; o.receiveShadow=true; }); world.add(m);
  }
  buildWeather(st);
}
const WX = {
  spray:   { g:'sparkle', c:0xffffff, size:.32, vy:-.25, sway:.4 },
  feather: { g:'feather', c:0xffffff, size:.7,  vy:-.6,  sway:1.2 },
  ember:   { g:null,      c:0xffa25a, size:.35, vy:.9,   sway:.5,  bloom:true },
  petal:   { g:'petal',   c:0xffffff, size:.55, vy:-.8,  sway:1.4 },
  firefly: { g:null,      c:0xc9ff8a, size:.4,  vy:.15,  sway:.9,  bloom:true, blink:true },
  confetti:{ g:'star',    c:0xffffff, size:.45, vy:-1.1, sway:1 },
  sparkle: { g:'sparkle', c:0xfff0a0, size:.45, vy:.25,  sway:.4,  bloom:true, blink:true },
  void:    { g:null,      c:0xff6bd0, size:.4,  vy:1.2,  sway:.3,  bloom:true },
  snow:    { g:'snow',    c:0xffffff, size:.45, vy:-1.3, sway:.8 },
};
function buildWeather(st){
  if (weather){ world && world.remove(weather); weather.geometry.dispose(); weather.material.dispose(); weather = null; }
  const W = WX[st.weather] || WX.sparkle, N = Q.weather, pos = new Float32Array(N*3), ph = new Float32Array(N);
  for (let i=0;i<N;i++){ pos[i*3]=(Math.random()-.5)*56; pos[i*3+1]=Math.random()*16; pos[i*3+2]=(Math.random()-.5)*56; ph[i]=Math.random()*6.3; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos,3));
  weather = new THREE.Points(g, new THREE.PointsMaterial({ map:W.g?gtex(W.g):GLOW, color:W.c, size:W.size, transparent:true, opacity:.9, depthWrite:false, blending:W.bloom?THREE.AdditiveBlending:THREE.NormalBlending }));
  weather.userData = { W, ph }; weather.frustumCulled = false; if (W.bloom) bloomify(weather);
  world.add(weather);
}
function animateWorld(dt){
  if (!world) return; const t = performance.now() / 1000;
  if (weather){ const { W, ph } = weather.userData, p = weather.geometry.attributes.position, cx = camLook.x, cz = camLook.z;
    for (let i=0;i<p.count;i++){ let x=p.getX(i), y=p.getY(i)+W.vy*dt*(.7+(i%5)*.12), z=p.getZ(i);
      x += Math.sin(t*.8+ph[i])*W.sway*dt; z += Math.cos(t*.6+ph[i])*W.sway*.5*dt;
      if (y < 0) y += 16; if (y > 16) y -= 16;
      if (x - cx > 28) x -= 56; if (x - cx < -28) x += 56; if (z - cz > 28) z -= 56; if (z - cz < -28) z += 56;
      p.setXYZ(i, x, y, z); }
    p.needsUpdate = true; if (W.blink) weather.material.opacity = .65 + .3 * Math.sin(t*3); }
  for (const c of clouds){ c.userData.a += c.userData.v * dt; c.position.x = Math.cos(c.userData.a)*c.userData.r; c.position.z = Math.sin(c.userData.a)*c.userData.r; }
  if (waterTex){ waterTex.offset.x = (t*.012)%1; waterTex.offset.y = (Math.sin(t*.3)*.02); }
  world.children.forEach(o => { if (o.userData.spin){ o.rotation.y += dt*o.userData.spin; o.position.y = .55 + Math.sin(t*2+o.userData.spin*5)*.12; } if (o.userData.foam) o.material.opacity = .4 + .2*Math.sin(t*1.5); });
}

/* ============ PARSING (skills/passives) ============ */
const num=(re,s,d=0)=>{const m=s.match(re);return m&&m[1]!=null?parseFloat(m[1]):d};
function parseAction(desc,isSp){
  const a={desc};
  const each=num(/各(\d+)%/,desc), total=num(/計(\d+)%/,desc), single=num(/(\d+)%ダメージ/,desc);
  a.hits=Math.max(1,num(/(\d+)(?:発|連|体同時)/,desc,0)||num(/(\d+)本/,desc,0)||1);
  if(/召喚/.test(desc)) a.hits=1;
  if(each) a.mult=each/100; else if(total) a.mult=total/100/a.hits; else if(single){a.mult=single/100;if(!/連/.test(desc))a.hits=1}
  a.dur=num(/(\d+(?:\.\d+)?)秒間/,desc,0);
  a.cc=num(/(\d+(?:\.\d+)?)秒(?:スタン|拘束|凍結|怯み)/,desc,0)||(/(凍結|スタン|拘束|怯み)/.test(desc)?1:0);
  if(/30%で凍結/.test(desc))a.ccChance=.3;
  a.para=/麻痺/.test(desc);a.slow=/鈍足/.test(desc);a.dot=/(やけど|瘴気|オーブン|腐敗)/.test(desc);a.vuln=num(/被ダメージ\+(\d+)%/,desc,0)/100;a.weaken=num(/攻撃力-(\d+)%/,desc,0)/100;
  a.knock=/ノックバック/.test(desc);a.pull=/引き寄せ/.test(desc);a.ignoreDef=/防御(?:・シールド)?無視/.test(desc);
  a.heal=num(/HP(\d+)%回復/,desc,0)/100; a.regen=num(/HP毎秒(\d+(?:\.\d+)?)%回復/,desc,0)/100;
  a.dr=num(/被ダメージ-(\d+)%/,desc,0)/100; if(!a.dr&&/(壁|バリア|ガード|反射)/.test(desc))a.dr=.7;
  a.spd=num(/移動速度\+(\d+)%/,desc,0)/100;
  a.atkUp=num(/(?:攻撃力|与ダメージ|威力)\+(\d+)%/,desc,0)/100; if(/威力2倍/.test(desc))a.atkUp=1;
  a.crit=/会心率100%/.test(desc)?1:num(/会心率\+(\d+)%/,desc,0)/100;
  a.dodge=num(/回避率\+(\d+)%/,desc,0)/100||num(/被弾の(\d+)%を回避/,desc,0)/100;
  a.invuln=/(無敵|透明)/.test(desc)?(num(/(\d+(?:\.\d+)?)秒(?:間)?(?:無敵|透明)/,desc,0)||.5):0;
  a.cdr=num(/CT-(\d+)%/,desc,0)/100;
  a.summon=/召喚/.test(desc)?Math.max(1,num(/(\d+)体/,desc,1)):0;
  a.item=/アイテム/.test(desc)?Math.max(1,num(/(\d+)個/,desc,1)):0;
  a.cleanse=/状態異常を解除/.test(desc);
  a.field=/フィールド|展開|神域|砂浜/.test(desc)&&!a.mult;
  if(/(瞬間移動|背後|位置を入れ替え)/.test(desc)) a.shape='blink';
  else if(/(突進|ダッシュ|斬り抜け|滑り込み|転がり|突撃|暴走|走り回)/.test(desc)) a.shape='dash';
  else if(/(跳|着地点|飛翔)/.test(desc)) a.shape='leap';
  else if(/扇状/.test(desc)) a.shape='fan';
  else if(/(貫通|レーザー|光線|直線|極太)/.test(desc)) a.shape='beam';
  else if(/(設置|沼|撒く|踏ん)/.test(desc)) a.shape='zone';
  else if(/追尾/.test(desc)) a.shape='homing';
  else if(/(周囲|ドーム|一面|乱舞|巨大化|回転|振り回)/.test(desc)) a.shape='nova';
  else if(/(指定地点|落と|降らせ|降り注|隕石|上空|雷を|落雷|撃ち下ろ|大波|大津波|大潮|嵐|吹雪|雪崩|竜巻|弾幕)/.test(desc)) a.shape='drop';
  else if(/(前方|斬|拳|パンチ|強打|噛み|叩|押しつぶ|プレス|殴)/.test(desc)) a.shape='cone';
  else a.shape='auto';
  if(isSp&&a.mult&&a.shape==='auto')a.shape='nova';
  if(a.mult&&a.hits>1&&a.shape==='auto')a.shape='multi';
  a.hasBuff=!!(a.heal||a.regen||a.dr||a.spd||a.atkUp||a.crit||a.dodge||a.cdr||a.field||a.cleanse||(a.invuln&&a.shape==='auto'));
  if(!a.mult&&!a.hasBuff&&!a.summon&&!a.item&&!['blink','leap','dash'].includes(a.shape)){a.atkUp=.2;a.dur=6;a.hasBuff=true}
  if(a.field&&!a.atkUp&&!a.regen&&!a.spd&&!a.crit){a.atkUp=.15;a.regen=.01}
  if(a.hasBuff&&!a.dur)a.dur=a.dr?3:6;
  if(isSp&&!a.mult&&a.hasBuff)a.dur=Math.max(a.dur,6);
  return a;
}
function parsePassive(desc){
  const m={desc,mods:[]};let cond=null;
  const hb=desc.match(/HP(\d+)%以下/); if(hb)cond={t:'hpBelow',v:+hb[1]/100};
  if(/HP満タン/.test(desc))cond={t:'hpFull'};
  const sf=desc.match(/戦闘開始から(\d+)秒間/); if(sf)cond={t:'startFor',v:+sf[1]};
  const sa=desc.match(/(\d+)秒後から/); if(sa)cond={t:'startAfter',v:+sa[1]};
  if(/被弾するまで/.test(desc))cond={t:'untilHit'};
  const nh=desc.match(/(\d+)秒間被弾しないと/); if(nh)cond={t:'notHit',v:+nh[1]};
  if(/(雨|凍結)フィールド上/.test(desc))cond={t:'field'};
  if(/状態異常中/.test(desc))cond={t:'statused'};
  const add=(k,v)=>m.mods.push({k,v,cond});let x;
  if((x=num(/与ダメージ\+(\d+)%/,desc)))add('dmg',x/100);
  if((x=num(/(?:^|・|、)攻撃\+(\d+)%/,desc)))add('atk',x/100);
  if((x=num(/防御\+(\d+)%/,desc)))add('def',x/100);
  if((x=num(/被ダメージ-(\d+)%/,desc)))add('dr',x/100);
  if((x=num(/会心率\+(\d+)%/,desc)))add('crit',x/100);
  if((x=num(/回避率\+(\d+)%/,desc)))add('dodge',x/100);
  if((x=num(/HP毎秒(\d+(?:\.\d+)?)%回復/,desc)))add('regen',x/100);
  if((x=num(/最大HP\+(\d+)%/,desc)))m.maxhp=x/100;
  if((x=num(/スキルの(?:防御無視率|威力)\+(\d+)%/,desc)))add(/防御無視/.test(desc)?'pierce':'skill',x/100);
  if((x=num(/与ダメージの(\d+)%を瘴気/,desc)))m.miasma=x/100;
  if((x=num(/攻撃力(\d+)%の固定ダメージ/,desc)))m.flat=x/100;
  const st=desc.match(/たび移動速度\+(\d+)%\(最大\+(\d+)%\)/); if(st)m.stack={per:+st[1]/100,max:+st[2]/100};
  else if((x=num(/移動速度\+(\d+)%/,desc)))add('spd',x/100);
  const er=desc.match(/(火|水|風|土|光|闇)属性ダメージ-(\d+)%/); if(er)m.resist={el:er[1],v:+er[2]/100};
  const ei=desc.match(/(火|水|風|土|光|闇)属性ダメージ(?:無効|を受けるとHP回復)/); if(ei)m.immune=ei[1];
  if(/無効/.test(desc)&&/(状態異常無効|凍結)/.test(desc))m.ccImmune=/状態異常無効/.test(desc)?'all':'freeze';
  if(/ノックバック無効|怯み無効/.test(desc))m.noKnock=true;
  if(/召喚/.test(desc))m.summonAt=hb?+hb[1]/100:.5;
  if(/一度だけHP(\d+)%回復/.test(desc))m.healOnce=num(/HP(\d+)%回復/,desc)/100;
  if(/アイテムを自動入手/.test(desc))m.itemEvery=num(/(\d+)秒ごと/,desc,30);
  if(/戦闘開始時、周囲の敵全員をオーブン/.test(desc))m.ovenStart=true;
  if(/戦闘開始時、周囲の敵を(\d+)%で凍結/.test(desc))m.freezeStart=num(/(\d+)%で凍結/,desc)/100;
  if(/近接攻撃を受けると(\d+)%/.test(desc))m.rot=num(/(\d+)%で相手/,desc)/100;
  if(/攻撃にノックバック/.test(desc))m.knockAll=true;
  return m;
}

/* ============ HUD helpers ============ */
const F = $('#float');
function weaponPopup(p,text){
  F.querySelector('.weapon-pop')?.remove();
  popup(p.pos,text,'info weapon-pop');
}
function popup(pos,text,cls=''){ const v=pos.clone(); v.y+=2.4+Math.random()*.4; v.project(camera); if(v.z>1)return;
  const d=document.createElement('div'); d.className='dmg '+cls; d.textContent=text;
  d.style.left=((v.x+1)/2*innerWidth+(Math.random()-.5)*30)+'px'; d.style.top=((1-v.y)/2*innerHeight)+'px'; F.appendChild(d);
  if(reduce){ setTimeout(()=>d.remove(),600); return; }
  d.animate([{transform:'translate(-50%,-50%) scale(1.6)',opacity:1},{transform:'translate(-50%,-80%) scale(1)',opacity:1,offset:.22},{transform:'translate(-50%,-190%) scale(.9)',opacity:0}],{duration:900,easing:'ease-out'}).onfinish=()=>d.remove(); }
function banner(t,sub,cls=''){ const d=document.createElement('div'); d.className='banner '+cls; d.innerHTML=t+(sub?`<small>${sub}</small>`:''); document.body.appendChild(d); setTimeout(()=>d.remove(),1800); }
function callout(t){ const d=document.createElement('div'); d.className='callout'; d.textContent=t; document.body.appendChild(d); setTimeout(()=>d.remove(),1500); }
function flash(col='#fff'){ if(reduce)return; const d=document.createElement('div'); d.className='flash'; d.style.background=col; document.body.appendChild(d); setTimeout(()=>d.remove(),400); }
function cutin(c,name,boss){ if(reduce){callout(name);return} const d=document.createElement('div'); d.className='cutin'+(boss?' boss':'');
  d.innerHTML=`<div class="band" style="--c:${css(c.el)}"></div><div class="lines"></div><img src="${c.portrait}" alt=""><div class="t">${boss?'<small>WARNING</small>':''}${name}</div>`;
  document.body.appendChild(d); setTimeout(()=>d.remove(), boss?1700:1050); }

/* ============ ENTITIES ============ */
function makeBody(c,h,team,boss){
  const g = new THREE.Group();
  const card = new THREE.Group(); card.rotation.x = -.3; g.add(card);
  const map = getTex(c.sprite);
  const mat = new THREE.MeshBasicMaterial({ map, transparent:true, alphaTest:.12, side:THREE.DoubleSide });
  const spr = new THREE.Mesh(planeGeo, mat); spr.renderOrder = 2; card.add(spr);
  spr.castShadow = true; spr.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking:THREE.RGBADepthPacking, map, alphaTest:.5 });
  const om = outlineMat(map, boss ? '#ffd166' : team==='P' ? '#ffffff' : team==='A' ? '#bdf5ff' : '#2a1f4f');
  const out = new THREE.Mesh(outlineGeo, om); out.position.z = -.03; out.renderOrder = 1; out.visible = team==='P' || boss; card.add(out);
  const sh = new THREE.Mesh(discGeo, new THREE.MeshBasicMaterial({ color:0x000000, transparent:true, opacity:.24, depthWrite:false })); sh.position.y=.02; g.add(sh);
  let foot = null;
  if (team==='P' || boss) { foot = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: boss?0xff4d5e:ELC[c.el], transparent:true, opacity:.75, depthWrite:false })); foot.position.y=.04; g.add(foot); }
  g.userData = { card, spr, out, sh, foot, h, mat, om, sized:false };
  scene.add(g); return g;
}
function sizeBody(e){ const u=e.body.userData; const img=u.mat.map&&u.mat.map.image; if(u.sized||!img||!img.width)return;
  const asp=img.width/img.height; let h=u.h,w=h*asp; if(w>u.h*1.5){w=u.h*1.5;h=w/asp}
  u.w=w; u.hh=h; u.sh.scale.set(Math.max(.55,w*.42),1,Math.max(.4,w*.26)); if(u.foot)u.foot.scale.setScalar(Math.max(.9,w*.55));
  u.om.uniforms.r.value = .007 + .012 / h; e.radius=Math.max(.45,w*.3); u.sized=true; }

let G = null;
function makeEntity(c,team,opt={}){
  const e={c,team,el:c.el,pos:new THREE.Vector3(),face:1,aim:new THREE.Vector3(1,0,0),alive:true,
    maxHp:c.hp,hp:c.hp,atk:c.atk,def:c.def,spd:3.3+c.spd*.75,radius:.6,
    cd:{atk:0,s1:0,s2:0,dg:0},vel:new THREE.Vector3(),lean:0,sq:{t:0,x:1,y:1,d:.1},combo:0,lastAtk:-9,justT:0,buffs:[],st:{stun:0,slow:0,dots:[],vuln:0,vulnT:0,weak:0,weakT:0,invuln:0,flashT:0,knock:new THREE.Vector3()},
    boss:!!opt.boss,ai:{t:Math.random()*1.5,state:'chase',wind:0,skillT:5},lift:0,bob:Math.random()*6,
    ps:parsePassive(c.ps.desc),lastHit:-99,stackSpd:0,once:{}};
  e.s1=parseAction(c.s1.desc); e.s2=parseAction(c.s2.desc); e.sp=parseAction(c.sp.desc,true); e.mot=motifsOf(c);
  if(opt.stats){ e.maxHp=e.hp=opt.stats.hp; e.atk=opt.stats.atk; e.def=opt.stats.def; }
  if(opt.mods)e.ps.mods.push(...opt.mods);
  if(e.ps.maxhp){ e.maxHp*=1+e.ps.maxhp; e.hp=e.maxHp; }
  e.body=makeBody(c,opt.h||2.3,team,opt.boss);
  if(team==='E') e.ai.kind = c.type==='範囲' ? 'caster' : c.type==='近接' ? (c.spd>=4&&!opt.boss ? 'charger' : 'melee') : 'shooter';
  if(team==='E'&&!opt.boss){ e.bar=document.createElement('div'); e.bar.className='ehp'; e.bar.innerHTML='<i></i>'; F.appendChild(e.bar); }
  return e;
}
function removeEnt(e){ scene.remove(e.body); e.body.userData.om.dispose(); e.body.userData.mat.dispose(); e.body.userData.spr.customDepthMaterial.dispose(); e.bar&&e.bar.remove(); const i=G.ents.indexOf(e); if(i>=0)G.ents.splice(i,1); }

/* ============ START / STOP ============ */
const hud = $('#hud');
// These timers ignore hit stop and slow motion but freeze while the game is paused.
function battleDelay(run, ms){
  G.timers.push({run, at:G.elapsedMs+ms});
}
function advanceTimers(ms){
  G.elapsedMs+=ms;
  if(!G.timers.length)return;
  const due=G.timers.filter(t=>t.at<=G.elapsedMs);
  if(!due.length)return;
  G.timers=G.timers.filter(t=>t.at>G.elapsedMs);
  due.sort((a,b)=>a.at-b.at).forEach(t=>t.run());
}
function start(opts){
  // opts: { char, stats, lv, plan:{ title, theme, el, k, waves:[{n, pool:[ids], bosses:[ids]}], rules:[], raid?, timed? } } | { endless:true }
  if (G) cleanup();
  resetInput();
  $('#stick').classList.remove('used');
  canvas.hidden=false;
  const c = opts.char;
  let plan = opts.plan;
  if (opts.endless) { const ti = Math.floor(Math.random()*THEMES.length); plan = { title:'無限回廊', theme:ti, el:EL[ti%6], k:kFor(0), waves:null, rules:[] }; }
  buildWorld({ ...THEMES[plan.theme], el:plan.el });
  hud.hidden = false;
  $('#enemy-dir').hidden=true;
  $('#hud-status').textContent='';
  const rules = new Set(plan.rules || []);
  G = { id:Math.random(), opts, plan, rules, timers:[], elapsedMs:0, t:0, terr:null, ents:[], projs:[], fx:[], zones:[], items:[], haz:[], muts:0, treasure:0, breaks:0, wave:0, over:false, paused:false,
        timeScale:1, hitStop:0, shake:0, sp:0, kills:0, bosses:0, spUses:0, maxHit:0, endless:!!opts.endless, cine:null, k:plan.k,
        raid: plan.raid ? { left:plan.raid.time, score:0, enr:0, spawnT:12 } : null,
        limit: rules.has('timed') ? 120 : 0 };
  const p = makeEntity(c,'P',{ stats:opts.stats, mods:opts.mods }); G.player = p; G.ents.push(p);
  p.weaponCount=0; p.weaponTime=0; p.revive=false;
  $('#b-weapon').hidden=$('#weapon-hint').hidden=!c.weapon;
  updateWeaponButton(p);
  $('#hud-pic').src = c.portrait; $('#hud-name').textContent = c.name; $('#hud-lv').textContent = 'Lv.'+(opts.lv||1);
  $('#l-s1').textContent = c.s1.name; $('#l-sp').textContent = c.sp.name;
  $('#hud-boss').hidden = true; $('#hud-rules').innerHTML = [...rules].map(r=>`<span>${RULES[r].name}</span>`).join('');
  AU().bgm(G.raid ? 'boss' : G.endless ? 'endless' : 'st' + plan.theme); AU().setLevel(1); G.mlv=1;
  if (p.ps.ovenStart) G.ovenPending = true;
  buildTerrain(plan);
  if(!plan.practice&&G.terr.info)battleDelay(()=>{ if(G&&G.plan===plan)callout('このステージ: '+G.terr.info.join('・')); },2100);
  camLook.set(0,0,0);
  nextWave();
}
function cleanup(){
  if(!G)return;
  [...G.ents].forEach(removeEnt);
  G.projs.concat(G.fx,G.zones,G.items,G.haz).forEach(o=>{scene.remove(o.mesh);disposeObj(o.mesh);o.dispose&&o.dispose.dispose&&o.dispose.dispose()});
  canvas.hidden=true;
  canvas.classList.remove('inv');
  resetInput();
  document.querySelectorAll('.cutin,.banner,.callout,.justfx,.flash').forEach(el=>el.remove());
  F.innerHTML=''; G=null; $('#hud-boss').hidden=true; hud.hidden=true; $('#vign').style.opacity=0; document.body.classList.remove('fever'); document.querySelectorAll('.bigtext').forEach(d=>d.remove());
}
function spawnEnemy(c,boss,opt={}){
  if(!boss&&!opt.shadow)c=opt.treasure?TREASURE_MOB:mobFor(c);
  const k=G.k, elite=!boss&&G.rules.has('elite');
  const mk=!boss&&!opt.child&&!opt.treasure&&!opt.shadow&&Math.random()<mutRate()?MUT_KEYS[Math.floor(Math.random()*MUT_KEYS.length)]:null;
  const e=makeEntity(c,'E',{boss,h:boss?3.9:opt.child?1.6:(elite||mk||opt.shadow)?2.6:2.1});
  const wk=G.endless?Math.pow(1.09,G.wave-1):1;
  e.maxHp=e.hp=Math.round(c.hp*k.hp*wk*(boss?6.5:1)*(elite?1.7:1)); e.atk=c.atk*k.atk*Math.sqrt(wk)*(boss?1.15:1)*(elite?1.2:1);
  e.def=c.def*k.def*(G.rules.has('bulky')?1.4:1); e.spd=(2.3+c.spd*.45)*(G.rules.has('fast')?1.35:1);
  if(!boss&&!G.plan.practice){ e.maxHp=e.hp=Math.max(1,Math.round(e.maxHp*.6)); e.ai.t+=.5; }
  if(boss){ e.brk=0; e.brkMax=100; e.brkRef=e.maxHp; e.phase=1; }
  if(G.raid&&boss){ e.maxHp=e.hp=1e12; e.raidBoss=true; }
  if(G.plan.practice){
    const slots=[[0,-3],[0,-7],[-3.2,-5],[3.2,-5]];
    const [x,z]=slots[(G.ents.length-1)%slots.length];
    e.pos.set(x,0,z);
  } else if(opt.at){ e.pos.copy(opt.at); clampArena(e.pos); e.lift=opt.child?2.5:4; }
  else { const a=Math.random()*Math.PI*2, r=boss?9:10+Math.random()*6; e.pos.set(Math.cos(a)*r,0,Math.sin(a)*r); e.lift=7; }
  e.ai.t=.9+Math.random(); e.st.invuln=.7;
  G.ents.push(e); if(!opt.child)summonCircle(e.pos, boss?3.2:1.5, opt.shadow?0x7a3cff:ELC[c.el]); AU().sfx('spawn');
  if(mk)mutate(e,mk);
  if(opt.child){ e.maxHp=e.hp=Math.max(1,Math.round(e.maxHp*.45)); e.ai.t=.6; }
  if(opt.treasure){ e.treasure=true; e.life=12; e.maxHp=e.hp=Math.round(e.maxHp*.9); e.def*=.4; e.spd=5.4; tagBar(e,'お宝','#ffd166'); }
  if(opt.shadow){ e.shadow=true; e.maxHp=e.hp=Math.round(c.hp*k.hp*1.1); e.atk*=.8; tagBar(e,'影','#b48cff'); }
  return e;
}
function nextWave(){
  G.wave++;
  const bid=G.id; let n, pool, bosses=[];
  if(G.endless){
    pool=CH.filter(c=>c.rar<=4||G.wave>8); n=Math.min(14,Math.round((2+Math.floor(G.wave*.7))*1.5));
    if(G.wave%5===0){ const fives=CH.filter(c=>c.rar===5); bosses=[fives[Math.floor(Math.random()*fives.length)]]; n=Math.min(4,n); }
  } else {
    const w=G.plan.waves[G.wave-1]; n=Math.round(w.n*(G.rules.has('swarm')?1.5:1)*(G.plan.practice||G.raid?1:1.5)); pool=w.pool.map(id=>byId[id]); bosses=(w.bosses||[]).map(id=>byId[id]);
  }
  if(bosses.length){
    bosses.forEach((bc,i)=>{ const b=spawnEnemy(bc,true); if(i===0){ G.boss=b; G.cine={t:1.9,target:b}; } });
    G.bossList=G.ents.filter(e=>e.boss&&e.alive);
    $('#hud-boss').hidden=false; $('#boss-name').textContent=bosses.map(b=>b.name).join(' & ');
    cutin(bosses[0],bosses.map(b=>b.name).join(' & '),true); AU().sfx('warn'); AU().bgm('boss');
  } else if(!G.plan.practice||G.t<1) banner(G.plan.practice?'トレーニング':'WAVE '+G.wave, G.wave===1&&!G.plan.practice?G.plan.title:'');
  for(let i=0;i<n;i++)battleDelay(()=>{if(G&&G.id===bid&&!G.over&&pool.length)spawnEnemy(pool[Math.floor(Math.random()*pool.length)],false)},(bosses.length?1900:300)+i*150);
  if(!G.plan.practice&&!G.raid&&!bosses.length&&(G.endless?G.wave%4===2:(!G.treasureTried&&G.wave===Math.min(2,G.plan.waves.length-1)))){ G.treasureTried=true; if(Math.random()<(G.endless?.5:(G.plan.treasure??.35)))battleDelay(()=>{if(G&&G.id===bid&&!G.over)spawnTreasure()},2600); }
  G.waveLock=(bosses.length?2.1:1.6)+n*.22;
  const t0=(bosses.length?1900:300)+n*220+1300;
  if(G.ovenPending)battleDelay(()=>{if(G&&G.id===bid)G.ents.filter(e=>e.team==='E').forEach(e=>addDot(e,G.player,.15,6,0xff9a4d))},t0);
  if(G.player.ps.freezeStart)battleDelay(()=>{if(G&&G.id===bid)G.ents.filter(e=>e.team==='E').forEach(e=>{if(Math.random()<G.player.ps.freezeStart)applyCC(e,1.5,'凍結')})},t0);
}

/* ============ COMBAT ============ */
function condOk(e,cond){ if(!cond)return true; const r=e.hp/e.maxHp;
  switch(cond.t){case'hpBelow':return r<=cond.v;case'hpFull':return r>=.999;case'startFor':return G.t<cond.v;case'startAfter':return G.t>=cond.v;
  case'untilHit':return G.t-e.lastHit>10;case'notHit':return G.t-e.lastHit>=cond.v;case'field':return e.buffs.some(b=>b.field);case'statused':return e.st.dots.length>0||e.st.slow>0;} return true; }
function stat(e,k){ let v=0; for(const m of e.ps.mods)if(m.k===k&&condOk(e,m.cond))v+=m.v; for(const b of e.buffs)if(b[k])v+=b[k]; return v; }
function spdOf(e){ let s=e.spd*(e.weaponTime>0?1.7:1)*(1+stat(e,'spd')+e.stackSpd+(e.team==='P'&&G&&G.feverT>0?.25:0)); if(e.st.slow>0)s*=.55; return s; }
function dealDamage(src,tgt,mult,o={}){
  if(!G||!tgt.alive)return 0;
  if(tgt.team==='P'&&tgt.justT>0&&!tgt.justDone&&src.team==='E'){ justDodge(tgt); return 0; }
  if(tgt.st.invuln>0)return 0;
  if(tgt.ps.immune&&tgt.ps.immune===src.el){popup(tgt.pos,'無効','info');if(/回復/.test(tgt.ps.desc))heal(tgt,tgt.maxHp*.03);return 0}
  const dodge=stat(tgt,'dodge'); if(dodge>0&&Math.random()<dodge){popup(tgt.pos,'MISS','info');return 0}
  const atk=src.atk*(1+stat(src,'atk'))*(src.st.weakT>0?1-src.st.weak:1);
  let def=tgt.def*(1+stat(tgt,'def')); if(o.ignoreDef)def*=.3; if(o.skill)def*=1-stat(src,'pierce');
  let d=atk*mult*300/(300+def);
  const em=elemMul(src.el,tgt.el); d*=em;
  d*=1+stat(src,'dmg')+(o.skill?stat(src,'skill'):0);
  d*=Math.max(.1,1-stat(tgt,'dr')); if(tgt.team==='P'&&tgt.c.type==='近接')d*=1-TM.meleeDR; if(tgt.ps.resist&&tgt.ps.resist.el===src.el)d*=1-tgt.ps.resist.v;
  if(tgt.st.vulnT>0)d*=1+tgt.st.vuln;
  if(tgt.broken>0)d*=1.5;
  const gd=guardedBy(tgt); if(gd){ d*=.35; if(Math.random()<.25)popup(tgt.pos,'守護','info'); }
  const crit=Math.random()<.05+stat(src,'crit'); if(crit)d*=1.5;
  if(src.team==='P'||src.team==='A'){ d*=1+comboBonus(); if(G.feverT>0)d*=1.15; }
  d*=.92+Math.random()*.16; if(src.ps.flat)d+=src.atk*src.ps.flat;
  d=Math.max(1,Math.round(d));
  let absorbed=0; if(tgt.shield>0){ absorbed=Math.min(tgt.shield,d); tgt.shield-=absorbed; d-=absorbed; if(tgt.shield<=0)shieldBreak(tgt); }
  if(tgt.raidBoss){ G.raid.score+=d; } else tgt.hp-=d;
  if(src.mut==='vamp'&&tgt.team==='P'&&d>0){ const hv=Math.round(d*1.5); src.hp=Math.min(src.maxHp,src.hp+hv); popup(src.pos,'+'+hv,'heal'); }
  if(tgt.boss&&src.team!=='E'){ breakGain(tgt,d+absorbed,o); if(tgt.phase===1&&!tgt.raidBoss&&tgt.hp>0&&tgt.hp<=tgt.maxHp*.5)awaken(tgt); }
  tgt.lastHit=G.t; tgt.st.flashT=.12; squash(tgt,.88,1.12,.14);
  popup(tgt.pos,(d||absorbed)+(em>1?'!':''),tgt.team==='P'?'hurt':!d?'info':crit?'crit':em>1?'weak':'');
  if(src.team==='P'||src.team==='A'){ G.hits=(G.hitT>0?G.hits:0)+1; G.hitT=2.2; const MS=[10,25,50,100,200,300]; const mi=MS.indexOf(G.hits); if(mi>=0)milestone(mi); }
  if(tgt.team==='E'&&!tgt.boss&&(o.heavy||o.skill)&&tgt.ai.state==='wind'){ tgt.ai.state='chase'; tgt.ai.t=1.3; tgt.st.stun=Math.max(tgt.st.stun,.45); popup(tgt.pos,'ブレイク！','info'); }
  if(src.team==='P' && src.c.id==='at0001') heal(src,30);
  if(src.team==='P'){ G.sp=Math.min(100,G.sp+(G.plan.practice?14:o.skill?2.5:3.5)); G.maxHit=Math.max(G.maxHit,d); if(src.ps.stack)src.stackSpd=Math.min(src.ps.stack.max,src.stackSpd+src.ps.stack.per);
    AU().sfx(crit?'crit':'hit',G.hits); if(!(G.feverT>0))G.fever=Math.min(100,(G.fever||0)+.45); if(crit||o.skill)G.hitStop=Math.max(G.hitStop,crit?.07:.04); hitSpark(tgt,crit); if(o.motif&&Math.random()<.6)gburst(tgt.pos,o.motif,crit?4:2,6,.45,1.2); }
  if(src.team==='A')AU().sfx('hit');
  if(tgt.team==='P'){ G.sp=Math.min(100,G.sp+d/tgt.maxHp*35); G.shake=Math.max(G.shake,.3); AU().sfx('hurt');
    if(tgt.ps.rot&&src.pos.distanceTo(tgt.pos)<3&&Math.random()<tgt.ps.rot){src.st.vuln=.2;src.st.vulnT=6;popup(src.pos,'腐敗','poison')} }
  if(src.ps.miasma&&!o.miasma){ const m=Math.round(d*src.ps.miasma), bid=G.id; battleDelay(()=>{if(G&&G.id===bid&&tgt.alive){tgt.hp-=m;popup(tgt.pos,m,'poison');if(tgt.hp<=0)kill(tgt,src)}},350); }
  if(o.knock||(src.ps.knockAll&&src.team==='P')){ if(!tgt.ps.noKnock&&!tgt.boss)tgt.st.knock.add(tgt.pos.clone().sub(src.pos).setY(0).normalize().multiplyScalar(o.knock?9:5)); }
  else if(!tgt.boss&&tgt.team!=='P') tgt.st.knock.add(tgt.pos.clone().sub(src.pos).setY(0).normalize().multiplyScalar(3));
  if(o.pull&&!tgt.boss)tgt.st.knock.add(src.pos.clone().sub(tgt.pos).setY(0).multiplyScalar(1.6));
  if(o.cc&&(!o.ccChance||Math.random()<o.ccChance))applyCC(tgt,tgt.boss?o.cc*.4:o.cc,'');
  if(o.para&&Math.random()<.3)applyCC(tgt,tgt.boss?.3:1,'麻痺');
  if(o.slow&&tgt.ps.ccImmune!=='all')tgt.st.slow=Math.max(tgt.st.slow,3);
  if(o.dot)addDot(tgt,src,.12,4,0xc58bff);
  if(o.vuln){tgt.st.vuln=o.vuln;tgt.st.vulnT=5}
  if(o.weaken){tgt.st.weak=o.weaken;tgt.st.weakT=6}
  if(tgt.hp<=0)kill(tgt,src);
  return d;
}
function applyCC(t,dur,label){ if(t.ps.ccImmune==='all'||(t.ps.ccImmune==='freeze'&&label==='凍結'))return; t.st.stun=Math.max(t.st.stun,dur); if(label)popup(t.pos,label,'info'); }
function addDot(t,src,per,dur,color){ if(t.ps.ccImmune==='all')return; t.st.dots.push({src,per,t:dur,tick:1,color}); }
function heal(e,amt){ if(!e.alive)return; if(e.team==='P'&&G&&G.rules.has('healcut'))amt*=.5; amt=Math.round(Math.min(amt,e.maxHp-e.hp)); if(amt<=0)return; e.hp+=amt; popup(e.pos,'+'+amt,'heal'); if(e.team==='P'){AU().sfx('heal');sparkle(e.pos,0x5ee08f,10)} }
function kill(e,src){
  if(!e.alive)return;
  if(e.team==='P' && e.revive){
    e.revive=false; e.hp=Math.ceil(e.maxHp*.3); e.st.invuln=1.5;
    sparkle(e.pos,0x5ee08f,14); popup(e.pos,'復活！','heal'); return;
  }
  e.alive=false; e.hp=0;
  if(e.team==='E'){
    G.kills++;
    if(e.mut){ G.muts++; popup(e.pos,'変異種撃破！','info'); if(!(G.feverT>0))G.fever=Math.min(100,(G.fever||0)+12); burst(e.pos,MUT[e.mut].col,24);
      if(e.mut==='split'){ const bid=G.id, at=e.pos.clone(), c=e.c; battleDelay(()=>{ if(!G||G.id!==bid||G.over)return; for(const s of[-1,1])spawnEnemy(c,false,{child:true,at:at.clone().add(new THREE.Vector3(s*1.4,0,(Math.random()-.5)*1.4))}); },120); } }
    if(e.treasure){ G.treasure++; bigText('<b>お宝ゲット！</b>リザルトで報酬が増えます','tr'); AU().sfx('coin'); burst(e.pos,0xffd166,40); sparkle(e.pos,0xffd166,16); }
    if(e.boss&&!G.ents.some(b=>b.boss&&b.alive&&b!==e)){ for(const sh of G.ents)if(sh.shadow&&sh.alive){ sh.alive=false; burst(sh.pos,0x7a3cff,14); const bid=G.id; battleDelay(()=>{if(G&&G.id===bid)removeEnt(sh)},500); } }
    if(!e.boss){ const from=src&&src.pos?src.pos:G.player.pos, dir=e.pos.clone().sub(from).setY(0); if(dir.lengthSq()<.01)dir.set(Math.random()-.5,0,Math.random()-.5); dir.normalize();
      e.fly={v:dir.multiplyScalar(11+Math.random()*7),vy:7+Math.random()*4,spin:(Math.random()<.5?-1:1)*(14+Math.random()*10)}; }
    const p=G.player; if(p.alive){ p.cd.s1=Math.max(0,p.cd.s1-.4); p.cd.s2=Math.max(0,p.cd.s2-.4); G.sp=Math.min(100,G.sp+2); }
    if(!(G.feverT>0)){ G.fever=Math.min(100,(G.fever||0)+(e.boss?40:6)); }
    G.killT=(G.killT||[]).filter(t=>G.t-t<.35); G.killT.push(G.t); if(G.killT.length>=3)multiKill(G.killT.length); burst(e.pos,ELC[e.el],e.boss?50:16); AU().sfx('boom');
    for(let i=0;i<(e.boss?12:4);i++){ const o=new THREE.Sprite(new THREE.SpriteMaterial({map:GLOW,color:0x9fe8ff,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending})); o.scale.setScalar(.6);
      const st=e.pos.clone().setY(1.2), off=new THREE.Vector3((Math.random()-.5)*4,2+Math.random()*2,(Math.random()-.5)*4), dl=.15+Math.random()*.25;
      addFx(o,.9+dl,(f,k)=>{ const q=Math.max(0,(f.t-dl)/.9); const tp=G.player.pos; const a=st.clone().add(off.clone().multiplyScalar(Math.sin(Math.min(1,q*1.6)*Math.PI*.5)*(1-q))); o.position.copy(a.lerp(new THREE.Vector3(tp.x,1.1,tp.z),q*q)); o.material.opacity=q>.95?0:1; if(q>=.98&&!f.done){f.done=1;AU().sfx('orb2');} }); }
    if(!e.boss&&Math.random()<.12)dropItem(e.pos,'heal');
    if(!e.boss&&G.rules.has('explode')){ const at=e.pos.clone(), src=e, bid=G.id; telegraph(at,2.4,.9); battleDelay(()=>{if(G&&G.id===bid){pillar(at,0xff7a4d,6,.4,.5);disc(at,2.4,0xff7a4d);hitArea(src,at,2.4,1.3,{});AU().sfx('boom')}},900); }
    if(e.boss){ G.bosses++; G.timeScale=.2; const bid=G.id; battleDelay(()=>{if(G&&G.id===bid)G.timeScale=1},900); flash(); G.shake=1; G.bossList=(G.bossList||[]).filter(b=>b.alive); G.boss=G.bossList[0]||null; if(G.boss)$('#boss-name').textContent=G.bossList.map(b=>b.c.name).join(' & '); battleDelay(()=>{if(G&&!G.boss)$('#hud-boss').hidden=true},900); if(G.endless)AU().bgm('endless'); else if(G.boss===null)AU().bgm('st'+G.plan.theme); }
  }
  if(e.team==='P'){ burst(e.pos,0xffffff,30); const bid=G.id; battleDelay(()=>{if(G&&G.id===bid)finish(false)},1100); }
  const bid=G.id; battleDelay(()=>{if(G&&G.id===bid)removeEnt(e)},e.team==='P'?2400:e.fly?950:600);
}

/* ---- FX ---- */
function addFx(mesh,life,upd){ mesh.traverse(o=>{ if(o.material&&o.material.blending===THREE.AdditiveBlending)o.layers.enable(BLOOM); }); scene.add(mesh); G.fx.push({mesh,life,t:0,upd}); }
function ring(pos,r,color,life=.35,y=.08){ const m=new THREE.Mesh(ringGeo,new THREE.MeshBasicMaterial({color,transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending})); m.position.copy(pos); m.position.y=y;
  addFx(m,life,(f,k)=>{m.scale.setScalar(r*(.3+.7*Math.sqrt(k)));m.material.opacity=1-k}); }
function disc(pos,r,color,life=.3){ const m=new THREE.Mesh(discGeo,new THREE.MeshBasicMaterial({color,transparent:true,opacity:.5,depthWrite:false,blending:THREE.AdditiveBlending})); m.position.copy(pos); m.position.y=.06; m.scale.setScalar(r);
  addFx(m,life,(f,k)=>{m.material.opacity=.5*(1-k)}); }
function summonCircle(pos,r,color){ const m=new THREE.Mesh(ringGeo,new THREE.MeshBasicMaterial({color,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending})); m.position.copy(pos); m.position.y=.07; m.scale.setScalar(r);
  addFx(m,.9,(f,k,dt)=>{m.rotation.y+=dt*4;m.material.opacity=Math.sin(k*Math.PI)}); pillar(pos,color,7,.6,.35); }
function slash(pos,dir,r,color,arc=2.1,sector=false){ const g=new THREE.RingGeometry(sector?0:r*.5,r,28,1,-arc/2,arc); g.rotateX(-Math.PI/2);
  const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({color,transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending}));
  m.position.copy(pos); m.position.y=.9; m.rotation.y=-Math.atan2(dir.z,dir.x)+(sector?0:.6);
  addFx(m,.22,(f,k)=>{
    m.material.opacity=1-k;
    if(!sector){ m.scale.setScalar(.8+.35*k); m.rotation.y-=.08; }
  });
  AU().sfx('slash');
}
function burst(pos,color,n){ for(let i=0;i<n;i++){ const s=new THREE.Sprite(new THREE.SpriteMaterial({map:i%3?GLOW:STAR,color,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));
  s.position.copy(pos); s.position.y+=1; const v=new THREE.Vector3(Math.random()-.5,Math.random()*.9,Math.random()-.5).normalize().multiplyScalar(4+Math.random()*7); const sc=.4+Math.random()*.7;
  addFx(s,.7,(f,k,dt)=>{s.position.addScaledVector(v,dt);v.y-=12*dt;s.scale.setScalar(sc*(1-k));s.material.opacity=1-k}); } }
function sparkle(pos,color,n){ for(let i=0;i<n;i++){ const s=new THREE.Sprite(new THREE.SpriteMaterial({map:STAR,color,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));
  const a=Math.random()*6.28,r=.4+Math.random(); s.position.set(pos.x+Math.cos(a)*r,.3,pos.z+Math.sin(a)*r); const sc=.3+Math.random()*.4;
  addFx(s,.9,(f,k,dt)=>{s.position.y+=dt*2.5;s.scale.setScalar(sc*Math.sin(k*Math.PI));s.material.opacity=1-k}); } }
function hitSpark(t,crit){ const s=new THREE.Sprite(new THREE.SpriteMaterial({map:STAR,color:crit?0xffd166:0xffffff,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));
  s.position.copy(t.pos); s.position.y=1+Math.random(); s.position.x+=(Math.random()-.5)*.6; s.material.rotation=Math.random()*3;
  addFx(s,.18,(f,k)=>{s.scale.setScalar((crit?3:2)*(1-k*.5));s.material.opacity=1-k}); }
function pillar(pos,color,h=8,life=.5,op=.5){ const m=new THREE.Mesh(new THREE.CylinderGeometry(.6,.9,h,16,1,true),new THREE.MeshBasicMaterial({color,transparent:true,opacity:op,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide}));
  m.position.copy(pos); m.position.y=h/2; addFx(m,life,(f,k)=>{m.material.opacity=op*(1-k);m.scale.set(1+k*1.2,1,1+k*1.2)}); }
function beamFx(from,dir,len,color,w=1){ const g=new THREE.BoxGeometry(len,.5*w,.9*w); g.translate(len/2,0,0);
  const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({color,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));
  m.position.copy(from); m.position.y=1.1; m.rotation.y=-Math.atan2(dir.z,dir.x); addFx(m,.4,(f,k)=>{m.material.opacity=1-k;m.scale.y=m.scale.z=1-k*.7}); AU().sfx('boom'); }
function telegraph(pos,r,dur){ const m=new THREE.Mesh(discGeo,new THREE.MeshBasicMaterial({color:0xff2d4a,transparent:true,opacity:.2,depthWrite:false})); m.position.copy(pos); m.position.y=.07; m.scale.setScalar(r);
  const edge=new THREE.Mesh(ringGeo,new THREE.MeshBasicMaterial({color:0xff2d4a,transparent:true,opacity:.8,depthWrite:false})); edge.scale.setScalar(1); m.add(edge); edge.position.y=.01;
  const inner=new THREE.Mesh(discGeo,new THREE.MeshBasicMaterial({color:0xff2d4a,transparent:true,opacity:.35,depthWrite:false})); inner.position.y=.005; m.add(inner);
  addFx(m,dur,(f,k)=>{inner.scale.setScalar(k);m.material.opacity=.14+.17*k}); }

if(!CanvasRenderingContext2D.prototype.roundRect)CanvasRenderingContext2D.prototype.roundRect=function(x,y,w,h){this.rect(x,y,w,h)};
/* ============ MOTIFS: per-character skill visuals ============ */
// Glyphs are small hand-drawn canvas sprites. Every skill gets one, chosen from its name/description,
// falling back to the character's own identity and then its element.
const GT = {};
const P2 = Math.PI * 2;
function star5(g, r, ri, n = 5){ g.beginPath(); for (let i = 0; i < n * 2; i++){ const a = -Math.PI / 2 + i * Math.PI / n, rr = i % 2 ? ri : r; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.closePath(); }
function grad(g, r, stops){ const q = g.createRadialGradient(-r * .3, -r * .3, r * .05, 0, 0, r); stops.forEach((c, i) => q.addColorStop(i / (stops.length - 1), c)); return q; }
function outline(g, w = 6, c = 'rgba(30,20,60,.9)'){ g.lineWidth = w; g.strokeStyle = c; g.lineJoin = 'round'; g.stroke(); }
const DRAW = {
  bubble(g, R){ g.beginPath(); g.arc(0, 0, R * .78, 0, P2); g.fillStyle = grad(g, R * .78, ['rgba(255,255,255,.9)', 'rgba(140,220,255,.35)', 'rgba(80,170,255,.55)']); g.fill(); g.lineWidth = 4; g.strokeStyle = 'rgba(255,255,255,.95)'; g.stroke();
    g.beginPath(); g.ellipse(-R * .3, -R * .32, R * .2, R * .1, -.6, 0, P2); g.fillStyle = '#fff'; g.fill(); },
  drop(g, R){ g.beginPath(); g.moveTo(0, -R * .85); g.bezierCurveTo(R * .62, -R * .1, R * .62, R * .8, 0, R * .8); g.bezierCurveTo(-R * .62, R * .8, -R * .62, -R * .1, 0, -R * .85);
    g.fillStyle = grad(g, R * .8, ['#e8f8ff', '#5fc2ff', '#1f6fd6']); g.fill(); outline(g, 4, 'rgba(255,255,255,.9)'); g.beginPath(); g.ellipse(-R * .2, R * .1, R * .1, R * .22, 0, 0, P2); g.fillStyle = 'rgba(255,255,255,.8)'; g.fill(); },
  fish(g, R){ g.save(); g.beginPath(); g.moveTo(R * .45, 0); g.lineTo(R * .9, -R * .38); g.lineTo(R * .9, R * .38); g.closePath(); g.fillStyle = '#ff8a3d'; g.fill(); outline(g, 5);
    g.beginPath(); g.ellipse(-R * .05, 0, R * .62, R * .42, 0, 0, P2); g.fillStyle = '#ff8a3d'; g.fill(); outline(g, 5); g.clip();
    g.fillStyle = '#fff'; [-.35, .15].forEach(x => { g.beginPath(); g.ellipse(R * x, 0, R * .1, R * .5, 0, 0, P2); g.fill(); }); g.restore();
    g.beginPath(); g.arc(-R * .45, -R * .08, R * .08, 0, P2); g.fillStyle = '#1e1440'; g.fill(); },
  feather(g, R){ g.rotate(-.6); g.beginPath(); g.ellipse(0, -R * .05, R * .3, R * .78, 0, 0, P2); const q = g.createLinearGradient(0, -R, 0, R); q.addColorStop(0, '#fff6a8'); q.addColorStop(.5, '#7be38f'); q.addColorStop(1, '#2fae6a'); g.fillStyle = q; g.fill(); outline(g, 4);
    g.beginPath(); g.moveTo(0, R * .9); g.lineTo(0, -R * .75); g.lineWidth = 4; g.strokeStyle = '#fff'; g.stroke(); for (let i = -3; i < 4; i++){ g.beginPath(); g.moveTo(0, i * R * .18); g.lineTo(R * .26, i * R * .18 - R * .12); g.moveTo(0, i * R * .18); g.lineTo(-R * .26, i * R * .18 - R * .12); g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.6)'; g.stroke(); } },
  bolt(g, R){ g.beginPath(); [[.1,-.95],[-.45,.08],[-.02,.08],[-.18,.95],[.5,-.15],[.06,-.15],[.32,-.95]].forEach(([x, y], i) => i ? g.lineTo(x * R, y * R) : g.moveTo(x * R, y * R)); g.closePath();
    g.shadowColor = '#fff27a'; g.shadowBlur = 18; g.fillStyle = '#ffe14a'; g.fill(); g.shadowBlur = 0; outline(g, 4, '#fff'); },
  shard(g, R){ g.beginPath(); g.moveTo(0, -R * .95); g.lineTo(R * .32, 0); g.lineTo(0, R * .95); g.lineTo(-R * .32, 0); g.closePath(); const q = g.createLinearGradient(-R * .3, 0, R * .3, 0); q.addColorStop(0, '#e9fbff'); q.addColorStop(.5, '#8fe3ff'); q.addColorStop(1, '#3ea9e6'); g.fillStyle = q; g.fill(); outline(g, 4, '#fff');
    g.beginPath(); g.moveTo(0, -R * .9); g.lineTo(0, R * .9); g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.8)'; g.stroke(); },
  snow(g, R){ g.strokeStyle = '#eafaff'; g.lineCap = 'round'; g.shadowColor = '#8fe3ff'; g.shadowBlur = 10; for (let i = 0; i < 6; i++){ g.save(); g.rotate(i * Math.PI / 3); g.lineWidth = 7; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -R * .85); g.stroke(); g.lineWidth = 5;
    g.beginPath(); g.moveTo(0, -R * .5); g.lineTo(R * .2, -R * .68); g.moveTo(0, -R * .5); g.lineTo(-R * .2, -R * .68); g.stroke(); g.restore(); } },
  petal(g, R){ g.beginPath(); g.moveTo(0, R * .8); g.bezierCurveTo(R * .8, R * .2, R * .5, -R * .7, R * .12, -R * .8); g.lineTo(0, -R * .55); g.lineTo(-R * .12, -R * .8); g.bezierCurveTo(-R * .5, -R * .7, -R * .8, R * .2, 0, R * .8);
    g.fillStyle = grad(g, R, ['#fff0f6', '#ffb3d1', '#ff7fb0']); g.fill(); outline(g, 4, 'rgba(255,255,255,.9)'); },
  heart(g, R){ g.beginPath(); g.moveTo(0, R * .8); g.bezierCurveTo(-R * 1.05, R * .05, -R * .55, -R * .9, 0, -R * .32); g.bezierCurveTo(R * .55, -R * .9, R * 1.05, R * .05, 0, R * .8);
    g.fillStyle = grad(g, R, ['#ffd3e2', '#ff5d8f', '#d92a63']); g.fill(); outline(g, 5); g.beginPath(); g.ellipse(-R * .32, -R * .3, R * .14, R * .08, -.7, 0, P2); g.fillStyle = 'rgba(255,255,255,.85)'; g.fill(); },
  choco(g, R){ g.rotate(-.25); g.beginPath(); g.roundRect(-R * .55, -R * .75, R * 1.1, R * 1.5, R * .12); g.fillStyle = '#6b3b22'; g.fill(); outline(g, 5);
    g.strokeStyle = '#4a2716'; g.lineWidth = 4; for (let i = 1; i < 4; i++){ g.beginPath(); g.moveTo(-R * .55, -R * .75 + i * R * .375); g.lineTo(R * .55, -R * .75 + i * R * .375); g.stroke(); } g.beginPath(); g.moveTo(0, -R * .75); g.lineTo(0, R * .75); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(-R * .48, -R * .68, R * .14, R * 1.3); },
  candy(g, R){ g.fillStyle = '#ffd166'; [[-1, 1], [1, -1]].forEach(([s]) => { g.beginPath(); g.moveTo(s * R * .42, 0); g.lineTo(s * R * .95, -R * .38); g.lineTo(s * R * .95, R * .38); g.closePath(); g.fill(); outline(g, 4); });
    g.beginPath(); g.arc(0, 0, R * .48, 0, P2); g.fillStyle = '#ff6fa3'; g.fill(); outline(g, 5); g.save(); g.clip(); g.strokeStyle = '#fff'; g.lineWidth = 7; for (let i = 0; i < 3; i++){ g.beginPath(); g.arc(0, 0, R * (.12 + i * .14), i, i + 3.6); g.stroke(); } g.restore(); },
  star(g, R){ star5(g, R * .9, R * .4); g.fillStyle = grad(g, R, ['#fffbe0', '#ffd84a', '#ff9e2c']); g.fill(); outline(g, 5); },
  sparkle(g, R){ g.shadowColor = '#fff'; g.shadowBlur = 16; star5(g, R * .95, R * .14, 4); g.fillStyle = '#fff'; g.fill(); g.shadowBlur = 0; g.beginPath(); g.arc(0, 0, R * .16, 0, P2); g.fillStyle = '#fff8c8'; g.fill(); },
  thorn(g, R){ g.shadowColor = '#ffe680'; g.shadowBlur = 14; g.beginPath(); g.moveTo(0, -R * .95); g.quadraticCurveTo(R * .22, 0, R * .1, R * .9); g.lineTo(-R * .1, R * .9); g.quadraticCurveTo(-R * .22, 0, 0, -R * .95);
    const q = g.createLinearGradient(0, -R, 0, R); q.addColorStop(0, '#ffffff'); q.addColorStop(.6, '#ffd84a'); q.addColorStop(1, '#ff9ec4'); g.fillStyle = q; g.fill(); },
  note(g, R){ g.fillStyle = '#c18bff'; g.beginPath(); g.ellipse(-R * .25, R * .5, R * .3, R * .22, -.4, 0, P2); g.fill(); outline(g, 4); g.fillRect(-R * .02, -R * .75, R * .12, R * 1.25); g.beginPath(); g.moveTo(R * .1, -R * .75); g.quadraticCurveTo(R * .7, -R * .55, R * .55, -R * .05); g.lineWidth = 9; g.strokeStyle = '#c18bff'; g.stroke(); },
  card(g, R){ g.rotate(.2); g.beginPath(); g.roundRect(-R * .52, -R * .75, R * 1.04, R * 1.5, R * .12); g.fillStyle = '#fff'; g.fill(); outline(g, 4); g.fillStyle = '#ff3e6c'; g.font = `bold ${R * .9}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('♥', 0, R * .05);
    g.font = `bold ${R * .3}px sans-serif`; g.fillText('A', -R * .32, -R * .5); },
  needle(g, R){ g.rotate(Math.PI / 4); g.shadowColor = '#ff2d55'; g.shadowBlur = 16; g.beginPath(); g.moveTo(0, -R * .98); g.lineTo(R * .11, R * .7); g.lineTo(0, R * .98); g.lineTo(-R * .11, R * .7); g.closePath(); g.fillStyle = '#20163f'; g.fill(); g.shadowBlur = 0;
    g.lineWidth = 3; g.strokeStyle = '#ff5d7a'; g.stroke(); g.beginPath(); g.arc(0, R * .62, R * .09, 0, P2); g.fillStyle = '#ffd166'; g.fill(); },
  clock(g, R){ g.beginPath(); g.arc(0, 0, R * .85, 0, P2); g.fillStyle = '#231a4a'; g.fill(); g.lineWidth = 6; g.strokeStyle = '#ffd166'; g.stroke(); for (let i = 0; i < 12; i++){ g.save(); g.rotate(i * Math.PI / 6); g.fillStyle = '#ffd166'; g.fillRect(-2, -R * .78, 4, R * .16); g.restore(); }
    g.strokeStyle = '#ff5d7a'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -R * .6); g.moveTo(0, 0); g.lineTo(R * .38, R * .1); g.stroke(); },
  rune(g, R){ g.shadowColor = '#b48cff'; g.shadowBlur = 14; g.strokeStyle = '#d8c2ff'; g.lineWidth = 5; g.beginPath(); g.arc(0, 0, R * .78, 0, P2); g.stroke(); g.beginPath(); for (let i = 0; i < 3; i++){ const a = -Math.PI / 2 + i * P2 / 3; g.lineTo(Math.cos(a) * R * .78, Math.sin(a) * R * .78); } g.closePath(); g.stroke();
    g.beginPath(); g.arc(0, 0, R * .25, 0, P2); g.fillStyle = '#8a5cff'; g.fill(); },
  wisp(g, R){ g.beginPath(); g.moveTo(-R * .6, R * .2); g.bezierCurveTo(-R * .7, -R * .8, R * .7, -R * .8, R * .6, R * .2); g.quadraticCurveTo(R * .45, R * .85, R * .2, R * .45); g.quadraticCurveTo(0, R * .9, -R * .2, R * .45); g.quadraticCurveTo(-R * .45, R * .85, -R * .6, R * .2);
    g.fillStyle = grad(g, R, ['#e7d7ff', '#9b6bff', '#5a2fb0']); g.fill(); outline(g, 4); g.fillStyle = '#1e1440'; [-1, 1].forEach(s => { g.beginPath(); g.ellipse(s * R * .22, -R * .12, R * .09, R * .14, 0, 0, P2); g.fill(); }); },
  void(g, R){ const q = g.createRadialGradient(0, 0, R * .2, 0, 0, R * .95); q.addColorStop(0, '#000'); q.addColorStop(.55, '#0a0420'); q.addColorStop(.72, '#ff4fd8'); q.addColorStop(1, 'rgba(120,60,255,0)'); g.fillStyle = q; g.beginPath(); g.arc(0, 0, R * .95, 0, P2); g.fill(); },
  flame(g, R){ g.beginPath(); g.moveTo(0, -R * .95); g.bezierCurveTo(R * .35, -R * .45, R * .75, -R * .1, R * .55, R * .4); g.bezierCurveTo(R * .4, R * .9, -R * .4, R * .9, -R * .55, R * .4); g.bezierCurveTo(-R * .75, -R * .1, -R * .1, -R * .3, 0, -R * .95);
    const q = g.createLinearGradient(0, -R, 0, R); q.addColorStop(0, '#ffe066'); q.addColorStop(.5, '#ff8a3d'); q.addColorStop(1, '#ff3d3d'); g.fillStyle = q; g.fill(); g.beginPath(); g.ellipse(0, R * .35, R * .22, R * .32, 0, 0, P2); g.fillStyle = '#fff3b0'; g.fill(); },
  leaf(g, R){ g.rotate(.7); g.beginPath(); g.moveTo(0, -R * .9); g.quadraticCurveTo(R * .7, 0, 0, R * .9); g.quadraticCurveTo(-R * .7, 0, 0, -R * .9); g.fillStyle = grad(g, R, ['#d8ffb0', '#6fd16a', '#2c8f4a']); g.fill(); outline(g, 4);
    g.beginPath(); g.moveTo(0, -R * .8); g.lineTo(0, R * .85); g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,.7)'; g.stroke(); },
  rock(g, R){ g.beginPath(); [[-.7,-.2],[-.35,-.7],[.3,-.75],[.75,-.15],[.55,.6],[-.2,.75],[-.75,.35]].forEach(([x, y], i) => i ? g.lineTo(x * R, y * R) : g.moveTo(x * R, y * R)); g.closePath(); g.fillStyle = grad(g, R, ['#e8dcc4', '#a8916c', '#6e5a40']); g.fill(); outline(g, 5); },
  gift(g, R){ g.beginPath(); g.roundRect(-R * .62, -R * .35, R * 1.24, R * 1.05, 8); g.fillStyle = '#e8384f'; g.fill(); outline(g, 5); g.fillStyle = '#ffd166'; g.fillRect(-R * .1, -R * .35, R * .2, R * 1.05); g.fillRect(-R * .62, R * .05, R * 1.24, R * .18);
    g.beginPath(); g.ellipse(-R * .25, -R * .5, R * .25, R * .15, .4, 0, P2); g.ellipse(R * .25, -R * .5, R * .25, R * .15, -.4, 0, P2); g.fill(); },
  egg(g, R){ g.beginPath(); g.ellipse(0, R * .05, R * .55, R * .78, 0, 0, P2); g.fillStyle = '#9ef0ff'; g.fill(); g.save(); g.clip(); ['#ff8fb1', '#fff', '#ffd166'].forEach((c, i) => { g.fillStyle = c; g.fillRect(-R, -R * .3 + i * R * .32, R * 2, R * .14); }); g.restore(); g.beginPath(); g.ellipse(0, R * .05, R * .55, R * .78, 0, 0, P2); outline(g, 5); },
  corn(g, R){ g.beginPath(); g.moveTo(0, -R * .8); g.bezierCurveTo(R * .75, -R * .6, R * .6, R * .55, 0, R * .8); g.bezierCurveTo(-R * .6, R * .55, -R * .75, -R * .6, 0, -R * .8); g.fillStyle = grad(g, R, ['#fff9c4', '#ffd84a', '#f0a51e']); g.fill(); outline(g, 5); },
  salt(g, R){ const s = R * .55; g.beginPath(); g.moveTo(0, -s); g.lineTo(s * .95, -s * .45); g.lineTo(s * .95, s * .6); g.lineTo(0, s * 1.1); g.lineTo(-s * .95, s * .6); g.lineTo(-s * .95, -s * .45); g.closePath(); g.fillStyle = '#ffffff'; g.fill(); outline(g, 4, '#9fb8d6');
    g.beginPath(); g.moveTo(-s * .95, -s * .45); g.lineTo(0, s * .05); g.lineTo(s * .95, -s * .45); g.moveTo(0, s * .05); g.lineTo(0, s * 1.1); g.lineWidth = 3; g.strokeStyle = '#cfe0f2'; g.stroke(); },
  citrus(g, R){ g.beginPath(); g.arc(0, 0, R * .8, 0, P2); g.fillStyle = '#ffd23f'; g.fill(); outline(g, 5); g.beginPath(); g.arc(0, 0, R * .66, 0, P2); g.fillStyle = '#fff3b0'; g.fill(); g.fillStyle = '#ffd23f';
    for (let i = 0; i < 8; i++){ g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, R * .58, i * P2 / 8 + .06, (i + 1) * P2 / 8 - .06); g.closePath(); g.fill(); } },
  mango(g, R){ g.beginPath(); g.ellipse(0, 0, R * .55, R * .75, .5, 0, P2); const q = g.createLinearGradient(-R, -R, R, R); q.addColorStop(0, '#ffe066'); q.addColorStop(.6, '#ff9a3d'); q.addColorStop(1, '#ff5d5d'); g.fillStyle = q; g.fill(); outline(g, 5);
    g.beginPath(); g.ellipse(R * .3, -R * .62, R * .2, R * .09, -.6, 0, P2); g.fillStyle = '#4fbf5a'; g.fill(); },
  mochi(g, R){ g.beginPath(); g.ellipse(0, R * .15, R * .78, R * .58, 0, 0, P2); g.fillStyle = '#ffffff'; g.fill(); outline(g, 5, '#d8d0e8'); g.fillStyle = '#ffb3c7'; [-1, 1].forEach(s => { g.beginPath(); g.ellipse(s * R * .38, R * .25, R * .12, R * .07, 0, 0, P2); g.fill(); });
    g.fillStyle = '#3a2e5a'; [-1, 1].forEach(s => { g.beginPath(); g.arc(s * R * .2, R * .05, R * .06, 0, P2); g.fill(); }); },
  chestnut(g, R){ g.fillStyle = '#7bc96f'; for (let i = 0; i < 16; i++){ g.save(); g.rotate(i * P2 / 16); g.beginPath(); g.moveTo(-R * .08, -R * .5); g.lineTo(0, -R * .95); g.lineTo(R * .08, -R * .5); g.fill(); g.restore(); }
    g.beginPath(); g.arc(0, 0, R * .55, 0, P2); g.fillStyle = '#5aa84e'; g.fill(); outline(g, 4); g.shadowColor = '#ffe14a'; g.shadowBlur = 10; g.fillStyle = '#ffe14a'; star5(g, R * .3, R * .1); g.fill(); },
  pipe(g, R){ g.rotate(-.6); g.beginPath(); g.roundRect(-R * .2, -R * .85, R * .4, R * 1.7, 6); const q = g.createLinearGradient(-R * .2, 0, R * .2, 0); q.addColorStop(0, '#9aa4b8'); q.addColorStop(.5, '#eef2fa'); q.addColorStop(1, '#7a8498'); g.fillStyle = q; g.fill(); outline(g, 5);
    g.fillStyle = '#5a6278'; g.fillRect(-R * .28, -R * .85, R * .56, R * .2); g.fillRect(-R * .28, R * .65, R * .56, R * .2); },
  paw(g, R){ g.fillStyle = '#fff'; g.beginPath(); g.ellipse(0, R * .25, R * .5, R * .42, 0, 0, P2); g.fill(); outline(g, 5); [[-.5,-.25],[-.18,-.55],[.18,-.55],[.5,-.25]].forEach(([x, y]) => { g.beginPath(); g.ellipse(x * R, y * R, R * .17, R * .21, 0, 0, P2); g.fillStyle = '#fff'; g.fill(); outline(g, 4); g.beginPath(); g.ellipse(x * R, y * R + 3, R * .09, R * .11, 0, 0, P2); g.fillStyle = '#ff8fb1'; g.fill(); });
    g.beginPath(); g.ellipse(0, R * .28, R * .26, R * .2, 0, 0, P2); g.fillStyle = '#ff8fb1'; g.fill(); },
  ink(g, R){ g.fillStyle = '#2a1f4f'; g.beginPath(); for (let i = 0; i < 14; i++){ const a = i * P2 / 14, r = R * (i % 2 ? .45 : .8); g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); g.beginPath(); g.arc(0, 0, R * .42, 0, P2); g.fill();
    g.fillStyle = '#c18bff'; g.beginPath(); g.arc(-R * .15, -R * .15, R * .1, 0, P2); g.fill(); },
  hammer(g, R){ g.rotate(-.7); g.fillStyle = '#b07a4a'; g.fillRect(-R * .08, -R * .2, R * .16, R * 1.05); g.beginPath(); g.roundRect(-R * .62, -R * .65, R * 1.24, R * .5, 10); g.fillStyle = '#ffd166'; g.fill(); outline(g, 5); g.fillStyle = '#ff8fb1'; g.fillRect(-R * .25, -R * .65, R * .14, R * .5); g.fillRect(R * .11, -R * .65, R * .14, R * .5); },
  marble(g, R){ g.beginPath(); g.arc(0, 0, R * .7, 0, P2); g.fillStyle = grad(g, R * .7, ['#ffffff', '#9ef0e0', '#36b8a8']); g.fill(); outline(g, 4, '#fff'); g.beginPath(); g.moveTo(-R * .4, R * .2); g.quadraticCurveTo(0, -R * .2, R * .4, R * .25); g.lineWidth = 6; g.strokeStyle = '#ff5d8f'; g.stroke(); },
  cream(g, R){ g.fillStyle = '#fff6ea'; [[0,.45,.6],[0,.05,.48],[0,-.32,.34],[0,-.62,.18]].forEach(([x, y, r]) => { g.beginPath(); g.ellipse(x, y * R, r * R, r * R * .5, 0, 0, P2); g.fill(); outline(g, 4, '#e8cfa8'); }); },
  orb(g, R){ g.beginPath(); g.arc(0, 0, R * .7, 0, P2); g.fillStyle = grad(g, R * .7, ['#ffffff', '#ffffff', 'rgba(255,255,255,.2)']); g.fill(); },
};
const GCOL = {
  bubble:[0x7fd8ff,0xffffff], drop:[0x3fa7ff,0xbfe8ff], fish:[0xff8a3d,0xffffff], feather:[0x43d38e,0xfff6a8], bolt:[0xffe14a,0xffffff], shard:[0x8fe3ff,0xffffff], snow:[0xbfefff,0xffffff],
  petal:[0xff9ec4,0xfff0f6], heart:[0xff5d8f,0xffd3e2], choco:[0x8a4a2a,0xff8fb1], candy:[0xff6fa3,0xffd166], star:[0xffd84a,0xffffff], sparkle:[0xfff3a0,0xffffff], thorn:[0xffd84a,0xff9ec4],
  note:[0xc18bff,0xffffff], card:[0xff3e6c,0xffffff], needle:[0xff2d55,0x2a1f4f], clock:[0xffd166,0xff5d7a], rune:[0xa07cff,0xe7d7ff], wisp:[0x9b6bff,0x5a2fb0], void:[0xff4fd8,0x7a3cff],
  flame:[0xff7a3d,0xffe066], leaf:[0x6fd16a,0xd8ffb0], rock:[0xc8a878,0xffffff], gift:[0xe8384f,0xffd166], egg:[0x9ef0ff,0xff8fb1], corn:[0xffd84a,0xffffff], salt:[0xe9f2ff,0x9fb8d6],
  citrus:[0xffd23f,0xfff3b0], mango:[0xff9a3d,0xffe066], mochi:[0xffffff,0xffb3c7], chestnut:[0x7bc96f,0xffe14a], pipe:[0xc8d0e0,0xffffff], paw:[0xff8fb1,0xffffff], ink:[0x6a4cc8,0x2a1f4f],
  hammer:[0xffd166,0xff8fb1], marble:[0x5fe0c8,0xff5d8f], cream:[0xfff0d8,0xe8cfa8], orb:[0xffffff,0xffffff],
};
function gtex(name){
  if (GT[name]) return GT[name];
  const t = canvasTex(128, 128, (g, w) => { g.translate(w / 2, w / 2); (DRAW[name] || DRAW.orb)(g, w / 2 * .92); });
  t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return GT[name] = t;
}
const KW = [
  [/ハンマー/,'hammer'],[/パイプ/,'pipe'],[/ポップコーン|コーン/,'corn'],[/しお|塩/,'salt'],[/まんごー|果汁|完熟/,'mango'],[/レモン|柑橘|みかん/,'citrus'],
  [/チョコ|ショコラ|ショコ/,'choco'],[/ハート|本命|好き|仢約/,'heart'],[/プレゼント|配布|聖夜|クリスマス|くっつきバリ|びっくり|箱/,'gift'],[/エッグ|イースター/,'egg'],[/トランプ|ショータイム|バニー|舞台/,'card'],
  [/花火|祝|アニバーサリー|1\.5th/,'star'],[/ビー玉|ラムネ/,'marble'],[/クリーム|シュー|ギガ|泡立て/,'cream'],[/キャンディ|飴|糖|お菓子|マカロン|お返し|ホワイトデー|ばにら|バニラ/,'candy'],
  [/もち|餅|おどち/,'mochi'],[/イガ|栗|(?<!っ)くり/,'chestnut'],[/猫|ニャ|にゃ/,'paw'],[/墨|触手|オクト|憶界/,'ink'],
  [/拾参|時計|断罪|ワルツ|ルチノー/,'needle'],[/対消滅|反転|反物質|CP|消し飛|アナイア/,'void'],[/腐敗|ゾンビ|Zの|Zランク|ぽんず|ぽん酢/,'wisp'],
  [/棘|神撃|眩|神域|堅牢/,'thorn'],[/泡|バブル|うるおい|しゅわ/,'bubble'],[/凍|氷|雪|ブリザード|冬|フローズン|白銀|吹雪|ぱふ|くし/,'shard'],
  [/雷|電|ボルト|エレキ|神鳴|スパーク|帯電/,'bolt'],[/瘴気|古代|呪い|古獣|古雷|古炎|古餅|古の/,'rune'],
  [/羽|翼|鳩|フェザー|滑空|インコ|飛行|ヒーロー/,'feather'],[/花|桜|フェアリー|妖精/,'petal'],
  [/炎|火|やけど|もらいび|激辛|業火|からし|オーブン|加熱|溶かし/,'flame'],[/岩|隕石|石/,'rock'],[/蔓|根|樹|森|草|枝|芥/,'leaf'],
  [/クマノミ|ひり|ヒレ|ひれ|クラウン|はにょ|海軍|艦隊|ひょーん/,'fish'],[/音|♪|歌/,'note'],[/水|波|潮|津波|流|雨|水鉄砲|放水|いるるん|イルカ|渦/,'drop'],[/光|聖|夢/,'sparkle'],
];
const EL_G = { 火:'flame', 水:'drop', 風:'feather', 土:'leaf', 光:'sparkle', 闇:'wisp' };
function pickG(text){ for (const [re, g] of KW) if (re.test(text)) return g; return null; }
const MOT = {};
function motifsOf(c){
  if (MOT[c.id]) return MOT[c.id];
  const base = pickG(c.name + ' ' + (c.tribe || '') + ' ' + c.ps.name) || pickG(c.normal + ' ' + c.s1.name + ' ' + c.sp.name) || EL_G[c.el];
  const mk = g => ({ g, c:GCOL[g][0], c2:GCOL[g][1] });
  const norm = pickG(c.normal) || base;
  return MOT[c.id] = { base:mk(base), n:mk(norm), s1:mk(pickG(c.s1.name + ' ' + c.s1.desc) || base), s2:mk(pickG(c.s2.name + ' ' + c.s2.desc) || base),
    sp:mk(pickG(c.sp.name) || pickG(c.sp.desc) || base), sig:sigOf(c) };
}
const SIGKW = [
  [/ハンマー/,'hammer'],[/拾参|時計|断罪|ワルツ/,'clock'],[/対消滅|CP|消し飛|特異点|反物質/,'void'],[/棘|神撃|眩/,'thorns'],[/触手|オクト|憶界|メモリア/,'tentacle'],
  [/花火|祝福|ノヴァ|アニバーサリー/,'firework'],[/凍|氷|フローズン|吹雪|永久凍土|白銀|雪崩|ブリザード/,'icebloom'],[/雷|神鳴|稲妻|落雷|雷鳴|スパーク|ボルト/,'lightning'],
  [/チョコ|ショコラ|ハート|プレゼント|エッグ|イースター|トランプ|キャンディ|飴|マカロン|花弁|桜|千本|羽根|お菓子|びっくり箱|大売り出し|ばら撒/,'rain'],
  [/パンチ|拳|ニャックル|押しつぶ|プレス|大鏡餅|大食い|岩塩|巨大な/,'slam'],[/竜巻|嵐|旋風|回転|スピン|大回転|振り回/,'tornado'],
  [/大波|潮|津波|激流|渦|奔流|放水|ウェーブ|波/,'wave'],[/艦隊|総員|援護|王国|一斉|幻影|ひり隊/,'rain'],[/バースト|連鎖爆発|大爆発|ボム/,'firework'],[/舞|宴|夢|乱れ/,'tornado'],[/隕石|岩石|落と|メテオ/,'meteor'],[/乱舞|連撃|斬|ラッシュ|突撃|突進|暴走|スライド/,'blades'],
];
function sigOf(c){ const t = c.sp.name + ' ' + c.sp.desc; for (const [re, s] of SIGKW) if (re.test(t)) return s;
  const a = parseAction(c.sp.desc, true); return { drop:'meteor', beam:'beam', dash:'blades', cone:'blades', leap:'slam', zone:'rain', homing:'firework' }[a.shape] || 'pillars'; }

/* ---- glyph particles ---- */
function gsprite(M, size, opts = {}){
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map:gtex(M.g), transparent:true, depthWrite:false, opacity:opts.op ?? 1 }));
  s.scale.setScalar(size); s.material.rotation = Math.random() * P2; return s;
}
const fxBusy = () => G && G.fx.length > 700 * Q.fx;
function gburst(pos, M, n, spd = 7, size = .55, y = 1){
  if (!G || !M) return; n = Math.max(1, Math.round(n * Q.fx)); if (fxBusy()) n = Math.min(n, 3);
  for (let i = 0; i < n; i++){ const s = gsprite(M, size * (.7 + Math.random() * .6)); s.position.set(pos.x, y, pos.z);
    const v = new THREE.Vector3(Math.random() - .5, Math.random() * .9 + .2, Math.random() - .5).normalize().multiplyScalar(spd * (.5 + Math.random() * .7)); const sc = s.scale.x, spin = (Math.random() - .5) * 10;
    addFx(s, .75, (f, k, dt) => { s.position.addScaledVector(v, dt); v.y -= 14 * dt; s.material.rotation += spin * dt; s.scale.setScalar(sc * (1 - k * .6)); s.material.opacity = 1 - k * k; }); }
}
function gorbit(ent, M, n, dur, r = 1.4, size = .55, remaining){
  if (!G || !M) return;
  for (let i = 0; i < n; i++){ const s = gsprite(M, size); const a0 = i * P2 / n;
    addFx(s, dur, (f, k) => {
      if(remaining){ const left=remaining(); f.life=f.t+left; k=1-left/dur; }
      const a = a0 + f.t * 3.2; s.position.set(ent.pos.x + Math.cos(a) * r, 1 + Math.sin(f.t * 4 + i) * .35, ent.pos.z + Math.sin(a) * r); s.material.opacity = Math.min(1, (1 - k) * 4) * .95; }); }
}
function gfall(at, M, delay, size = 1.2, from = 10){
  if (!G || !M) return; const s = gsprite(M, size); s.position.set(at.x + (Math.random() - .5) * 1.5, from, at.z + (Math.random() - .5) * 1.5); const x0 = s.position.x, z0 = s.position.z, spin = (Math.random() - .5) * 8;
  addFx(s, delay, (f, k) => { s.position.set(x0 + (at.x - x0) * k, from * (1 - k * k) + .4, z0 + (at.z - z0) * k); s.material.rotation += spin * .016; });
}
function gring(center, M, r, n = 14, size = .7, life = .5){
  if (!G || !M) return;
  for (let i = 0; i < n; i++){ const s = gsprite(M, size); const a = i * P2 / n;
    addFx(s, life, (f, k) => { const rr = r * (.2 + .8 * Math.sqrt(k)); s.position.set(center.x + Math.cos(a) * rr, .8 + k * .6, center.z + Math.sin(a) * rr); s.material.opacity = 1 - k; }); }
}
function magicCircle(pos, M, r, life){
  const tex = canvasTex(512, 512, (g, w) => { g.translate(w / 2, w / 2); const R = w / 2 - 6, col = '#' + M.c.toString(16).padStart(6, '0'), col2 = '#' + M.c2.toString(16).padStart(6, '0');
    g.strokeStyle = col; g.shadowColor = col; g.shadowBlur = 16; g.lineWidth = 6; g.beginPath(); g.arc(0, 0, R, 0, P2); g.stroke(); g.lineWidth = 3; g.beginPath(); g.arc(0, 0, R * .86, 0, P2); g.stroke(); g.beginPath(); g.arc(0, 0, R * .5, 0, P2); g.stroke();
    g.lineWidth = 4; g.beginPath(); for (let i = 0; i < 7; i++){ const a = -Math.PI / 2 + i * P2 / 6 * 2; g.lineTo(Math.cos(a) * R * .86, Math.sin(a) * R * .86); } g.stroke();
    g.fillStyle = col2; g.font = `bold ${R * .1}px serif`; g.textAlign = 'center'; for (let i = 0; i < 24; i++){ g.save(); g.rotate(i * P2 / 24); g.fillText('ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃ'[i % 12], 0, -R * .9); g.restore(); }
    g.shadowBlur = 0; g.globalAlpha = .9; g.drawImage(gtex(M.g).image, -R * .4, -R * .4, R * .8, R * .8); });
  tex.encoding = THREE.sRGBEncoding;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map:tex, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending }));
  m.rotation.x = -Math.PI / 2; m.position.set(pos.x, .09, pos.z);
  addFx(m, life, (f, k) => { m.scale.setScalar(r * Math.min(1, k * 6)); m.rotation.z += .02; m.material.opacity = k > .75 ? (1 - k) * 4 : 1; });
  G.fx[G.fx.length - 1].dispose = { dispose(){ tex.dispose(); } };
}

/* ---- ultimate signatures (visual only; damage is handled by runAction) ---- */
function later(ms, fn){ const bid = G.id; battleDelay(() => { if (G && G.id === bid) fn(); }, ms); }
const basic = (color, op = 1, add = true) => new THREE.MeshBasicMaterial({ color, transparent:true, opacity:op, depthWrite:false, blending:add ? THREE.AdditiveBlending : THREE.NormalBlending, side:THREE.DoubleSide });
function shock(at, r, color, n = 3){ for (let i = 0; i < n; i++) later(i * 90, () => ring(at, r * (1 + i * .35), color, .45)); disc(at, r, color, .35); }
const SIG = {
  hammer(p, M, at, r){
    const g = new THREE.Group(), head = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 2.8, 20), toon(M.c)), band1 = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, .35, 20), toon(M.c2)), band2 = band1.clone();
    head.rotation.z = band1.rotation.z = band2.rotation.z = Math.PI / 2; band1.position.x = -.8; band2.position.x = .8;
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(.22, .22, 5, 10), toon(0xb07a4a)); handle.position.y = 3.4; g.add(head, band1, band2, handle);
    g.scale.setScalar(1.5); g.position.set(at.x, 16, at.z);
    addFx(g, 1.1, (f, k) => { const s = Math.min(1, k / .3); g.position.y = 16 - (16 - 1.65) * s * s; g.rotation.z = 1.5 * (1 - s);
      if (s >= 1 && !f.hit){ f.hit = 1; shock(at, r, M.c, 4); gburst(at, M, 14, 10, .8); gburst(at, { g:'rock' }, 8, 9, .5); burst(at, 0xffffff, 20); G.shake = 1.1; AU().sfx('boom'); }
      if (k > .7) g.scale.setScalar(1.5 * (1 - (k - .7) / .3) + .001); });
  },
  clock(p, M, at, r){
    const face = new THREE.Mesh(new THREE.CircleGeometry(r, 64), new THREE.MeshBasicMaterial({ map:gtex('clock'), transparent:true, depthWrite:false })); face.rotation.x = -Math.PI / 2; face.position.set(at.x, .1, at.z);
    addFx(face, 1.6, (f, k) => { face.scale.setScalar(Math.min(1, k * 5)); face.rotation.z -= .05; face.material.opacity = k > .8 ? (1 - k) * 5 : .9; });
    G.fx[G.fx.length - 1].dispose = face.geometry;
    for (let i = 0; i < 13; i++) later(150 + i * 70, () => { const a = i * P2 / 13, q = new THREE.Vector3(at.x + Math.cos(a) * r * .75, 0, at.z + Math.sin(a) * r * .75);
      const nd = new THREE.Mesh(new THREE.ConeGeometry(.18, 3.4, 6), basic(0x2a1f4f, 1, false)); nd.rotation.x = Math.PI; nd.position.set(q.x, 12, q.z);
      addFx(nd, .9, (f, k) => { const s = Math.min(1, k / .25); nd.position.y = 12 - 10.3 * s * s; if (s >= 1 && !f.hit){ f.hit = 1; ring(q, 1.2, M.c, .3); gburst(q, M, 3, 5, .4); } nd.material.opacity = k > .7 ? (1 - k) / .3 : 1; });
      G.fx[G.fx.length - 1].dispose = nd.geometry; });
    later(1150, () => { shock(at, r, M.c, 3); G.shake = .8; AU().sfx('boom'); });
  },
  thorns(p, M, at, r){
    [[1.6, 8], [3.1, 12], [4.6, 16], [6, 20]].forEach(([rr, n], ring_) => later(ring_ * 110, () => {
      for (let i = 0; i < n; i++){ const a = i * P2 / n + ring_ * .3, h = 2.4 + Math.random() * 1.6; const th = new THREE.Mesh(new THREE.ConeGeometry(.28, h, 7), basic(i % 3 ? M.c : 0xffffff, .95, false));
        th.position.set(at.x + Math.cos(a) * rr * r / 6, 0, at.z + Math.sin(a) * rr * r / 6); th.rotation.z = Math.cos(a) * .35; th.rotation.x = -Math.sin(a) * .35;
        addFx(th, .9, (f, k) => { const s = k < .2 ? k / .2 : k > .7 ? (1 - k) / .3 : 1; th.scale.set(1, Math.max(.01, s), 1); th.position.y = h / 2 * s; }); G.fx[G.fx.length - 1].dispose = th.geometry; }
      ring(at, rr * r / 6 + .5, M.c, .35); }));
    later(450, () => { gburst(at, M, 16, 9, .7); G.shake = .8; });
  },
  void(p, M, at, r){
    const sph = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20), basic(0x000000, 1, false)); sph.position.set(at.x, 1.5, at.z);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1, .08, 8, 48), basic(M.c, 1)); rim.rotation.x = Math.PI / 2; sph.add(rim);
    addFx(sph, 1.3, (f, k) => { const s = k < .6 ? r * .45 * Math.sin(k / .6 * Math.PI / 2) : r * .45 * (1 - (k - .6) / .4) ** 3; sph.scale.setScalar(Math.max(.01, s)); rim.rotation.z += .2;
      if (k > .98 && !f.hit){ f.hit = 1; } });
    G.fx[G.fx.length - 1].dispose = { dispose(){ sph.geometry.dispose(); rim.geometry.dispose(); } };
    for (let i = 0; i < 36; i++){ const s = gsprite({ g:'orb' }, .35); s.material.color.setHex(i % 2 ? M.c : M.c2); s.material.blending = THREE.AdditiveBlending; const a = Math.random() * P2, d = r * (1 + Math.random()), y = Math.random() * 4;
      addFx(s, 1.0, (f, k) => { const q = 1 - k; s.position.set(at.x + Math.cos(a + k * 3) * d * q, 1.5 + (y - 1.5) * q, at.z + Math.sin(a + k * 3) * d * q); s.material.opacity = k; }); }
    later(1250, () => { canvas.classList.add('inv'); battleDelay(() => canvas.classList.remove('inv'), 130); shock(at, r * 1.2, M.c, 4); burst(at, 0xffffff, 30); G.shake = 1.2; AU().sfx('boom'); });
  },
  icebloom(p, M, at, r){
    [[.45, 8], [.9, 14]].forEach(([fr, n], j) => later(j * 160, () => { for (let i = 0; i < n; i++){ const a = i * P2 / n + j * .2, h = 2.5 + Math.random() * 2;
      const sp = new THREE.Mesh(new THREE.ConeGeometry(.45, h, 6), basic(i % 2 ? 0xd8f6ff : 0x8fe3ff, .9, false)); sp.position.set(at.x + Math.cos(a) * r * fr, 0, at.z + Math.sin(a) * r * fr); sp.rotation.z = Math.cos(a) * .5; sp.rotation.x = -Math.sin(a) * .5;
      addFx(sp, 1.2, (f, k) => { const s = k < .15 ? k / .15 : k > .75 ? (1 - k) / .25 : 1; sp.scale.set(1, Math.max(.01, s), 1); sp.position.y = h * .4 * s; }); G.fx[G.fx.length - 1].dispose = sp.geometry; } }));
    for (let i = 0; i < 22; i++){ const s = gsprite({ g:i % 2 ? 'snow' : 'bubble' }, .6 + Math.random() * .5); const a = Math.random() * P2, d = Math.random() * r;
      addFx(s, 1.4, (f, k) => { s.position.set(at.x + Math.cos(a) * d, k * 7, at.z + Math.sin(a) * d); s.material.opacity = 1 - k; s.material.rotation += .03; }); }
    later(200, () => { shock(at, r, 0xbfefff, 3); G.shake = .7; });
  },
  pillars(p, M, at, r){ for (let i = 0; i < 7; i++) later(i * 70, () => { const a = i * P2 / 6, q = i === 6 ? at : new THREE.Vector3(at.x + Math.cos(a) * r * .6, 0, at.z + Math.sin(a) * r * .6); pillar(q, i % 2 ? M.c2 : M.c, i === 6 ? 16 : 10, .6, .55); gburst(q, M, 4, 6, .6); }); later(420, () => shock(at, r, M.c, 3)); },
  rain(p, M, at, r){ for (let i = 0; i < 46; i++) later(i * 22, () => { const a = Math.random() * P2, d = Math.sqrt(Math.random()) * r, q = new THREE.Vector3(at.x + Math.cos(a) * d, 0, at.z + Math.sin(a) * d);
      const s = gsprite(M, 1 + Math.random() * .8), y0 = 11 + Math.random() * 4, spin = (Math.random() - .5) * 6; s.position.set(q.x - 2, y0, q.z);
      addFx(s, .55, (f, k) => { s.position.set(q.x - 2 * (1 - k), y0 * (1 - k * k) + .5, q.z); s.material.rotation += spin * .016; if (k >= 1 && !f.hit){ f.hit = 1; } });
      later(550, () => { ring(q, 1, M.c, .25); gburst(q, M, 2, 4, .35, .5); }); }); later(600, () => { G.shake = .5; }); },
  tornado(p, M, at, r){ for (let i = 0; i < 40; i++){ const s = gsprite(M, .7 + Math.random() * .5), a0 = Math.random() * P2, h = Math.random();
      addFx(s, 1.3, (f, k) => { const a = a0 + k * 14, rr = (.6 + h * r * .7) * (1 - k * .3); s.position.set(at.x + Math.cos(a) * rr, .5 + h * 6 + k * 3, at.z + Math.sin(a) * rr); s.material.opacity = Math.sin(k * Math.PI); s.material.rotation += .1; }); }
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(r * .7, r * .25, 8, 24, 1, true), basic(M.c, .25)); cyl.position.set(at.x, 4, at.z);
    addFx(cyl, 1.3, (f, k) => { cyl.rotation.y += .3; cyl.material.opacity = .28 * Math.sin(k * Math.PI); }); G.fx[G.fx.length - 1].dispose = cyl.geometry; later(300, () => G.shake = .6); },
  wave(p, M, at, r){ const w = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 2.6, 48, 1, true), basic(M.c, .55)); w.position.set(p.pos.x, 1.3, p.pos.z);
    addFx(w, 1.0, (f, k) => { const s = .5 + k * r * 1.6; w.scale.set(s, 1 - k * .5, s); w.material.opacity = .55 * (1 - k); }); G.fx[G.fx.length - 1].dispose = w.geometry;
    for (let i = 0; i < 30; i++){ const s = gsprite(M, .55), a = i * P2 / 30; addFx(s, 1.0, (f, k) => { const rr = .5 + k * r * 1.6; s.position.set(p.pos.x + Math.cos(a) * rr, 2.6 + Math.sin(k * 9 + i) * .4 - k, p.pos.z + Math.sin(a) * rr); s.material.opacity = 1 - k; }); }
    G.shake = .6; },
  meteor(p, M, at, r){ for (let i = 0; i < 7; i++) later(i * 110, () => { const a = Math.random() * P2, d = i ? Math.random() * r * .8 : 0, q = new THREE.Vector3(at.x + Math.cos(a) * d, 0, at.z + Math.sin(a) * d);
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(i ? .9 : 1.6), toon(0xa6907a)); const glow = gsprite({ g:'orb' }, 3.5); glow.material.color.setHex(M.c); glow.material.blending = THREE.AdditiveBlending; rock.add(glow);
      addFx(rock, .45, (f, k) => { rock.position.set(q.x + 7 * (1 - k), 16 * (1 - k) + .5, q.z - 5 * (1 - k)); rock.rotation.x += .2; rock.rotation.y += .15; if (k >= 1 && !f.hit){ f.hit = 1; } }); G.fx[G.fx.length - 1].dispose = rock.geometry;
      later(450, () => { shock(q, i ? 2.2 : 4, M.c, 2); gburst(q, { g:'rock' }, 6, 8, .5); burst(q, M.c, 10); G.shake = Math.max(G.shake, .6); AU().sfx('boom'); }); }); },
  lightning(p, M, at, r){ for (let i = 0; i < 6; i++) later(i * 120, () => { const a = Math.random() * P2, d = i ? Math.random() * r * .8 : 0, q = new THREE.Vector3(at.x + Math.cos(a) * d, 0, at.z + Math.sin(a) * d);
      const pts = []; for (let j = 0; j <= 10; j++) pts.push(new THREE.Vector3(q.x + (j && j < 10 ? (Math.random() - .5) * 1.6 : 0), 16 - j * 1.6, q.z + (j && j < 10 ? (Math.random() - .5) * 1.6 : 0)));
      const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0), 40, .16, 5, false), basic(0xffffff, 1)); const halo = new THREE.Mesh(tube.geometry, basic(M.c, .5)); halo.scale.set(1, 1, 1); tube.add(halo);
      addFx(tube, .35, (f, k) => { tube.material.opacity = k < .5 ? 1 : (1 - k) * 2; halo.material.opacity = tube.material.opacity * .5; }); G.fx[G.fx.length - 1].dispose = tube.geometry;
      shock(q, 2.4, M.c, 2); gburst(q, M, 5, 8, .5); G.shake = Math.max(G.shake, .5); AU().sfx('hit'); }); },
  firework(p, M, at, r){ const cols = [M.c, M.c2, 0xff5d8f, 0x46d3d9, 0xffd166]; for (let i = 0; i < 6; i++) later(i * 140, () => { const q = new THREE.Vector3(at.x + (Math.random() - .5) * r, 0, at.z + (Math.random() - .5) * r), top = 8 + Math.random() * 3, col = cols[i % cols.length];
      const rk = gsprite({ g:'orb' }, .6); rk.material.color.setHex(col); rk.material.blending = THREE.AdditiveBlending;
      addFx(rk, .4, (f, k) => { rk.position.set(q.x, top * k, q.z); });
      later(400, () => { for (let j = 0; j < 22; j++){ const s = gsprite(j % 3 ? { g:'sparkle' } : M, .6); s.material.color.setHex(j % 3 ? col : 0xffffff); const v = new THREE.Vector3(Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize().multiplyScalar(6 + Math.random() * 3);
        s.position.set(q.x, top, q.z); addFx(s, .9, (f, k, dt) => { s.position.addScaledVector(v, dt); v.y -= 6 * dt; s.material.opacity = 1 - k; }); } AU().sfx('hit'); later(200, () => ring(q, 2.5, col, .35)); }); }); },
  slam(p, M, at, r){ const s = gsprite(M, 9); s.position.set(at.x, 14, at.z);
    addFx(s, .9, (f, k) => { const q = Math.min(1, k / .3); s.position.y = 14 - 11 * q * q; s.scale.setScalar(9 * (k < .3 ? 1 : 1 + (k - .3) * .3)); s.material.opacity = k > .6 ? (1 - k) / .4 : 1;
      if (q >= 1 && !f.hit){ f.hit = 1; shock(at, r, M.c, 4); gburst(at, M, 12, 10, .7); G.shake = 1; AU().sfx('boom'); } }); },
  tentacle(p, M, at, r){ for (let i = 0; i < 8; i++){ const a = i * P2 / 8, base = new THREE.Vector3(at.x + Math.cos(a) * r * .9, -.5, at.z + Math.sin(a) * r * .9);
      const pts = [base, new THREE.Vector3(base.x, 3, base.z), new THREE.Vector3((base.x + at.x) / 2, 5, (base.z + at.z) / 2), new THREE.Vector3(at.x + Math.cos(a) * .6, 1, at.z + Math.sin(a) * .6)];
      const tb = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, .35, 8, false), toon(i % 2 ? 0x8a5cff : 0x6a4cc8));
      addFx(tb, 1.1, (f, k) => { const s = k < .4 ? k / .4 : k > .8 ? (1 - k) / .2 : 1; tb.scale.set(1, Math.max(.01, s), 1); }); G.fx[G.fx.length - 1].dispose = tb.geometry; }
    later(450, () => { shock(at, r * .6, M.c, 3); gburst(at, { g:'ink' }, 10, 8, .7); G.shake = .9; AU().sfx('boom'); }); },
  blades(p, M, at, r){ for (let i = 0; i < 6; i++) later(i * 80, () => { const d = new THREE.Vector3(Math.cos(i * 2.1), 0, Math.sin(i * 2.1)); slash(at, d, r * .75, i % 2 ? M.c : 0xffffff, 3.2); gburst(at, M, 3, 7, .5); }); later(500, () => shock(at, r, M.c, 2)); },
  beam(p, M, at, r){ for (let i = 0; i < 24; i++) later(i * 15, () => { const q = p.pos.clone().addScaledVector(p.aim, i * .9); gburst(q, M, 1, 4, .7, 1.1); }); },
};

/* ---- projectiles ---- */
function shoot(src,dir,o){
  const M=o.motif||(o.o&&o.o.motif)||(src.mot&&src.mot.n), sz=o.size||1.1;
  const color=src.team==='E'?0xff4d6a:(M?M.c:ELC[src.el]);
  const m=new THREE.Sprite(new THREE.SpriteMaterial({map:GLOW,color,transparent:true,opacity:src.team==='E'?.9:.7,depthWrite:false,blending:THREE.AdditiveBlending})); m.scale.setScalar(sz*(src.team==='E'?1.25:1.1));
  if(M){ const gl=gsprite(M,.75); gl.renderOrder=3; m.add(gl); m.userData.gl=gl; } else { const core=new THREE.Mesh(sphereGeo,new THREE.MeshBasicMaterial({color:0xffffff})); core.scale.setScalar(sz*.16); m.add(core); }
  m.position.copy(src.pos); m.position.y=1.1;
  G.projs.push({mesh:m,src,vel:dir.clone().setY(0).normalize().multiplyScalar(o.speed||15),life:o.life||(o.range||8)/(o.speed||15),mult:o.mult,o,pierce:!!o.pierce,hit:new Set(),homing:o.homing,trail:0,color,M});
  m.layers.enable(BLOOM); scene.add(m); if(src.team==='P')AU().sfx('shoot');
}
function hitArea(src,center,r,mult,o,filter){ let n=0; for(const t of [...G.ents]){ if(!t.alive||!enemyOf(src,t))continue; if(t.pos.distanceTo(center)<=r+t.radius&&(!filter||filter(t))){dealDamage(src,t,mult,o);n++} }
  if(G.terr&&!filter)for(const b of G.terr.bombs)if(b.hp>0&&Math.hypot(b.pos.x-center.x,b.pos.z-center.z)<=r+b.r)hitBomb(b); return n; }
function enemyOf(a,b){ return a.team==='E'?b.team==='P':b.team==='E'; }
function nearestFoe(e,maxD=99){ let best=null,bd=maxD; for(const t of G.ents){ if(!t.alive||!enemyOf(e,t))continue; const d=t.pos.distanceTo(e.pos); if(d<bd){bd=d;best=t} } return best; }
const RANGE={近:2.3,中:8,遠:12};
// タイプ特性 (近接は懐に入るリスクの見返りを、遠距離は安全さの代償を)
const TM={ meleeDR:.25, meleeLeech:.006, meleeStep:2.6, meleeR:1.15, shot:.8, shotFin:.7 };

/* ---- player actions ---- */
function aimDir(p,maxD){ const t=nearestFoe(p,maxD); if(t){p.aim.copy(t.pos).sub(p.pos).setY(0).normalize();p.face=p.aim.x>=0?1:-1} return t; }
function normalAttack(p){
  if(p.cd.atk>0||p.st.stun>0||G.cine||(p.dash&&!p.dash.dodge))return;
  const c=p.c,R=RANGE[c.range]; const t=aimDir(p,R+3); const M=p.mot.n;
  if(G.t-(p.dodgeAt||-9)<.4){ p.dodgeAt=-9; p.cd.atk=.35; p.dash={dir:p.aim.clone(),t:.17,speed:26,mult:1.7,o:{motif:M,heavy:true,knock:true},hit:new Set()}; p.st.invuln=Math.max(p.st.invuln,.2);
    slash(p.pos,p.aim,3.6,M.c,3); slash(p.pos,p.aim,3,0xffffff,2.4); gburst(p.pos.clone().addScaledVector(p.aim,2),M,6,9,.55); squash(p,1.3,.8,.15); G.shake=Math.max(G.shake,.3); AU().sfx('heavy'); popup(p.pos,'ダッシュ斬り','info'); return; }
  if(G.t-p.lastAtk>.8)p.combo=0;
  const step=p.combo, fin=step===2; p.combo=(p.combo+1)%3; p.lastAtk=G.t;
  const o={motif:M,heavy:fin,knock:fin}, FV=G.feverT>0;
  if(FV){ ring(p.pos,3.4,0xffd166,.3); hitArea(p,p.pos,3.4,.45,{motif:M}); }
  if(c.type==='近接'){
    if(t){ const gap=t.pos.distanceTo(p.pos)-t.radius-1.2; if(gap>.3){ const stp=Math.min(gap,TM.meleeStep); p.pos.addScaledVector(p.aim,stp); clampArena(p.pos); ghost(p); dust(p.pos); } }
    p.cd.atk=(fin?.5:.3)*(FV?.6:1); const r=fin?3.3:2.6, dir=p.aim.clone().applyAxisAngle(UP,step===1?.35:-.35);
    slash(p.pos,fin?p.aim:dir,r,M.c,fin?3.2:2.2); if(fin){ slash(p.pos,p.aim,r*.8,0xffffff,2.6); p.pos.addScaledVector(p.aim,.5); clampArena(p.pos); }
    if(Math.random()<.6||fin)gburst(p.pos.clone().addScaledVector(p.aim,1.4),M,fin?5:2,fin?8:5,.45);
    const n=hitArea(p,p.pos.clone().addScaledVector(p.aim,fin?1.3:1.1),(fin?2.3:1.7)*TM.meleeR,fin?1.75:1,o);
    if(n){ const amt=p.maxHp*TM.meleeLeech*Math.min(n,3)*(fin?2:1)*(G.rules.has('healcut')?.5:1); p.hp=Math.min(p.maxHp,p.hp+amt); p.leechAcc=(p.leechAcc||0)+amt; if(p.leechAcc>p.maxHp*.04){ popup(p.pos,'+'+Math.round(p.leechAcc),'heal'); p.leechAcc=0; } }
    if(fin)p.st.invuln=Math.max(p.st.invuln,.18);
    p.lunge=fin?.2:.12; squash(p,1.18,.86,.12); if(fin&&n){ G.shake=Math.max(G.shake,.3); G.hitStop=Math.max(G.hitStop,.06); AU().sfx('heavy'); }
  } else if(c.type==='範囲'){
    p.cd.atk=(fin?.75:.55)*(FV?.6:1); const at=t?t.pos.clone():p.pos.clone().addScaledVector(p.aim,5), rr=fin?3.3:2.2; ring(at,rr,M.c,.3); gfall(at,M,.18,fin?1.4:.9,6); const bid=G.id; squash(p,1.1,.9,.12);
    battleDelay(()=>{if(G&&G.id===bid&&p.alive){disc(at,rr,M.c);gburst(at,M,fin?6:3,fin?8:5,.45);hitArea(p,at,rr,fin?1.5:.85,o);AU().sfx(fin?'heavy':'hit');if(fin)G.shake=Math.max(G.shake,.25)}},180);
  } else {
    p.cd.atk=(fin?.62:.42)*(FV?.6:1); squash(p,1.1,.92,.1);
    if(fin){ for(const a of[-.18,0,.18])shoot(p,p.aim.clone().applyAxisAngle(UP,a),{mult:TM.shotFin,range:R+2,speed:20,size:1.5,motif:M,o}); AU().sfx('heavy'); }
    else shoot(p,p.aim,{mult:TM.shot,range:R,speed:18,motif:M,o});
  }
}
function comboBonus(){ return Math.min(.4,Math.floor((G.hits||0)/5)*.01); }
function bigText(html,cls){ const d=document.createElement('div'); d.className='bigtext '+(cls||''); d.innerHTML=html; document.body.appendChild(d); setTimeout(()=>d.remove(),1300); }
function multiKill(n){
  const bid=G.id; if(G.mkShown&&G.t-G.mkShown<.35){ const els=document.querySelectorAll('.bigtext.mk'), el=els[els.length-1]; if(el){ el.querySelector('b').textContent='×'+n; } return; }
  G.mkShown=G.t; bigText(`<b>×${n}</b> KILL`,'mk'); AU().sfx('multi',n); G.fever=Math.min(100,(G.fever||0)+12);
  if(G.timeScale===1&&!G.cine){ G.timeScale=.35; battleDelay(()=>{ if(G&&G.id===bid&&!G.cine&&G.timeScale<1)G.timeScale=1; },380); }
  G.shake=Math.max(G.shake,.45);
}
function milestone(i){ const W=['GREAT!','EXCELLENT!','AMAZING!','UNSTOPPABLE!','GODLIKE!','LEGENDARY!']; bigText(`${[10,25,50,100,200,300][i]} HIT<b>${W[i]}</b>`,'ms ms'+i); AU().sfx('milestone',i); G.sp=Math.min(100,G.sp+10); }
function feverTick(p,dt){
  if(G.feverT>0){ G.feverT-=dt; G.fever=Math.max(0,G.feverT/10*100);
    if(Math.random()<dt*30&&!fxBusy()){ const s=new THREE.Sprite(new THREE.SpriteMaterial({map:STAR,color:0xffd166,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending})); const a=Math.random()*6.3; s.position.set(p.pos.x+Math.cos(a)*.8,.3+Math.random()*1.5,p.pos.z+Math.sin(a)*.8); addFx(s,.5,(f,k,d)=>{s.position.y+=d*3;s.scale.setScalar(.5*(1-k));s.material.opacity=1-k}); }
    if(G.feverT<=0){ G.feverT=0; G.fever=0; AU().setLevel(1); document.body.classList.remove('fever'); }
  } else if((G.fever||0)>=100&&p.alive&&!G.cine&&!G.over){ G.feverT=10; AU().setLevel(2); AU().sfx('fever'); document.body.classList.add('fever'); bigText('<b>FEVER!!</b>','fv'); flash('#ffd166'); ring(p.pos,6,0xffd166,.6); G.shake=.5; }
}
function squash(e,x,y,d){ e.sq.t=d; e.sq.d=d; e.sq.x=x; e.sq.y=y; }
function dodge(p){
  if(p.thunder)return;
  if(!G||G.over||G.paused||G.cine||!p.alive||p.cd.dg>0||p.st.stun>0||p.leap)return;
  let mx=(keys.d||keys.arrowright?1:0)-(keys.a||keys.arrowleft?1:0)+joy.x, mz=(keys.s||keys.arrowdown?1:0)-(keys.w||keys.arrowup?1:0)+joy.y;
  const dir=Math.hypot(mx,mz)>.15?new THREE.Vector3(mx,0,mz).normalize():p.aim.clone();
  p.dodgeAt=G.t; p.dash={dir,t:.2,speed:21,dodge:true}; p.st.invuln=Math.max(p.st.invuln,.32); p.justT=.2; p.justDone=false; p.cd.dg=.75; p.vel.set(0,0,0);
  if(Math.abs(dir.x)>.1)p.face=dir.x>0?1:-1; squash(p,1.25,.8,.12); dust(p.pos); dust(p.pos); AU().sfx('dodge');
}
function justDodge(p){
  if(G.boss&&G.boss.alive&&G.boss.brkMax!=null&&!(G.boss.broken>0)){ G.boss.brk+=14; if(G.boss.brk>=G.boss.brkMax)bossBreak(G.boss); }
  p.justDone=true; p.st.invuln=Math.max(p.st.invuln,.6); G.sp=Math.min(100,G.sp+20); p.buffs.push({t:4,crit:.25});
  popup(p.pos,'JUST回避！','info'); ring(p.pos,4,0x9fe8ff,.5); ring(p.pos,2.5,0xffffff,.35); sparkle(p.pos,0x9fe8ff,14); AU().sfx('just');
  G.timeScale=.3; const bid=G.id; battleDelay(()=>{ if(G&&G.id===bid&&!G.cine)G.timeScale=1; },520);
  const d=document.createElement('div'); d.className='justfx'; document.body.appendChild(d); setTimeout(()=>d.remove(),600);
}
// 天鳥界のスキル。方向と効果時間はゲーム内の座標・時間で管理する。
function arenaSkill(p,sp){
  const ice=p.c.id==='at0001', M=sp?p.mot.sp:p.mot.s1;
  const col=ice?0x87ebff:0xffed79;
  aimDir(p,ice?20:sp?4:10);
  const dir=p.aim.clone();
  if(ice && !sp){
    for(let i=-4;i<=4;i++){
      shoot(p,dir.clone().applyAxisAngle(UP,i*.095),{mult:.30,range:20,speed:21,size:1.15,motif:M,o:{skill:true,motif:M}});
    }
    const to=p.pos.clone().addScaledVector(dir,-9);
    clampArena(to);
    p.dash=null; p.vel.set(0,0,0);
    p.leap={from:p.pos.clone(),to,t:0,d:.48,after(){ring(p.pos,2,col,.35)}};
    return;
  }
  if(ice){
    p.weaponCount++;
    updateWeaponButton(p);
    weaponPopup(p,`専用武器 ＋1（所持 ${p.weaponCount}）`);
    return;
  }
  if(!sp){
    p.dash=null; p.vel.set(0,0,0); p.moving=false;
    p.thunder={dir,left:2,next:0,repeat:Math.random()<.30};
    return;
  }
  // ホライゾンの横幅は半径4mの扇形の両端を結ぶ弦の長さ。
  const radius=4, width=3, halfAngle=Math.asin(width/(2*radius));
  slash(p.pos,dir,radius,col,2*halfAngle,true);
  for(let i=-6;i<=6;i++){
    const edge=dir.clone().applyAxisAngle(UP,halfAngle*i/6);
    gburst(p.pos.clone().addScaledVector(edge,radius),M,2,5,.5);
  }
  for(const e of G.ents){
    if(!e.alive||!enemyOf(p,e))continue;
    const v=e.pos.clone().sub(p.pos).setY(0), distance=v.length();
    if(distance<=radius && v.dot(dir)>=distance*Math.cos(halfAngle)) applyCC(e,2,'スタン');
  }
}
function updateWeaponButton(p){
  const button=$('#b-weapon');
  button.disabled=!p.weaponCount;
  $('#weapon-count').textContent='×'+p.weaponCount;
  button.setAttribute('aria-label',`専用武器を使う　残り${p.weaponCount}個`);
}
// 武器の所持数と復活予約は別。再使用は加速を更新し、予約は常に最大1回。
function useWeapon(){
  if(!G||G.over||G.paused||G.cine)return;
  const p=G.player;
  if(!p.alive||p.st.stun>0||!p.weaponCount||!p.c.weapon)return;
  p.weaponCount--;
  updateWeaponButton(p);
  const active=p.weaponTime>0;
  p.weaponTime=8;
  p.revive=true;
  p.fieldTick=0;
  weaponPopup(p,p.c.weapon.name);
  if(!reduce){
    if(active)sparkle(p.pos,0x95eeff,6);
    else{
      magicCircle(p.pos,p.mot.sp,3.5,.65);
      gorbit(p,p.mot.sp,8,8,2,.65,()=>p.weaponTime);
    }
  }
  AU().sfx('skill');
}
function tickArena(p,dt){
  if(p.weaponTime>0){
    p.weaponTime=Math.max(0,p.weaponTime-dt); p.fieldTick-=dt;
    if(p.fieldTick<=0){ ring(p.pos,3.5,0x95eeff,.7); p.fieldTick=.6; }
  }
  const a=p.thunder;
  if(!a)return;
  a.left-=dt; a.next-=dt;
  if(a.next<=0 && a.left>0){
    a.next+=.25;
    beamFx(p.pos,a.dir,10,0x92ffdb,1.3);
    for(const e of [...G.ents]){
      if(!e.alive||!enemyOf(p,e))continue;
      const v=e.pos.clone().sub(p.pos), along=v.dot(a.dir);
      if(along>=0 && along<=10 && Math.abs(v.x*a.dir.z-v.z*a.dir.x)<.65+e.radius)
        dealDamage(p,e,.50,{skill:true,motif:p.mot.s1});
    }
  }
  if(a.left<=0){
    if(a.repeat){
      popup(p.pos,p.c.ps.name,'info'); aimDir(p,10);
      p.thunder={dir:p.aim.clone(),left:2,next:0,repeat:false};
    }else p.thunder=null;
  }
}

function useSkill(p,key){
  if(key==='s2'||p.thunder||p.leap)return;
  if(!G||G.over||G.paused||p.st.stun>0||!p.alive||G.cine)return;
  const isSp=key==='sp';
  if(isSp){ if(G.sp<100)return; G.sp=0; G.spUses++; }
  else { if(p.cd[key]>0)return; p.cd[key]=p.c[key].ct*(1-stat(p,'cdr')); }
  const a=p[key],c=p.c,name=c[key].name;
  const M=p.mot[key];
  if(isSp){ cutin(c,name); AU().sfx('charge'); G.timeScale=.12; G.zoom=1; const bid=G.id; magicCircle(p.pos,M,4.5,1.6); gorbit(p,M,8,.75,1.6,.6);
    battleDelay(()=>{if(G&&G.id===bid)G.timeScale=1},700);
    battleDelay(()=>{if(G&&G.id===bid&&p.alive){runAction(p,a,true,key);G.shake=.8;flash('#'+M.c.toString(16).padStart(6,'0'));AU().sfx('ult');}},680); }
  else { popup(p.pos,name,'info'); AU().sfx('skill'); ring(p.pos,1.6,M.c,.35); runAction(p,a,false,key); }
}
function runAction(p,a,isSp,key){
  if(p.c.id.startsWith("at"))return arenaSkill(p,isSp);
  const M=p.mot[key]||p.mot.base, col=M.c, R=Math.max(RANGE[p.c.range],5), bid=G.id;
  const live=()=>G&&G.id===bid;
  const t=aimDir(p,isSp?16:R+6);
  if(isSp){ const center=(['nova','dash','wave','beam'].includes(a.shape)||!t||['wave','tornado','beam'].includes(p.mot.sig))?p.pos.clone():t.pos.clone(); (SIG[p.mot.sig]||SIG.pillars)(p,M,center,a.shape==='nova'?7:6); }
  const o={motif:M,skill:true,cc:a.cc,ccChance:a.ccChance,para:a.para,slow:a.slow,dot:a.dot,vuln:a.vuln,weaken:a.weaken,knock:a.knock,pull:a.pull,ignoreDef:a.ignoreDef};
  if(a.hasBuff){
    p.buffs.push({t:a.dur,dr:a.dr,spd:a.spd,atk:a.atkUp,crit:a.crit,dodge:a.dodge,cdr:a.cdr,regen:a.regen,field:a.field});
    if(a.heal)heal(p,p.maxHp*a.heal); if(a.cleanse){p.st.dots=[];p.st.slow=0;p.st.stun=0}
    ring(p.pos,a.field?6:2.4,a.field?col:0xffffff,.6); sparkle(p.pos,col,10); gorbit(p,M,a.field?10:6,Math.min(a.dur||4,8),a.field?2.4:1.4,.5); if(a.field)disc(p.pos,6,col,Math.min(a.dur,4));
  }
  if(a.invuln)p.st.invuln=Math.max(p.st.invuln,a.invuln);
  if(a.summon)for(let i=0;i<a.summon;i++)summonAlly(p,a.dur||10);
  if(a.item)for(let i=0;i<a.item;i++)dropItem(p.pos.clone().add(new THREE.Vector3((Math.random()-.5)*5,0,(Math.random()-.5)*5)),isSp?'good':'rand');
  if(!a.mult){ if(a.shape==='dash'||a.shape==='leap')p.dash={dir:p.aim.clone(),t:.22,speed:24,M}; if(a.shape==='blink'&&t)blinkTo(p,t); return; }
  const m=a.mult, hits=a.hits, bigR=isSp?7:3.2;
  switch(a.shape){
    case 'dash':{ const sus=isSp&&a.dur>1; p.dash={dir:p.aim.clone(),t:sus?a.dur:.28,speed:sus?spdOf(p)*1.6:26,mult:m*(sus?.35:1),o,hit:new Set(),tick:.4,sustained:sus,M}; p.st.invuln=Math.max(p.st.invuln,sus?a.dur:.3); break; }
    case 'blink':{ if(t)blinkTo(p,t); multiHit(p,t?t.pos:p.pos,isSp?4:2.6,m,hits,o,.08); break; }
    case 'leap':{ const to=t?t.pos.clone():p.pos.clone().addScaledVector(p.aim,5); p.leap={from:p.pos.clone(),to,t:0,d:.45,after:()=>{ring(to,bigR,col,.4);disc(to,bigR,col);gring(to,M,bigR,12,.7);gburst(to,M,6,8,.6);hitArea(p,to,bigR,m,o);G.shake=.35;AU().sfx('boom')}}; p.st.invuln=.5; break; }
    case 'fan':{ const n=Math.max(hits,3); for(let i=0;i<n;i++){const ang=(i-(n-1)/2)*.22;shoot(p,p.aim.clone().applyAxisAngle(new THREE.Vector3(0,1,0),ang),{mult:m,range:R+2,speed:16,size:1.4,o})} break; }
    case 'beam':{ const len=isSp?22:14; beamFx(p.pos,p.aim,len,col,isSp?2.4:1); for(let i=0;i<(isSp?14:7);i++)gburst(p.pos.clone().addScaledVector(p.aim,i*len/(isSp?14:7)),M,1,4,.55,1.1);
      for(const e of G.ents){ if(!e.alive||!enemyOf(p,e))continue; const v=e.pos.clone().sub(p.pos); const along=v.dot(p.aim); const perp=v.clone().addScaledVector(p.aim,-along).length();
        if(along>0&&along<len&&perp<(isSp?2.2:1.2)+e.radius)for(let i=0;i<hits;i++)battleDelay(()=>{if(live())dealDamage(p,e,m,o)},i*70); } break; }
    case 'homing':{ for(let i=0;i<hits;i++)battleDelay(()=>{if(live()&&p.alive)shoot(p,p.aim,{mult:m,range:20,speed:12,homing:true,size:1.6,o})},i*90); break; }
    case 'zone':{ const at=t?t.pos.clone():p.pos.clone().addScaledVector(p.aim,4); const dur=a.dur||5;
      const z=new THREE.Mesh(discGeo,new THREE.MeshBasicMaterial({color:col,transparent:true,opacity:.35,depthWrite:false})); z.position.copy(at); z.position.y=.05; z.scale.setScalar(2.8); scene.add(z); gorbit({pos:at},M,8,dur,2.4,.55);
      G.zones.push({mesh:z,src:p,pos:at,r:2.8,t:dur,tick:0,mult:m,o}); break; }
    case 'nova':{ if(isSp&&a.dur&&a.dur>2){ p.aura={t:a.dur,mult:m*.6/Math.max(1,a.dur),r:4,tick:0,o}; pillar(p.pos,col,10,.6); break; }
      multiHit(p,p.pos,bigR,m,hits,o,.09,true); pillar(p.pos,col,isSp?12:6,.5); gring(p.pos,M,bigR,isSp?20:12,.7); break; }
    case 'drop':{ const at=t?t.pos.clone():p.pos.clone().addScaledVector(p.aim,5); const r=isSp?6:3; ring(at,r,0xffffff,.35); if(!isSp)for(let i=0;i<Math.min(hits,5);i++)gfall(at,M,.28,1.1);
      if(hits>1)for(let i=0;i<hits;i++)battleDelay(()=>{if(!live())return;const q=at.clone().add(new THREE.Vector3((Math.random()-.5)*r*1.4,0,(Math.random()-.5)*r*1.4));pillar(q,col,10,.35);gburst(q,M,2,5,.5);disc(q,1.6,col);hitArea(p,q,1.7,m,o);AU().sfx('hit')},250+i*90);
      else battleDelay(()=>{if(!live())return;pillar(at,col,14,.5);disc(at,r,col,.4);gburst(at,M,isSp?10:5,8,.6);hitArea(p,at,r,m,o);G.shake=Math.max(G.shake,isSp?.7:.3);AU().sfx('boom')},280); break; }
    case 'cone':{ const r=isSp?6:3.6; const f=e=>e.pos.clone().sub(p.pos).setY(0).normalize().dot(p.aim)>.25;
      slash(p.pos,p.aim,r,col,2.4); gburst(p.pos.clone().addScaledVector(p.aim,r*.6),M,3,7,.5); hitArea(p,p.pos,r,m,o,f);
      for(let i=1;i<hits;i++)battleDelay(()=>{if(!live())return;slash(p.pos,p.aim,r,col,2.4);hitArea(p,p.pos,r,m,o,f)},i*110); p.lunge=.15; break; }
    case 'multi':{ multiHit(p,t?t.pos:p.pos.clone().addScaledVector(p.aim,1.5),2.4,m,hits,o,.08); break; }
    default:{ if(p.c.type==='近接'){ slash(p.pos,p.aim,3.4,col,2.6); gburst(p.pos.clone().addScaledVector(p.aim,2),M,4,7,.55); hitArea(p,p.pos,3.4,m,o,e=>e.pos.clone().sub(p.pos).setY(0).normalize().dot(p.aim)>.2); p.lunge=.15; }
      else for(let i=0;i<hits;i++)battleDelay(()=>{if(live()&&p.alive)shoot(p,p.aim,{mult:m,range:R+4,speed:18,size:1.8,pierce:true,o})},i*90); }
  }
}
function multiHit(p,center,r,m,hits,o,gap,self){ const bid=G.id; for(let i=0;i<hits;i++)battleDelay(()=>{ if(!G||G.id!==bid||!p.alive)return; const c=self?p.pos:center; const M=o.motif||p.mot.base; ring(c,r,M.c,.25); if(i===0)disc(c,r,M.c); gburst(c,M,2,6,.45); hitArea(p,c,r,m,o); },i*gap*1000); }
function blinkTo(p,t){ burst(p.pos,ELC[p.el],6); const dir=t.pos.clone().sub(p.pos).setY(0).normalize(); p.pos.copy(t.pos).addScaledVector(dir,t.radius+.8); clampArena(p.pos); burst(p.pos,ELC[p.el],6); p.st.invuln=.3; }
function summonAlly(p,dur){
  let pool=[p.c]; const all=p.c.s1.desc+p.c.s2.desc+p.c.sp.desc+p.c.ps.desc;
  if(/クマノミ/.test(all))pool=CH.filter(c=>c.tribe==='クマノミ'&&c.id!==p.c.id);
  if(/ひり/.test(all))pool=[byId['0014'],byId['0086']].filter(Boolean);
  if(/こーたん/.test(p.c.sp.desc))pool=[byId['0043']]; if(/きーたん/.test(p.c.sp.desc))pool=[byId['0042']];
  const c=pool[Math.floor(Math.random()*pool.length)];
  const a=makeEntity(c,'A',{h:1.4}); a.atk=p.atk*.45*(1+stat(p,'atk')); a.maxHp=a.hp=1e9; a.def=9999; a.life=dur; a.owner=p; a.spd=6; a.el=p.el;
  a.pos.copy(p.pos).add(new THREE.Vector3((Math.random()-.5)*3,0,(Math.random()-.5)*3)); a.lift=3; G.ents.push(a); summonCircle(a.pos,1.4,ELC[p.el]);
}
function dropItem(pos,kind){
  if(kind==='rand')kind=['heal','power','bomb'][Math.floor(Math.random()*3)]; if(kind==='good')kind=Math.random()<.5?'heal':'power';
  const col={heal:0x5ee08f,power:0xff5d8f,bomb:0xffd166}[kind];
  const m=new THREE.Sprite(new THREE.SpriteMaterial({map:GLOW,color:col,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending})); m.scale.setScalar(1.5);
  const core=new THREE.Mesh(new THREE.OctahedronGeometry(.28),new THREE.MeshBasicMaterial({color:col})); m.add(core);
  m.position.copy(pos); clampArena(m.position); m.position.y=.8; m.layers.enable(BLOOM); scene.add(m); G.items.push({mesh:m,kind,t:20,core});
}
function clampArena(v){ const l=Math.hypot(v.x,v.z); if(l>ARENA-.6){v.x*=(ARENA-.6)/l;v.z*=(ARENA-.6)/l} }

/* ---- 変異種 / お宝の精 / ボスのブレイク・覚醒・固有技 ---- */
const MUT={
  iron:{name:'鋼鉄',col:0x8fd0ff,css:'#8fd0ff'}, swift:{name:'俊足',col:0x7dffb0,css:'#7dffb0'}, split:{name:'分裂',col:0xc18bff,css:'#c9a0ff'},
  blaze:{name:'爆炎',col:0xff7a4d,css:'#ff9a6e'}, vamp:{name:'吸血',col:0xff4d6a,css:'#ff7d91'}, guard:{name:'守護',col:0xffd166,css:'#ffd166'},
};
const MUT_KEYS=Object.keys(MUT), GUARD_R=5.5;
function mutRate(){ if(G.plan.practice||G.raid)return 0; if(G.endless)return Math.min(.3,.05+G.wave*.012); return G.plan.mut??.1; }
function tagBar(e,txt,col){ if(!e.bar)return; e.bar.classList.add('mut'); e.bar.insertAdjacentHTML('beforeend',`<b style="color:${col}">${txt}</b>`); }
function mutate(e,key){
  const M=MUT[key], u=e.body.userData; e.mut=key; e.maxHp=e.hp=Math.round(e.maxHp*1.9); e.atk*=1.15;
  const ring=new THREE.Mesh(ringGeo,new THREE.MeshBasicMaterial({color:M.col,transparent:true,opacity:.9,depthWrite:false,blending:THREE.AdditiveBlending})); ring.position.y=.05; ring.scale.setScalar(1.3); ring.layers.enable(BLOOM); e.body.add(ring); u.mring=ring;
  if(key==='iron'){ e.shield=e.shieldMax=e.maxHp*.6; const b=new THREE.Mesh(sphereGeo,new THREE.MeshBasicMaterial({color:M.col,transparent:true,opacity:.2,depthWrite:false,blending:THREE.AdditiveBlending})); b.scale.set(1.7,1.9,1.7); b.position.y=1.3; e.body.add(b); u.bubble=b; }
  if(key==='swift')e.spd*=1.6;
  if(key==='guard'){ const a=new THREE.Mesh(ringGeo,new THREE.MeshBasicMaterial({color:M.col,transparent:true,opacity:.35,depthWrite:false,side:THREE.DoubleSide})); a.scale.setScalar(GUARD_R); a.position.y=.06; e.body.add(a); u.aura=a; }
  tagBar(e,M.name,M.css);
}
function shieldBreak(e){ const u=e.body.userData; if(u.bubble){ e.body.remove(u.bubble); u.bubble=null; } popup(e.pos,'バリア破壊！','info'); burst(e.pos,MUT.iron.col,24); ring(e.pos,2.6,MUT.iron.col,.4); e.st.stun=Math.max(e.st.stun,1.4); AU().sfx('heavy'); G.shake=Math.max(G.shake,.3); }
function guardedBy(t){ if(t.team!=='E'||t.boss||t.mut==='guard')return null; for(const g of G.ents)if(g.mut==='guard'&&g.alive&&g!==t&&g.pos.distanceTo(t.pos)<GUARD_R)return g; return null; }
function spawnTreasure(){
  const pool=CH.filter(c=>c.rar<=3); const c=pool[Math.floor(Math.random()*pool.length)];
  spawnEnemy(c,false,{treasure:true}); callout('お宝の精が現れた！逃げる前に倒そう'); AU().sfx('orb2');
}
function treasureAI(e,dt){
  const p=G.player; e.life-=dt;
  if(e.life<=0){ e.alive=false; burst(e.pos,0xffd166,24); popup(e.pos,'逃げられた…','info'); const bid=G.id; battleDelay(()=>{if(G&&G.id===bid)removeEnt(e)},500); return; }
  const away=e.pos.clone().sub(p.pos).setY(0); const d=away.length(); away.normalize();
  const mv=away.clone().add(new THREE.Vector3(-away.z,0,away.x).multiplyScalar(Math.sin(G.t*2.2+e.bob)*.8));
  const r=Math.hypot(e.pos.x,e.pos.z); if(r>ARENA-4)mv.add(e.pos.clone().setY(0).normalize().multiplyScalar(-1.8));
  e.pos.addScaledVector(mv.normalize(),spdOf(e)*dt*(d<10?1:.45)); e.moving=true; e.face=mv.x>=0?1:-1;
  if(Math.random()<dt*14&&!fxBusy())sparkle(e.pos,0xffd166,1);
}
// hazards: lingering ground effects that hurt the player
function addHazard(h){
  if(!h.mesh){ const m=new THREE.Mesh(discGeo,new THREE.MeshBasicMaterial({color:h.col,transparent:true,opacity:.5,depthWrite:false})); m.scale.setScalar(h.r); m.position.y=.05; h.mesh=m;
    const rim=new THREE.Mesh(ringGeo,new THREE.MeshBasicMaterial({color:h.col,transparent:true,opacity:.9,depthWrite:false})); rim.position.y=.01; m.add(rim); }
  h.mesh.position.x=h.pos.x; h.mesh.position.z=h.pos.z; scene.add(h.mesh);
  h.tick=h.delay||0; h.life=h.t; G.haz.push(h); return h;
}
function updHazards(dt){
  const p=G.player;
  for(const h of G.haz){ h.t-=dt; h.tick-=dt; if(h.move)h.move(h,dt); h.mesh.position.x=h.pos.x; h.mesh.position.z=h.pos.z; if(h.spin)h.mesh.rotation.y+=dt*h.spin;
    h.mesh.material.opacity=(h.op||.45)*Math.min(1,h.t*2,(h.life-h.t)*4+.3)*(.8+.2*Math.sin(G.t*10+h.life));
    if(h.tick<=0&&p.alive&&p.lift<.3&&Math.hypot(p.pos.x-h.pos.x,p.pos.z-h.pos.z)<h.r+.25){ h.tick=h.rate||.5; dealDamage(h.src,p,h.mult,{}); }
    if(h.t<=0){ scene.remove(h.mesh); disposeObj(h.mesh); } }
  G.haz=G.haz.filter(h=>h.t>0);
}
// ---- boss break / awaken ----
const BRK_K=2.6;
function breakGain(t,d,o){ if(!t.boss||t.broken>0||t.brkMax==null)return; t.brk+=d/t.brkRef*BRK_K*100*(o.heavy||o.skill?1.6:1); if(t.brk>=t.brkMax)bossBreak(t); }
function bossBreak(e){
  e.broken=4.5; e.brk=0; e.brkMax*=1.35; e.st.stun=Math.max(e.st.stun,4.5); e.charge=null; e.ai.state='chase'; e.lift=0;
  G.breaks=(G.breaks||0)+1; bigText('<b>BREAK!!</b>ダウン中は被ダメージ1.5倍','brk'); flash('#9fe8ff'); ring(e.pos,6,0x9fe8ff,.6); ring(e.pos,4,0xffffff,.4); burst(e.pos,0x9fe8ff,40);
  G.shake=Math.max(G.shake,.8); AU().sfx('heavy'); AU().sfx('just'); G.sp=Math.min(100,G.sp+15); if(!(G.feverT>0))G.fever=Math.min(100,(G.fever||0)+20);
  G.timeScale=.25; const bid=G.id; battleDelay(()=>{if(G&&G.id===bid&&!G.cine)G.timeScale=1},450);
}
function awaken(e){
  e.phase=2; e.st.invuln=1.4; e.spd*=1.2; e.atk*=1.12; e.ai.skillT=1.5; e.ai.sigNext=true; e.st.stun=0; e.broken=0;
  bigText(`<b>覚醒</b>${e.c.name}`,'awk'); AU().sfx('warn'); flash('#ff4d6a'); G.shake=1; ring(e.pos,8,0xff4d6a,.7); pillar(e.pos,0xff4d6a,14,.8,.6); burst(e.pos,ELC[e.el],40);
  const u=e.body.userData; if(u.foot)u.foot.material.color.setHex(0xff2d4a);
  const au=new THREE.Mesh(new THREE.CylinderGeometry(1.5,2,4.4,28,1,true),new THREE.MeshBasicMaterial({color:ELC[e.el],transparent:true,opacity:.18,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide}));
  au.position.y=2.2; au.layers.enable(BLOOM); e.body.add(au); u.awk=au;
}
const bossLive=(bid,e)=>G&&G.id===bid&&e.alive&&!(e.broken>0);
function signature(e){ AU().sfx('warn'); (SIGB[e.el]||SIGB.火)(e); }
const SIGB={
  火(e){ callout(`${e.c.name}「メテオレイン」`); const bid=G.id, n=e.phase===2?10:7, M=e.mot.s1||e.mot.base;
    for(let i=0;i<n;i++)battleDelay(()=>{ if(!bossLive(bid,e))return; const p=G.player; const at=p.pos.clone().add(new THREE.Vector3((Math.random()-.5)*(i%3?6:1),0,(Math.random()-.5)*(i%3?6:1))); clampArena(at);
      telegraph(at,2.4,1); gfall(at,M,1,1.6,14);
      battleDelay(()=>{ if(!G||G.id!==bid)return; pillar(at,0xff7a4d,12,.5,.7); disc(at,2.4,0xff7a4d); burst(at,0xff9a4d,10); hitArea(e,at,2.4,1.5,{}); AU().sfx('boom'); G.shake=Math.max(G.shake,.3);
        addHazard({pos:at.clone(),r:1.5,t:3,mult:.3,src:e,col:0xff7a4d}); },1000); }, i*300); },
  水(e){ callout(`${e.c.name}「大海嘯」 すき間に逃げ込め！`); const bid=G.id, waves=e.phase===2?2:1;
    for(let w=0;w<waves;w++)battleDelay(()=>{ if(!bossLive(bid,e))return;
      const ang=Math.random()*Math.PI*2, dir=new THREE.Vector3(Math.cos(ang),0,Math.sin(ang)), perp=new THREE.Vector3(-dir.z,0,dir.x);
      const p=G.player, GW=3.4, gap=Math.max(-ARENA+4,Math.min(ARENA-4,p.pos.dot(perp)+(Math.random()<.5?-1:1)*(4+Math.random()*5))), L=ARENA+3;
      const lane=new THREE.Mesh(new THREE.PlaneGeometry(L*2,GW),new THREE.MeshBasicMaterial({color:0x5ee08f,transparent:true,opacity:.5,depthWrite:false})); lane.geometry.rotateX(-Math.PI/2);
      lane.rotation.y=-ang; lane.position.copy(perp.clone().multiplyScalar(gap)); lane.position.y=.07; addFx(lane,1.4+L*2/11,(f)=>{ lane.material.opacity=f.t<1.4?.45+.25*Math.sin(f.t*14):.3; });
      const start=dir.clone().multiplyScalar(-L); telegraphLine(start.clone().add(perp.clone().multiplyScalar(-L)),perp,L*2,2.2,1.4);
      const grp=new THREE.Group(); grp.rotation.y=-ang; const mat=new THREE.MeshBasicMaterial({color:0x2f8fe0,transparent:true,opacity:.82,depthWrite:false}), foam=new THREE.MeshBasicMaterial({color:0xeaf7ff,transparent:true,opacity:.9,depthWrite:false});
      const segs=[[-L,gap-GW/2],[gap+GW/2,L]]; for(const [a,b] of segs){ if(b-a<=0)continue; const m=new THREE.Mesh(new THREE.BoxGeometry(1.3,2.4,b-a),mat); m.position.set(0,1.2,(a+b)/2); grp.add(m); const fm=new THREE.Mesh(new THREE.BoxGeometry(1.5,.35,b-a),foam); fm.position.set(.1,2.45,(a+b)/2); grp.add(fm); }
      let s=-L, hit=false; AU().sfx('charge');
      battleDelay(()=>{ if(!G||G.id!==bid)return; AU().sfx('boom'); addFx(grp,L*2/11,(f,k,dt)=>{ s+=11*dt; grp.position.copy(dir.clone().multiplyScalar(s));
        if(Math.random()<.5&&!fxBusy()){ const q=dir.clone().multiplyScalar(s).add(perp.clone().multiplyScalar((Math.random()-.5)*L*2)); if(Math.abs(q.dot(perp)-gap)>GW/2&&Math.hypot(q.x,q.z)<ARENA)dust(q); }
        const pl=G.player; if(!hit&&pl.alive&&Math.abs(pl.pos.dot(dir)-s)<.95&&Math.abs(pl.pos.dot(perp)-gap)>GW/2-.2){ if(dealDamage(e,pl,1.7,{knock:true})>0){ hit=true; pl.st.knock.add(dir.clone().multiplyScalar(8)); } } }); },1400);
    }, w*2300); },
  風(e){ callout(`${e.c.name}「暴風陣」`); const n=e.phase===2?3:2;
    for(let i=0;i<n;i++){ const a=Math.random()*6.28, pos=e.pos.clone().add(new THREE.Vector3(Math.cos(a)*3,0,Math.sin(a)*3)); clampArena(pos);
      const m=new THREE.Mesh(new THREE.CylinderGeometry(1.7,.35,4.6,22,5,true),new THREE.MeshBasicMaterial({color:0x58c99a,transparent:true,opacity:.55,depthWrite:false,side:THREE.DoubleSide})); m.position.y=2.3;
      const m2=new THREE.Mesh(new THREE.CylinderGeometry(1.1,.2,4.2,18,4,true),new THREE.MeshBasicMaterial({color:0xe9fff4,transparent:true,opacity:.6,depthWrite:false,side:THREE.DoubleSide})); m2.position.y=-.1; m.add(m2);
      const spd=2.6+i*.4; addHazard({pos,r:1.5,t:6.5,mult:.45,rate:.45,src:e,mesh:m,spin:7,op:.5,delay:.6,move:(h,dt)=>{ const to=G.player.pos.clone().sub(h.pos).setY(0); const l=to.length(); if(l>.1)h.pos.addScaledVector(to.normalize(),Math.min(l,spd*dt)); clampArena(h.pos); if(Math.random()<dt*10)dust(h.pos); }}); }
    AU().sfx('dodge'); },
  土(e){ callout(`${e.c.name}「大地裂震」`); const bid=G.id; e.ai.state='busy';
    for(let w=0;w<3;w++)battleDelay(()=>{ if(!bossLive(bid,e))return; telegraph(e.pos,14,.35); battleDelay(()=>{ if(!bossLive(bid,e))return; G.shake=.8; AU().sfx('boom'); shockwave(e); },350); },w*800);
    for(let i=0;i<3;i++)battleDelay(()=>{ if(!bossLive(bid,e))return; const at=G.player.pos.clone(); telegraph(at,2.2,.8);
      battleDelay(()=>{ if(!G||G.id!==bid)return; pillar(at,0xc59a6a,6,.5,.8); for(let j=0;j<6;j++){ const sp=new THREE.Mesh(new THREE.ConeGeometry(.35,2.2,5),toon(0xb08a5a)); const a=j/6*6.28; sp.position.set(at.x+Math.cos(a)*.9,0,at.z+Math.sin(a)*.9); addFx(sp,.9,(f,k)=>{ sp.position.y=Math.sin(Math.min(1,k*4)*Math.PI*.5)*1.1-(k>.7?(k-.7)*4:0); }); }
        hitArea(e,at,2.2,1.4,{knock:true}); AU().sfx('heavy'); },800); },900+i*650);
    battleDelay(()=>{ if(G&&G.id===bid&&e.alive)e.ai.state='chase'; },3000); },
  光(e){ callout(`${e.c.name}「聖光十字」`); e.ai.state='busy'; const bid=G.id;
    const n=e.phase===2?6:4, base=Math.random()*6.28, rot=(Math.random()<.5?-1:1)*(e.phase===2?.8:.6), L=26, T=1, D=4;
    const grp=new THREE.Group(); grp.position.set(e.pos.x,1,e.pos.z); const beams=[];
    for(let i=0;i<n;i++){ const g=new THREE.PlaneGeometry(L,1); g.translate(L/2,0,0); g.rotateX(-Math.PI/2); const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({color:0xff2d4a,transparent:true,opacity:.25,depthWrite:false,side:THREE.DoubleSide})); m.rotation.y=-(base+i/n*6.283); m.renderOrder=3; grp.add(m); beams.push(m); }
    let tick=0, fired=false; AU().sfx('charge');
    addFx(grp,T+D,(f,k,dt)=>{ grp.position.set(e.pos.x,1,e.pos.z); const on=f.t>T;
      if(on&&!fired){ fired=true; AU().sfx('ult'); G.shake=Math.max(G.shake,.4); }
      if(!bossLive(bid,e)){ f.t=f.life; return; }
      beams.forEach(m=>{ m.material.color.setHex(on?0xffc94d:0xff2d4a); m.material.opacity=on?.85+.15*Math.sin(f.t*30):.35+.25*Math.sin(f.t*22); m.scale.z=on?1:.5; if(on)m.rotation.y-=rot*dt; });
      if(on&&Math.random()<.5&&!fxBusy()){ const m=beams[Math.floor(Math.random()*n)], a=-m.rotation.y, r=2+Math.random()*12; sparkle(new THREE.Vector3(e.pos.x+Math.cos(a)*r,0,e.pos.z+Math.sin(a)*r),0xffe066,1); }
      if(on){ tick-=dt; const p=G.player; if(tick<=0&&p.alive){ const rel=p.pos.clone().sub(e.pos).setY(0), r=rel.length(), ang=Math.atan2(rel.z,rel.x);
        if(r>e.radius&&r<L)for(const m of beams){ const da=Math.atan2(Math.sin(ang+m.rotation.y),Math.cos(ang+m.rotation.y)); if(Math.abs(da)<Math.PI/2&&Math.abs(Math.sin(da))*r<.8){ if(dealDamage(e,p,.8,{})>0)tick=.45; break; } } } } });
    battleDelay(()=>{ if(G&&G.id===bid&&e.alive)e.ai.state='chase'; },(T+D)*1000); },
  闇(e){ callout(`${e.c.name}「深淵の影」`); const bid=G.id, n=e.phase===2?3:2;
    for(let i=0;i<n;i++){ const a=i/n*6.28+Math.random(); spawnEnemy(e.c,false,{shadow:true,at:e.pos.clone().add(new THREE.Vector3(Math.cos(a)*3.5,0,Math.sin(a)*3.5))}); }
    for(let i=0;i<3;i++){ const at=G.player.pos.clone().add(new THREE.Vector3((Math.random()-.5)*(i?8:0),0,(Math.random()-.5)*(i?8:0))); clampArena(at); telegraph(at,2.4,.9);
      addHazard({pos:at,r:2.4,t:5.5,mult:.4,rate:.5,src:e,col:0x7a3cff,op:.55,delay:.9}); }
    burst(e.pos,0x7a3cff,30); },
};

/* ============ TERRAIN & GIMMICKS ============ */
// Each stage theme gets its own layout: solid cover, breakable bombs, floor zones, jump pads and timed events.
// Everything here hurts enemies as well as the player, so knocking foes into lava or luring them under a geyser is part of the game.
const TERRAIN = [
  /*0 浜辺*/   { name:['サンゴ岩','ウニ機雷','浅瀬','間欠泉'], solid:'coral', nSolid:4, nBomb:2, zones:[['shallow',2]], event:'geyser' },
  /*1 空中庭園*/ { name:['浮遊結晶','追い風','ジャンプ台','落雷'], solid:'crystal', nSolid:4, nBomb:0, zones:[['wind',2]], pads:2, event:'bolt' },
  /*2 遺跡*/   { name:['石柱','爆弾岩','流砂','転がる大岩'], solid:'pillar', nSolid:6, nBomb:2, zones:[['sand',1]], event:'boulder' },
  /*3 森*/     { name:['大樹','ハチの巣','癒しの泉','きのこジャンプ台'], solid:'tree', nSolid:5, nBomb:2, zones:[['spring',1]], pads:2, padKind:'mush' },
  /*4 沼地*/   { name:['枯れ岩','ガス袋','毒沼','鬼火'], solid:'rock', nSolid:3, nBomb:3, zones:[['poison',3]], event:'wisp' },
  /*5 お菓子*/ { name:['キャンディ柱','ソーダ爆弾','熱々キャラメル','お菓子の雨'], solid:'candy', nSolid:4, nBomb:3, zones:[['caramel',2]], event:'candy' },
  /*6 神域*/   { name:['聖柱','癒しの泉','ジャンプ台','裁きの光'], solid:'pillar2', nSolid:4, nBomb:0, zones:[['spring',1]], pads:2, event:'bolt' },
  /*7 虚無*/   { name:['虚無結晶','虚無の裂け目','隕石'], solid:'crystal2', nSolid:3, nBomb:0, zones:[['void',3]], event:'rocks' },
  /*8 雪原*/   { name:['氷塊','つるつる氷','深雪','雪玉ころがし'], solid:'ice', nSolid:5, nBomb:0, zones:[['ice',2],['snow',1]], event:'boulder' },
];
const ZONE = {
  shallow:{ col:0x5ec8ff, op:.42, r:[3,4.2], slow:true, label:'浅瀬' },
  wind:{ col:0xbff5dd, op:.5, r:[2.6,3.2], wind:true, label:'追い風' },
  sand:{ col:0xb08850, op:.55, r:[4,4.6], slow:true, pull:true, label:'流砂' },
  spring:{ col:0x7dffb0, op:.45, r:[2.6,3], heal:true, label:'癒しの泉' },
  poison:{ col:0x8a4fd0, op:.55, r:[2.4,3.4], dmg:.22, label:'毒沼' },
  caramel:{ col:0xd98a2b, op:.65, r:[2.4,3.2], dmg:.3, slow:true, label:'熱々キャラメル' },
  void:{ col:0x2a0f4a, op:.8, r:[2.2,3], dmg:.32, label:'虚無の裂け目' },
  ice:{ col:0xa8dcff, op:.7, r:[3.4,4.4], ice:true, label:'つるつる氷', edge:0x4f9fe0 },
  snow:{ col:0xf4f8ff, op:.95, r:[3,3.8], slow:true, label:'深雪', edge:0x8fa8c8 },
};
const terrainInfo = ti => (TERRAIN[ti] || TERRAIN[0]).name;
const srand = seed => { let s = seed >>> 0 || 1; return () => ((s = Math.imul(s ^ s >>> 15, 1 | s) + 0x6D2B79F5 | 0, (s ^ s >>> 7) >>> 0) / 4294967296); };
const hashStr = t => { let h = 2166136261; for (const ch of t) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; };
// environment "attackers": one hurts enemies (scaled to the player), one hurts the player (scaled to the stage)
function envSrc(team, atk){ return { team, el:null, atk, pos:new THREE.Vector3(), st:{ weakT:0 }, ps:{ mods:[] }, buffs:[], c:{ name:'地形' } }; }
function envHit(target, pos, mult, o = {}){
  const src = target.team === 'P' ? G.envP : G.envE; src.pos.copy(pos);
  return dealDamage(src, target, mult, o);
}
function areaEnv(pos, r, mult, o = {}, pMult = mult * .55){
  let n = 0; for (const e of [...G.ents]) { if (!e.alive || e.team === 'A' || e.lift > 1.5 && e.team === 'P') continue;
    if (Math.hypot(e.pos.x - pos.x, e.pos.z - pos.z) <= r + e.radius) { envHit(e, pos, e.team === 'P' ? pMult : mult, e.team === 'P' ? { knock:o.knock } : o); n++;
      if (o.launch && e.team === 'E' && !e.boss && e.alive) { e.lift = Math.max(e.lift, 2.6); e.st.stun = Math.max(e.st.stun, 1); } } }
  for (const b of G.terr ? G.terr.bombs : []) if (b.hp > 0 && Math.hypot(b.pos.x - pos.x, b.pos.z - pos.z) <= r + b.r) hitBomb(b);
  return n;
}
/* ---- meshes ---- */
function solidMesh(kind, r, rnd, st){
  const g = new THREE.Group(); const ground = new THREE.Color(st.ground[1]);
  if (kind === 'coral' || kind === 'rock') { const m = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), toon(kind === 'coral' ? 0xff9fb0 : ground.clone().multiplyScalar(.7)));
    m.scale.set(1, .75 + rnd() * .3, 1); m.position.y = r * .45; m.rotation.y = rnd() * 6; g.add(m);
    if (kind === 'coral') for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(.12, .2, 1.2, 6), toon(0xff6f91)); b.position.set((rnd() - .5) * r, r * .9 + .4, (rnd() - .5) * r); b.rotation.z = (rnd() - .5) * .8; g.add(b); } }
  else if (kind === 'crystal' || kind === 'crystal2') { const col = kind === 'crystal' ? 0x9ff5d8 : 0xb48cff;
    for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(new THREE.OctahedronGeometry(r * (i ? .55 : .8), 0), new THREE.MeshLambertMaterial({ color:col, emissive:col, emissiveIntensity:.25, transparent:true, opacity:.9 }));
      m.scale.y = 2; m.position.set(i ? (rnd() - .5) * r : 0, r * (i ? .9 : 1.5), i ? (rnd() - .5) * r : 0); m.rotation.set(rnd() * .4, rnd() * 6, rnd() * .4); g.add(m); } }
  else if (kind === 'pillar' || kind === 'pillar2') { const col = kind === 'pillar' ? 0xd9c09a : 0xfff4d6;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(r * .62, r * .7, 3.6, 12), toon(col)); shaft.position.y = 1.8; g.add(shaft);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(r * 1.7, .35, r * 1.7), toon(col)); cap.position.y = 3.7; g.add(cap);
    const base = new THREE.Mesh(new THREE.BoxGeometry(r * 1.8, .4, r * 1.8), toon(new THREE.Color(col).multiplyScalar(.85))); base.position.y = .2; g.add(base);
    if (kind === 'pillar' && rnd() < .5) { shaft.scale.y = .55; shaft.position.y = 1; cap.position.y = 2.05; cap.rotation.z = .25; } }
  else if (kind === 'tree') { const t = new THREE.Mesh(new THREE.CylinderGeometry(.35, .5, 2.4, 8), toon(0x8a6040)); t.position.y = 1.2; g.add(t);
    for (let i = 0; i < 3; i++) { const c = new THREE.Mesh(new THREE.IcosahedronGeometry(r * (1.1 - i * .2), 0), toon(new THREE.Color(0x6fbf6a).offsetHSL((rnd() - .5) * .05, 0, (rnd() - .5) * .1))); c.position.set((rnd() - .5) * .6, 2.6 + i * .75, (rnd() - .5) * .6); g.add(c); } }
  else if (kind === 'candy') { const tex = canvasTex(64, 64, (c, w) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, w); c.fillStyle = '#ff6fa0'; for (let i = -2; i < 4; i++) { c.beginPath(); c.moveTo(i * 22, 0); c.lineTo(i * 22 + 11, 0); c.lineTo(i * 22 + 75, w); c.lineTo(i * 22 + 64, w); c.fill(); } }); OWN.add(tex);
    const s = new THREE.Mesh(new THREE.CylinderGeometry(r * .45, r * .5, 3, 14), new THREE.MeshToonMaterial({ map:tex, gradientMap:toonGrad })); s.position.y = 1.5; g.add(s);
    const top = new THREE.Mesh(new THREE.SphereGeometry(r * .85, 16, 12), toon([0xff8fb8, 0x9fe0ff, 0xffe08a][Math.floor(rnd() * 3)])); top.position.y = 3.3; g.add(top); }
  else if (kind === 'ice') { const m = new THREE.Mesh(new THREE.BoxGeometry(r * 1.4, r * 1.3 + rnd(), r * 1.4), new THREE.MeshLambertMaterial({ color:0xbfe8ff, emissive:0x6fb8ff, emissiveIntensity:.15, transparent:true, opacity:.88 }));
    m.position.y = m.geometry.parameters.height / 2; m.rotation.y = rnd() * 6; g.add(m); }
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}
function bombMesh(ti){
  const g = new THREE.Group(), col = [0x2f3a4a, 0, 0x7a6a5a, 0xffc93d, 0x8fd06a, 0x7fd8ff][ti] ?? 0xff5d5d;
  const body = new THREE.Mesh(ti === 3 ? new THREE.SphereGeometry(.62, 14, 10) : ti === 0 ? new THREE.IcosahedronGeometry(.6, 0) : new THREE.CylinderGeometry(.5, .5, 1.1, 14), toon(col));
  body.position.y = .62; if (ti === 3) body.scale.set(1, 1.25, 1); g.add(body);
  const band = new THREE.Mesh(new THREE.TorusGeometry(.52, .08, 6, 20), new THREE.MeshBasicMaterial({ color:0xff4d5e })); band.rotation.x = Math.PI / 2; band.position.y = .62; g.add(band);
  if (ti === 0) for (let i = 0; i < 10; i++) { const sp = new THREE.Mesh(new THREE.ConeGeometry(.08, .45, 4), toon(0x1e2633)); const a = i / 10 * 6.28, b = (i % 3 - 1) * .7; sp.position.set(Math.cos(a) * .55, .62 + Math.sin(b) * .5, Math.sin(a) * .55); sp.lookAt(0, .62, 0); sp.rotateX(-Math.PI / 2); g.add(sp); }
  const mark = new THREE.Sprite(new THREE.SpriteMaterial({ map:STAR, color:0xff4d5e, transparent:true, depthWrite:false })); mark.scale.setScalar(.7); mark.position.y = 1.55; g.add(mark); g.userData.mark = mark;
  g.traverse(o => { if (o.isMesh) o.castShadow = true; }); return g;
}
function zoneTex(kind){
  return canvasTex(128, 128, (c, w) => { const Z = ZONE[kind], hex = '#' + Z.col.toString(16).padStart(6, '0');
    const r = c.createRadialGradient(w / 2, w / 2, w * .1, w / 2, w / 2, w / 2); r.addColorStop(0, hex); r.addColorStop(.82, hex); r.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = r; c.fillRect(0, 0, w, w);
    c.globalAlpha = .35; c.strokeStyle = kind === 'void' ? '#c58bff' : '#fff'; c.lineWidth = 3;
    if (kind === 'sand') { c.translate(w / 2, w / 2); c.beginPath(); for (let a = 0; a < 22; a += .2) c.lineTo(Math.cos(a) * a * 2.6, Math.sin(a) * a * 2.6); c.stroke(); }
    else if (kind === 'wind') { for (let i = 0; i < 3; i++) { const x = 30 + i * 30; c.beginPath(); c.moveTo(x, 40); c.lineTo(x + 18, 64); c.lineTo(x, 88); c.stroke(); } }
    else for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(20 + Math.random() * 88, 20 + Math.random() * 88, 4 + Math.random() * 10, 0, 7); c.stroke(); } });
}
/* ---- build ---- */
function buildTerrain(plan){
  const ti = plan.theme | 0, T = TERRAIN[ti] || TERRAIN[0], st = THEMES[ti], rnd = srand(hashStr((plan.title || '') + ti + (G.endless ? Math.random() : '')));
  const TR = { solids:[], bombs:[], zones:[], pads:[], event:T.event, evT:7, info:T.name, padCd:0 };
  G.terr = TR; G.envE = envSrc('N', G.player.atk); G.envP = envSrc('N', 520 * G.k.atk * 1.1);
  if (plan.practice) return;
  const taken = [];
  const place = (r, minC = 4.5, maxC = ARENA - 2.5) => { for (let k = 0; k < 60; k++) { const a = rnd() * Math.PI * 2, d = minC + Math.sqrt(rnd()) * (maxC - minC), p = new THREE.Vector3(Math.cos(a) * d, 0, Math.sin(a) * d);
    if (taken.every(t => t.p.distanceTo(p) > t.r + r + 1.6)) { taken.push({ p, r }); return p; } } return null; };
  for (let i = 0; i < T.nSolid; i++) { const r = .9 + rnd() * .6, p = place(r, 5); if (!p) continue; const m = solidMesh(T.solid, r, rnd, st); m.position.copy(p); world.add(m); TR.solids.push({ pos:p, r:r * (T.solid === 'tree' ? .55 : .9), mesh:m }); }
  for (const [kind, n] of T.zones) for (let i = 0; i < n; i++) { const Z = ZONE[kind], r = Z.r[0] + rnd() * (Z.r[1] - Z.r[0]), p = place(r * .7, 4, ARENA - r * .6); if (!p) continue;
    const tex = zoneTex(kind); OWN.add(tex); const m = new THREE.Mesh(discGeo, new THREE.MeshBasicMaterial({ map:tex, transparent:true, opacity:Z.op, depthWrite:false })); m.scale.setScalar(r); m.position.set(p.x, .025 + i * .002, p.z);
    const z = { kind, Z, pos:p, r, mesh:m, dir:new THREE.Vector3(Math.cos(rnd() * 6.28), 0, Math.sin(rnd() * 6.28)) };
    if (kind === 'wind') { const a = Math.atan2(-p.z, -p.x) + (rnd() - .5) * 1.4; z.dir.set(Math.cos(a), 0, Math.sin(a)); m.rotation.y = -a; }
    const edgeCol = Z.edge || new THREE.Color(Z.col).multiplyScalar(Z.dmg ? .75 : .8).getHex();
    const rim = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color:Z.dmg ? 0xff4d6a : edgeCol, transparent:true, opacity:.85, depthWrite:false })); rim.position.y = .01; rim.scale.setScalar(1.0); m.add(rim); z.rim = rim;
    world.add(m); TR.zones.push(z); }
  for (let i = 0; i < (T.pads || 0); i++) { const p = place(.9, 5); if (!p) continue; const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(.95, 1.05, .25, 20), toon(T.padKind === 'mush' ? 0xffffff : 0x9fb8d8)); base.position.y = .12; g.add(base);
    const top = new THREE.Mesh(T.padKind === 'mush' ? new THREE.SphereGeometry(.95, 18, 10, 0, 6.29, 0, 1.5) : new THREE.CylinderGeometry(.8, .8, .12, 20), toon(T.padKind === 'mush' ? 0xff6f6f : 0x46d3d9)); top.position.y = T.padKind === 'mush' ? .2 : .3; g.add(top);
    const ar = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color:0x46d3d9, transparent:true, opacity:.8, depthWrite:false })); ar.position.y = .05; ar.scale.setScalar(1.3); g.add(ar); g.userData.ring = ar;
    g.position.copy(p); world.add(g); TR.pads.push({ pos:p, mesh:g, cd:0 }); }
  for (let i = 0; i < T.nBomb; i++) { const p = place(.7, 4.5); if (!p) continue; const m = bombMesh(ti); m.position.copy(p); world.add(m); TR.bombs.push({ pos:p, r:.65, hp:1, mesh:m }); }
}
/* ---- bombs ---- */
function hitBomb(b){ if (b.hp <= 0) return; b.hp = 0; const bid = G.id; b.mesh.userData.mark.material.color.setHex(0xffffff); squashObj(b.mesh);
  battleDelay(() => { if (!G || G.id !== bid) return; world.remove(b.mesh); disposeObj(b.mesh);
    const at = b.pos.clone(); flash('#ffd166'); G.shake = Math.max(G.shake, .7); AU().sfx('boom'); AU().sfx('heavy');
    pillar(at, 0xff9a4d, 9, .5, .7); ring(at, 3.6, 0xffd166, .45); disc(at, 3.6, 0xff7a4d, .4); burst(at, 0xff9a4d, 30);
    areaEnv(at, 3.4, 3.2, { knock:true, heavy:true }, 1.1); }, 160); }
function squashObj(m){ addFx(new THREE.Object3D(), .16, (f, k) => { const s = 1 + Math.sin(k * Math.PI) * .25; m.scale.set(s, 1 / s, s); }); }
/* ---- per-frame ---- */
function terrainTick(dt){
  const TR = G.terr; if (!TR) return; const p = G.player;
  for (const z of TR.zones) { if (z.rim) z.rim.material.opacity = z.Z.dmg ? .55 + .35 * Math.sin(G.t * 5) : .7;
    if (z.Z.wind && Math.random() < dt * 8 && !fxBusy()) { const a = Math.random() * 6.28, rr = Math.random() * z.r * .8, sp = new THREE.Sprite(new THREE.SpriteMaterial({ map:GLOW, color:0xffffff, transparent:true, depthWrite:false })); sp.scale.set(.9, .25, 1);
      const st0 = new THREE.Vector3(z.pos.x + Math.cos(a) * rr, .4 + Math.random(), z.pos.z + Math.sin(a) * rr), dir = z.dir.clone(); addFx(sp, .6, (f, k) => { sp.position.copy(st0).addScaledVector(dir, k * 3); sp.material.opacity = Math.sin(k * Math.PI) * .9; }); }
    if (z.Z.dmg && Math.random() < dt * 3 && !fxBusy()) { const a = Math.random() * 6.28, rr = Math.random() * z.r * .8; burst(new THREE.Vector3(z.pos.x + Math.cos(a) * rr, -0.6, z.pos.z + Math.sin(a) * rr), z.Z.col, 1); } }
  // floor zones
  for (const e of G.ents) { if (!e.alive || e.team === 'A' || e.lift > .5) { if (e === p) p.onIce = false; continue; }
    let ice = false;
    for (const z of TR.zones) { const dx = e.pos.x - z.pos.x, dz = e.pos.z - z.pos.z, d = Math.hypot(dx, dz); if (d > z.r) continue; const Z = z.Z;
      if (Z.slow && !(e.team === 'P' && e.st.invuln > 0)) e.st.slow = Math.max(e.st.slow, .15);
      if (Z.pull && d > .3) e.pos.addScaledVector(new THREE.Vector3(-dx / d, 0, -dz / d), 1.4 * dt);
      if (Z.wind) e.pos.addScaledVector(z.dir, (e.team === 'P' ? 4.5 : 3.5) * dt);
      if (Z.ice) ice = true;
      if (Z.heal && e.team === 'P') { e.healAcc = (e.healAcc || 0) + e.maxHp * .03 * dt * (G.rules.has('healcut') ? .5 : 1); if (e.healAcc >= 1) { const v = Math.floor(e.healAcc); e.healAcc -= v; e.hp = Math.min(e.maxHp, e.hp + v); } if (Math.random() < dt * 6) sparkle(e.pos, 0x7dffb0, 1); }
      if (Z.dmg) { e.zt = (e.zt || 0) - dt; if (e.zt <= 0) { e.zt = .5; envHit(e, z.pos, Z.dmg * (e.team === 'P' ? .8 : 1.6), {}); if (Math.random() < .5) burst(e.pos, Z.col, 4); } } }
    if (e === p) p.onIce = ice; }
  // solid collision (entities slide around cover)
  const obs = TR.solids.concat(TR.bombs.filter(b => b.hp > 0));
  for (const e of G.ents) { if (!e.alive || e.lift > 1.2 || (e === p && p.leap)) continue;
    for (const s of obs) { const dx = e.pos.x - s.pos.x, dz = e.pos.z - s.pos.z, d = Math.hypot(dx, dz), min = s.r + e.radius * .75;
      if (d < min) { const k = d > .001 ? (min - d) / d : 0; e.pos.x += dx * k; e.pos.z += dz * k; if (e.charge && e.team === 'E') { e.charge = null; e.st.stun = Math.max(e.st.stun, .8); popup(e.pos, '激突！', 'info'); squash(e, 1.3, .7, .2); } } } }
  // enemy shots stop at cover (your own shots fly over it); any shot sets off bombs
  for (const pr of G.projs) { if (pr.life <= 0) continue; const q = pr.mesh.position;
    for (const b of TR.bombs) if (b.hp > 0 && Math.hypot(q.x - b.pos.x, q.z - b.pos.z) < b.r + .3) { hitBomb(b); pr.life = 0; }
    if (pr.life > 0 && !pr.pierce && pr.src.team === 'E') for (const s of TR.solids) if (Math.hypot(q.x - s.pos.x, q.z - s.pos.z) < s.r) { pr.life = 0; burst(q.clone().setY(0), pr.color, 5); break; } }
  // player dash/charge sets off bombs on contact
  if (p.dash) for (const b of TR.bombs) if (b.hp > 0 && p.pos.distanceTo(b.pos) < b.r + .9 && p.dash.mult) hitBomb(b);
  // jump pads
  for (const pad of TR.pads) { pad.cd = Math.max(0, pad.cd - dt); pad.mesh.userData.ring.scale.setScalar(1.25 + Math.sin(G.t * 5) * .1);
    if (pad.cd <= 0 && p.alive && !p.leap && p.lift <= 0 && p.pos.distanceTo(pad.pos) < 1.1) { pad.cd = 2.5; padJump(pad); } }
  // timed stage events
  if (TR.event && !G.cine && !G.over && !G.plan.practice) { TR.evT -= dt; if (TR.evT <= 0) { TR.evT = { geyser:6.5, bolt:6, boulder:11, wisp:7, candy:6.5, rocks:6 }[TR.event] || 7; EVENTS[TR.event](); } }
}
function padJump(pad){
  const p = G.player; let tgt = null, best = 0;
  for (const e of G.ents) { if (!e.alive || e.team !== 'E') continue; let n = 0; for (const o of G.ents) if (o.alive && o.team === 'E' && o.pos.distanceTo(e.pos) < 4) n++; if (n > best) { best = n; tgt = e; } }
  const to = tgt ? tgt.pos.clone() : pad.pos.clone().multiplyScalar(-1); clampArena(to);
  AU().sfx('dodge'); squashObj(pad.mesh); popup(p.pos, 'ジャンプ！', 'info'); p.st.invuln = Math.max(p.st.invuln, .9);
  p.leap = { from:p.pos.clone(), to, t:0, d:.7, after:() => { ring(to, 4, 0x46d3d9, .45); disc(to, 4, 0x9fe8ff, .35); burst(to, 0x9fe8ff, 20); G.shake = Math.max(G.shake, .6); AU().sfx('boom');
    for (const e of [...G.ents]) if (e.alive && e.team === 'E' && e.pos.distanceTo(to) < 4 + e.radius) { dealDamage(p, e, 2.2, { heavy:true, knock:true }); if (!e.boss) { e.lift = Math.max(e.lift, 2); e.st.stun = Math.max(e.st.stun, .8); } } } };
}
const evPick = (n, nearP) => { const out = []; const p = G.player.pos; for (let i = 0; i < n; i++) { const at = i === 0 && nearP ? p.clone().add(new THREE.Vector3((Math.random() - .5) * 3, 0, (Math.random() - .5) * 3))
  : (() => { const es = G.ents.filter(e => e.alive && e.team === 'E'); const e = es.length && Math.random() < .6 ? es[Math.floor(Math.random() * es.length)].pos : new THREE.Vector3((Math.random() - .5) * 26, 0, (Math.random() - .5) * 26); return e.clone(); })(); clampArena(at); out.push(at); } return out; };
const EVENTS = {
  geyser(){ const bid = G.id; for (const at of evPick(4, true)) { telegraph(at, 2.2, 1.2); battleDelay(() => { if (!G || G.id !== bid) return;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(.9, 1.4, 7, 14, 1, true), new THREE.MeshBasicMaterial({ color:0x9fe0ff, transparent:true, opacity:.75, depthWrite:false, side:THREE.DoubleSide })); col.position.set(at.x, 3.5, at.z);
    addFx(col, .7, (f, k) => { col.scale.set(1 - k * .3, Math.sin(Math.min(1, k * 3) * Math.PI * .5) * (1 - k * .5) + .01, 1 - k * .3); col.material.opacity = .75 * (1 - k); });
    burst(at, 0x9fe0ff, 16); AU().sfx('boom'); areaEnv(at, 2.2, 1.4, { knock:false, launch:true }, .9); }, 1200); } },
  bolt(){ const bid = G.id; for (const at of evPick(3, true)) { telegraph(at, 2, 1); battleDelay(() => { if (!G || G.id !== bid) return; pillar(at, 0xfff2a0, 16, .35, .9); disc(at, 2, 0xffe066); burst(at, 0xffe066, 14); flash('#fffbe0');
    AU().sfx('crit'); areaEnv(at, 2, 1.6, { cc:1.2 }, .9); }, 1000); } },
  wisp(){ const bid = G.id; for (const at of evPick(3, true)) { telegraph(at, 2.4, 1.3); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map:GLOW, color:0x9fff9f, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending })); s.scale.setScalar(1.4);
    addFx(s, 1.3, (f, k) => { s.position.set(at.x, 6 - k * 5.2, at.z); s.material.opacity = .9; });
    battleDelay(() => { if (!G || G.id !== bid) return; disc(at, 2.4, 0x8aff8a); burst(at, 0x9fff9f, 16); AU().sfx('boom'); areaEnv(at, 2.4, 1.4, {}, .85); }, 1300); } },
  candy(){ const bid = G.id; const M = { g:'candy', c:0xff8fb8, c2:0xffffff }; for (const at of evPick(5, true)) { telegraph(at, 1.8, 1.1); gfall(at, M, 1.1, 1.6, 12);
    battleDelay(() => { if (!G || G.id !== bid) return; disc(at, 1.8, 0xff8fb8); burst(at, 0xff8fb8, 10); AU().sfx('hit'); areaEnv(at, 1.8, 1.3, {}, .8); }, 1100); } },
  rocks(){ const bid = G.id; const M = { g:'rock', c:0xb48cff, c2:0x2a0f4a }; for (const at of evPick(4, true)) { telegraph(at, 2.4, 1.2); gfall(at, M, 1.2, 2, 16);
    battleDelay(() => { if (!G || G.id !== bid) return; pillar(at, 0xb48cff, 8, .4, .7); disc(at, 2.4, 0x7a3cff); burst(at, 0xb48cff, 18); G.shake = Math.max(G.shake, .4); AU().sfx('boom'); areaEnv(at, 2.4, 1.8, { knock:true }, .95); }, 1200); } },
  boulder(){ const bid = G.id, snow = (G.plan.theme | 0) === 8;
    const a = Math.random() * Math.PI * 2, dir = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), perp = new THREE.Vector3(-dir.z, 0, dir.x);
    const off = Math.max(-10, Math.min(10, G.player.pos.dot(perp) + (Math.random() - .5) * 4)), start = dir.clone().multiplyScalar(-ARENA - 2).add(perp.clone().multiplyScalar(off)), R = 1.7;
    telegraphLine(start, dir, ARENA * 2 + 4, R * 2, 1.4); callout(snow ? '巨大雪玉が転がってくる！' : '大岩が転がってくる！'); AU().sfx('warn');
    battleDelay(() => { if (!G || G.id !== bid) return;
      const m = new THREE.Mesh(snow ? new THREE.SphereGeometry(R, 16, 12) : new THREE.DodecahedronGeometry(R, 0), toon(snow ? 0xffffff : 0x9a8060)); m.castShadow = true;
      const hit = new Set(); let s = 0; AU().sfx('charge');
      addFx(m, (ARENA * 2 + 4) / 13, (f, k, dt) => { s += 13 * dt; const pos = start.clone().addScaledVector(dir, s); m.position.set(pos.x, R, pos.z); m.rotateOnWorldAxis(perp, -13 * dt / R); if (Math.random() < .6) dust(pos);
        for (const e of [...G.ents]) { if (!e.alive || e.team === 'A' || hit.has(e) || e.lift > 1.5) continue; if (Math.hypot(e.pos.x - pos.x, e.pos.z - pos.z) < R + e.radius) { hit.add(e); if (envHit(e, pos, e.team === 'P' ? 1.3 : 2.6, { knock:true }) > 0 && !e.boss) { e.st.knock.add(dir.clone().multiplyScalar(10)); } } }
        for (const b of G.terr.bombs) if (b.hp > 0 && Math.hypot(b.pos.x - pos.x, b.pos.z - pos.z) < R + b.r) hitBomb(b); }); }, 1400); },
};

ZA.data.terrainInfo = terrainInfo;

/* ---- AI ---- */
const UP=new THREE.Vector3(0,1,0);
function telegraphLine(from,dir,len,w,dur){
  const g=new THREE.PlaneGeometry(len,w); g.rotateX(-Math.PI/2); g.translate(len/2,0,0);
  const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({color:0xff2d4a,transparent:true,opacity:.25,depthWrite:false})); m.position.set(from.x,.07,from.z); m.rotation.y=-Math.atan2(dir.z,dir.x);
  const fill=new THREE.Mesh(g,new THREE.MeshBasicMaterial({color:0xff2d4a,transparent:true,opacity:.35,depthWrite:false})); fill.position.y=.005; m.add(fill);
  addFx(m,dur,(f,k)=>{ fill.scale.x=Math.max(.001,k); m.material.opacity=.15+.2*k; });
}
function enemyAI(e,dt){
  const p=G.player; if(!p.alive)return;
  const ai=e.ai; ai.t-=dt;
  if(e.treasure)return treasureAI(e,dt);
  const to=p.pos.clone().sub(e.pos).setY(0); const dist=to.length(); to.normalize();
  if(e.charge){ const C=e.charge; C.t-=dt; e.pos.addScaledVector(C.dir,C.speed*dt); e.moving=true; e.face=C.dir.x>=0?1:-1; if(Math.random()<.5)dust(e.pos);
    if(!C.hit&&e.pos.distanceTo(p.pos)<1.3+e.radius){ C.hit=true; dealDamage(e,p,C.mult,{knock:true}); }
    if(C.t<=0){ e.charge=null; ai.t=e.boss?1.2:1.6+Math.random(); squash(e,1.2,.82,.15); } return; }
  e.face=to.x>=0?1:-1;
  const kind=ai.kind||'melee', ranged=kind==='shooter'||kind==='caster', want=kind==='caster'?8:kind==='shooter'?7:1.6+e.radius;
  if(ai.state==='wind'){ ai.wind-=dt;
    if(ai.wind<=0){ ai.state='chase'; ai.t=e.boss?1.1:1.5+Math.random()*1.2; squash(e,1.15,.88,.12);
      if(kind==='charger'){ e.charge={dir:ai.dir.clone(),t:.42,speed:17,mult:1.25}; AU().sfx('dodge'); }
      else if(kind==='caster'){ const at=ai.at; pillar(at,ELC[e.el],8,.4,.5); disc(at,2.2,0xff4d6a); gburst(at,e.mot.s1,4,6,.5); hitArea(e,at,2.2,1.2,{}); AU().sfx('hit'); }
      else if(ranged){ const spread=e.boss||G.rules.has('elite')||(G.endless&&G.wave>8); shoot(e,to,{mult:1,range:13,speed:e.boss?11:8.5,size:1.3}); if(spread)for(const s of[-.3,.3])shoot(e,to.clone().applyAxisAngle(UP,s),{mult:.8,range:13,speed:10,size:1.2}); }
      else{ e.pos.addScaledVector(ai.dir,.6); slash(e.pos,ai.dir||to,2.4,0xff4d5e); hitArea(e,e.pos.clone().addScaledVector(ai.dir||to,1),1.8,1.1,{}); } }
    return; }
  if(e.boss){ ai.skillT-=dt; if(ai.skillT<=0){ bossSkill(e); ai.skillT=e.hp<e.maxHp/2?4.2:6; return; } }
  const mv=new THREE.Vector3();
  if(dist>want)mv.copy(to); else if(ranged&&dist<want-2)mv.copy(to).negate();
  if(ranged&&dist<want+1){ const side=new THREE.Vector3(-to.z,0,to.x).multiplyScalar(Math.sin(G.t*.7+e.bob)>0?.6:-.6); mv.add(side); }
  for(const o of G.ents){ if(o===e||!o.alive||o.team!=='E')continue; const d=e.pos.distanceTo(o.pos); if(d<1.4&&d>0)mv.add(e.pos.clone().sub(o.pos).setY(0).normalize().multiplyScalar(.8)); }
  if(mv.lengthSq()>0)e.pos.addScaledVector(mv.normalize(),spdOf(e)*dt);
  e.moving=mv.lengthSq()>0;
  const reach = kind==='charger'?9:kind==='caster'?12:ranged?13:want+.8;
  if(ai.t<=0&&dist<reach){ ai.state='wind'; ai.dir=to.clone();
    if(kind==='charger'){ ai.wind=.65; telegraphLine(e.pos,to,7.5,1.6,ai.wind); }
    else if(kind==='caster'){ ai.wind=.9; ai.at=p.pos.clone(); telegraph(ai.at,2.2,ai.wind); }
    else if(ranged){ ai.wind=e.boss?.55:.5; }
    else { ai.wind=e.boss?.55:.5; const g=new THREE.RingGeometry(.4,2.4,20,1,-1.05,2.1); g.rotateX(-Math.PI/2); const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({color:0xff2d4a,transparent:true,opacity:.35,depthWrite:false}));
      m.position.copy(e.pos); m.position.y=.06; m.rotation.y=-Math.atan2(to.z,to.x); addFx(m,ai.wind,(f,k)=>{m.material.opacity=.2+.3*k}); } }
}
function bossSkill(e){
  if(Math.random()<(e.ai.sigNext?1:e.phase===2?.4:.15)){ e.ai.sigNext=false; return signature(e); }
  const p=G.player, sk=Math.random()<.5?e.c.s1:e.c.s2; callout(`${e.c.name}の「${sk.name}」`); AU().sfx('skill');
  const bid=G.id;
  const roll=Math.random();
  if(roll<.25){ const to=p.pos.clone().sub(e.pos).setY(0).normalize(); e.ai.state='busy'; telegraphLine(e.pos,to,22,3.2,.9); AU().sfx('warn');
    battleDelay(()=>{ if(!G||G.id!==bid||!e.alive||e.broken>0)return; e.ai.state='chase'; e.charge={dir:to,t:.75,speed:26,mult:1.8}; G.shake=Math.max(G.shake,.4); },900); return; }
  if(roll<.45){ e.ai.state='busy'; telegraph(e.pos,14,1.1);
    addFx(new THREE.Object3D(),.55,(f,k)=>{ e.lift=Math.sin(k*Math.PI)*3; });
    battleDelay(()=>{ if(!G||G.id!==bid||!e.alive||e.broken>0)return; e.lift=0; e.ai.state='chase'; G.shake=1; AU().sfx('boom'); shockwave(e); },560); return; }
  if(roll<.75){ const n=e.hp<e.maxHp/2?4:3;
    for(let i=0;i<n;i++){ const at=p.pos.clone().add(new THREE.Vector3((Math.random()-.5)*(i?7:0),0,(Math.random()-.5)*(i?7:0))); clampArena(at); telegraph(at,2.8,1.1+i*.12); gfall(at,e.mot.s1,1.1+i*.12,1.4,12);
      battleDelay(()=>{if(!G||G.id!==bid||!e.alive||e.broken>0)return;pillar(at,ELC[e.el],12,.5,.6);disc(at,2.8,ELC[e.el]);hitArea(e,at,2.8,1.6,{});G.shake=Math.max(G.shake,.25);AU().sfx('boom')},(1100+i*120)); } }
  else { e.ai.state='busy'; const n=14; telegraph(e.pos,3.5,.4);
    for(let w=0;w<2;w++)battleDelay(()=>{if(!G||G.id!==bid||!e.alive||e.broken>0)return;for(let i=0;i<n;i++){const a=i/n*Math.PI*2+w*.22;shoot(e,new THREE.Vector3(Math.cos(a),0,Math.sin(a)),{mult:.9,range:16,speed:7.5,size:1.4})}AU().sfx('shoot')},400+w*500);
    battleDelay(()=>{if(G&&G.id===bid)e.ai.state='chase'},1300); }
}
function shockwave(e){
  const c=e.pos.clone(), g=new THREE.RingGeometry(.92,1,96); g.rotateX(-Math.PI/2);
  const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({color:0xff4d6a,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide})); m.position.set(c.x,.1,c.z);
  const wall=new THREE.Mesh(new THREE.CylinderGeometry(1,1,1.2,96,1,true),new THREE.MeshBasicMaterial({color:ELC[e.el],transparent:true,opacity:.35,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide})); wall.position.y=.6; m.add(wall);
  let hit=false; const p=G.player;
  addFx(m,1.3,(f,k)=>{ const r=.5+k*15; m.scale.set(r,1,r); m.material.opacity=1-k*.6; wall.material.opacity=.35*(1-k);
    if(!hit&&p.alive&&p.lift<.3&&Math.abs(Math.hypot(p.pos.x-c.x,p.pos.z-c.z)-r)<.7){ hit=true; dealDamage(e,p,1.4,{knock:true}); } });
  burst(c,ELC[e.el],20);
}
function allyAI(a,dt){
  a.life-=dt; if(a.life<=0){ a.alive=false; burst(a.pos,ELC[a.el],6); removeEnt(a); return; }
  const t=nearestFoe(a,20); a.ai.t-=dt;
  const goal=t?t.pos:a.owner.pos; const v=goal.clone().sub(a.pos).setY(0); const d=v.length();
  if(d>(t?1.5:2.5)){a.pos.addScaledVector(v.normalize(),a.spd*dt);a.moving=true}else a.moving=false;
  if(v.x)a.face=v.x>0?1:-1;
  if(t&&d<2&&a.ai.t<=0){ a.ai.t=.8; slash(a.pos,v.normalize(),1.8,ELC[a.el]); dealDamage(a,t,1,{}); }
}

/* ============ INPUT ============ */
const keys={}, held={atk:false};
addEventListener('keydown',e=>{ if(!G)return; const k=e.key.toLowerCase();
  if(k==='escape'){ if(!e.repeat)togglePause(); return; }
  if(G.paused||G.over)return; keys[k]=true;
  if(k==='j')held.atk=true; if(k==='k')useSkill(G.player,'s1'); if(k==='l'&&!e.repeat)useWeapon(); if(k==='i')useSkill(G.player,'sp'); if((k===' '||k==='shift')&&!e.repeat)dodge(G.player);
  if(['arrowup','arrowdown','arrowleft','arrowright',' '].includes(k))e.preventDefault(); });
addEventListener('keyup',e=>{ const k=e.key.toLowerCase(); keys[k]=false; if(k==='j')held.atk=false; });
function resetInput(){
  for(const k in keys)keys[k]=false;
  held.atk=false;
  joy.on=false; joy.id=null; joy.x=joy.y=0;
  joy.el?.remove(); joy.el=null;
}
function onLeave(){
  resetInput();
  if(G&&!G.paused&&!G.over)togglePause();
}
addEventListener('blur',onLeave);
document.addEventListener('visibilitychange',()=>{if(document.hidden)onLeave()});
const joy={on:false,id:null,ox:0,oy:0,x:0,y:0,el:null}; const stick=$('#stick');
stick.addEventListener('pointerdown',e=>{
  if(joy.on||!G||G.paused)return;
  stick.classList.add('used'); joy.on=true; joy.id=e.pointerId; joy.ox=e.clientX; joy.oy=e.clientY; joy.x=joy.y=0; stick.setPointerCapture(e.pointerId);
  joy.el=document.createElement('div'); joy.el.className='joy'; joy.el.innerHTML='<i></i>'; joy.el.style.left=e.clientX+'px'; joy.el.style.top=e.clientY+'px'; hud.appendChild(joy.el); });
stick.addEventListener('pointermove',e=>{ if(!joy.on||e.pointerId!==joy.id)return; let dx=e.clientX-joy.ox,dy=e.clientY-joy.oy; const l=Math.hypot(dx,dy),m=50; if(l>m){dx*=m/l;dy*=m/l} joy.x=dx/m; joy.y=dy/m; joy.el.firstChild.style.transform=`translate(${dx}px,${dy}px)`; });
const joyEnd=e=>{ if(e.pointerId!==joy.id)return; joy.on=false; joy.x=joy.y=0; joy.el&&joy.el.remove(); };
stick.addEventListener('pointerup',joyEnd); stick.addEventListener('pointercancel',joyEnd);
const ba=$('#b-atk'); ba.addEventListener('pointerdown',e=>{e.preventDefault();held.atk=true;ba.setPointerCapture(e.pointerId)});
['pointerup','pointercancel','pointerleave'].forEach(t=>ba.addEventListener(t,()=>held.atk=false));
$('#b-weapon').onclick=useWeapon;
for(const k of['s1','sp'])$('#b-'+k).addEventListener('pointerdown',e=>{e.preventDefault();G&&useSkill(G.player,k)});
$('#b-dg').addEventListener('pointerdown',e=>{e.preventDefault();G&&dodge(G.player)});
$('#btn-pause').onclick=()=>togglePause();

function togglePause(){
  if(!G||G.over)return; G.paused=!G.paused; const ov=$('#ov');
  resetInput();
  if(!G.paused){ ov.hidden=true; ov.innerHTML=''; $('#btn-pause').focus({preventScroll:true}); return; }
  AU().sfx('click');
  ov.innerHTML=`<div class="modal"><h3>一時停止</h3><div class="help">${G.player.c.weapon?`<b>武器 ×${G.player.weaponCount}　復活予約 ${G.player.revive?"あり":"なし"}</b>`:""}${ZA.skillRows(G.player.c)}</div>
    <div class="acts"><button class="go" id="o-resume">再開</button><button class="ghost" id="o-retry">最初からやり直す</button><button class="ghost" id="o-quit">リタイア</button></div></div>`;
  ov.setAttribute('aria-label','一時停止'); ov.hidden=false; ov.scrollTop=0; $('#o-resume').focus({preventScroll:true}); $('#o-resume').onclick=togglePause;
  $('#o-retry').onclick=()=>{ ov.hidden=true; const o=G.opts; start(o); };
  $('#o-quit').onclick=()=>{ ov.hidden=true; finish(false,true); };
}
function finish(win,retire){
  if(!G||G.over)return; G.over=true;
  const r={ win, retire:!!retire, time:G.t, hpR:Math.max(0,G.player.hp/G.player.maxHp), kills:G.kills, bosses:G.bosses, spUses:G.spUses, wave:G.wave-(win?0:1), maxHit:G.maxHit, score:G.raid?G.raid.score:0, muts:G.muts, treasure:G.treasure, breaks:G.breaks, opts:G.opts };
  if(win&&G.raid){ banner('TIME UP',`${G.raid.score.toLocaleString()} ダメージ`,'gold'); AU().sfx('win'); AU().bgm(null); }
  else if(win){ banner('CLEAR!','', 'gold'); AU().sfx('win'); AU().bgm(null); }
  else if(!retire){ AU().sfx('lose'); AU().bgm(null); }
  const bid=G.id;
  setTimeout(()=>{ if(G&&G.id===bid)cleanup(); ZA.Battle.onEnd&&ZA.Battle.onEnd(r); }, retire?0:win?1500:600);
}

/* ============ LOOP ============ */
const camLook=new THREE.Vector3();
function update(dt){
  G.t+=dt; const p=G.player;
  if(G.cine){ G.cine.t-=dt; if(G.cine.t<=0)G.cine=null; }
  if(p.alive&&!G.cine) tickArena(p,dt);
  if(p.alive&&!p.thunder&&p.st.stun<=0&&!p.leap&&!G.cine){
    let mx=(keys.d||keys.arrowright?1:0)-(keys.a||keys.arrowleft?1:0)+joy.x, mz=(keys.s||keys.arrowdown?1:0)-(keys.w||keys.arrowup?1:0)+joy.y;
    const l=Math.hypot(mx,mz);
    if(p.dash){ const D=p.dash; D.t-=dt; p.pos.addScaledVector(D.dir,D.speed*dt*(D.dodge?Math.min(1,.4+D.t/.2):1)); ghost(p);
      if(D.mult){ if(D.sustained){D.tick-=dt;if(D.tick<=0){D.tick=.4;D.hit.clear()}}
        for(const e of G.ents){ if(!e.alive||!enemyOf(p,e)||D.hit.has(e))continue; if(e.pos.distanceTo(p.pos)<1.6+e.radius){D.hit.add(e);dealDamage(p,e,D.mult,D.o)} } }
      if(l>.1&&D.sustained)D.dir.set(mx,0,mz).normalize(); if(D.t<=0)p.dash=null; }
    else { const sp=spdOf(p); if(l>.1){ mx/=Math.max(1,l); mz/=Math.max(1,l); p.aim.set(mx,0,mz).normalize(); if(Math.abs(mx)>.1)p.face=mx>0?1:-1; }
      const want=new THREE.Vector3(l>.1?mx*sp:0,0,l>.1?mz*sp:0); p.vel.lerp(want,1-Math.exp(-dt*(p.onIce?2.2:(l>.1?16:20))));
      p.pos.addScaledVector(p.vel,dt); p.moving=p.vel.lengthSq()>.6; if(p.moving&&Math.random()<dt*8)dust(p.pos); }
    if(held.atk)normalAttack(p);
  }
  if(p.leap){ const L=p.leap; L.t+=dt; const k=Math.min(1,L.t/L.d); p.pos.lerpVectors(L.from,L.to,k); p.lift=Math.sin(k*Math.PI)*3; if(k>=1){p.leap=null;p.lift=0;L.after()} }
  if(p.aura){ const A=p.aura; A.t-=dt; A.tick-=dt; if(A.tick<=0){A.tick=.35;ring(p.pos,A.r,ELC[p.el],.3);hitArea(p,p.pos,A.r,A.mult*3,A.o)} if(A.t<=0)p.aura=null; }
  for(const k in p.cd)p.cd[k]=Math.max(0,p.cd[k]-dt*(G.feverT>0&&(k==='s1'||k==='s2')?2:1));
  feverTick(p,dt); p.justT=Math.max(0,p.justT-dt); if(G.hitT>0){G.hitT-=dt;}
  if(p.ps.summonAt&&!p.once.summon&&p.hp/p.maxHp<=p.ps.summonAt&&p.alive){p.once.summon=1;summonAlly(p,10);popup(p.pos,p.c.ps.name,'info')}
  if(p.ps.healOnce&&!p.once.heal&&p.hp/p.maxHp<=.5&&p.alive){p.once.heal=1;heal(p,p.maxHp*p.ps.healOnce)}
  if(p.ps.itemEvery){p.itemT=(p.itemT||0)+dt;if(p.itemT>=p.ps.itemEvery){p.itemT=0;dropItem(p.pos.clone().add(new THREE.Vector3(1.5,0,1)),'rand')}}
  if(!p.moving&&!held.atk)p.stackSpd=Math.max(0,p.stackSpd-dt*.1);
  for(const e of [...G.ents]){
    if(!e.alive)continue;
    e.buffs=e.buffs.filter(b=>(b.t-=dt)>0);
    const rg=stat(e,'regen')+(e.team==='E'&&G.rules.has('regen')&&!e.raidBoss?.01:0); if(rg>0){e.regAcc=(e.regAcc||0)+e.maxHp*rg*dt;if(e.regAcc>=1){const v=Math.floor(e.regAcc);e.regAcc-=v;e.hp=Math.min(e.maxHp,e.hp+v)}}
    const s=e.st; s.stun=Math.max(0,s.stun-dt); s.slow=Math.max(0,s.slow-dt); s.invuln=Math.max(0,s.invuln-dt); s.flashT=Math.max(0,s.flashT-dt); s.vulnT=Math.max(0,s.vulnT-dt); s.weakT=Math.max(0,s.weakT-dt);
    for(const d of s.dots){ d.t-=dt; d.tick-=dt; if(d.tick<=0){ d.tick=1; if(s.invuln>0)continue; const v=Math.round(d.src.atk*d.per); e.hp-=v; popup(e.pos,v,'poison'); if(e.hp<=0){kill(e);break} } }
    s.dots=s.dots.filter(d=>d.t>0);
    if(s.knock.lengthSq()>.01){ e.pos.addScaledVector(s.knock,dt); s.knock.multiplyScalar(Math.pow(.002,dt)); }
    if(e.lift>0&&e!==p){ const was=e.lift; e.lift=Math.max(0,e.lift-dt*14); if(was>0&&e.lift===0){ squash(e,1.3,.75,.2); ring(e.pos,e.boss?4:1.6,0xffffff,.3); if(e.boss){G.shake=.7;AU().sfx('boom')} } }
    if(e.broken>0){ e.broken-=dt; if(e.broken<=0){ e.broken=0; popup(e.pos,'復帰','info'); } }
    if(e.mut==='blaze'&&e.moving&&s.stun<=0){ e.blzT=(e.blzT??.6)-dt; if(e.blzT<=0){ e.blzT=1.1; addHazard({pos:e.pos.clone(),r:1.25,t:3.5,mult:.3,src:e,col:0xff7a4d}); } }
    if(e.mut==='swift'&&e.moving&&Math.random()<dt*8&&!fxBusy())ghost(e);
    if(G.cine)continue;
    if(e.team==='E'&&s.stun<=0&&e.lift<=0&&e.ai.state!=='busy'&&!G.plan.practice)enemyAI(e,dt);
    if(e.team==='A')allyAI(e,dt);
    clampArena(e.pos);
  }
  for(const pr of G.projs){ pr.life-=dt;
    if(pr.homing){ const t=nearestFoe(pr.src,14); if(t){ const want=t.pos.clone().sub(pr.mesh.position).setY(0).normalize().multiplyScalar(pr.vel.length()); pr.vel.lerp(want,Math.min(1,dt*5)); } }
    pr.mesh.position.addScaledVector(pr.vel,dt);
    if(pr.mesh.userData.gl)pr.mesh.userData.gl.material.rotation+=dt*7;
    pr.trail-=dt; if(pr.trail<=0){ pr.trail=.03; if(pr.M&&Math.random()<.18&&!fxBusy()){ const q=gsprite(pr.M,.35); q.position.copy(pr.mesh.position); addFx(q,.35,(f,k)=>{q.material.opacity=1-k;q.position.y-=.01}); } const s=new THREE.Sprite(new THREE.SpriteMaterial({map:GLOW,color:pr.color,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending})); s.position.copy(pr.mesh.position); const sc=pr.mesh.scale.x*.7; addFx(s,.25,(f,k)=>{s.scale.setScalar(sc*(1-k));s.material.opacity=.6*(1-k)}); }
    for(const e of G.ents){ if(!e.alive||!enemyOf(pr.src,e)||pr.hit.has(e))continue; const d=Math.hypot(e.pos.x-pr.mesh.position.x,e.pos.z-pr.mesh.position.z);
      if(d<e.radius+.45){ pr.hit.add(e); dealDamage(pr.src,e,pr.mult,pr.o.o||{}); burst(pr.mesh.position.clone().setY(0),pr.color,4); if(pr.M)gburst(pr.mesh.position,pr.M,2,5,.4,1.1); if(!pr.pierce){pr.life=0;break} } }
    if(Math.hypot(pr.mesh.position.x,pr.mesh.position.z)>ARENA+2)pr.life=0;
    if(pr.life<=0){ scene.remove(pr.mesh); pr.mesh.material.dispose(); } }
  G.projs=G.projs.filter(p=>p.life>0);
  for(const z of G.zones){ z.t-=dt; z.tick-=dt; z.mesh.material.opacity=.2+.15*Math.sin(G.t*8); if(z.tick<=0){z.tick=1;hitArea(z.src,z.pos,z.r,z.mult*.6,z.o)} if(z.t<=0)scene.remove(z.mesh); }
  G.zones=G.zones.filter(z=>z.t>0);
  updHazards(dt);
  terrainTick(dt);
  for(const it of G.items){ it.t-=dt; it.core.rotation.y+=dt*3; it.mesh.position.y=.8+Math.sin(G.t*4)*.15;
    if(p.alive&&Math.hypot(p.pos.x-it.mesh.position.x,p.pos.z-it.mesh.position.z)<1.3){ it.t=0; AU().sfx('pickup');
      if(it.kind==='heal')heal(p,p.maxHp*.15); else if(it.kind==='power'){p.buffs.push({t:8,atk:.25});popup(p.pos,'攻撃UP','info');sparkle(p.pos,0xff5d8f,10)} else{ring(p.pos,4,0xffd166,.4);disc(p.pos,4,0xffd166);hitArea(p,p.pos,4,2.5,{skill:true});AU().sfx('boom')} }
    if(it.t<=0)scene.remove(it.mesh); }
  G.items=G.items.filter(i=>i.t>0);
  if(G.waveLock>0)G.waveLock-=dt;
  else if(!G.over&&p.alive&&!G.ents.some(e=>e.team==='E'&&e.alive&&!e.treasure)){
    if(G.plan.practice){ G.wave=0; nextWave(); }
    else if(!G.endless&&G.wave>=G.plan.waves.length)finish(true);
    else{ nextWave(); heal(p,p.maxHp*(G.endless?.15:.1)); } }
  if(G.raid&&!G.over&&!G.cine){ const R=G.raid; R.left-=dt; R.spawnT-=dt;
    if(R.spawnT<=0){ R.spawnT=15; const pool=G.plan.waves[0].pool; for(let i=0;i<3;i++)spawnEnemy(byId[pool[Math.floor(Math.random()*pool.length)]],false); }
    const enr=Math.floor((G.plan.raid.time-R.left)/20); if(enr>R.enr&&G.boss){ R.enr=enr; G.boss.atk*=1.15; G.boss.spd*=1.06; callout(`${G.boss.c.name} が怒っている！(攻撃+15%)`); }
    if(R.left<=0){ R.left=0; finish(true); } }
  if(G.limit&&!G.over&&p.alive){ G.limit-=dt; if(G.limit<=0){ G.limit=0; banner('TIME UP'); finish(false); } }
}
function disposeObj(o){ o.traverse(x=>{ if(x.geometry&&!SHARED.has(x.geometry))x.geometry.dispose(); if(x.material&&x.material.dispose)x.material.dispose(); }); }
function updateFx(dt){ for(const f of G.fx){ f.t+=dt; const k=Math.min(1,f.t/f.life); f.upd(f,k,dt); if(f.t>=f.life){ scene.remove(f.mesh); disposeObj(f.mesh); f.dispose&&f.dispose.dispose&&f.dispose.dispose(); } } G.fx=G.fx.filter(f=>f.t<f.life); }
function ghost(p){ if(Math.random()<.5){ const u=p.body.userData; const DM=p.dash&&p.dash.M; if(DM&&Math.random()<.4)gburst(p.pos,DM,1,3,.45); const m=new THREE.Mesh(planeGeo,new THREE.MeshBasicMaterial({map:u.mat.map,transparent:true,opacity:.45,depthWrite:false,color:DM?DM.c:ELC[p.el]}));
  m.position.copy(p.body.position); m.rotation.x=-.3; m.scale.copy(u.spr.scale); addFx(m,.25,(f,k)=>{m.material.opacity=.45*(1-k)}); } }
function dust(pos){ const s=new THREE.Sprite(new THREE.SpriteMaterial({map:GLOW,color:0xffffff,transparent:true,opacity:.5,depthWrite:false})); s.position.set(pos.x+(Math.random()-.5)*.6,.2,pos.z+(Math.random()-.5)*.4);
  addFx(s,.45,(f,k,dt)=>{s.position.y+=dt*.8;s.scale.setScalar(.6+k*.8);s.material.opacity=.45*(1-k)}); }

function syncEnt(e,dt){
  sizeBody(e); const u=e.body.userData; e.bob+=dt*(e.moving?12:3);
  let lx=0; if(e.lunge){ e.lunge-=dt; lx=e.lunge>0?e.aim.x*.4:0; if(e.lunge<=0)e.lunge=0; }
  e.body.position.set(e.pos.x+lx,e.lift,e.pos.z);
  const sq=reduce?1:e.moving?1+Math.sin(e.bob)*.05:1+Math.sin(e.bob)*.025;
  const vx=dt>0?(e.pos.x-(e.px===undefined?e.pos.x:e.px))/dt:0; e.px=e.pos.x;
  const tl=e.alive&&!reduce?Math.max(-.2,Math.min(.2,-vx*.03)):0; e.lean+=(tl-e.lean)*Math.min(1,dt*10);
  let sx=1,sy=1; if(e.sq.t>0){ e.sq.t-=dt; const k=Math.max(0,e.sq.t/e.sq.d); sx=1+(e.sq.x-1)*k; sy=1+(e.sq.y-1)*k; }
  const pop=e.lift>0&&e.team!=='P'?.55+.45*(1-Math.min(1,e.lift/7)):1;
  if(u.sized){ u.card.scale.set(u.w*e.face*sx*pop,u.hh*sq*sy*pop,1); u.card.position.y=e.moving&&!reduce?Math.abs(Math.sin(e.bob))*.14:0; if(e.alive)u.card.rotation.z=e.lean; }
  u.sh.position.y=.02-e.lift; u.sh.material.opacity=(Q.shadow?.16:.26)*(1-Math.min(1,e.lift/5));
  if(u.foot){ u.foot.position.y=.04-e.lift; u.foot.rotation.y+=dt*1.5; }
  const s=e.st;
  if(!e.alive&&e.fly){ const F=e.fly; e.pos.addScaledVector(F.v,dt); F.v.multiplyScalar(Math.pow(.4,dt)); e.lift=Math.max(0,e.lift+F.vy*dt); F.vy-=26*dt; F.t=(F.t||0)+dt;
    e.body.position.set(e.pos.x,e.lift,e.pos.z); u.card.rotation.z+=dt*F.spin; u.mat.opacity=F.t>.6?Math.max(0,1-(F.t-.6)/.3):1; u.sh.material.opacity=0;
    if(Math.random()<.6&&!fxBusy()){ const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:GLOW,color:ELC[e.el],transparent:true,depthWrite:false,blending:THREE.AdditiveBlending})); sp.position.copy(e.body.position).setY(e.lift+1); sp.scale.setScalar(.9); addFx(sp,.3,(f,k)=>{sp.material.opacity=1-k;sp.scale.setScalar(.9*(1-k))}); }
    if(F.t>.62&&!F.pop){ F.pop=1; burst(new THREE.Vector3(e.pos.x,e.lift,e.pos.z),ELC[e.el],14); gburst(new THREE.Vector3(e.pos.x,0,e.pos.z),e.mot.base,4,8,.5,e.lift+1); AU().sfx('boom'); } }
  else if(!e.alive){ u.mat.opacity=Math.max(0,u.mat.opacity-dt*2.5); u.om.uniforms.opacity.value=u.mat.opacity; u.card.rotation.z+=dt*9*e.face; e.lift+=dt*4; e.body.position.y=e.lift; }
  else if(s.flashT>0&&!reduce)u.mat.color.setRGB(1.8,1.65,1.65);
  else if(e.treasure)u.mat.color.setRGB(1.7,1.4,.55);
  else if(e.shadow)u.mat.color.setRGB(.42,.3,.7);
  else if(s.stun>0)u.mat.color.setRGB(.7,.85,1.3);
  else if(s.invuln>0&&e.team==='P')u.mat.color.setRGB(1.25,1.25,1.25);
  else if(e.ai&&e.ai.state==='wind')u.mat.color.setRGB(1.7,.55,.55);
  else if(e.team==='P'&&G.feverT>0)u.mat.color.setRGB(1.2,1.1,.85);
  else u.mat.color.setRGB(curTint[0],curTint[1],curTint[2]);
  if(u.mring){ u.mring.rotation.y+=dt*2; u.mring.material.opacity=.6+.3*Math.sin(G.t*6); }
  if(u.bubble){ u.bubble.material.opacity=.12+.14*(e.shield/e.shieldMax)+.04*Math.sin(G.t*5); }
  if(u.aura){ u.aura.material.opacity=.22+.12*Math.sin(G.t*3); }
  if(u.awk){ u.awk.rotation.y+=dt*1.5; u.awk.material.opacity=.14+.08*Math.sin(G.t*7); }
  if(!reduce&&s.flashT>0&&e.alive)u.spr.layers.enable(BLOOM); else u.spr.layers.disable(BLOOM);
  if(e.bar&&e.alive){ const v=e.pos.clone(); v.y=(u.hh||2)+.45+e.lift; v.project(camera); e.bar.style.left=((v.x+1)/2*innerWidth)+'px'; e.bar.style.top=((1-v.y)/2*innerHeight)+'px'; e.bar.firstChild.style.width=(e.hp/e.maxHp*100)+'%'; }
}
// Indicate the current target when it is beyond the visible play area.
const targetScreen=new THREE.Vector3();
function guideTarget(p){
  const arrow=$('#enemy-dir'), target=nearestFoe(p);
  if(G.cine||G.over||!target){arrow.hidden=true;return}
  const v=targetScreen.copy(target.pos).setY(1).project(camera);
  const x=v.x*innerWidth/2,y=-v.y*innerHeight/2;
  arrow.hidden=Math.abs(v.x)<.95&&Math.abs(v.y)<.94&&v.z<1;
  if(arrow.hidden)return;
  if(!x&&!y){arrow.hidden=true;return}
  const scale=Math.min((innerWidth/2-26)/Math.abs(x),(innerHeight/2-96)/Math.abs(y));
  arrow.style.transform=`translate(-50%,-50%) translate(${x*scale}px,${y*scale}px) rotate(${Math.atan2(y,x)}rad)`;
}
function drawHud(){
  const p=G.player, r=Math.max(0,p.hp/p.maxHp);
  guideTarget(p);
  const status=[
    p.st.stun>0?'スタン中':p.thunder?'雷を放出中':'',
    p.weaponTime>0?`速度 ×1.7　${Math.ceil(p.weaponTime)}秒`:'',
    p.revive?'復活予約 30%':'',
    r<.3?'HP 残りわずか':''
  ].filter(Boolean).join('  /  ');
  if($('#hud-status').textContent!==status)$('#hud-status').textContent=status;
  const charge=G.sp>=100?'発動可':Math.floor(G.sp)+'%';
  if($('#sp-charge').textContent!==charge)$('#sp-charge').textContent=charge;
  const hb=$('#hud-hp'); hb.children[1].style.transform=`scaleX(${r})`; hb.children[0].style.transform=`scaleX(${r})`; hb.classList.toggle('low',r<.3);
  $('#hud-hpn').textContent=`${Math.ceil(Math.max(0,p.hp))} / ${Math.round(p.maxHp)}`;
  const W=G.plan&&G.plan.waves?G.plan.waves.length:0;
  $('#hud-wave').textContent=G.plan.practice?'トレーニング':G.raid?`残り ${Math.ceil(G.raid.left)}秒`:G.endless?`WAVE ${G.wave}`:(G.plan.waves[G.wave-1]||{}).bosses?.length?'BOSS'+(G.limit?` ・ ${Math.ceil(G.limit)}秒`:''):`WAVE ${G.wave}/${W-1}`+(G.limit?` ・ ${Math.ceil(G.limit)}秒`:'');
  if(G.raid)$('#boss-name').textContent=`${G.boss?G.boss.c.name:''} ・ ダメージ ${G.raid.score.toLocaleString()}`;
  { const b=$('#b-s1'), cd=p.cd.s1, mx=p.c.s1.ct; b.querySelector('.cd').style.setProperty('--p',(cd/mx*100)+'%'); b.querySelector('.cdn').textContent=cd>0?Math.ceil(cd):''; b.classList.toggle('cool',cd>0); }
  { const b=$('#b-dg'); b.querySelector('.cd').style.setProperty('--p',(p.cd.dg/.75*100)+'%'); }
  { const fb=$('#hud-fever'); fb.style.setProperty('--f',(G.fever||0)+'%'); fb.classList.toggle('on',G.feverT>0); fb.classList.toggle('full',(G.fever||0)>=100); }
  { const lv=G.feverT>0?2:G.ents.some(e=>e.team==='E'&&e.alive)?1:0; if(lv!==G.mlv){ G.mlv=lv; AU().setLevel(lv); } }
  const hc=$('#hud-combo'); if(G.hitT>0&&G.hits>=3){ hc.hidden=false; if(hc.dataset.n!=String(G.hits)){ hc.dataset.n=G.hits; hc.innerHTML=`<b>${G.hits}</b>HIT${comboBonus()>0?`<i>与ダメージ +${Math.round(comboBonus()*100)}%</i>`:''}`; hc.classList.remove('pop'); void hc.offsetWidth; hc.classList.add('pop'); } } else hc.hidden=true;
  const sp=$('#b-sp'); sp.style.setProperty('--g',G.sp+'%'); sp.classList.toggle('ready',G.sp>=100);
  if(G.boss&&!G.raid){ const br=Math.max(0,G.boss.hp/G.boss.maxHp), bb=$('#boss-hp'); bb.children[1].style.transform=`scaleX(${br})`; bb.children[0].style.transform=`scaleX(${br})`; }
  if(G.boss&&G.boss.brkMax!=null){ const B=G.boss, kb=$('#boss-brk'), on=B.broken>0; kb.classList.toggle('on',on); kb.firstElementChild.style.transform=`scaleX(${on?B.broken/4.5:Math.min(1,B.brk/B.brkMax)})`; $('#hud-boss').classList.toggle('awk',B.phase===2); }
  $('#vign').style.opacity=p.alive&&r<.3?(reduce?.45:.5+.13*Math.sin(G.t*4)):0;
}

/* ============ FRAME ============ */
const reticle=new THREE.Group(); { const rm=new THREE.MeshBasicMaterial({color:0xff4d6a,transparent:true,opacity:.85,depthWrite:false,blending:THREE.AdditiveBlending});
  const r1=new THREE.Mesh(new THREE.RingGeometry(.92,1,48),rm); r1.rotation.x=-Math.PI/2; reticle.add(r1);
  for(let i=0;i<4;i++){ const tri=new THREE.Mesh(new THREE.CircleGeometry(.16,3),rm); tri.rotation.x=-Math.PI/2; tri.rotation.z=i*Math.PI/2+Math.PI; tri.position.set(Math.cos(i*Math.PI/2)*1.18,0,Math.sin(i*Math.PI/2)*1.18); reticle.add(tri); }
  reticle.visible=false; bloomify(reticle); scene.add(reticle); }
let last=performance.now();
function frame(now){
  requestAnimationFrame(frame);
  const raw=Math.min(.05,(now-last)/1000); last=now;
  if(G){
    if(G.paused)return;
    advanceTimers(raw*1000);
    let dt=raw*G.timeScale;
    if(G.hitStop>0){ G.hitStop-=raw; dt*=.08; }
    update(dt); updateFx(dt); for(const e of G.ents)syncEnt(e,dt); animateWorld(dt);
    const p=G.player, portrait=innerHeight>innerWidth;
    if(reduce){G.zoom=G.shake=0;}
    if(G.zoom){ G.zoom-=raw*1.2; if(G.zoom<=0)G.zoom=0; G.yaw=(G.yaw||0)+((p.face>0?-.16:.16)-(G.yaw||0))*Math.min(1,raw*4); } else G.yaw=(G.yaw||0)*Math.max(0,1-raw*3);
    let far=0; for(const e of G.ents){ if(e.team==='E'&&e.alive){ const d=e.pos.distanceTo(p.pos); if(d<17)far=Math.max(far,d); } }
    G.camZ=(G.camZ||1)+((1+Math.max(0,Math.min(1,(far-7)/10))*.16)-(G.camZ||1))*Math.min(1,raw*1.5);
    const dist=(portrait?1.35:1)*G.camZ*(G.zoom?1-.18*Math.sin(Math.min(1,G.zoom)*Math.PI*.5):1);
    const focus=G.cine?G.cine.target.pos:p.pos, ahead=G.cine?0:.32;
    camLook.lerp(new THREE.Vector3(focus.x+p.vel.x*ahead,0,focus.z+p.vel.z*ahead),1-Math.exp(-raw*(G.cine?3:5)));
    camera.position.set(camLook.x+Math.sin(G.yaw)*14*dist,12.5*dist,camLook.z+Math.cos(G.yaw)*14*dist);
    camera.lookAt(camLook.x,.9,camLook.z);
    if(G.shake>0&&!reduce){ const tr=Math.min(1,G.shake)**2, tt=now/1000; camera.position.x+=Math.sin(tt*47)*tr*.9; camera.position.y+=Math.sin(tt*53+1.3)*tr*.7; camera.rotateZ(Math.sin(tt*31+2.1)*tr*.035); G.shake=Math.max(0,G.shake-raw*1.8); }
    if(p.alive&&!G.cine){ const t=nearestFoe(p,RANGE[p.c.range]+4); if(t){ reticle.visible=true; reticle.position.set(t.pos.x,.09,t.pos.z); reticle.scale.setScalar(t.radius*1.5+.7+Math.sin(now/180)*.05); reticle.rotation.y+=raw*1.8; } else reticle.visible=false; } else reticle.visible=false;
    sun.target.position.set(camLook.x,0,camLook.z); sun.position.set(camLook.x-6,20,camLook.z+11);
    camera.updateMatrixWorld();
    drawHud();
    renderScene();
  }
}
requestAnimationFrame(frame);

ZA.Battle = { start, active:()=>!!G, setReducedMotion:v=>{reduce=v}, setQuality, quality:()=>Q.level, onEnd:null, _G:()=>G };
})();
