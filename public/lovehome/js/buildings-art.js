/* 建筑美术（Phase 3）：农田 / 伐木场 / 采石场 / 煤矿 / 集市 / 小公园 / 面包坊 / 仓库 / 学堂 / 卫生院
   全部从 lovehome/index.html 的 drawBuilding 分支原样抽取，保证和线上逐像素一致。
   依赖 town-art.js 里的 p() / ctx / hash() / clamp() / T（同处全局作用域）。 */

const CROPS = {
  potato:     {name:'土豆',   enName:'Potato',      cat:'vegetable', days:2, yield:6,  color:'#b27850', leaf:'#4f8f3f', form:'root',  desc:'长得最快，两天一收，救急用。'},
  wheat:      {name:'小麦',   enName:'Wheat',       cat:'grain',     days:3, yield:10, color:'#d8b24a', leaf:'#8fbf6a', form:'grain', desc:'稳当的口粮，三天一收。'},
  corn:       {name:'玉米',   enName:'Corn',        cat:'grain',     days:4, yield:15, color:'#e8c84a', leaf:'#5f9e4a', form:'grain', desc:'秆高穗大，四天一收。'},
  pumpkin:    {name:'南瓜',   enName:'Pumpkin',     cat:'vegetable', days:5, yield:22, color:'#d9822b', leaf:'#3f7f35', form:'fruit', desc:'长得慢，但一车能顶好几筐。'},
  eggplant:   {name:'茄子',   enName:'Eggplant',    cat:'vegetable', days:3, yield:9,  color:'#7b4b8a', leaf:'#4f8f3f', form:'fruit', desc:'紫皮长茄，三天一收。'},
  pepper:     {name:'辣椒',   enName:'Chili',       cat:'vegetable', days:3, yield:8,  color:'#d34b3a', leaf:'#3f7f35', form:'fruit', desc:'红辣椒，做菜提味，三天一收。'},
  bokchoi:    {name:'青菜',   enName:'Bok Choy',    cat:'vegetable', days:2, yield:7,  color:'#6fae55', leaf:'#4f8f3f', form:'leafy', desc:'小青菜，两天一茬，鲜嫩。'},
  cucumber:   {name:'黄瓜',   enName:'Cucumber',    cat:'vegetable', days:3, yield:10, color:'#4f8f3f', leaf:'#3f7f35', form:'vine',  desc:'脆黄瓜，三天一摘。'},
  tomato:     {name:'番茄',   enName:'Tomato',      cat:'vegetable', days:3, yield:11, color:'#d84a3a', leaf:'#4f8f3f', form:'vine',  desc:'酸甜多汁，三天一收。'},
  wintermelon:{name:'冬瓜',   enName:'Winter Melon',cat:'vegetable', days:5, yield:18, color:'#5e8f5a', leaf:'#3f7f35', form:'fruit', desc:'个头大，耐存放，五天一收。'},
  bean:       {name:'豆角',   enName:'Green Bean',  cat:'vegetable', days:4, yield:13, color:'#5f9e4a', leaf:'#4f8f3f', form:'vine',  desc:'爬藤结荚，四天一摘。'},
  rice:       {name:'水稻',   enName:'Rice',        cat:'grain',     days:4, yield:16, color:'#e3ca6a', leaf:'#76a84f', form:'grain', desc:'水田里的主粮，四天一收。'},
  soybean:    {name:'大豆',   enName:'Soybean',     cat:'grain',     days:4, yield:13, color:'#c9b06a', leaf:'#5f9e4a', form:'bush',  desc:'四天一收，能做豆腐。'},
  sweetpotato:{name:'红薯',   enName:'Sweet Potato',cat:'grain',     days:3, yield:11, color:'#b0603a', leaf:'#4f8f3f', form:'root',  desc:'耐存扛饿，三天一收。'},
  peanut:     {name:'花生',   enName:'Peanut',      cat:'grain',     days:4, yield:12, color:'#c9975a', leaf:'#5f9e4a', form:'root',  desc:'四天一收，榨油待客。'},
  sorghum:    {name:'高粱',   enName:'Sorghum',     cat:'grain',     days:5, yield:18, color:'#b85a3a', leaf:'#8fbf6a', form:'grain', desc:'五天一收，酿酒好料。'},
  buckwheat:  {name:'荞麦',   enName:'Buckwheat',   cat:'grain',     days:3, yield:9,  color:'#d8c07a', leaf:'#6fae55', form:'grain', desc:'三天一收，磨面做饼。'},
  strawberry: {name:'草莓',   enName:'Strawberry',  cat:'fruit',     days:3, yield:9,  color:'#d84a5a', leaf:'#4f8f3f', form:'bush',  desc:'三天一摘，红艳酸甜。'},
  watermelon: {name:'西瓜',   enName:'Watermelon',  cat:'fruit',     days:5, yield:20, color:'#3f7f45', leaf:'#5f9e4a', form:'vine',  desc:'夏天解渴，五天一收。'},
  melon:      {name:'甜瓜',   enName:'Melon',       cat:'fruit',     days:4, yield:15, color:'#e0c060', leaf:'#5f9e4a', form:'vine',  desc:'香甜多汁，四天一收。'},
  grape:      {name:'葡萄',   enName:'Grape',       cat:'fruit',     days:5, yield:18, color:'#7b4b8a', leaf:'#4f8f3f', form:'vine',  desc:'一串串挂藤，五天一摘。'},
  blueberry:  {name:'蓝莓',   enName:'Blueberry',   cat:'fruit',     days:4, yield:12, color:'#4a5a9a', leaf:'#4f8f3f', form:'bush',  desc:'小果成簇，四天一摘。'},
  peach:      {name:'桃子',   enName:'Peach',       cat:'fruit',     days:5, yield:17, color:'#e08a6a', leaf:'#5f9e4a', form:'bush',  desc:'五月桃香，五天一收。'},
  pear:       {name:'梨',     enName:'Pear',        cat:'fruit',     days:5, yield:18, color:'#c9d06a', leaf:'#5f9e4a', form:'bush',  desc:'清甜多汁，五天一收。'},
  orange:     {name:'橘子',   enName:'Orange',      cat:'fruit',     days:5, yield:16, color:'#e08a2b', leaf:'#4f8f3f', form:'bush',  desc:'金灿灿一树，五天一收。'},
  mint:       {name:'薄荷',   enName:'Mint',        cat:'herb',      days:2, yield:6,  color:'#7fbf8a', leaf:'#4f8f5f', form:'herb',  desc:'两天一茬，清清凉凉。'},
  honeysuckle:{name:'金银花', enName:'Honeysuckle', cat:'herb',      days:3, yield:8,  color:'#e8d06a', leaf:'#5f9e4a', form:'herb',  desc:'花可入药，三天一摘。'},
  goji:       {name:'枸杞',   enName:'Goji',        cat:'herb',      days:4, yield:11, color:'#d84a3a', leaf:'#5f8f4a', form:'bush',  desc:'红果满枝，四天一收。'},
  mugwort:    {name:'艾草',   enName:'Mugwort',     cat:'herb',      days:2, yield:6,  color:'#7a9a5a', leaf:'#4f7f3f', form:'herb',  desc:'两天一茬，端午采艾。'},
  angelica:   {name:'当归',   enName:'Angelica',    cat:'herb',      days:5, yield:14, color:'#b08a5a', leaf:'#5f9e4a', form:'herb',  desc:'根可入药，五天一收。'},
  astragalus: {name:'黄芪',   enName:'Astragalus',  cat:'herb',      days:5, yield:13, color:'#c9a06a', leaf:'#6fae55', form:'herb',  desc:'补气药材，五天一收。'},
  notoginseng:{name:'三七',   enName:'Notoginseng', cat:'herb',      days:5, yield:15, color:'#8a6a4a', leaf:'#4f8f3f', form:'herb',  desc:'名贵药材，五天一收。'},
  dandelion:  {name:'蒲公英', enName:'Dandelion',   cat:'herb',      days:2, yield:7,  color:'#e8d06a', leaf:'#6fae55', form:'herb',  desc:'两天一茬，清热解毒。'}
};;
const DEFAULT_CROP = 'wheat';
const CLINIC_LEVELS = [
  {name:'卫生院', en:'Clinic', happy:6, pros:8, cost:null,
   desc:'看个头疼脑热，乡亲们不用再跑县城。', enDesc:'A small clinic for everyday ailments.'},
  {name:'社区医院', en:'Community Hospital', happy:11, pros:14, cost:{coins:240, wood:100, stone:70},
   desc:'添了病房和药房，常见病都能在镇上治。', enDesc:'More beds and a pharmacy for common illnesses.'},
  {name:'综合医院', en:'General Hospital', happy:18, pros:22, cost:{coins:480, wood:200, stone:140},
   desc:'三层门诊楼、急诊和救护车，全镇的健康都有了着落。', enDesc:'A modern hospital with emergency care and an ambulance.'}
];;
const CLINIC_MAX_LEVEL = CLINIC_LEVELS.length;
const PROD_MAX_LEVEL = 10;
let Tt = 0;                      /* 原版的动画时钟，场景每帧写入 */
function setArtTime(t){ Tt = t; }

