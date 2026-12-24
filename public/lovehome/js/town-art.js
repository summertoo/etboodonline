/* 城镇美术：房屋 / 楼塔 / 树
   直接从 lovehome/index.html 的绘制函数原样搬过来（p() 为像素矩形画笔），
   保证和线上逐像素一致。以下 p/hash/PAL/houseLevel 为最小依赖。 */
const T = 36;
let ART_SEASON = 0;

function hash(x, y){
  let n = x * 374761393 + y * 668265263;
  n = (n ^ (n >> 13)) * 1274126177;
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}
function clamp(v, a, b){ return Math.max(a, Math.min(b, v)); }

const PAL = [
  {name:'春', grass:['#8fbf6a','#87b663','#96c473'], road:'#c9a271', road2:'#b98f5f', water:'#5fa8d3', water2:'#7cc0e0', tree:['#4f8f3f','#5f9e4a','#3f7a33'], trunk:'#7a5a3a', petal:'#f3b3c8'},
  {name:'夏', grass:['#7fb45a','#77aa53','#89bd63'], road:'#cca678', road2:'#bb9264', water:'#4fa2cf', water2:'#74bede', tree:['#3f7f33','#4f8f3f','#356d2b'], trunk:'#7a5a3a', petal:'#ffe08a'},
  {name:'秋', grass:['#b9a35e','#b09a56','#c2ad68'], road:'#c49a6a', road2:'#b0885c', water:'#5a9cbf', water2:'#78b6d2', tree:['#c07a3a','#b06a2f','#d18a45'], trunk:'#6f4f33', petal:'#e8a35a'},
  {name:'冬', grass:['#cfd9d4','#c6d1cc','#d8e1dc'], road:'#91877a', road2:'#6d655b', water:'#7fa9c4', water2:'#9cc2d8', tree:['#7f948c','#6f847c','#8fa39a'], trunk:'#5f4a3a', petal:'#e8f2f6'}
];

/* 当前绘图上下文与状态（由场景在绘制前设置） */
let ctx = null;
let state = { season: 0, phase: 'day', hour: 12 };
const RES_TOWERS = {};
function p(x, y, w, h, color){
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}
/* 住宅等级：houseLevel 就是层数；高层住宅按各型的上限（居民楼 15 / 错层楼 20 / 叠加楼 6） */
function houseLevel(b){
  const info = b && RES_TOWERS[b.type];
  const max = (info && info.max) || 6;
  return clamp(parseInt(b && b.houseLevel, 10) || 1, 1, max);
}
/* 院子里的动物：实现见下面 drawPetGlyph / drawRanchGlyph / drawYardAnimals（照原版） */
function drawTree(px,py,tile,time,pal){
  const sway = Math.sin(time*1.3 + hash(px,py)*6) * 1.5;
  p(px+15,py+26,6,9,pal.trunk);
  p(px+7+sway,py+14,22,10,pal.tree[0]);
  p(px+10+sway,py+8,16,8,pal.tree[1]);
  p(px+13+sway,py+4,10,6,pal.tree[2]);
  p(px+5+sway,py+22,10,5,pal.tree[0]);
  p(px+20+sway,py+21,9,5,pal.tree[1]);
  if(state.season === 3){
    p(px+12+sway,py+3,4,2,'#ffffff');
    p(px+22+sway,py+13,3,2,'#ffffff');
  }
}

/* ---------- 建筑绘制 ---------- */
function shadow(x,y,w,h){
  p(x+3,y+h-3,w-6,3,'rgba(0,0,0,.20)');
}

