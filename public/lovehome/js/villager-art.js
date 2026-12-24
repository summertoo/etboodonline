(function(){
/* 原版村民美术：drawVillager 13282–13547、drawVillagerHair/Face/Hat、drawJobTool、drawVillagerWeapon
   makeLook 与配色常量同样原样搬过来，保证村民长相/衣服/帽子/工种动作和线上一致。
   依赖 town-art.js 的 p / ctx / hash / clamp / T。 */
const SKIN_TONES = ['#f6d7b6','#efc39d','#e3ab7d','#cf9063','#b27850','#8f5c3d','#70452d'];
const HAIR_TONES = ['#1f1712','#2e2118','#4a3426','#63412a','#8a4f2a','#a86a3a','#c9b48a','#d8d2c4','#7a2e22'];
const SHIRT_TONES = ['#c0503f','#5c8f4a','#4f7fbf','#c98a3e','#8a5fbf','#3f8f8a','#b0557a','#7a6a3a','#d08a5a','#6a8fa8','#a8b04a','#9a4a6a','#5a6a7a','#d0a040'];
const PANTS_TONES = ['#4a3a2a','#3f4a5a','#5a4a3a','#3a3a42','#4f5a3a','#6a4a3a','#2f3a4a','#5a3a4a'];
const HAIR_STYLES = ['short','bob','pony','bun','long','side','buzz','mop'];
const HAT_STYLES = ['none','none','none','straw','cap','bandana','beanie','flower'];
const FACE_STYLES = ['none','none','none','glasses','beard','freckles'];
const OUTFIT_STYLES = ['plain','plain','apron','vest','stripe','scarf']; 
const BODY_STYLES = ['normal','normal','normal','broad','slim'];
const ACCENT_TONES = ['#e8d8b8','#f2c14e','#e35d4a','#d8e8f0','#9ac48a','#d8a0c0'];
const NPC_HOP_TIME = 0.36;

const TownRef = (typeof window !== 'undefined' && window.TownArt) ? window.TownArt : {};
const p = (a, b, c, d, e) => TownRef.p(a, b, c, d, e);
const clamp = TownRef.clamp || ((v, a, b) => Math.max(a, Math.min(b, v)));
const T = TownRef.T || 36;
let ctx = null;
let Tt = 0;
function setArtTime2(t){ Tt = t; }

/* 绘制时原版会读 state.phase / state.hour 之类，这里给一份可写的假 state */
const state = { phase: 'day', hour: 12, season: 0, language: 'zh' };

/* 宠物、院子动物这些依赖场景数据的，先给空实现（村民本体不受影响） */
function yardAnimalsAwake(){ return true; }
function drawPetGlyph(){ }
function drawRanchGlyph(){ }
function isPetCarry(){ return false; }

function makeLook(id, name){
  let h = ((id || 1) * 2654435761) >>> 0;
  const txt = String(name || '');
  for(let i=0;i<txt.length;i++) h = ((h ^ txt.charCodeAt(i)) * 16777619) >>> 0;
  const pick = (arr, salt) => arr[((h >>> (salt % 16)) + salt * 37) % arr.length];
  return {
    skin: pick(SKIN_TONES, 1),
    hair: pick(HAIR_TONES, 3),
    hairStyle: pick(HAIR_STYLES, 5),
    shirt: pick(SHIRT_TONES, 7),
    pants: pick(PANTS_TONES, 11),
    hat: pick(HAT_STYLES, 13),
    face: pick(FACE_STYLES, 17),
    outfit: pick(OUTFIT_STYLES, 19),
    body: pick(BODY_STYLES, 23),
    accent: pick(ACCENT_TONES, 29)
  };
}

function drawVillager(v){
  const look = v.look || makeLook(v.id || 1, v.name || '');
  const x = Math.round(v.x);
  const gy = Math.round(v.y);
  const hop = (v.hopT > 0) ? Math.round(Math.sin((1 - v.hopT / NPC_HOP_TIME) * Math.PI) * 9) : 0;
  const bow = (v.activity === 'pray' && !v.moving) ? Math.round(Math.abs(Math.sin(v.anim * 2.1)) * 3) : 0;
  const y = gy - hop + bow;
  const moving = v.moving, working = v.working;
  const step = moving ? Math.floor(v.anim * 8) % 4 : 0;
  /* 站着不动的乡亲也有一点呼吸起伏，不然人多时像一排贴纸钉在门口 */
  const idleBob = (!moving && !working && !v.riding && !v.sleeping && !v.inside
    && (Math.floor(Tt * 1.7 + (v.id || 0) * 0.37) % 5 === 0)) ? -1 : 0;
  const bob = (moving && (step === 1 || step === 3) ? -1 : 0) + idleBob;
  const skin = look.skin, hair = look.hair, shirt = look.shirt, pants = look.pants;
  const bw = look.body === 'broad' ? 8 : look.body === 'slim' ? 6 : 7;
  const bx = x - (bw === 8 ? 4 : 3);
  const right = bx + bw - 1;
  if(v.pet && yardAnimalsAwake()){
    const petSide = (v.dir === 2 || v.dir === 3) ? 1 : -1;
    drawPetGlyph(v.pet, x + petSide * 10, y - 2, Tt + (v.id || 0) * .35);
  }

  p(x-4,gy-1,9,3,'rgba(0,0,0,.22)');
  // 快递员骑摩托：两轮 + 车身 + 后座快递箱
  if(v.riding){
    p(x-9,y-6,18,5,'#b8452f');
    p(x-9,y-6,18,1,'#d9694a');
    p(x-8,y-3,4,3,'#2a2118'); p(x+4,y-3,4,3,'#2a2118');
    p(x-7,y-2,2,2,'#9aa2a2'); p(x+5,y-2,2,2,'#9aa2a2');
    p(x-2,y-9,5,3,'#3b3028');
    p(x+5,y-8,4,2,'#e8d8b8');           // 车把
    p(x-9,y-11,5,5,'#c9a86a');          // 快递箱
    p(x-9,y-10,5,1,'#8a6a3a');
    p(x-1,y-1,2,1,'#2a2118'); p(x+3,y-1,2,1,'#2a2118');
  }
  // 腿和鞋
  if(moving){
    if(step % 2 === 0){ p(x-3,y-4,2,4,pants); p(x+1,y-3,2,3,pants); }
    else { p(x-3,y-3,2,3,pants); p(x+1,y-4,2,4,pants); }
  } else {
    p(x-2,y-4,2,4,pants);
    p(x+1,y-4,2,4,pants);
  }
  p(x-3,y-1,2,1,'#2a2118'); p(x+1,y-1,2,1,'#2a2118');

  // 后层长发 / 马尾
  if(look.hairStyle === 'long'){
    p(x-4,y-15+bob,2,8,hair); p(x+3,y-15+bob,2,8,hair);
  } else if(look.hairStyle === 'bob'){
    p(x-4,y-15+bob,1,6,hair); p(x+4,y-15+bob,1,6,hair);
  } else if(look.hairStyle === 'pony'){
    p(x+4,y-14+bob,2,7,hair); p(x+5,y-9+bob,1,3,hair);
  }

  // 身体
  p(bx,y-11+bob,bw,8,shirt);
  p(bx,y-11+bob,bw,2,'rgba(255,255,255,.22)');
  p(x-1,y-12+bob,3,1,skin); // 脖子

  // 衣服款式
  if(look.outfit === 'apron'){
    p(x-2,y-9+bob,5,6,'#e8d8b8');
    p(x-2,y-9+bob,5,1,'#fbf1d8');
    p(x-2,y-12+bob,1,4,'#e8d8b8'); p(x+2,y-12+bob,1,4,'#e8d8b8');
    p(x-1,y-6+bob,3,1,'#cbb994');
  } else if(look.outfit === 'vest'){
    p(bx,y-11+bob,2,8,'#3b3028'); p(bx+bw-2,y-11+bob,2,8,'#3b3028');
    p(x-1,y-10+bob,2,1,'#e8d8b8');
  } else if(look.outfit === 'stripe'){
    p(bx,y-8+bob,bw,2,'rgba(255,255,255,.45)');
  } else if(look.outfit === 'scarf'){
    p(x-2,y-12+bob,5,2,look.accent);
    p(x+2,y-10+bob,1,3,look.accent);
  }
  p(x-1,y-7+bob,1,1,'#2a1a12');
  p(x+1,y-7+bob,1,1,'#2a1a12');

  // 手臂与工具
  if(working){
    drawJobTool(v, x, y, bob);
  } else {
    p(bx-1,y-10+bob,2,5,skin);
    p(right,y-10+bob,2,5,skin);
    p(bx-1,y-10+bob,2,2,shirt);
    p(right,y-10+bob,2,2,shirt);
    if(v.weapon) drawVillagerWeapon(v, x, y, bob);
  }

  // 头
  const dir = v.dir || 0;
  if(dir === 2 || dir === 3){
    p(x-2,y-17+bob,5,6,skin);
    p(dir === 2 ? x+2 : x-3, y-15+bob, 1, 2, skin); // 后侧耳朵
    p(dir === 2 ? x-3 : x+3, y-14+bob, 1, 1, skin); // 鼻尖
  } else {
    p(x-3,y-17+bob,7,6,skin);
    p(x-4,y-15+bob,1,2,skin); p(x+3,y-15+bob,1,2,skin); // 耳朵
  }

  drawVillagerHair(x, y, bob, look, dir);
  drawVillagerFace(x, y, bob, look, dir);
  drawVillagerHat(x, y, bob, look, dir);

  if(v.carry === 'bag'){
    const sx = x + (dir === 2 ? -9 : 9);
    p(sx-2, y-9+bob, 5, 6, '#e8d8b8');
    p(sx-2, y-9+bob, 5, 1, '#fbf1d8');
    p(sx-1, y-11+bob, 1, 3, '#8a6a45');
    p(sx+1, y-11+bob, 1, 3, '#8a6a45');
    p(sx-1, y-6+bob, 3, 1, '#c0503f');
  } else if(v.carry){
    const cxp = x + (dir === 2 ? -8 : 8);
    if(isPetCarry(v.carry)) drawPetGlyph(v.carry, cxp, y - 6 + bob, Tt);
    else drawRanchGlyph(v.carry, cxp, y - 7 + bob, Tt, v.id || 0);
  }

  if(v.tourist){
    // 游客的小挎包和相机带
    p(x-3,y-10+bob,2,3,'#6a4a2a');
    p(x-1,y-11+bob,4,1,'#3b3028');
    p(x+1,y-9+bob,2,2,'#3b4652');
    p(x+2,y-9+bob,1,1,'#c9d4dc');
    if(v.activity === 'fishing' && v.state === 'visit'){
      const fd = v.fishingDir || 'right';
      const dx = fd === 'left' ? -1 : fd === 'right' ? 1 : 0;
      const dy = fd === 'up' ? -1 : fd === 'down' ? 1 : 0;
      const tipX = x + dx * 9;
      const tipY = y - 14 + bob + dy * 4;
      ctx.strokeStyle = '#6b4a2f'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(x + dx * 2, y - 9 + bob); ctx.lineTo(tipX, tipY); ctx.stroke();
      const bobX = tipX + dx * 7;
      const bobY = tipY + (dy ? dy * 6 : 7);
      ctx.strokeStyle = 'rgba(232,244,248,.78)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(tipX, tipY); ctx.lineTo(bobX, bobY); ctx.stroke();
      p(bobX-1, bobY-1, 3, 2, '#e05a4a');
      p(bobX-1, bobY+1, 3, 1, '#f4ecd6');
      if(v.fishingDone){
        p(bobX + (dx ? dx*5 : 4), bobY + (dy ? dy*3 : 2), 5, 3, '#8fc3d6');
        p(bobX + (dx ? dx*5 : 4), bobY + (dy ? dy*3 : 2), 2, 2, '#3b4652');
      }
    }
  }

  if(v.activity === 'pray' && !v.moving){
    // 手里的三炷香，香头是暖橙色
    p(x + 2, y - 13, 1, 6, '#8a3b28');
    p(x + 4, y - 13, 1, 6, '#8a3b28');
    p(x + 2, y - 14, 1, 1, '#ffb03a');
    p(x + 4, y - 14, 1, 1, '#ffb03a');
  }
  if(v.peddler){
    // 扁担 + 前后两个货筐
    p(x - 16, y - 19 + bob, 32, 2, '#8a5a2b');
    p(x - 16, y - 19 + bob, 32, 1, '#c29459');
    p(x - 1, y - 20 + bob, 2, 3, '#6b4326');
    // 左筐：货 + 筐沿
    p(x - 21, y - 16 + bob, 9, 7, '#b98a4e');
    p(x - 21, y - 16 + bob, 9, 2, '#e8d2a2');
    p(x - 21, y - 9 + bob, 9, 1, '#8a6a3a');
    p(x - 20, y - 15 + bob, 2, 2, '#d94f3d');
    p(x - 17, y - 15 + bob, 2, 2, '#f2c14e');
    p(x - 14, y - 15 + bob, 2, 2, '#d94f3d');
    // 右筐：货 + 筐沿
    p(x + 12, y - 16 + bob, 9, 7, '#b98a4e');
    p(x + 12, y - 16 + bob, 9, 2, '#e8d2a2');
    p(x + 12, y - 9 + bob, 9, 1, '#8a6a3a');
    p(x + 13, y - 15 + bob, 2, 2, '#7fc06a');
    p(x + 16, y - 15 + bob, 2, 2, '#f2c14e');
    p(x + 19, y - 15 + bob, 2, 2, '#d94f3d');
    // 草帽 + 帽檐
    p(x - 7, y - 21 + bob, 14, 1, '#d8b870');
    p(x - 5, y - 23 + bob, 10, 2, '#f0d79a');
    p(x - 5, y - 23 + bob, 10, 1, '#fff0bf');
  }

  if(v.bubble && v.bubble.talk){
    ctx.strokeStyle = 'rgba(255,216,106,.9)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(x, y - 1, 8, 12, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  if(v.sleeping){
    const zt = Math.sin(Tt * 2 + v.id) * 2;
    ctx.font = 'bold 8px "Microsoft YaHei",sans-serif';
    ctx.fillStyle = 'rgba(245,240,225,.92)';
    ctx.fillText('Z', x + 7, y - 24 + zt);
    ctx.font = 'bold 6px "Microsoft YaHei",sans-serif';
    ctx.fillText('z', x + 12, y - 29 + zt);
  }
}

function drawVillagerHair(x, y, bob, look, dir){
  dir = dir || 0;
  const hair = look.hair, style = look.hairStyle;
  if(dir === 1){
    // 背对屏幕：整颗后脑勺都是头发
    p(x-3,y-17+bob,7,4,hair);
    p(x-2,y-13+bob,5,2,hair);
    p(x-2,y-17+bob,3,1,look.accent || '#ffffff');
    if(style === 'long'){ p(x-4,y-14+bob,2,6,hair); p(x+3,y-14+bob,2,6,hair); }
    if(style === 'bun') p(x-2,y-21+bob,4,3,hair);
    return;
  }
  if(dir === 2 || dir === 3){
    const back = dir === 2 ? x+1 : x-2;
    p(x-2,y-17+bob,5,2,hair);
    p(back,y-16+bob,1,4,hair);
    if(style === 'long' || style === 'bob') p(back,y-14+bob,1,6,hair);
    if(style === 'pony'){ p(back,y-14+bob,2,5,hair); p(back,y-10+bob,1,3,hair); }
    if(style === 'bun') p(x-1,y-20+bob,3,3,hair);
    if(style === 'side') p(back,y-16+bob,2,3,hair);
    if(style === 'mop') p(x-3,y-18+bob,7,3,hair);
    return;
  }
  p(x-3,y-17+bob,7,2,hair);
  switch(style){
    case 'bob':
      p(x-4,y-16+bob,1,5,hair); p(x+4,y-16+bob,1,5,hair);
      p(x-3,y-15+bob,3,2,hair);
      break;
    case 'pony':
      p(x+3,y-16+bob,2,4,hair); p(x+4,y-13+bob,1,3,hair);
      break;
    case 'bun':
      p(x-2,y-20+bob,4,3,hair); p(x-1,y-21+bob,2,1,hair);
      break;
    case 'long':
      p(x-4,y-16+bob,2,7,hair); p(x+3,y-16+bob,2,7,hair);
      break;
    case 'side':
      p(x-3,y-16+bob,4,3,hair); p(x+2,y-17+bob,1,2,hair);
      break;
    case 'buzz':
      p(x-2,y-17+bob,5,1,hair); p(x-3,y-16+bob,1,1,hair); p(x+3,y-16+bob,1,1,hair);
      break;
    case 'mop':
      p(x-4,y-18+bob,9,3,hair);
      p(x-4,y-16+bob,1,3,hair); p(x+4,y-16+bob,1,3,hair);
      break;
    default: // short
      p(x-3,y-16+bob,1,2,hair); p(x+3,y-16+bob,1,2,hair);
      p(x-3,y-15+bob,2,1,hair);
  }
}

function drawVillagerFace(x, y, bob, look, dir){
  dir = dir || 0;
  const eye = '#241712';
  if(dir === 1) return; // 背对屏幕，看不到脸
  if(dir === 2 || dir === 3){
    const front = dir === 2 ? x-1 : x+1;
    p(front,y-14+bob,1,1,eye);
    p(front,y-12+bob,1,1,'#b07a62'); // 侧脸嘴
    if(look.face === 'glasses') p(front-(dir===2?1:0),y-14+bob,2,1,'#3b3b42');
    else if(look.face === 'beard') p(front,y-12+bob,1,2,look.hair);
    else if(look.face === 'freckles') p(front-(dir===2?1:-1),y-13+bob,1,1,'#b86a4a');
    return;
  }
  p(x-1,y-14+bob,1,1,eye); p(x+2,y-14+bob,1,1,eye);
  p(x,y-12+bob,1,1,'#b07a62'); // 嘴
  if(look.face === 'glasses'){
    p(x-2,y-14+bob,6,1,'#3b3b42');
    p(x-2,y-13+bob,1,1,'#3b3b42'); p(x+3,y-13+bob,1,1,'#3b3b42');
  } else if(look.face === 'beard'){
    p(x-2,y-13+bob,5,1,look.hair);
    p(x-1,y-12+bob,3,1,look.hair);
  } else if(look.face === 'freckles'){
    p(x-2,y-13+bob,1,1,'#b86a4a'); p(x+1,y-13+bob,1,1,'#b86a4a');
    p(x-3,y-13+bob,1,1,'rgba(200,110,80,.5)'); p(x+2,y-13+bob,1,1,'rgba(200,110,80,.5)');
  }
}

function drawVillagerHat(x, y, bob, look, dir){
  dir = dir || 0;
  const lead = dir === 3 ? 2 : dir === 2 ? -2 : 0;
  switch(look.hat){
    case 'straw':
      p(x-6+lead,y-18+bob,13,2,'#d9b86b');
      p(x-3+(dir===1?0:lead/2),y-21+bob,7,3,'#b98a4a');
      p(x-2+(dir===1?0:lead/2),y-20+bob,5,1,'#e8cf8a');
      break;
    case 'cap':
      p(x-3,y-20+bob,7,3,look.accent);
      p(x-4+lead,y-18+bob,8,1,'#2f3f52');
      break;
    case 'bandana':
      p(x-3,y-18+bob,7,2,'#b03a2e');
      p(dir===2?x-4:x+3,y-16+bob,2,2,'#b03a2e');
      break;
    case 'beanie':
      p(x-3,y-20+bob,7,4,'#8a5fbf');
      p(x-1,y-22+bob,3,2,'#f4ecd6');
      break;
    case 'flower':
      p(x+3,y-17+bob,2,2,'#e58aa0');
      p(x+4,y-18+bob,1,1,'#fbe0ea');
      break;
  }
}

function drawJobTool(v, x, y, bob){
  const ph = Math.floor(Tt * 3.2 + v.id) % 2;
  const skin = (v.look && v.look.skin) || '#f0c9a0';
  const shirt = (v.look && v.look.shirt) || '#c98a3e';
  p(x-4,y-9+bob,2,5,skin);          // 左臂
  switch(v.jobType || ''){
    case 'lumber':                        // 拉锯
      p(x+1,y-4,11,3,'#8a5a34'); p(x+2,y-4,9,1,'#a9764a');
      p(x+3,y-9+bob,2,5,skin);
      p(x+4, y-9+bob+(ph?1:0), 9,2,'#c6d0d0');
      for(let i=0;i<4;i++) p(x+5+i*2, y-7+bob+(ph?1:0), 1,1,'#8f9a9a');
      p(x+11,y-10+bob,2,4,'#8a5a34');
      break;
    case 'coalMine':                      // 煤层里抡镐
    case 'quarry':                        // 抡镐
      p(x+3,y-9+bob,2,4,skin);
      if(ph===0){ p(x+5,y-17+bob,2,13,'#8a6a3a'); p(x+2,y-19+bob,9,3,'#aab2b2'); p(x+3,y-20+bob,2,1,'#d4dcdc'); }
      else      { p(x+6,y-14+bob,2,12,'#8a6a3a'); p(x+4,y-15+bob,9,3,'#aab2b2'); }
      break;
    case 'farm':                          // 挥锄
      p(x+3,y-9+bob,2,4,skin);
      if(ph===0){ p(x+5,y-16+bob,2,13,'#8a6a3a'); p(x+3,y-18+bob,7,2,'#aab2b2'); }
      else      { p(x+6,y-10+bob,2,10,'#8a6a3a'); p(x+4,y-2+bob,8,2,'#aab2b2'); }
      p(x+1,y-3,4,2,'#6f4f33');
      break;
    case 'bakery':                        // 擀面
      p(x+2,y-4,12,3,'#e8d2a6');
      p(x+4,y-6,7,3,'#f6e6bd');
      { const off = ph?3:-2;
        p(x+4+off,y-9+bob,6,2,'#c49a62');
        p(x+3+off,y-9+bob,1,2,'#a87e4a'); p(x+9+off,y-9+bob,1,2,'#a87e4a'); }
      p(x+13,y-12+bob,1,1,'#fff6d8'); p(x+15,y-10+bob,1,1,'#fff6d8');
      break;
    case 'market':                        // 挎篮叫卖
      p(x+4,y-7+bob,8,5,'#b98a4a'); p(x+4,y-7+bob,8,1,'#d0a462');
      p(x+6,y-9+bob,1,2,'#5c8f4a'); p(x+9,y-9+bob,1,2,'#c0503f');
      p(x+12,y-11+bob,2,4,skin);
      break;
    case 'restaurant':                    // 搅汤
      p(x+2,y-6,11,5,'#5a5e66'); p(x+2,y-6,11,1,'#7a7e86');
      p(x+3,y-7,9,2,'#c9a06a');
      { const s = Math.sin(Tt*2 + v.id)*2;
        p(x+7+s,y-11+bob,1,5,'#c9a06a'); }
      p(x+5,y-13+bob,1,1,'#ffffff'); p(x+9,y-15+bob,1,1,'#ffffff');
      break;
    case 'warehouse':                     // 仓库值勤，抱着账本
      p(x+3,y-7,8,6,'#d8b06a'); p(x+3,y-7,8,1,'#f0d39a');
      p(x+6,y-5,2,2,'#7a5230'); p(x+5,y-3,4,1,'#7a5230');
      p(x+4,y-9+bob,2,4,skin);
      p(x+12,y-11+bob,2,5,skin);
      break;
    case 'study':                         // 技校学员捧着书本
      p(x-5,y-9+bob,2,5,skin); p(x+4,y-9+bob,2,5,skin);
      p(x-5,y-9+bob,2,2,shirt); p(x+4,y-9+bob,2,2,shirt);
      p(x-4,y-10+bob,9,6,'#a83f33');
      p(x-3,y-9+bob,7,4,'#fff6d8');
      p(x-1,y-10+bob,2,6,'#e4c37a');
      p(x-4,y-10+bob,9,1,'#d4664a');
      break;
    case 'school':                        // 举教鞭
      p(x+3,y-9+bob,2,4,skin);
      p(x+4,y-19+bob,2,13,'#8a6a3a');
      p(x+4,y-19+bob,2,1,'#c0503f');
      break;
    case 'clinic':                        // 记病历
      p(x+3,y-9+bob,2,4,skin);
      p(x+5,y-11+bob,7,8,'#f4ecd6');
      p(x+5,y-11+bob,7,1,'#bda57f');
      p(x+8,y-9+bob,2,1,'#c0503f'); p(x+8,y-10+bob,1,3,'#c0503f');
      break;
    case 'townhall':                      // 羽毛笔批文
      p(x+3,y-9+bob,2,4,skin);
      p(x+4,y-6+bob,8,5,'#f4ecd6');
      p(x+7,y-12+bob,1,6,'#3b2a1c');
      p(x+8,y-13+bob,2,2,'#e8e2c8');
      break;
    case 'weapon':                        // 打铁
      p(x+1,y-4,11,2,'#3a3a42'); p(x+3,y-6,7,2,'#4a4a52');
      p(x+3,y-9+bob,2,4,skin);
      if(ph===0){ p(x+6,y-16+bob,2,11,'#6b4326'); p(x+5,y-18+bob,5,3,'#8a8e96'); }
      else      { p(x+6,y-9+bob,2,9,'#6b4326'); p(x+7,y-6+bob,5,3,'#8a8e96'); }
      p(x+9,y-8+bob,1,1,'#ffd86a'); p(x+11,y-5+bob,1,1,'#ffb03a');
      break;
    case 'golf':                          // 挥球杆
      p(x+3,y-9+bob,2,4,skin);
      p(x+5,y-18+bob,2,12,'#8a6a45'); p(x+6,y-19+bob,5,2,'#d8c8a4');
      p(x+7,y-7+bob,2,2,'#f4ecd6');
      break;
    case 'amusement':                     // 牵着气球
      p(x+3,y-9+bob,2,4,skin);
      p(x+7,y-24+bob,1,18,'#8a5a3a');
      p(x+4,y-26+bob,7,7, ph? '#e06050':'#5f9e7a');
      p(x+6,y-28+bob,2,2,'#ffd76a');
      break;
    case 'ranch':                         // 拿草叉
      p(x+3,y-9+bob,2,4,skin);
      p(x+5,y-20+bob,2,15,'#8a6a3a');
      p(x+4,y-22+bob,5,2,'#aab2b2');
      break;
    case 'racecourse':                    // 拿马鞭
      p(x+3,y-9+bob,2,4,skin);
      p(x+6,y-16+bob,2,12,'#6b4326'); p(x+7,y-18+bob,4,3,'#8a5a3a');
      break;
    case 'flowerShop':                    // 提花洒
      p(x+3,y-9+bob,2,4,skin);
      p(x+5,y-8+bob,8,5,'#5f9e7a'); p(x+6,y-10+bob,3,2,'#8fc8a8');
      p(x+8,y-4+bob,1,2,'#7cc0e0');
      break;
    case 'petShop':                       // 抱小猫
      p(x+3,y-9+bob,2,4,skin);
      p(x+4,y-6+bob,9,6,'#c99462'); p(x+6,y-8+bob,5,4,'#e8c89a');
      p(x+6,y-9+bob,2,2,'#c99462'); p(x+10,y-9+bob,2,2,'#c99462');
      break;
    case 'sportsGear':                    // 举哑铃
      p(x+3,y-9+bob,2,4,skin);
      if(ph===0) p(x+6,y-14+bob,8,2,'#8a8e96');
      else       p(x+6,y-10+bob,8,2,'#8a8e96');
      p(x+4,y-15+bob,2,4,'#697079'); p(x+13,y-15+bob,2,4,'#697079');
      break;
    case 'sportsWear':                    // 举衣架
      p(x+3,y-9+bob,2,4,skin);
      p(x+5,y-14+bob,9,1,'#8a6a45'); p(x+9,y-13+bob,1,3,'#8a6a45');
      p(x+6,y-11+bob,6,4,'#5f9e7a');
      break;
    case 'ticketBooth':                   // 递门票
      p(x+3,y-9+bob,2,4,skin);
      p(x+5,y-8+bob,7,5,'#ffd76a'); p(x+6,y-7+bob,5,1,'#c0503f');
      break;
    case 'petHospital':                   // 记病历
      p(x+3,y-9+bob,2,4,skin);
      p(x+5,y-11+bob,7,8,'#f4ecd6');
      p(x+5,y-11+bob,7,1,'#bda57f');
      p(x+8,y-9+bob,2,1,'#5f9e7a'); p(x+8,y-10+bob,1,3,'#5f9e7a');
      break;
    case 'petShelter':                    // 端食盆喂小动物
      p(x+3,y-9+bob,2,4,skin);
      p(x+4,y-5+bob,8,3,'#e9c46a');
      p(x+5,y-6+bob,6,1,'#d8b04a');
      p(x+8,y-10+bob,2,3,'#f4ecd6');
      break;
    case 'fishingPort': {                 // 站在港边甩竿，鱼线垂在水面上
      p(x+3,y-9+bob,2,4,skin);
      const fd = (v.fishDock && v.fishDock.dir) || v.fishDir || 'right';
      const fdx = fd === 'left' ? -1 : fd === 'right' ? 1 : 0;
      const fdy = fd === 'up' ? -1 : fd === 'down' ? 1 : 0;
      const tipX = x + 4 + fdx * 10;
      const tipY = y - 18 + bob + fdy * 6;
      ctx.strokeStyle = '#8a6a3a'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x + 4, y - 8 + bob); ctx.lineTo(tipX, tipY); ctx.stroke();
      const hang = 9 + Math.sin(Tt * 1.6 + (v.id || 0)) * 2;
      const bobX = tipX + fdx * 7;
      const bobY = tipY + (fdy ? fdy * 7 : hang);
      ctx.strokeStyle = 'rgba(240,248,250,.8)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(tipX, tipY); ctx.lineTo(bobX, bobY); ctx.stroke();
      p(bobX - 1, bobY - 1, 3, 2, '#e05a4a');
      p(bobX - 1, bobY + 1, 3, 1, '#f4ecd6');
      break;
    }
    default:                              // 通用挥工具
      p(x+3,y-10+bob,3,7,skin);
      if(ph===0){ p(x+6,y-15+bob,2,10,'#6b4326'); p(x+7,y-19+bob,7,3,'#aab2b2'); }
      else      { p(x+6,y-10+bob,2,9,'#6b4326'); p(x+8,y-8+bob,7,3,'#aab2b2'); }
  }
}

function drawVillagerWeapon(v, x, y, bob){
  const k = v.weapon;
  if(k === 'spear'){
    p(x+7,y-20+bob,1,15,'#8a6a3a');
    p(x+7,y-22+bob,2,3,'#c6d0d0');
  } else if(k === 'bow'){
    p(x+7,y-16+bob,1,2,'#6b4326'); p(x+8,y-14+bob,1,3,'#6b4326');
    p(x+9,y-11+bob,1,3,'#6b4326'); p(x+8,y-8+bob,1,2,'#6b4326');
    p(x+7,y-16+bob,3,1,'#d8c8a4');
  } else if(k === 'gun'){
    p(x+6,y-12+bob,9,2,'#4a4a52');
    p(x+14,y-12+bob,2,1,'#2f2f36');
    p(x+6,y-10+bob,3,2,'#6b4326');
    p(x+15,y-13+bob,1,1,'#ffb03a');
  }
}

/* 烘焙一帧：把村民画在以 (px,py) 为脚底中心的位置 */
function drawVillagerFrame(c, px, py, look, dir, step, moving, extra){
  ctx = c; if (TownRef.setCtx) TownRef.setCtx(c);
  const v = Object.assign({
    x: px, y: py, look: look, dir: dir, moving: moving,
    anim: (step + 0.5) / 8, working: false, sleeping: false, inside: false, riding: false, hopT: 0
  }, extra || {});
  drawVillager(v, px, py);
  return v;
}

if (typeof window !== 'undefined') {
  window.VillagerArt = {
    makeLook, drawVillager, drawVillagerFrame,
    setArtTime: setArtTime2, state,
    SKIN_TONES, HAIR_TONES, SHIRT_TONES, PANTS_TONES, HAIR_STYLES, HAT_STYLES, HAT_STYLES_LIST: HAT_STYLES
  };
}
})();