function prodLevel(b){
  const lv = parseInt(b && b.prodLevel, 10) || 1;
  return clamp(lv, 1, PROD_MAX_LEVEL);
}
function clinicLevel(b){
  const lv = parseInt(b && b.clinicLevel, 10) || 1;
  return clamp(lv, 1, CLINIC_MAX_LEVEL);
}

/* ---------- 收成筐（原版 13219–13281） ---------- */
function drawFarmProduce(b, x, y){
  const cropId = b.harvestCrop || b.crop || DEFAULT_CROP;
  const crop = CROPS[cropId] || CROPS[DEFAULT_CROP];
  const bob = Math.round(Math.sin(Tt * 3.4 + b.id) * 1.2);
  const bx = x + 19, by = y + 3 + bob;
  // 木筐
  p(bx, by+4, 13, 8, '#9a6a3a');
  p(bx+1, by+5, 11, 6, '#c9975a');
  p(bx-1, by+3, 15, 2, '#7a4f2b');
  p(bx+1, by+7, 11, 1, '#e2bd7a');
  // 作物实物
  if(cropId === 'wheat'){
    for(let i=0;i<3;i++){
      const gx = bx + 3 + i*3;
      p(gx, by, 1, 5, '#e9c95a');
      p(gx-1, by+1, 3, 2, '#f4e18b');
      p(gx, by+4, 1, 2, '#8fbf6a');
    }
  } else if(cropId === 'corn'){
    p(bx+3, by, 2, 6, '#e8c84a'); p(bx+5, by+1, 2, 5, '#f0d86a');
    p(bx+2, by+1, 1, 5, '#5f9e4a'); p(bx+7, by+2, 1, 4, '#6fae55');
    p(bx+4, by-1, 1, 2, '#8a6a2a');
  } else if(cropId === 'potato'){
    p(bx+3, by+2, 3, 3, '#b27850'); p(bx+6, by+1, 3, 3, '#9a623e');
    p(bx+5, by+4, 3, 2, '#c98a5a'); p(bx+4, by+2, 1, 1, '#f0c08a');
  } else if(cropId === 'pumpkin'){
    p(bx+4, by+1, 5, 5, '#d9822b'); p(bx+5, by, 3, 2, '#eaa24a');
    p(bx+4, by+4, 5, 2, '#b96a20'); p(bx+6, by-2, 1, 2, '#5f7f35');
  } else {
    const form = crop.form || 'fruit';
    if(form === 'leafy'){
      p(bx+2, by+2, 4, 4, crop.leaf); p(bx+4, by+1, 3, 4, '#7fbf5f');
      p(bx+7, by+2, 3, 3, crop.leaf); p(bx+3, by+1, 1, 1, crop.color);
      p(bx+8, by+1, 1, 1, crop.color);
    } else if(form === 'root'){
      p(bx+3, by+1, 3, 4, crop.color); p(bx+6, by+2, 2, 3, '#a86a45');
      p(bx+2, by, 3, 1, crop.leaf); p(bx+6, by, 2, 1, '#6fae55');
      p(bx+4, by+3, 1, 1, '#f0c08a');
    } else if(form === 'grain'){
      for(let i=0;i<3;i++){
        const gx = bx + 3 + i*3;
        p(gx, by, 1, 5, crop.leaf);
        p(gx-1, by+1, 3, 2, crop.color);
        p(gx, by+4, 1, 2, '#8fbf6a');
      }
    } else if(form === 'herb'){
      p(bx+4, by+1, 1, 5, crop.leaf); p(bx+3, by+2, 3, 2, crop.leaf);
      p(bx+5, by, 1, 4, crop.leaf); p(bx+5, by-1, 2, 2, crop.color);
      p(bx+7, by+2, 2, 1, crop.color);
    } else {
      for(let i=0;i<3;i++) p(bx+2+i*3, by+2, 3, 3, i===1?crop.color:(crop.form==='vine'?'#7fbf5f':crop.color));
      p(bx+3, by+1, 1, 1, '#ffe08a'); p(bx+8, by+3, 1, 1, '#ffe08a');
      p(bx+5, by+4, 2, 1, crop.leaf);
    }
  }
  // 可收闪光
  const spark = .55 + .45 * Math.sin(Tt * 5 + b.id);
  ctx.fillStyle = 'rgba(255,235,150,' + spark.toFixed(2) + ')';
  ctx.fillRect(bx + 13, by - 2, 2, 2);
  ctx.fillRect(bx - 2, by + 1, 1, 1);
}