function drawHouseBuilding(b, x, y){
  const lv = houseLevel(b);
  if(lv === 1){
    p(x+5,y+14,26,19,'#efdcb8');
    p(x+5,y+29,26,4,'#d8c199');
    p(x+2,y+11,32,4,'#7f4527');
    p(x+5,y+8,26,4,'#95522d');
    p(x+9,y+5,18,4,'#ab6134');
    p(x+13,y+3,10,2,'#bd6c3b');
    p(x+14,y+23,8,10,'#6d472a');
    p(x+20,y+28,1,1,'#f0d27a');
    p(x+8,y+18,7,6,'#9fcfe4');
    p(x+8,y+21,7,1,'#ffffff');
    p(x+11,y+18,1,6,'#ffffff');
    p(x+26,y+4,4,7,'#8a5a3a');
    p(x+27,y+2,2,2,'rgba(255,255,255,.35)');
    return;
  }
  if(lv === 2){
    // 平房：白墙青瓦，单层长屋
    p(x+3,y+17,30,16,'#efe4c8');
    p(x+3,y+29,30,4,'#d3bd95');
    p(x+2,y+13,32,5,'#707f8c');
    p(x+5,y+10,26,4,'#83929e');
    p(x+9,y+9,18,2,'#95a3ad');
    p(x+6,y+20,7,5,'#a9d5e4'); p(x+9,y+20,1,5,'#ffffff');
    p(x+24,y+20,7,5,'#a9d5e4'); p(x+27,y+20,1,5,'#ffffff');
    p(x+15,y+23,7,10,'#6d472a'); p(x+18,y+26,1,1,'#e9c46a');
    p(x+27,y+6,3,7,'#7a5238'); p(x+28,y+4,2,2,'rgba(255,255,255,.28)');
    p(x+4,y+31,8,2,'#7fae55'); p(x+25,y+31,7,2,'#7fae55');
    return;
  }
  if(lv === 3){
    // 楼房：两层砖楼，窄高
    p(x+6,y+8,24,25,'#d9b18a');
    p(x+6,y+29,24,4,'#bd9068');
    p(x+3,y+5,30,5,'#56627a');
    p(x+6,y+2,24,4,'#65728a');
    p(x+7,y+9,22,2,'#8fae8f');
    p(x+9,y+12,6,5,'#9fcfe4'); p(x+11,y+12,1,5,'#ffffff'); p(x+9,y+14,6,1,'#ffffff');
    p(x+21,y+12,6,5,'#9fcfe4'); p(x+23,y+12,1,5,'#ffffff'); p(x+21,y+14,6,1,'#ffffff');
    p(x+9,y+21,6,5,'#9fcfe4'); p(x+11,y+21,1,5,'#ffffff');
    p(x+21,y+21,6,5,'#9fcfe4'); p(x+23,y+21,1,5,'#ffffff');
    p(x+14,y+25,8,9,'#6d472a'); p(x+17,y+28,2,2,'#e9c46a');
    p(x+6,y+19,24,2,'#8a5a3a');
    p(x+25,y+0,3,3,'#7a5238');
    return;
  }
  if(lv === 4){
    // 别墅：带院子的两层宅子
    p(x+1,y+27,34,6,'#7fae55');
    p(x+3,y+30,28,3,'#d8c199');
    p(x+3,y+12,30,18,'#f3e6c8');
    p(x+3,y+26,30,4,'#d8c199');
    p(x+1,y+9,34,5,'#9a4a3a');
    p(x+5,y+6,26,4,'#b25a42');
    p(x+12,y+4,12,3,'#c96a52');
    p(x+4,y+9,2,2,'#f7edd2'); p(x+30,y+9,2,2,'#f7edd2');
    p(x+7,y+14,2,13,'#fff7e0'); p(x+28,y+14,2,13,'#fff7e0');
    p(x+6,y+18,24,2,'#8a5a3a');
    p(x+9,y+14,7,5,'#a9d5e4'); p(x+12,y+14,1,5,'#ffffff');
    p(x+21,y+14,7,5,'#a9d5e4'); p(x+24,y+14,1,5,'#ffffff');
    p(x+15,y+21,7,10,'#6d472a'); p(x+17,y+21,3,4,'#9fcfe4'); p(x+18,y+26,1,1,'#e9c46a');
    p(x+3,y+31,3,4,'#efe4c8'); p(x+32,y+31,3,4,'#efe4c8');
    p(x+10,y+31,2,3,'#d8c199'); p(x+25,y+31,2,3,'#d8c199');
    p(x+27,y+2,3,4,'#7a5238');
    return;
  }
  if(lv >= 6){
    // 城堡：石墙、双塔、城垛、拱门与旗帜
    const glow = state.phase === 'night' ? '#ffcf6a' : '#e8b45a';
    p(x+1,y+31,38,5,'#7fae55');
    p(x+14,y+31,12,5,'#d8c199');
    p(x+16,y+33,8,3,'#efe4c8');
    // 主城墙与石块纹理
    p(x+3,y+12,34,20,'#b8b1a2');
    p(x+3,y+12,34,2,'#d6cfc0');
    p(x+3,y+29,34,4,'#8e897d');
    for(let i=0;i<6;i++) p(x+4,y+15+i*3,32,1,'#989286');
    for(let i=0;i<5;i++) p(x+6+i*7,y+16+i%2*2,1,2,'#8c867a');
    // 左右双塔
    for(const tx of [x, x+31]){
      p(tx,y+6,9,26,'#a9a294');
      p(tx,y+6,9,2,'#d0c8b8');
      p(tx,y+30,9,3,'#817b70');
      for(let i=0;i<5;i++) p(tx+1,y+10+i*4,7,1,'#918b7f');
      p(tx+3,y+15,3,4,glow);
      p(tx+3,y+22,3,4,glow);
      // 塔顶城垛
      p(tx,y+3,9,3,'#9b958a');
      for(let i=0;i<3;i++) p(tx+1+i*3,y+0,2,4,'#b8b1a2');
    }
    // 中央高堡
    p(x+12,y+4,16,28,'#c5beae');
    p(x+12,y+4,16,2,'#ded6c5');
    for(let i=0;i<7;i++) p(x+13,y+8+i*3,14,1,'#a9a294');
    for(let i=0;i<4;i++) p(x+13+i*4,y+5,2,4,'#a9a294');
    p(x+14,y+13,4,5,glow); p(x+22,y+13,4,5,glow);
    // 城墙垛口
    for(let i=0;i<8;i++) p(x+7+i*3,y+7,2,5,'#a9a294');
    // 拱门、金色闸门与门灯
    p(x+16,y+22,8,10,'#4a4034');
    p(x+18,y+20,4,3,'#4a4034');
    p(x+17,y+24,6,8,'#6b4a2f');
    p(x+18,y+25,4,7,'#7a5230');
    p(x+18,y+28,4,1,'#c89a44'); p(x+18,y+31,4,1,'#c89a44');
    p(x+15,y+25,1,3,'#ffcf6a'); p(x+24,y+25,1,3,'#ffcf6a');
    // 城门上的金盾与两侧石阶
    p(x+17,y+16,6,6,'#c89a44'); p(x+18,y+15,4,2,'#e0b45a');
    p(x+19,y+18,2,3,'#f7e2a6');
    p(x+13,y+32,14,2,'#d8c199');
    p(x+15,y+34,10,2,'#efe4c8');
    // 双塔旗帜
    p(x+3,y-4,1,9,'#6b4a2f'); p(x+4,y-4,7,4,'#b84c3c'); p(x+5,y-3,5,1,'#f1d7a2');
    p(x+34,y-4,1,9,'#6b4a2f'); p(x+30,y-4,5,4,'#3f6f8c'); p(x+31,y-3,3,1,'#d9ecf4');
    return;
  }
  // 豪华别墅：白石台阶、金顶与花圃
  p(x+1,y+27,34,6,'#7fae55');
  p(x+13,y+27,10,6,'#d8c199');
  p(x+2,y+31,7,2,'#6fa8c8'); p(x+4,y+30,2,1,'#e9f6ff');
  p(x+2,y+7,32,22,'#f6ead0');
  p(x+2,y+26,32,5,'#d8b25a');
  p(x+1,y+4,34,5,'#b8862a');
  p(x+4,y+2,28,3,'#d8a63a');
  p(x+11,y+0,14,3,'#f2c14e');
  p(x+5,y+12,3,15,'#fff7e0'); p(x+28,y+12,3,15,'#fff7e0');
  p(x+9,y+11,6,7,'#9fcfe4'); p(x+11,y+11,1,7,'#ffffff'); p(x+9,y+14,6,1,'#ffffff');
  p(x+21,y+11,6,7,'#9fcfe4'); p(x+23,y+11,1,7,'#ffffff'); p(x+21,y+14,6,1,'#ffffff');
  p(x+9,y+20,6,5,'#9fcfe4'); p(x+21,y+20,6,5,'#9fcfe4');
  p(x+15,y+19,7,13,'#6d472a'); p(x+17,y+20,3,5,'#9fcfe4');
  p(x+16,y+27,1,1,'#f2c14e'); p(x+20,y+27,1,1,'#f2c14e');
  p(x+18,y+1,1,4,'#8a5a3a'); p(x+19,y+1,4,2,'#c0503f');
  p(x+3,y+32,4,2,'#e8d8b8'); p(x+29,y+32,4,2,'#e8d8b8');
}