/* ---------- 村民 ---------- */

/* farm：原版 drawBuilding 分支原样抽取 */
function art_farm(b, x, y, w, h){
p(x+3,y+8,30,24,'#7a5230');
      for(let i=0;i<3;i++) p(x+4,y+11+i*7,28,3,'#8f6238');
      const crop = CROPS[b.crop] || CROPS[DEFAULT_CROP];
      const stage = clamp(((b.growth || 0) + 1) / crop.days, .15, 1);
      const ripe = (b.growth || 0) >= crop.days - 1;
      for(let i=0;i<4;i++) for(let j=0;j<3;j++){
        if(hash(b.id+i,j) <= .18) continue;
        const gx = x+5+i*7, gy = y+12+j*7;
        if(crop === CROPS.wheat){
          const stalk = 2 + Math.round(stage*5);
          p(gx+1,gy+6-stalk,1,stalk,'#8fbf6a');
          p(gx,gy+6-stalk,3,2,ripe?'#e9c95a':'#b5cf72');
          p(gx+1,gy+5-stalk,1,1,'#f4e18b');
        } else if(crop === CROPS.corn){
          const stalk = 2 + Math.round(stage*7);
          p(gx+1,gy+7-stalk,1,stalk,'#5f9e4a');
          p(gx,gy+4-stalk,3,1,'#7fbf5f');
          p(gx+3,gy+6-stalk,1,2,'#6fae55');
          if(stage > .45) p(gx+2,gy+5-stalk,2,3,'#e8c84a');
        } else if(crop === CROPS.potato){
          p(gx,gy+4,4,2,'#4f8f3f');
          p(gx+1,gy+3,2,1,'#6fae55');
          if(stage > .7) p(gx+2,gy+2,1,1,'#f3e3a0');
        } else if(crop === CROPS.pumpkin){
          p(gx,gy+5,4,1,'#3f7f35');
          if(stage > .35){
            p(gx+1,gy+3,3,3,'#d9822b');
            p(gx+2,gy+3,1,1,'#f0a24a');
            p(gx+1,gy+6,1,1,'#8a4f1f');
          } else {
            p(gx+1,gy+4,2,2,'#5f9e4a');
          }
        } else {
          const form = crop.form || 'fruit';
          if(form === 'leafy'){
            const h = 2 + Math.round(stage*4);
            p(gx+1,gy+6-h,1,h,crop.leaf);
            p(gx,gy+4-h,3,2,ripe?crop.color:crop.leaf);
            p(gx+2,gy+3-h,2,2,ripe?crop.color:'#7fbf5f');
          } else if(form === 'root'){
            p(gx+1,gy+5,1,2,crop.leaf);
            p(gx,gy+3,3,2,crop.leaf);
            if(stage > .62) p(gx+1,gy+5,3,2,crop.color);
          } else if(form === 'grain'){
            const stalk = 2 + Math.round(stage*6);
            p(gx+1,gy+7-stalk,1,stalk,crop.leaf);
            if(stage > .48){
              p(gx,gy+5-stalk,3,2,crop.color);
              p(gx+1,gy+4-stalk,1,2,crop.color);
            }
          } else if(form === 'herb'){
            const h = 2 + Math.round(stage*4);
            p(gx+1,gy+6-h,1,h,crop.leaf);
            if(stage > .5){
              p(gx,gy+5-h,3,2,crop.color);
              p(gx+2,gy+3-h,1,1,'#fff2b0');
            } else p(gx,gy+5,3,1,crop.leaf);
          } else if(form === 'vine'){
            p(gx,gy+5,4,1,crop.leaf);
            p(gx+1,gy+4,1,2,crop.leaf);
            if(stage > .35){
              p(gx+1,gy+3,3,2,crop.color);
              p(gx+2,gy+2,1,1,ripe?'#ffe08a':crop.color);
            } else p(gx+1,gy+4,2,1,'#7fbf5f');
          } else {
            p(gx+1,gy+2,3,4,crop.leaf);
            p(gx,gy+4,4,2,crop.leaf);
            if(stage > .35) p(gx+1,gy+3,2,2,crop.color);
          }
        }
      }
      if(ripe) p(x+29,y+9,2,2,'#ffe08a');
      p(x+2,y+6,3,6,'#8a5a3a'); p(x+31,y+6,3,6,'#8a5a3a');
      // ---- 产能等级的场地扩建 ----
      const flv = prodLevel(b);
      if(flv >= 2){ p(x+3,y+7,29,1,'#b58a54'); }
      if(flv >= 3){ // 稻草人
        p(x+26,y+14,1,7,'#b98a4a');
        p(x+24,y+16,5,1,'#d8b98a');
        p(x+25,y+10,3,3,'#e8c96a');
        p(x+24,y+9,5,1,'#8a5a3a');
      }
      if(flv >= 4){ // 灌溉水渠
        p(x+2,y+7,2,26,'#5f9ec4'); p(x+2,y+7,1,26,'#8fc4dc');
        p(x+3,y+19,3,3,'#8a6a3a'); p(x+4,y+20,1,1,'#cfe8f4');
      }
      if(flv >= 5){ // 田边小路
        p(x+5,y+29,24,2,'#c7b391'); p(x+5,y+29,24,1,'#ddcaa8');
      }
      if(flv >= 6){ // 小仓棚
        p(x+28,y+20,4,7,'#c9b48a'); p(x+27,y+18,6,2,'#8a5a3a');
        p(x+29,y+25,2,2,'#8a6a3a');
      }
      if(flv >= 7){ // 田间风车
        p(x+30,y+2,1,9,'#b9b2a0');
        p(x+28,y+1,5,1,'#e8e2d0'); p(x+30,y+3,1,4,'#e8e2d0');
      }
      if(flv >= 8){ p(x+3,y+8,30,1,'#e0b24a'); }
      if(flv >= 9){ // 小旗
        p(x+1,y+1,1,6,'#8a6a3a'); p(x+2,y+1,4,3,'#f2c14e');
      }
      if(flv >= 10){ // 满级金光
        p(x+3,y+8,30,1,'#ffe08a'); p(x+1,y+1,2,2,'#fff2b0');
        p(x+10,y+1,1,1,'#ffe08a'); p(x+16,y+2,1,1,'#ffe08a');
      }
      if(b.harvestReady) drawFarmProduce(b, x, y);
    
}

/* lumber：原版 drawBuilding 分支原样抽取 */
function art_lumber(b, x, y, w, h){
const llv = prodLevel(b);
      const lup = llv >= 9 ? 8 : llv >= 7 ? 6 : llv >= 4 ? 3 : 0;
      const wt = y + 9 - lup, wh = 20 + lup;
      if(llv >= 3){ // 左侧柴堆
        p(x+1,y+23,4,6,'#8a5a3a'); p(x+1,y+23,4,1,'#a9764a');
        p(x+2,y+25,1,1,'#d8b98a'); p(x+2,y+27,1,1,'#d8b98a'); p(x+3,y+26,1,1,'#d8b98a');
      }
      // 主屋：等级越高，房子越高、木色越暖
      p(x+4, wt, 22, wh, llv >= 6 ? '#b57c48' : '#a9764a');
      p(x+4, wt, 2, wh, '#c08a55');
      p(x+26, wt, 2, wh, '#94643c');
      p(x+2, wt-3, 26, 5, llv >= 8 ? '#8f5c30' : '#7a5230');
      p(x+2, wt-3, 26, 1, '#a06e42');
      p(x+11, y+19, 7, 10, '#6b4326');
      p(x+11, y+19, 7, 1, '#8a5a3a');
      p(x+14, y+24, 2, 2, '#e8c96a');
      if(llv >= 4){ // 二层窗
        p(x+7, wt+3, 5, 4, '#6f9aab'); p(x+7, wt+3, 5, 1, '#bfe2ee');
        p(x+18, wt+3, 5, 4, '#6f9aab'); p(x+18, wt+3, 5, 1, '#bfe2ee');
      }
      // 原木垛
      p(x+25, y+16, 9, 4, '#8a5a3a');
      p(x+25, y+22, 9, 4, '#7a4f33');
      p(x+28, y+19, 3, 3, '#d8b98a');
      p(x+28, y+25, 3, 3, '#d8b98a');
      if(llv >= 5){ // 锯木棚
        p(x+21, wt-4, 10, 3, '#7a5230');
        p(x+21, wt-4, 10, 1, '#8f6238');
        p(x+22, wt-1, 2, wh - 7, '#6b4326');
        p(x+28, wt-1, 2, wh - 7, '#6b4326');
        p(x+24, wt+1, 3, 3, '#c9d0d2');
      }
      if(llv >= 6){ // 码好的新板
        p(x+22, y+15, 6, 1, '#d8b98a');
        p(x+22, y+17, 5, 1, '#c9a875');
      }
      if(llv >= 7){ // 烟囱冒烟
        p(x+8, wt-7, 3, 5, '#9aa0a5');
        p(x+8, wt-7, 3, 1, '#c2c8cc');
        p(x+7, wt-9, 2, 2, '#dce2e6');
        p(x+10, wt-8, 2, 1, '#eef2f4');
      }
      if(llv >= 8){ p(x+2, wt-3, 26, 1, '#e0b24a'); }
      if(llv >= 9){ // 金旗
        p(x+29, wt-11, 1, 8, '#8a6a3a');
        p(x+24, wt-11, 5, 3, '#f2c14e');
        p(x+24, wt-11, 5, 1, '#ffe08a');
      }
      if(llv >= 10){ // 满级金光
        p(x+2, wt-3, 26, 1, '#ffe08a');
        p(x+31, wt-12, 1, 1, '#fff2b0');
        p(x+15, wt-9, 1, 1, '#ffe08a');
      }
    
}