function drawPetGlyph(kind, ax, ay, t){
  const bob = Math.round(Math.sin(t * 3 + ax) * 1);
  const face = Math.cos(t * 1.4 + ax) >= 0 ? 1 : -1;
  if(kind === 'dog'){
    p(ax-4, ay-3+bob, 9, 4, '#b98252');
    p(ax-4+ (face>0?8:0), ay-5+bob, 4, 4, '#b98252');
    p(ax-5, ay-1+bob, 2, 2, '#8a5a34'); p(ax+5, ay-1+bob, 2, 2, '#8a5a34');
    p(ax+(face>0?11:-7), ay-4+bob, 2, 2, '#3b2a1c');
  } else if(kind === 'rabbit'){
    p(ax-3, ay-3+bob, 7, 4, '#c9c3bb');
    p(ax-2, ay-8+bob, 2, 5, '#c9c3bb'); p(ax+2, ay-8+bob, 2, 5, '#c9c3bb');
    p(ax-4, ay-1+bob, 2, 2, '#8a8580');
  } else if(kind === 'duck'){
    p(ax-3, ay-2+bob, 7, 3, '#f4ecd6');
    p(ax-3, ay-5+bob, 3, 3, '#f4ecd6');
    p(ax-1, ay-5+bob, 3, 1, '#e9a33e');
    p(ax+4, ay-2+bob, 2, 2, '#e9a33e');
  } else if(kind === 'goat'){
    p(ax-4, ay-4+bob, 9, 4, '#e8e2d6');
    p(ax-4+(face>0?8:0), ay-5+bob, 4, 4, '#e8e2d6');
    p(ax-5, ay-1+bob, 2, 3, '#8a6a45'); p(ax+4, ay-1+bob, 2, 3, '#8a6a45');
  } else if(kind === 'parrot'){
    p(ax-3, ay-4+bob, 6, 5, '#5f9e7a');
    p(ax-3+(face>0?5:0), ay-6+bob, 4, 4, '#6fb387');
    p(ax+(face>0?8:-4), ay-5+bob, 2, 2, '#e9a33e');
    p(ax-4, ay-1+bob, 2, 3, '#3f7a5a');
  } else if(kind === 'hamster'){
    p(ax-3, ay-3+bob, 7, 4, '#e0b45a');
    p(ax-3+(face>0?6:0), ay-5+bob, 3, 3, '#e0b45a');
    p(ax-2, ay-5+bob, 2, 2, '#d8a44e'); p(ax+2, ay-5+bob, 2, 2, '#d8a44e');
    p(ax+(face>0?9:-5), ay-3+bob, 2, 2, '#8a5a34');
  } else if(kind === 'turtle'){
    p(ax-4, ay-2+bob, 9, 4, '#7aa06a');
    p(ax-3, ay-3+bob, 7, 2, '#8fb47c');
    p(ax+(face>0?6:-8), ay-2+bob, 3, 3, '#9aa06a');
    p(ax-5, ay-1+bob, 2, 2, '#5f7a4a'); p(ax+4, ay-1+bob, 2, 2, '#5f7a4a');
  } else if(kind === 'canary'){
    p(ax-2, ay-3+bob, 5, 3, '#e0c060');
    p(ax-2, ay-5+bob, 3, 3, '#e8cc74');
    p(ax+(face>0?3:-2), ay-5+bob, 2, 1, '#c9903a');
    p(ax+2, ay-2+bob, 2, 2, '#c9b04a');
  } else if(kind === 'hedgehog'){
    p(ax-4, ay-3+bob, 9, 4, '#8a7a5a');
    p(ax-3, ay-5+bob, 2, 2, '#6f6248'); p(ax, ay-6+bob, 2, 2, '#6f6248'); p(ax+3, ay-5+bob, 2, 2, '#6f6248');
    p(ax+(face>0?6:-8), ay-2+bob, 4, 3, '#c9a97a');
    p(ax+(face>0?9:-9), ay-1+bob, 1, 1, '#3b2a1c');
  } else {
    p(ax-3, ay-3+bob, 7, 4, '#e8a14f');
    p(ax-3+(face>0?6:0), ay-5+bob, 4, 4, '#e8a14f');
    p(ax-4, ay-1+bob, 2, 2, '#c97a30'); p(ax+3, ay-1+bob, 2, 2, '#c97a30');
    p(ax+(face>0?10:-6), ay-4+bob, 1, 3, '#8a5a34');
  }
}
function drawRanchGlyph(kind, ax, ay, t, i){
  const bob = Math.round(Math.sin(t * 2.2 + i) * 1);
  if(kind === 'chicken'){
    p(ax-2, ay-3+bob, 5, 3, '#f4ecd6');
    p(ax-2, ay-6+bob, 3, 3, '#f4ecd6');
    p(ax-1, ay-6+bob, 3, 1, '#c0503f');
    p(ax+3, ay-2+bob, 2, 2, '#e9a33e');
  } else {
    p(ax-7, ay-5+bob, 14, 7, kind === 'pig' ? '#e8b5a8' : '#f4ecd6');
    p(ax-7, ay-7+bob, 5, 3, kind === 'pig' ? '#d89a8a' : '#3b2a1c');
    p(ax+5, ay-6+bob, 5, 4, kind === 'pig' ? '#e8b5a8' : '#f4ecd6');
    p(ax-6, ay+2+bob, 2, 3, '#8a6a45'); p(ax+1, ay+2+bob, 2, 3, '#8a6a45');
    if(kind === 'cow'){ p(ax-3, ay-4+bob, 4, 3, '#3b2a1c'); p(ax+1, ay-2+bob, 3, 2, '#3b2a1c'); }
  }
}
function shelterAnimals(b){ return b && Array.isArray(b.animals) ? b.animals : []; }
function isNightHour(h){ const n = Number(h); return !Number.isFinite(n) ? false : (n >= 19 || n < 6); }
let YARD_ANIMALS_ON = true;
function setYardAnimals(on){ YARD_ANIMALS_ON = !!on; }
function yardAnimalsAwake(){
  if(!state) return true;
  const h = Number(state.hour);
  if(Number.isFinite(h) && isNightHour(h)) return false;
  return state.phase !== 'night';
}
function drawYardAnimals(b, x, y, w, h, time){
  // 天黑后牛羊鸡和猫狗都回屋了，院子里空着
  if(!YARD_ANIMALS_ON) return;
  if(!yardAnimalsAwake()) return;
  if(b.type === 'petShelter'){
    const pets = shelterAnimals(b).slice(0, 6);
    pets.forEach((animal, i) => {
      const span = w - 26;
      const ax = x + 10 + ((Math.sin(time * 1.1 + i * 1.7) + 1) / 2) * Math.max(4, span);
      const ay = y + 51 + ((i % 2) ? 7 : 0) + Math.round(Math.sin(time * 2 + i) * 1);
      drawPetGlyph(animal, Math.round(ax), ay, time + i);
    });
  } else if(b.type === 'ranch'){
    for(let i=0;i<3;i++){
      const ax = x + 14 + ((Math.sin(time * .8 + i * 2.1) + 1) / 2) * (w - 28);
      const ay = y + 93 + (i % 2 ? 5 : 0);
      drawRanchGlyph(i === 2 ? 'pig' : 'cow', Math.round(ax), ay, time + i, i);
    }
    for(let i=0;i<2;i++){
      const ax = x + 10 + ((Math.sin(time * 1.6 + i * 2.7 + 1) + 1) / 2) * (w - 20);
      const ay = y + 84 + (i ? 6 : 0);
      drawRanchGlyph('chicken', Math.round(ax), ay, time + i, i);
    }
  }
}