/* quarry：原版 drawBuilding 分支原样抽取 */
function art_quarry(b, x, y, w, h){
const qlv = prodLevel(b);
      const qup = qlv >= 8 ? 6 : qlv >= 5 ? 4 : qlv >= 3 ? 2 : 0;
      p(x+3, y+11-qup, 30, 21+qup, '#9aa0a0');
      p(x+6, y+14-qup, 24, 15+qup, '#7f8686');
      p(x+9, y+17, 18, 9, '#6f7676');
      p(x+12, y+19, 5, 5, '#b5bcbc');
      p(x+20, y+20, 6, 6, '#b5bcbc');
      p(x+8, y+26, 3, 3, '#c7cece');
      if(qlv >= 2){ p(x+3, y+12-qup, 30, 1, '#c7cece'); }
      if(qlv >= 3){ // 石料堆
        p(x+25, y+23, 6, 7, '#b5bcbc'); p(x+25, y+23, 6, 1, '#dfe6e6');
        p(x+26, y+25, 1, 5, '#9aa2a2'); p(x+29, y+25, 1, 5, '#9aa2a2');
      }
      if(qlv >= 4){ // 出坑台阶
        p(x+5, y+28, 7, 2, '#8f9696'); p(x+5, y+28, 7, 1, '#b5bcbc');
      }
      if(qlv >= 5){ // 起重桅杆
        const mt = y + 2 - qup;
        p(x+30, mt, 2, 20 + qup, '#6b5a3a');
        p(x+18, mt, 12, 2, '#7a6844');
        p(x+19, mt+2, 1, 7, '#4a4a4a');
        p(x+17, mt+9, 4, 3, '#a0a8a8');
      }
      if(qlv >= 6){ // 第二根吊索
        p(x+24, y+4-qup, 1, 6, '#4a4a4a');
        p(x+23, y+10-qup, 3, 2, '#a0a8a8');
      }
      if(qlv >= 7){ // 运输轨与台车
        p(x+2, y+30, 24, 2, '#4a4a4a');
        p(x+3, y+28, 7, 2, '#8a8f92'); p(x+4, y+28, 1, 1, '#2f2f2f'); p(x+8, y+28, 1, 1, '#2f2f2f');
      }
      if(qlv >= 8){ p(x+2, y+10-qup, 30, 1, '#e0b24a'); }
      if(qlv >= 9){ // 金旗
        p(x+26, y+1-qup, 1, 6, '#8a6a3a');
        p(x+21, y+1-qup, 5, 3, '#f2c14e');
        p(x+21, y+1-qup, 5, 1, '#ffe08a');
      }
      if(qlv >= 10){ p(x+2, y+10-qup, 30, 1, '#ffe08a'); p(x+15, y+1-qup, 1, 1, '#ffe08a'); }
    
}

/* coalMine：原版 drawBuilding 分支原样抽取 */
function art_coalMine(b, x, y, w, h){
const clv = prodLevel(b);
      const cup = clv >= 8 ? 7 : clv >= 6 ? 5 : clv >= 3 ? 2 : 0;
      p(x+3, y+10-cup, 30, 23+cup, '#34343a');
      p(x+6, y+13-cup, 24, 18+cup, '#222228');
      p(x+10, y+17, 16, 14, '#0d0d10');
      p(x+13, y+11, 7, 4, '#7a5232');
      p(x+21, y+11, 2, 10, '#6b4326');
      p(x+7, y+27, 7, 5, '#1b1b1e');
      p(x+15, y+29, 8, 4, '#141416');
      p(x+7, y+26, 3, 3, '#4a4a50');
      if(clv >= 2){ p(x+3, y+11-cup, 30, 1, '#4a4a52'); }
      if(clv >= 3){ // 矿车
        p(x+22, y+24, 7, 5, '#6f767b'); p(x+22, y+24, 7, 1, '#8a9296');
        p(x+23, y+26, 5, 2, '#22262a');
        p(x+23, y+29, 2, 2, '#3a3a3a'); p(x+26, y+29, 2, 2, '#3a3a3a');
      }
      if(clv >= 4){ p(x+21, y+31, 10, 1, '#5a5a5a'); }
      if(clv >= 5){ // 井架，等级越高越高
        const hf = y + 3 - cup;
        p(x+5, hf, 2, 9 + cup, '#8a6a3f');
        p(x+11, hf, 2, 9 + cup, '#8a6a3f');
        p(x+5, hf, 8, 2, '#7a5c36');
        p(x+7, hf-2, 4, 3, '#b9c0c3');
        p(x+8, hf-1, 2, 1, '#5a6165');
      }
      if(clv >= 6){ // 斜撑
        p(x+7, y+6-cup, 1, 1, '#8a6a3f'); p(x+10, y+7-cup, 1, 1, '#8a6a3f');
      }
      if(clv >= 7){ // 坑口矿灯
        p(x+1, y+10, 1, 3, '#8a6a3a'); p(x+1, y+9, 2, 2, '#ffe08a');
      }
      if(clv >= 8){ // 煤堆
        p(x+3, y+26, 8, 3, '#1a1a1e'); p(x+4, y+26, 6, 1, '#2e2e34');
      }
      if(clv >= 9){ // 金旗
        p(x+29, y+1-cup, 1, 6, '#8a6a3a');
        p(x+24, y+1-cup, 5, 3, '#f2c14e');
        p(x+24, y+1-cup, 5, 1, '#ffe08a');
      }
      if(clv >= 10){ p(x+2, y+10-cup, 30, 1, '#ffe08a'); p(x+14, y+1-cup, 1, 1, '#ffe08a'); }
    
}

/* park：原版 drawBuilding 分支原样抽取 */
function art_park(b, x, y, w, h){
if(w < 60){
        p(x+3,y+24,30,10,'#6fae55');
        p(x+16,y+18,4,10,'#7a5230');
        p(x+8,y+10,16,9,'#5f9e4a');
        p(x+11,y+6,11,6,'#4f8f3f');
        p(x+6,y+28,12,3,'#a9764a');
        p(x+6,y+31,3,4,'#7a5230'); p(x+15,y+31,3,4,'#7a5230');
        p(x+24,y+26,2,6,'#4f8f3f');
        p(x+22,y+24,5,3,'#f3b3c8');
      }
      const cx = x + w/2, cy = y + h/2;
      ctx.save(); ctx.beginPath(); ctx.rect(x+1,y+1,w-2,h-2); ctx.clip();
      p(x+3,y+3,w-6,h-6,'#5f9e4a');
      p(x+6,y+6,w-12,h-12,'#74b35a');
      p(x+7,cy-4,w-14,8,'#a9764a');
      p(x+cx-4,y+7,8,h-14,'#a9764a');
      p(x+8,cy-3,w-16,6,'#c99462');
      p(x+cx-3,y+8,6,h-16,'#c99462');
      // 中央小水池
      p(cx-9,cy-9,18,18,'#b8a078');
      p(cx-7,cy-7,14,14,'#5fa8d3');
      p(cx-5,cy-5,10,10,'#7cc0e0');
      p(cx-2,cy+1,4,3,'#a8dff2');
      p(cx-11,cy-2,2,4,'#8a7453'); p(cx+9,cy-2,2,4,'#8a7453');
      // 左上大树
      p(x+18,y+22,4,10,'#7a5230');
      p(x+11,y+16,17,7,'#4f8f3f');
      p(x+8,y+11,14,7,'#5f9e4a');
      p(x+14,y+7,12,6,'#3f7a33');
      p(x+12,y+13,6,4,'#8fbf6a');
      p(x+25,y+18,5,5,'#5f9e4a');
      // 右上花坛
      p(x+46,y+11,14,11,'#8a623f');
      p(x+48,y+13,3,3,'#f3b3c8'); p(x+53,y+13,3,3,'#ffe08a'); p(x+57,y+13,2,3,'#e885a0');
      p(x+48,y+18,3,2,'#f4d47a'); p(x+54,y+18,4,2,'#f3b3c8');
      // 左下长椅
      p(x+10,y+50,15,3,'#a9764a');
      p(x+11,y+53,3,4,'#7a5230'); p(x+22,y+53,3,4,'#7a5230');
      p(x+10,y+49,15,1,'#c99462');
      // 右下小花与灌木
      p(x+47,y+50,10,6,'#5f9e4a');
      p(x+48,y+48,8,4,'#4f8f3f');
      p(x+50,y+49,2,2,'#f3b3c8'); p(x+54,y+49,2,2,'#ffe08a');
      p(x+50,y+27,3,5,'#4f8f3f'); p(x+49,y+25,5,3,'#f3b3c8');
      ctx.restore();
    
}