/* 高层住宅：层数=等级，一层层往上画窗户；错层错半间，叠加楼每层收一点 */
function drawResTower(b, x, y){
  const info = RES_TOWERS[b.type];
  if(!info) return;
  const lv = houseLevel(b);
  const W = b.w * T, H = b.h * T;
  const isNight = !!state && (state.phase === 'night' || (state.hour !== undefined && isNightHour(state.hour)));
  const theme = b.type === 'apartment'
    ? {wall:'#d6b489', wall2:'#b99065', roof:'#7d4f3e', slab:'#b39a74', win:'#86bcd8', door:'#5f3f26', frame:'#84613f'}
    : b.type === 'splitLevel'
    ? {wall:'#b9c3ae', wall2:'#98a491', roof:'#3f5361', slab:'#9aa292', win:'#86bcd8', door:'#4f3f2a', frame:'#6b7665'}
    : {wall:'#dec08d', wall2:'#c09b6b', roof:'#7a4f30', slab:'#bda57c', win:'#86bcd8', door:'#5f3f26', frame:'#84613f'};
  // 地基与人行道
  p(x+1, y+H-7, W-2, 7, '#cbb68c');
  p(x+3, y+H-5, W-6, 3, '#ddcba6');
  // 楼体
  p(x+2, y+4, W-4, H-9, theme.wall);
  p(x+2, y+4, 4, H-9, theme.wall2);
  p(x+W-5, y+4, 3, H-9, 'rgba(60,45,30,.20)');
  p(x+6, y+4, 2, H-9, 'rgba(255,255,255,.28)');
  // 屋顶
  p(x, y+3, W, 2, 'rgba(40,30,20,.22)');
  p(x+1, y+1, W-2, 5, theme.roof);
  p(x+2, y+1, W-4, 2, 'rgba(255,255,255,.20)');
  p(x+1, y+5, W-2, 1, 'rgba(30,20,12,.25)');
  if(b.type === 'stacked'){ p(x+1, y+1, W-2, 2, '#a06a3e'); p(x+W-9, y-5, 5, 6, '#8a8e96'); p(x+W-8, y-6, 3, 2, '#9aa0a8'); }
  if(b.type === 'splitLevel'){ p(x+3, y-3, W-9, 4, '#6f8390'); p(x+5, y-4, W-13, 2, '#8fa2ae'); }
  if(b.type === 'apartment'){ p(x+W-13, y-3, 8, 4, '#a98a62'); p(x+W-12, y-2, 6, 2, '#8a6c48'); p(x+6, y-4, 5, 5, '#9a8464'); }
  // 窗户：整面墙均分行，楼层用横线标出来
  const top = y + 8, bottom = y + H - 12;
  const hh = bottom - top;
  const rows = clamp(lv + 3, 4, 15);
  const step = hh / rows;
  const paneW = Math.max(6, Math.floor((W - 16) / 2));
  for(let r = 0; r < rows; r++){
    const wy = Math.round(bottom - (r + 1) * step + Math.max(1, (step - 5) / 2));
    const wh = Math.max(2, Math.min(5, Math.round(step) - 4));
    const inset = b.type === 'splitLevel' ? (r % 2 ? 3 : 0) : (b.type === 'stacked' ? Math.min(2, Math.floor(r / 3)) : 0);
    const lit = isNight && ((r * 3 + (r % 2)) % 4 !== 1);
    for(let k = 0; k < 2; k++){
      const wx = x + 5 + inset + k * (paneW + 4);
      p(wx - 1, wy - 1, paneW + 2, wh + 2, theme.frame);
      p(wx, wy, paneW, wh, lit ? '#ffdf9a' : theme.win);
      p(wx, wy, paneW, 1, 'rgba(255,255,255,.55)');
      p(wx + Math.floor(paneW / 2), wy, 1, wh, 'rgba(90,80,60,.35)');
    }
    if(b.type === 'splitLevel' && r % 2 === 0){
      p(x + W - 10, wy + wh, 6, 1, '#8f9787');
      if(r < rows - 1) p(x + W - 10, wy + wh + 1, 1, 2, '#8f9787');
    }
  }
  // 楼层分隔线（按层数均分，看得出一层一层）
  for(let k = 1; k < lv; k++){
    const fy = Math.round(bottom - k * (hh / lv));
    p(x+4, fy, W-8, 1, 'rgba(60,45,30,.30)');
    p(x+4, fy+1, W-8, 1, 'rgba(255,255,255,.16)');
  }
  // 单元门
  const dw = Math.max(8, Math.floor(W * 0.28));
  p(x + (W - dw) / 2, y + H - 15, dw, 8, theme.door);
  p(x + (W - dw) / 2 + 1, y + H - 14, dw - 2, 6, '#8a6a4a');
  p(x + W / 2 - 1, y + H - 11, 2, 2, '#ffd76a');
  // 门口台阶与信箱
  p(x + (W - dw) / 2 - 2, y + H - 7, dw + 4, 2, '#b89f78');
  p(x + 4, y + H - 13, 4, 6, '#8a6a3a');
}

/* 1×1 小店面：统一门脸 + 各自的招牌字与配色 */

if (typeof window !== 'undefined') { window.TownArt = { T, PAL, hash, clamp, p, drawHouseBuilding, drawResTower, drawTree, shadow, drawYardAnimals, drawPetGlyph, drawRanchGlyph, shelterAnimals, setYardAnimals, setCtx(c){ ctx = c; }, get ctx(){ return ctx; }, setResTowers(t){ if (t) Object.assign(RES_TOWERS, t); }, setSeason(s){ ART_SEASON = s; state.season = s; }, setHour(h){ const n = Number(h); if (!Number.isFinite(n)) return; state.hour = n; state.phase = isNightHour(n) ? 'night' : 'day'; } }; }