/* market：原版 drawBuilding 分支原样抽取 */
function art_market(b, x, y, w, h){
p(x+2,y+7,w-4,6,'#c0503f');
      for(let i=0;i<9;i++) p(x+3+i*8,y+7,4,6, i%2?'#f5efe0':'#c0503f');
      p(x+4,y+13,26,18,'#a9764a');
      p(x+42,y+13,26,18,'#a9764a');
      p(x+6,y+15,8,5,'#e0a040');
      p(x+16,y+15,8,5,'#7fae4a');
      p(x+44,y+15,8,5,'#c0503f');
      p(x+54,y+15,8,5,'#e0a040');
      p(x+8,y+22,18,3,'#7a5230');
      p(x+46,y+22,18,3,'#7a5230');
    
}

/* bakery：原版 drawBuilding 分支原样抽取 */
function art_bakery(b, x, y, w, h){
p(x+4,y+12,28,21,'#f4e3c2');
      p(x+4,y+31,28,3,'#dcc7a0');
      p(x+2,y+9,32,5,'#8a4b2f');
      for(let i=0;i<5;i++) p(x+3+i*7,y+14,6,5,i%2?'#f5efe0':'#c0503f');
      p(x+14,y+24,8,9,'#8a5a3a');
      p(x+9,y+21,5,4,'#e0b070');
      p(x+24,y+20,5,4,'#e0b070');
    
}

/* warehouse：原版 drawBuilding 分支原样抽取 */
function art_warehouse(b, x, y, w, h){
// 仓库：木石仓房，双开大门，门口堆着货箱
      p(x+4,y+16,w-8,48,'#c39a68');
      p(x+4,y+16,w-8,3,'#dcb47c');
      p(x+4,y+60,w-8,4,'#9a7a50');
      p(x+2,y+10,w-4,7,'#6b4f35');
      p(x+4,y+11,w-8,2,'#8a6647');
      p(x+w/2-12,y+30,24,31,'#7a5230');
      p(x+w/2-12,y+30,24,2,'#955f3a');
      p(x+w/2-12,y+45,24,2,'#5f3d26');
      p(x+w/2-1,y+30,2,31,'#5f3d26');
      p(x+8,y+32,10,9,'#f3c96a');
      p(x+8,y+33,8,7,'#ffe6a8');
      p(x+w-18,y+32,10,9,'#f3c96a');
      p(x+w-18,y+33,8,7,'#ffe6a8');
      p(x+7,y+52,9,8,'#c9a06a'); p(x+7,y+52,9,2,'#e0b878');
      p(x+8,y+54,2,4,'#8a6647'); p(x+13,y+54,2,4,'#8a6647');
      p(x+w-17,y+51,10,9,'#b98a55'); p(x+w-17,y+51,10,2,'#d0a462');
      p(x+w/2-6,y+20,12,7,'#f0d39a');
      p(x+w/2-4,y+22,8,3,'#8a5a34');
      p(x+w/2-1,y+22,2,2,'#c0503f');
      p(x+3,y+60,w-6,4,'#7a6448');
    
}

/* school：原版 drawBuilding 分支原样抽取 */
function art_school(b, x, y, w, h){
p(x+6,y+12,w-12,22,'#dce6ea');
      p(x+3,y+9,w-6,5,'#5f7f9a');
      p(x+10,y+17,9,8,'#9fcfe4');
      p(x+w-19,y+17,9,8,'#9fcfe4');
      p(x+w/2-5,y+23,10,11,'#6d472a');
      p(x+w-10,y+2,2,10,'#7a5230');
      p(x+w-13,y+2,8,5,'#c0503f');
    
}

/* clinic：原版 drawBuilding 分支原样抽取 */
function art_clinic(b, x, y, w, h){
const cl = b ? clinicLevel(b) : 1;
      if(cl === 1){
        p(x+6,y+12,w-12,22,'#f4f4ee');
        p(x+3,y+9,w-6,5,'#9a3f3f');
        p(x+10,y+18,9,8,'#bcd9e8');
        p(x+w-19,y+18,9,8,'#bcd9e8');
        p(x+w/2-6,y+3,12,4,'#c0503f');
        p(x+w/2-2,y-1,4,12,'#c0503f');
      }
      if(cl === 2){
        // 社区医院：蓝灰屋顶、两侧病房翼楼和门前雨棚
        p(x+2,y+31,w-4,3,'#c9c0ac');
        p(x+5,y+13,w-10,18,'#f8f5eb');
        p(x+2,y+17,9,14,'#e8eef0'); p(x+w-11,y+17,9,14,'#e8eef0');
        p(x+3,y+8,w-6,5,'#4f7a8c');
        p(x+9,y+5,w-18,4,'#6f98a8');
        p(x+5,y+28,w-10,3,'#dfe5e4');
        p(x+w/2-4,y+3,8,3,'#c0503f'); p(x+w/2-1,y+0,2,9,'#c0503f');
        for(const wx of [x+8,x+w-17]){ p(wx,y+20,7,6,'#9fd3e6'); p(wx+3,y+20,1,6,'#ffffff'); }
        p(x+2,y+20,4,5,'#9fd3e6'); p(x+w-6,y+20,4,5,'#9fd3e6');
        p(x+w/2-3,y+24,6,8,'#8fcfe0'); p(x+w/2-1,y+25,2,7,'#e8f8ff');
        p(x+w/2-12,y+28,24,3,'#b0503f');
        p(x+2,y+32,5,2,'#7fae55'); p(x+w-7,y+32,5,2,'#7fae55');
      }
      // 综合医院：三层玻璃门诊楼、急诊雨棚、屋顶红十字和救护车
      p(x+1,y+29,w-2,6,'#c9c0ac');
      p(x+1,y+34,w-2,2,'#a89e89');
      p(x+4,y+9,w-8,22,'#f7f5ee');
      p(x+4,y+9,w-8,2,'#ffffff');
      for(let i=0;i<3;i++) p(x+6,y+13+i*6,w-12,4,'#9fd3e6');
      for(let i=0;i<6;i++) p(x+8+i*12,y+13,1,16,'#7fb4c8');
      p(x+5,y+15,w-10,1,'#d6eef6'); p(x+5,y+21,w-10,1,'#d6eef6');
      p(x+2,y+5,w-4,5,'#3f6474');
      p(x+3,y+5,w-6,1,'#e9c46a');
      p(x+10,y+2,w-20,4,'#5b8292');
      p(x+w/2-5,y+0,10,3,'#c0503f'); p(x+w/2-1,y-2,2,7,'#c0503f');
      // 急诊入口雨棚
      p(x+w/2-13,y+25,26,5,'#b0503f');
      p(x+w/2-9,y+30,18,2,'#e6ded0');
      p(x+w/2-4,y+25,8,7,'#8fcfe0'); p(x+w/2-2,y+26,4,6,'#e8f8ff');
      p(x+w/2-13,y+25,26,1,'#f0d08a');
      // 救护车
      p(x+w-17,y+31,13,5,'#ffffff');
      p(x+w-16,y+32,5,3,'#bfe0ec');
      p(x+w-10,y+32,6,1,'#c0503f');
      p(x+w-9,y+33,1,2,'#c0503f'); p(x+w-11,y+34,1,2,'#2f2b25'); p(x+w-6,y+34,1,2,'#2f2b25');
      // 花坛与门前地砖
      p(x+3,y+32,4,2,'#7fae55'); p(x+7,y+32,2,2,'#7fae55');
      p(x+w/2-9,y+32,18,2,'#e6ded0');
    
}

/* 统一入口：按类型分派到原版绘制函数。
   没搬过来的类型暂时返回 false，场景可以据此画占位。 */
function drawBuildingArt(b){
  const x = b.x * T, y = b.y * T, w = b.w * T, h = b.h * T;
  switch (b.type) {
    case 'house':     drawHouseBuilding(b, x, y); return true;
    case 'farm':      art_farm(b, x, y, w, h); return true;
    case 'lumber':    art_lumber(b, x, y, w, h); return true;
    case 'quarry':    art_quarry(b, x, y, w, h); return true;
    case 'coalMine':  art_coalMine(b, x, y, w, h); return true;
    case 'park':      art_park(b, x, y, w, h); return true;
    case 'market':    art_market(b, x, y, w, h); return true;
    case 'bakery':    art_bakery(b, x, y, w, h); return true;
    case 'warehouse': art_warehouse(b, x, y, w, h); return true;
    case 'school':    art_school(b, x, y, w, h); return true;
    case 'clinic':    art_clinic(b, x, y, w, h); return true;
    default: return false;
  }
}

if (typeof window !== 'undefined') {
  window.BuildArt = { CROPS, DEFAULT_CROP, CLINIC_LEVELS, CLINIC_MAX_LEVEL, PROD_MAX_LEVEL,
    prodLevel, clinicLevel, drawFarmProduce, drawBuildingArt, setArtTime };
}
