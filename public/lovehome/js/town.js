/* 场景 Phase 2：小镇 + 沿街村民 + 小地图 + 顶栏接真实状态
   美术仍用原版 p() 像素画法；玩法按原版模块逐批搬。 */
(function () {
  const A = window.TownArt;
  const FullArt = window.FullArt;
  const T = A.T;
  /* 地面贴图超采样倍数：原版 buildTerrainCache 用 2 倍画布再缩一半显示 */
  const GROUND_SS = 2;
  const VILLAGERS = 2;
  /* 版本号沿用原版风格 vX.Y.Z：原版到 v0.7.69，LayaAir 重制版从这里接 v0.8.x */
  const GAME_VERSION = window.GAME_VERSION || 'v0.0.0-dev';

  /* 地图尺寸随存档变（原版存档是 20 列 × 40 行）；没读存档时用默认镇子 */
  let COLS = 36, ROWS = 26, W = COLS * T, H = ROWS * T;
  let map = [];
  let buildings = [];
  let nextId = 1;
  let SAVE = null;

  let seed = 12345;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  /* HTML 转义（原版 escHtml 的等价实现） */
  const HTML_ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  const escHtml = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => HTML_ESC[c]);
  const isRoad = (x, y) => !!(map[y] && map[y][x] && (map[y][x].t === 'road' || map[y][x].t === 'plaza' || map[y][x].t === 'bridge'));
  /* ---- 路边设施（路灯 / 指示牌 / 红绿灯）：立在道路格的外沿，不占草地 ---------- */
  const LAMP_DIRS = [{ dx: 0, dy: -1, angle: -Math.PI / 2, cn: '上' }, { dx: 1, dy: 0, angle: 0, cn: '右' }, { dx: 0, dy: 1, angle: Math.PI / 2, cn: '下' }, { dx: -1, dy: 0, angle: Math.PI, cn: '左' }];
  const EDGE_TYPES = { lamp: 1, trafficLight: 1, signpost: 1 };
  const EDGE_PAD = 44;
  const isEdgeType = (tp) => !!EDGE_TYPES[tp];
  function roadDirsExact(x, y) {
    const out = [];
    for (let i = 0; i < 4; i++) {
      const d = LAMP_DIRS[i];
      const tt = map[y + d.dy] && map[y + d.dy][x + d.dx];
      if (tt && tt.t === 'road') out.push(i);
    }
    return out;
  }
  function roadEdgeSides(x, y) {
    const out = [];
    for (let i = 0; i < 4; i++) {
      const d = LAMP_DIRS[i];
      const tt = map[y + d.dy] && map[y + d.dy][x + d.dx];
      if (!tt || tt.t !== 'road') out.push(i);
    }
    return out;
  }
  /* 桥的走向：照原版 bridgeAxisFromNeighbors / bridgeAxisAt */
  function bridgeAxisFromNeighbors(x, y) {
    let h = 0, v = 0;
    const side = (sx, sy) => {
      const tt = map[sy] && map[sy][sx];
      return !!(tt && tt.t !== 'water');
    };
    if (side(x - 1, y)) h++;
    if (side(x + 1, y)) h++;
    if (side(x, y - 1)) v++;
    if (side(x, y + 1)) v++;
    return h >= v ? 'h' : 'v';
  }
  function bridgeAxisAt(x, y) {
    const tile = map[y] && map[y][x];
    if (tile && tile.bridgeAxis) return tile.bridgeAxis;
    return bridgeAxisFromNeighbors(x, y);
  }
  const lampAtTile = (x, y) => buildings.find(b => b.edge && isEdgeType(b.type) && b.x === x && b.y === y) || null;
  function lampHostOk(x, y) {
    const tt = map[y] && map[y][x];
    if (!tt || tt.t !== 'road' || tt.b) return false;
    if (lampAtTile(x, y)) return false;
    return roadEdgeSides(x, y).length > 0;
  }
  function lampSideForClick(x, y, mx, my) {
    const sides = roadEdgeSides(x, y);
    if (!sides.length) return -1;
    if (mx === undefined) return sides[0];
    let best = sides[0], bd = 1e9;
    for (const s of sides) {
      const d = LAMP_DIRS[s];
      const ex = x * T + T / 2 + d.dx * T / 2, ey = y * T + T / 2 + d.dy * T / 2;
      const dist = Math.hypot(mx - ex, my - ey);
      if (dist < bd) { bd = dist; best = s; }
    }
    return best;
  }
  /* 点道路格 → 取离鼠标最近的那条外侧边；点路边草地 → 迁到相邻道路格，朝草地这一侧 */
  function resolveEdgeSpot(x, y, mx, my) {
    const tt = map[y] && map[y][x];
    if (!tt) return null;
    if (tt.t === 'road') {
      if (!lampHostOk(x, y)) return null;
      const side = lampSideForClick(x, y, mx, my);
      return side < 0 ? null : { x, y, side };
    }
    if (tt.t !== 'grass' || tt.b) return null;
    let best = null, bd = 1e9;
    for (let s = 0; s < 4; s++) {
      const d = LAMP_DIRS[s];
      const rx = x + d.dx, ry = y + d.dy;
      if (!lampHostOk(rx, ry)) continue;
      const side = (s + 2) % 4;
      const sd = LAMP_DIRS[side];
      const ex = rx * T + T / 2 + sd.dx * T / 2, ey = ry * T + T / 2 + sd.dy * T / 2;
      const dist = mx === undefined ? 0 : Math.hypot(mx - ex, my - ey);
      if (dist < bd) { bd = dist; best = { x: rx, y: ry, side }; }
    }
    return best;
  }
  function nearestLamp(mx, my, pad) {
    let best = null, bd = 1e9;
    for (const b of buildings) {
      if (!b.edge || !isEdgeType(b.type)) continue;
      const side = Math.max(0, Math.min(3, b.side === undefined ? 0 : (b.side | 0)));
      const d = LAMP_DIRS[side];
      const ax = b.x * T + T / 2 + d.dx * (T / 2 - 2);
      const ay = b.y * T + T / 2 + d.dy * (T / 2 - 2);
      const top = b.type === 'signpost' ? 33 : (b.type === 'trafficLight' ? 42 : 22);
      const dist = Math.hypot(ax - mx, (ay - top / 2) - my);
      if (dist <= pad && dist < bd) { bd = dist; best = b; }
    }
    return best;
  }
  function pickLampAt(t, pad) {
    if (!t) return null;
    const exact = lampAtTile(t.x, t.y);
    if (exact) return exact;
    const mx = t.mx !== undefined ? t.mx : (t.x + .5) * T;
    const my = t.my !== undefined ? t.my : (t.y + .5) * T;
    return nearestLamp(mx, my, pad !== undefined ? pad : 30);
  }
  /* 老存档里的路灯是"整格占地"的旧版：释放格位、迁到相邻路边 */
  function normalizeLamps() {
    for (const b of buildings) {
      if (b.type !== 'lamp' && b.type !== 'signpost' && b.type !== 'trafficLight') continue;
      b.edge = true;
      for (let dy = 0; dy < (b.h || 1); dy++) for (let dx = 0; dx < (b.w || 1); dx++) {
        const old = map[b.y + dy] && map[b.y + dy][b.x + dx];
        if (old && old.b === b.id) { old.b = null; if (old.t === 'built') old.t = 'grass'; }
      }
      const tile = map[b.y] && map[b.y][b.x];
      if (tile && tile.t === 'grass') {
        let moved = false;
        for (let s = 0; s < 4 && !moved; s++) {
          const nx = b.x + LAMP_DIRS[s].dx, ny = b.y + LAMP_DIRS[s].dy;
          const nt = map[ny] && map[ny][nx];
          if (!nt || nt.t !== 'road') continue;
          const taken = buildings.some(o => o !== b && o.edge && o.x === nx && o.y === ny);
          if (taken) continue;
          b.x = nx; b.y = ny; b.side = (s + 2) % 4; moved = true;
        }
      }
      const edges = roadEdgeSides(b.x, b.y);
      if (!edges.length) b.side = Math.max(0, Math.min(3, b.side === undefined ? 0 : (b.side | 0)));
      else if (edges.indexOf(b.side) < 0) b.side = edges[0];
      b.dir = Math.max(0, Math.min(3, b.dir !== undefined ? (b.dir | 0) : (b.side | 0)));
    }
  }
  function edgeSpriteBox(b) {
    const pad = isEdgeType(b.type) ? EDGE_PAD : 0;
    return { pad, x: b.x * T - pad, y: b.y * T - pad, w: b.w * T + pad * 2, h: b.h * T + pad * 2 };
  }

  /* 村民名录：新镇两位开局，存档读入后覆盖，招募往里加（原版 state.villagers 的子集） */
  let VILS = [];

  /* ================= 状态（原版 state 的最小子集） ================= */
  const state = {
    day: 1, hour: 8,
    season: 0, weather: 0,
    coins: 10000, wood: 45, stone: 20, coal: 10, food: 20,
    pop: 2, bed: 0, happy: 60, pros: 0,
    buildCat: 'all', placing: null,
    /* 建造朝向：大门 0 横放 / 1 竖放；侧门 0 下 / 1 上 / 2 左 / 3 右（照原版 buildRot） */
    buildRot: 0, gateStyle: 'steel',
    /* Phase 7：订单 / 任务 / 集市 / 背包 */
    orders: [], ordersDone: false, marketQty: {}, bagSel: 'food',
    /* 改造：改造券 + 当前地形工具 + 待移动的建筑 */
    tickets: 100, renov: null, moveSel: null, chests: [],
    quest: 0, sideDone: [], started: true, introDone: false, questBarClosed: false, gua: null, guaHist: [],
    /* 小区规划：矩形范围 + 门牌号 + 名称；改造卡 / 门牌号卡 / 改造态 */
    districts: [], planStage: null, estateEdit: null, districtPin: null,
    estateCards: 0, doorCards: 0, renameCards: 0, hoverTile: null,
    stats: { cleared: 0, recruited: 0, orders: 0, harvested: 0, roads: 0 },
    regrow: []
  };

  /* ================= 可建建筑表（照原版 BUILD 逐条搬，数值一致） ================= */
  /* 建筑表直接用原版 BUILD（82 种），尺寸/造价/产出/说明与线上完全一致 */
  const defOf = (t) => FullArt.BUILD[t] || { w: 1, h: 1, name: t, cost: {} };
  const catOf = (t) => FullArt.BUILD_CAT_OF[t] || 'life';
  /* ---- 多语言：NPC 人名按「中文名」稳定映射到当前语言的名字（外观仍由 id 决定） ---- */
  const NPCN = (n) => {
    const s = String(n == null ? '' : n);
    if (!s) return s;
    try { return window.LH_LOCALE ? (window.LH_LOCALE.npc(s) || s) : s; } catch (e) { return s; }
  };
  /* ---- 多语言：建筑名 / 产出 / 说明按标签换语言，切语言时整体重贴 ---- */
  function applyBldLocale() {
    const L = window.LH_LOCALE, B = window.FullArt && window.FullArt.BUILD;
    if (!L || !B) return;
    for (const t of Object.keys(B)) {
      const d = B[t];
      if (!d || typeof d !== 'object') continue;
      if (!d.__zh) d.__zh = { name: d.name, out: d.out, desc: d.desc };
      d.name = L.bld(t, 'name', d.__zh.name);
      d.out = L.bld(t, 'out', d.__zh.out);
      d.desc = L.bld(t, 'desc', d.__zh.desc);
    }
  }
  window.__applyBldLocale = applyBldLocale;
  window.__LOCALE = () => {
    const L = window.LH_LOCALE;
    if (!L) return { ok: false };
    const packs = L.packs();
    return {
      lang: L.getLang(), langs: L.langs(),
      keys: Object.keys(packs).map(k => ({
        code: k, label: L.langLabel(k),
        bld: Object.keys((packs[k] || {}).bld || {}).length,
        lex: Object.keys((packs[k] || {}).lex || {}).length,
        npcFirst: (((packs[k] || {}).npc || {}).first || []).length
      })),
      sample: {
        bldFarmName: L.bld('farm', 'name', (FullArt.BUILD.farm || {}).__zh ? FullArt.BUILD.farm.__zh.name : FullArt.BUILD.farm.name),
        npc: L.npc('周龙志'), npc2: L.npc('阿禾'), unitCoins: L.unit('coins', '金'),
        lexHy: L.lex('高尔夫球场')
      }
    };
  };
  const BUILD_CATS = [
    { id: 'all', name: '全部' }, { id: 'housing', name: '居住' }, { id: 'production', name: '生产' },
    { id: 'commerce', name: '商贸' }, { id: 'fun', name: '娱乐' }, { id: 'defense', name: '防御' }, { id: 'life', name: '民生' }
  ];
  const RES_NAME = { coins: '金', wood: '木', stone: '石', coal: '煤', food: '粮' };
  const RES_COLOR = { coins: '#e9c46a', wood: '#a9764a', stone: '#9aa0a0', coal: '#4a4a4a', food: '#7fae55' };
  const SEASON_NAME = ['春', '夏', '秋', '冬'];
  /* 每个小区一套颜色，光圈和里面的建筑用同一色，方便分辨归属（照原版 DISTRICT_TINTS） */
  const DISTRICT_TINTS = [
    { fill: '#a8de74', rgb: '150,214,106', strokeRgb: '196,240,150' },
    { fill: '#8fc8f0', rgb: '120,180,226', strokeRgb: '176,216,246' },
    { fill: '#c3a6e6', rgb: '176,150,220', strokeRgb: '214,196,244' },
    { fill: '#f2c76a', rgb: '238,190,100', strokeRgb: '250,222,158' },
    { fill: '#8fd8cd', rgb: '120,206,196', strokeRgb: '176,232,224' },
    { fill: '#f0a9b6', rgb: '232,150,168', strokeRgb: '248,196,208' }
  ];
  const DISTRICT_COLORS = DISTRICT_TINTS.map(t => t.fill);
  const WEATHER_NAME = [['晴', '雨'], ['晴', '雨'], ['晴', '风'], ['晴', '雪']];

  /* ================= 默认小镇（没读存档时用；照原版 makeMap / newGame 逐格对齐） ================= */
  const BASE_MW = 20, BASE_MH = 28;
  /* 单格地形规则：河、街巷、木桥 + hash 决定的树/石/野花，和原版 makeTile 完全一致 */
  function makeTile(x, y, withDeco) {
    let t = 'grass';
    if (x >= 18) t = 'water';
    if (y === 7 && x <= 19) t = 'road';
    if (x === 9 && y >= 7) t = 'road';
    if (x === 4 && y <= 7) t = 'road';
    if (y === 7 && x >= 18) t = 'bridge';
    const cell = { t, b: null };
    if (t === 'bridge') cell.bridgeAxis = 'h';
    if (withDeco && cell.t === 'grass') {
      if (!(x >= 9 && x <= 15 && y >= 3 && y <= 7)) {
        const r = hash(x, y);
        if (r < 0.145) cell.t = 'tree';
        else if (r > 0.145 && r < 0.195) cell.t = 'rock';
        else if (r > 0.90 && r < 0.955) cell.t = 'flower';
      }
    }
    return cell;
  }
  function buildDefaultTown() {
    COLS = BASE_MW; ROWS = BASE_MH; W = COLS * T; H = ROWS * T;
    seed = 12345;
    map = [];
    for (let y = 0; y < ROWS; y++) {
      const row = [];
      for (let x = 0; x < COLS; x++) row.push(makeTile(x, y, true));
      map.push(row);
    }
    /* 原版开局就一间老屋：house @ (12,5)，两位村民 */
    buildings = []; nextId = 1;
    const b0 = { id: nextId++, type: 'house', x: 12, y: 5, w: 1, h: 1, houseLevel: 1, workers: [] };
    buildings.push(b0);
    state.bed = 2;
    VILS = [{ id: 1, name: '阿禾', jobType: '', assigned: null }, { id: 2, name: '阿木', jobType: '', assigned: null }];
    state.pop = VILS.length;
    map[5][12].t = 'built';
    map[5][12].b = b0;
    /* 原版 newGame 最后就是 spawnChest(true)：开局草地上躺着一只宝箱 */
    state.chests = [];
    spawnChest(true);
  }

  /* 高层住宅的层数与人口上限（照原版 RES_TOWERS：居民楼 15 层 3n+1、错层楼 20 层 3n、叠加楼 6 层 4n）
     必须定义在读档之前：读档时就要按它算床位 */
  const TOWER_CAP = {
    apartment: { max: 15, cap: n => 3 * n + 1 },
    splitLevel: { max: 20, cap: n => 3 * n },
    stacked: { max: 6, cap: n => 4 * n }
  };
  /* 住人的楼：农舍/别墅线 + 居民楼 / 错层楼 / 叠加楼 */
  function isResidence(b) {
    if (!b) return false;
    const t = typeof b === 'string' ? b : b.type;
    return t === 'house' || !!TOWER_CAP[t];
  }
  function resMaxOf(t) { const d = TOWER_CAP[typeof t === 'string' ? t : (t && t.type)]; return d ? d.max : 6; }
  function resCapOf(b) {
    if (!b) return 0;
    const t = typeof b === 'string' ? b : b.type;
    const lv = Math.max(1, Math.min(resMaxOf(t), parseInt(b.houseLevel, 10) || 1));
    const d = TOWER_CAP[t];
    if (d) return d.cap(lv);
    return [2, 4, 8, 14, 22, 34][Math.min(5, lv - 1)];
  }
  /* ================= 读原版存档 ================= */
  function adoptSave(save) {
    const s = (save && save.state) || save;
    if (!s || !Array.isArray(s.map) || !s.map.length) throw new Error('存档里没有地图数据');
    SAVE = s;
    ROWS = s.map.length;
    COLS = s.map[0].length;
    W = COLS * T; H = ROWS * T;
    map = s.map.map(row => row.map(tile => ({
      t: tile && tile.t ? String(tile.t) : 'grass',
      b: null,
      v: tile && tile.b != null ? tile.b : 0
    })));
    state.day = Number(s.day) || 1;
    state.hour = s.hour != null ? Number(s.hour) : (s.phase === 'night' ? 21 : 8);
    state.season = Number(s.season) || 0;
    state.weather = Number(s.weather) || 0;
    state.coins = Number(s.coins) || 0;
    state.wood = Number(s.wood) || 0;
    state.stone = Number(s.stone) || 0;
    state.coal = Number(s.coal) || 0;
    state.food = Number(s.food) || 0;
    state.happy = Math.round(Number(s.happiness != null ? s.happiness : s.happy) || 60);
    state.pros = Math.round(Number(s.prosperity != null ? s.prosperity : s.pros) || 0);
    VILS = Array.isArray(s.villagers) ? s.villagers : [];
    state.pop = VILS.length;
    buildings = []; nextId = 1;
    let bed = 0;
    for (const raw of (s.buildings || [])) {
      if (!raw || !raw.type) continue;
      const def = FullArt.BUILD[raw.type] || FullArt.BUILD[raw.type] || { w: 1, h: 1 };
      const b = Object.assign({}, raw, {
        id: raw.id != null ? raw.id : nextId++,
        w: raw.w || def.w || 1,
        h: raw.h || def.h || 1,
        workers: raw.workers || []
      });
      /* 收容站名册：存档里带 animals 就照搬（原版每座站存的是物种 key 数组） */
      if (b.type === 'petShelter') b.animals = Array.isArray(raw.animals) ? raw.animals.slice() : [];
      buildings.push(b);
      /* 住宅床位数：农舍按 HOUSE_BED 表，居民楼/错层楼/叠加楼按「层数」算人口上限（照原版 RES_TOWERS） */
      if (isResidence(raw.type)) {
        b.houseLevel = Math.max(1, Math.min(resMaxOf(b.type), parseInt(raw.houseLevel, 10) || 1));
        bed += resCapOf(b);
      }
      /* 照原版 addBuilding：路灯/红绿灯/指示牌不占格，铺在上面的路不算被建筑打断 */
      const edgeB = raw.edge || isEdgeType(raw.type);
      if (!edgeB) {
        for (let dy = 0; dy < b.h; dy++) for (let dx = 0; dx < b.w; dx++) {
          const tile = map[b.y + dy] && map[b.y + dy][b.x + dx];
          if (tile) { tile.t = 'built'; tile.b = b; }
        }
      }
      if (edgeB) { b.edge = true; if (b.side === undefined) b.side = 0; if (b.dir === undefined) b.dir = b.side | 0; }
    }
    try { normalizeLamps(); } catch (e) { }
    /* 收容站名册：空着就照原版新建时的样子先放两只（猫、狗），一进镇就看得见小家伙 */
    try {
      for (const b of buildings) {
        if (b.type !== 'petShelter') continue;
        if (!Array.isArray(b.animals)) b.animals = [];
        if (!b.animals.length) b.animals = ['cat', 'dog'];
      }
      const pS = petsEnsure();
      pS.shelter = Math.min(SHELTER_CAP, Math.max(pS.shelter | 0, shelterTotalAnimals()));
      shelterReconcile();
    } catch (e) { }
    state.bed = bed || state.pop;
    state.townExpand = Math.max(0, parseInt(s.townExpand, 10) || 0);
    state.chests = (Array.isArray(s.chests) ? s.chests : []).filter(c => c && isFinite(c.x) && isFinite(c.y)).map(c => ({ x: c.x | 0, y: c.y | 0, tier: CHEST_TIERS[c.tier] ? c.tier : 'wood' }));
    state.introDone = s.introDone !== false;
    state.gua = (s.gua && s.gua.id) ? { id: s.gua.id, day: s.gua.day | 0, hour: s.gua.hour | 0, mul: +s.gua.mul || 1 } : null;
    state.abilities = (s.abilities && typeof s.abilities === 'object') ? s.abilities : {};
    state.studyDay = (s.studyDay && typeof s.studyDay === 'object') ? s.studyDay : {};
    state.studyLog = Array.isArray(s.studyLog) ? s.studyLog : [];
    state.arms = (s.arms && typeof s.arms === 'object') ? { spear: s.arms.spear | 0 } : { spear: 0 };
    state.raidDay = s.raidDay | 0;
    state.raidLog = Array.isArray(s.raidLog) ? s.raidLog : [];
    state.mail = Array.isArray(s.mail) ? s.mail.filter(m => m && m.id).slice(0, MAIL_MAX) : [];
    state.logiOrders = Array.isArray(s.logiOrders) ? s.logiOrders.filter(o => o && o.id) : [];
    state.aiFabPos = (s.aiFabPos && typeof s.aiFabPos === 'object' && typeof s.aiFabPos.x === 'number') ? s.aiFabPos : null;
    state.pets = (s.pets && typeof s.pets === 'object') ? s.pets : {};
    state.patients = s.patients | 0;
    state.cured = s.cured | 0;
    state.livestock = (s.livestock && typeof s.livestock === 'object') ? { chicken: s.livestock.chicken | 0, cow: s.livestock.cow | 0 } : { chicken: 0, cow: 0 };
    state.stall = Array.isArray(s.stall) ? s.stall.filter(e => e && e.k).map(e => ({ k: e.k, n: e.n | 0, price: e.price | 0 })) : [];
    state.abilities = (s.abilities && typeof s.abilities === 'object') ? s.abilities : {};
    state.studyDay = (s.studyDay && typeof s.studyDay === 'object') ? s.studyDay : {};
    state.studyLog = Array.isArray(s.studyLog) ? s.studyLog : [];
    state.arms = (s.arms && typeof s.arms === 'object') ? { spear: s.arms.spear | 0 } : { spear: 0 };
    state.raidDay = s.raidDay | 0;
    state.raidLog = Array.isArray(s.raidLog) ? s.raidLog : [];
    state.mail = Array.isArray(s.mail) ? s.mail.filter(m => m && m.id).slice(0, MAIL_MAX) : [];
    state.logiOrders = Array.isArray(s.logiOrders) ? s.logiOrders.filter(o => o && o.id) : [];
    state.aiFabPos = (s.aiFabPos && typeof s.aiFabPos === 'object' && typeof s.aiFabPos.x === 'number') ? s.aiFabPos : null;
    state.pets = (s.pets && typeof s.pets === 'object') ? s.pets : {};
    state.patients = s.patients | 0;
    state.cured = s.cured | 0;
    state.livestock = (s.livestock && typeof s.livestock === 'object') ? { chicken: s.livestock.chicken | 0, cow: s.livestock.cow | 0 } : { chicken: 0, cow: 0 };
    state.stall = Array.isArray(s.stall) ? s.stall.filter(e => e && e.k).map(e => ({ k: e.k, n: e.n | 0, price: e.price | 0 })) : [];
    state.tickets = s.tickets != null ? (parseInt(s.tickets, 10) || 0) : 100;
    state.regrow = Array.isArray(s.regrow) ? s.regrow.filter(r => r && r.x != null && r.y != null).slice(0, 2000) : [];
    if (s.farmAdmin) state.farmAdmin = Object.assign({ auto: true, crew: 0, night: 0, perShift: 0 }, s.farmAdmin);
    /* 存档里的居民小区（原版 districts / estates）：恢复边界与门牌，越界夹回、失效归属清空 */
    const savedD = Array.isArray(s.districts) ? s.districts : (Array.isArray(s.estates) ? s.estates : []);
    state.districts = savedD.filter(d => d && d.w && d.h).map((d, i) => {
      const dx = Math.max(0, Math.min(COLS - 2, d.x | 0)), dy = Math.max(0, Math.min(ROWS - 2, d.y | 0));
      return {
        id: d.id != null ? (d.id | 0) : i + 1,
        name: String(d.name || ('小区' + (i + 1))).trim().slice(0, 8) || ('小区' + (i + 1)),
        x: dx, y: dy,
        w: Math.max(2, Math.min(COLS - dx, d.w | 0)),
        h: Math.max(2, Math.min(ROWS - dy, d.h | 0)),
        day: d.day | 0,
        color: DISTRICT_TINTS[i % DISTRICT_TINTS.length].fill
      };
    });
    const dIdSet = {};
    for (const d of state.districts) dIdSet[d.id] = true;
    for (const b of buildings) {
      if (b.district != null && !dIdSet[+b.district]) { b.district = null; b.doorNo = ''; }
      if (b.district != null) { b.district = +b.district; b.doorNo = b.doorNo == null ? '' : String(b.doorNo).trim().slice(0, 8); }
      else b.doorNo = '';
    }
    state.estateCards = Math.max(0, parseInt(s.estateCards, 10) || 0);
    state.doorCards = Math.max(0, parseInt(s.doorCards, 10) || 0);
    state.renameCards = Math.max(0, parseInt(s.renameCards, 10) || 0);
    return s;
  }


  /* ================= 节日档期：按「今天的真实日期」自动选节日氛围 =================
     ?fest=0 关掉节日布置；?fest=<id> 强制某个节日（newyear/spring/lantern/dragon/moon/national/xmas） */
  const FEST_DEFS = {
    newyear: {
      theme: 'cn', item: 'cracker', snow: true, zh: '元旦', en: 'New Year',
      chipZh: '🎊元旦', chipEn: '🎊 New Year',
      thanks: ['新年快乐！', '红包收到啦', '恭喜发财！', '福气到啦！'],
      says: ['新年好！', '恭喜发财！', '发红包咯！', '红包放门口啦'],
      giftZh: ['镇口放着一袋金币', '门口多了一箱年货', '柴房堆满了木柴', '镇上热闹了一天']
    },
    spring: {
      theme: 'cn', item: 'cracker', snow: true, zh: '春节', en: 'Spring Festival',
      chipZh: '🏮春节', chipEn: '🏮 Spring Festival',
      thanks: ['新春快乐！', '红包收到啦', '恭喜发财！', '大吉大利！'],
      says: ['拜年啦！', '恭喜发财！', '发红包咯！', '红包放门口啦'],
      giftZh: ['镇口放着一袋金币', '门口多了一篮年糕', '柴房堆满了木柴', '镇上守岁守了一夜']
    },
    lantern: {
      theme: 'cn', item: 'lantern', snow: false, zh: '元宵节', en: 'Lantern Festival',
      chipZh: '🏮元宵', chipEn: '🏮 Lantern Festival',
      thanks: ['元宵节快乐！', '灯笼真好看', '团团圆圆！', '谢谢财神！'],
      says: ['闹元宵咯！', '看花灯咯！', '红包放门口啦'],
      giftZh: ['镇口挂起一串花灯', '门口多了一碗汤圆', '柴房多了一盏灯', '镇上看灯看到半夜']
    },
    dragon: {
      theme: 'cn', item: 'zongzi', snow: false, zh: '端午节', en: 'Dragon Boat Festival',
      chipZh: '🐉端午', chipEn: '🐉 Dragon Boat',
      thanks: ['端午安康！', '粽子真香！', '谢谢啦！'],
      says: ['端午安康！', '吃粽子咯！', '送粽子啦'],
      giftZh: ['镇口放着一袋金币', '门口多了一篮粽子', '柴房多了一捆艾草', '河上赛了一下午龙舟']
    },
    moon: {
      theme: 'cn', item: 'mooncake', snow: false, zh: '中秋节', en: 'Mid-Autumn Festival',
      chipZh: '🌕中秋', chipEn: '🌕 Mid-Autumn',
      thanks: ['中秋快乐！', '月饼真甜！', '团圆啦！'],
      says: ['中秋快乐！', '吃月饼咯！', '赏月咯'],
      giftZh: ['镇口放着一袋金币', '门口多了一盒月饼', '柴房多了一筐果子', '镇上赏月赏到半夜']
    },
    national: {
      theme: 'cn', item: 'flag', snow: false, zh: '国庆节', en: 'National Day',
      chipZh: '🚩国庆', chipEn: '🚩 National Day',
      thanks: ['国庆快乐！', '红旗真好看', '谢谢啦！'],
      says: ['国庆快乐！', '红旗挂起来咯！', '红包放门口啦'],
      giftZh: ['镇口放着一袋金币', '门口多了一箱物资', '柴房堆满了木柴', '镇上热闹了一整天']
    },
    xmas: {
      theme: 'xmas', item: 'tree', snow: true, zh: '圣诞季', en: 'Christmas',
      chipZh: '🎄圣诞', chipEn: '🎄 Christmas',
      thanks: ['谢谢圣诞老人！', '礼物收到啦', '今年有礼物啦', '圣诞快乐！'],
      says: ['圣诞快乐！', 'HO HO HO!', '送礼咯！', '礼物放门口啦'],
      giftZh: ['镇口放着一袋金币', '门口多了一篮面包', '柴房堆满了木柴', '镇上热闹了一天']
    }
  };
  /* 农历节日的公历日期（2026–2032），其余节日按固定月日区间判断 */
  const LUNAR_DATES = {
    spring: ['2026-02-17', '2027-02-06', '2028-01-26', '2029-02-13', '2030-02-03', '2031-01-23', '2032-02-11'],
    lantern: ['2026-03-03', '2027-02-20', '2028-02-09', '2029-02-27', '2030-02-17', '2031-02-06', '2032-01-29'],
    dragon: ['2026-06-19', '2027-06-09', '2028-05-28', '2029-06-16', '2030-06-05', '2031-06-24', '2032-06-12'],
    moon: ['2026-09-25', '2027-09-15', '2028-10-03', '2029-09-22', '2030-09-12', '2031-10-01', '2032-09-19']
  };
  /* 某个节日的「前后几天」算在档期里 */
  const FEST_WINDOW = { newyear: 4, spring: 3, lantern: 1, dragon: 1, moon: 1, national: 3, xmas: 2 };
  function festOf(dt) {
    const q = new URLSearchParams(location.search);
    const force = q.get('fest');
    if (force === '0' || q.get('xmas') === '0') return { on: false, id: 'none', theme: 'none', item: '', snow: false, zh: '', en: '', chipZh: '', chipEn: '', thanks: [''], says: [], giftZh: [''] };
    const mk = (id) => Object.assign({ on: true, id }, FEST_DEFS[id]);
    if (force && FEST_DEFS[force]) return mk(force);
    const day0 = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate());
    const diff = (s) => Math.round((day0 - new Date(s + 'T00:00:00')) / 86400000);
    for (const id of ['spring', 'lantern', 'dragon', 'moon']) {
      for (const s of (LUNAR_DATES[id] || [])) {
        if (Math.abs(diff(s)) <= (FEST_WINDOW[id] || 1)) return mk(id);
      }
    }
    const m = dt.getMonth() + 1, d = dt.getDate();
    /* 元旦：12/28 – 1/6（跨年） */
    if ((m === 12 && d >= 28) || (m === 1 && d <= 6)) return mk('newyear');
    if (m === 10 && d >= 1 && d <= 7) return mk('national');
    if (m === 12 && d >= 20 && d <= 27) return mk('xmas');
    return { on: false, id: 'none', theme: 'none', item: '', snow: false, zh: '', en: '', chipZh: '', chipEn: '', thanks: [''], says: [], giftZh: [''] };
  }
  const FEST = festOf(new Date());
  window.__FEST = FEST;
  const XMAS = FEST.on;   /* 旧名沿用：= 当前有节日档期布置 */
  const XM = {
    pine1: '#1d6b36', pine2: '#238043', pine3: '#2b9450',
    snow: 'rgba(255,255,255,.92)', snow2: 'rgba(230,242,255,.8)',
    red: '#c8342c', red2: '#e04a3c', gold: '#f3c95a'
  };
  function pxr(c, x, y, w, h, col) { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
  /* 圣诞树：三层塔 + 星星 + 彩球 */
  function drawXmasTreeArt(c, px, py) {
    pxr(c, px + 15, py + 27, 6, 7, '#6b4423');
    for (let i = 0; i < 3; i++) {
      const cy = py + 8 + i * 7, half = 6 + i * 4, rows = 9;
      for (let r = 0; r < rows; r++) {
        const hw = Math.max(1, Math.round(half * (r + 1) / rows));
        pxr(c, px + 18 - hw, cy + r, hw * 2, 1, i === 0 ? XM.pine1 : (i === 1 ? XM.pine2 : XM.pine3));
      }
    }
    /* 积雪 */
    for (let i = 0; i < 3; i++) {
      const cy = py + 8 + i * 7, half = 6 + i * 4;
      pxr(c, px + 18 - Math.round(half * 0.45), cy + 2, Math.round(half * 0.9), 1, XM.snow);
    }
    /* 星星 */
    pxr(c, px + 16, py + 3, 4, 2, XM.gold); pxr(c, px + 17, py + 2, 2, 4, XM.gold);
    /* 彩球 */
    [[13, 15], [22, 17], [16, 22], [21, 24], [18, 12]].forEach((p, i) => pxr(c, px + p[0], py + p[1], 2, 2, i % 2 ? XM.red : XM.gold));
  }
  /* 雪人 */
  function drawSnowmanArt(c, px, py) {
    for (let r = 0; r < 8; r++) pxr(c, px + 15 - r, py + 24 - r, 2 * r + 1, 1, '#fdfdff');
    for (let r = 0; r < 6; r++) pxr(c, px + 16 - r, py + 18 - r, 2 * r + 1, 1, '#ffffff');
    pxr(c, px + 14, py + 20, 2, 2, '#2b2b2b'); pxr(c, px + 18, py + 20, 2, 2, '#2b2b2b');
    pxr(c, px + 16, py + 22, 3, 1, '#e07b2a');
    pxr(c, px + 12, py + 25, 9, 2, XM.red);          /* 围巾 */
    pxr(c, px + 13, py + 8, 7, 3, '#3a3a3a');          /* 帽子 */
    pxr(c, px + 15, py + 6, 4, 2, '#3a3a3a');
  }
  /* 礼物堆 */
  function drawGiftPile(c, px, py) {
    const box = (bx, by, w, h, col, rib) => {
      pxr(c, bx, by, w, h, col);
      pxr(c, bx + w / 2 - 1, by, 2, h, rib);
      pxr(c, bx, by + h / 2 - 1, w, 2, rib);
    };
    box(px + 8, py + 20, 11, 9, '#c8342c', XM.gold);
    box(px + 19, py + 23, 9, 6, '#2f6f8a', '#eef4ff');
    box(px + 12, py + 12, 7, 7, '#3f7f4a', XM.red);
  }
  /* 圣诞袜：一根小木杆上挂两只袜子，袜口白毛边、袜身红、袜跟金色，脚趾朝外 */
  function drawStockingArt(c, px, py) {
    /* 木杆 + 横担 + 顶上的雪 */
    pxr(c, px + 15, py + 8, 2, 19, '#8a5a34');
    pxr(c, px + 15, py + 8, 2, 2, '#6f4728');
    pxr(c, px + 5, py + 8, 22, 2, '#a06a3c');
    pxr(c, px + 6, py + 6, 20, 2, XM.snow);
    const sock = (sx, dirRight) => {
      /* 袜口白毛 */
      pxr(c, sx, py + 10, 7, 3, '#fbfcff');
      pxr(c, sx, py + 12, 7, 1, 'rgba(226,236,255,.85)');
      /* 袜身 */
      pxr(c, sx, py + 13, 7, 6, XM.red);
      pxr(c, sx + 1, py + 13, 2, 5, XM.red2);
      /* 脚踝折向脚趾 */
      const tx = dirRight ? sx + 4 : sx - 3;
      pxr(c, tx, py + 19, 6, 4, XM.red);
      /* 脚跟金补丁 + 脚尖白 */
      pxr(c, sx + (dirRight ? 0 : 4), py + 18, 3, 3, XM.gold);
      pxr(c, tx + (dirRight ? 3 : 0), py + 21, 3, 2, '#fbfcff');
      /* 挂在杆上的小环 */
      pxr(c, sx + 3, py + 9, 1, 2, '#d8d8d8');
    };
    sock(px + 4, false);
    sock(px + 19, true);
    /* 袜子里露出来的小礼物角 */
    pxr(c, px + 20, py + 9, 3, 2, '#3f7f4a');
    pxr(c, px + 5, py + 9, 2, 2, XM.gold);
  }
  /* ---------- 中式节日装饰：灯笼 / 红包堆 / 鞭炮 / 粽子 / 月饼 / 红旗 ---------- */
  const CF = { red: '#c8342c', red2: '#e04a3c', gold: '#f3c95a', gold2: '#ffdf8a', dark: '#7a231d', jade: '#2f7d4f' };
  /* 一盏杆挑红灯笼（挂在路边草地） */
  function drawLanternWin(c, px, py) {
    pxr(c, px + 16, py + 10, 2, 21, '#8a5a34');          /* 灯杆 */
    pxr(c, px + 16, py + 10, 2, 2, '#6f4728');
    const lantern = (lx, top, s) => {
      pxr(c, lx, top, 3, 1, CF.gold);                     /* 提梁 */
      pxr(c, lx - 1, top + 1, 9, 1, CF.gold2);
      for (let r = 0; r < 8; r++) {                       /* 灯身：中间胖两头收 */
        const w = 9 - Math.abs(r - 3.5) * 0.8 | 0;
        pxr(c, lx + 4 - w / 2, top + 2 + r, Math.max(3, w), 1, r % 2 ? CF.red : CF.red2);
      }
      pxr(c, lx - 1, top + 2, 1, 8, CF.gold);             /* 竖骨 */
      pxr(c, lx + 8, top + 2, 1, 8, CF.gold);
      pxr(c, lx + 1, top + 10, 7, 1, CF.gold);
      pxr(c, lx + 4, top + 11, 1, 3, CF.gold2);           /* 流苏 */
      pxr(c, lx + 3, top + 14, 3, 1, CF.gold2);
    };
    lantern(px + 4, py + 12, 1);
    lantern(px + 20, py + 14, 1);
    pxr(c, px + 3, py + 9, 24, 1, 'rgba(60,50,40,.45)'); /* 挑灯的横杆 */
  }
  /* 红包堆：三叠红封，金边金扣 */
  function drawRedPacketPile(c, px, py) {
    const pack = (bx, by, w, h) => {
      pxr(c, bx, by, w, h, CF.red);
      pxr(c, bx, by, w, 1, CF.red2);
      pxr(c, bx, by + h - 1, w, 1, CF.dark);
      pxr(c, bx + Math.floor(w / 2) - 1, by, 2, h, CF.gold);
      pxr(c, bx + Math.floor(w / 2) - 1, by + Math.floor(h / 2) - 1, 2, 2, CF.gold2);
    };
    pack(px + 7, py + 22, 12, 8);
    pack(px + 20, py + 20, 11, 10);
    pack(px + 12, py + 12, 10, 8);
  }
  /* 鞭炮串：一根红绳挂一排小炮，炮头金、炮身红 */
  function drawCrackerString(c, px, py) {
    pxr(c, px + 4, py + 6, 2, 12, '#8a5a34');
    pxr(c, px + 4, py + 6, 24, 1, '#7a231d');
    for (let i = 0; i < 6; i++) {
      const x = px + 8 + i * 4, y = py + 9 + (i % 2) * 2;
      pxr(c, x, y, 3, 6, i % 2 ? CF.red : CF.red2);
      pxr(c, x, y, 3, 1, CF.gold);
      pxr(c, x, y + 6, 3, 1, CF.gold2);
    }
    pxr(c, px + 26, py + 14, 2, 6, CF.gold);             /* 垂下来的引信 */
  }
  /* 粽子：绿三角 + 金线 + 叶尖 */
  function drawZongziArt(c, px, py) {
    for (let r = 0; r < 12; r++) {
      const w = 2 + r * 1.6;
      pxr(c, px + 18 - w / 2, py + 12 + r, w, 1, r % 2 ? CF.jade : '#3b9660');
    }
    pxr(c, px + 16, py + 14, 4, 8, CF.gold);             /* 绑绳 */
    pxr(c, px + 17, py + 11, 2, 3, '#2a6b45');
    pxr(c, px + 9, py + 22, 5, 2, '#3b9660');
    pxr(c, px + 24, py + 20, 4, 2, '#3b9660');
  }
  /* 月饼：金圆饼 + 花纹 + 小红点 */
  function drawMooncakeArt(c, px, py) {
    for (let r = 0; r < 9; r++) {
      const w = 20 - Math.abs(r - 4) * 3;
      pxr(c, px + 18 - w / 2, py + 14 + r, w, 1, r < 2 ? CF.gold2 : '#d9a13c');
    }
    pxr(c, px + 13, py + 17, 10, 4, '#c98a2b');
    pxr(c, px + 15, py + 18, 6, 2, '#e8b95a');
    pxr(c, px + 17, py + 15, 2, 2, CF.red);
  }
  /* 红旗：旗杆 + 红底 + 金星 */
  function drawFlagArt(c, px, py) {
    pxr(c, px + 10, py + 6, 2, 24, '#9a9a9a');
    pxr(c, px + 12, py + 7, 20, 11, CF.red);
    pxr(c, px + 12, py + 17, 20, 1, CF.dark);
    pxr(c, px + 15, py + 10, 2, 2, CF.gold);
    pxr(c, px + 19, py + 9, 1, 1, CF.gold); pxr(c, px + 21, py + 12, 1, 1, CF.gold);
    pxr(c, px + 19, py + 15, 1, 1, CF.gold); pxr(c, px + 17, py + 13, 1, 1, CF.gold);
  }
  /* 按当前节日选一件「节日小物」画在街边 */
  function drawFestItemArt(c, px, py) {
    if (FEST.item === 'cracker') drawCrackerString(c, px, py);
    else if (FEST.item === 'lantern') drawLanternWin(c, px, py);
    else if (FEST.item === 'zongzi') drawZongziArt(c, px, py);
    else if (FEST.item === 'mooncake') drawMooncakeArt(c, px, py);
    else if (FEST.item === 'flag') drawFlagArt(c, px, py);
    else drawGiftPile(c, px, py);
  }
  /* 财神爷：22×32，红袍金冠长须，怀里捧金元宝；四向两帧 */
  function drawCaiShenFrame(c, ox, oy, dir, step) {
    const B = (dx, dy, w, h, col) => pxr(c, ox + dx, oy + dy, w, h, col);
    const sw = step ? 1 : 0;
    const RED = '#c8342c', RED2 = '#e04a3c', GOLD = '#f3c95a', GOLD2 = '#ffe9a8', SKIN = '#f0c49c', BEARD = '#2b2b2b', BOOT = '#3a2a22';
    const robe = () => { B(-5, -13, 11, 10, RED); B(-6, -12, 1, 8, RED2); B(6, -12, 1, 8, RED2); B(-5, -4, 11, 2, GOLD); };
    const ingot = () => { B(-3, -12, 7, 4, GOLD); B(-2, -13, 5, 1, GOLD2); B(-1, -11, 3, 2, '#c98a2b'); };
    const feet = () => { B(-4, -2 + sw, 4, 2, BOOT); B(1, -2 - sw, 4, 2, BOOT); };
    const head = (back) => {
      B(-3, -20, 7, 5, SKIN);
      if (!back) { B(-2, -19, 1, 1, '#2a2a2a'); B(2, -19, 1, 1, '#2a2a2a'); }
      /* 长须 */
      B(-3, -16, 7, 1, BEARD); B(-2, -15, 5, 3, BEARD); B(-1, -12, 3, 2, BEARD);
      /* 金冠 */
      B(-4, -24, 9, 4, '#b8452a'); B(-4, -24, 9, 1, GOLD);
      B(-3, -26, 7, 2, GOLD); B(-1, -27, 3, 1, GOLD2);
      B(-5, -22, 1, 2, GOLD); B(5, -22, 1, 2, GOLD);
      /* 红披肩 */
      if (!back) B(-5, -17, 11, 2, RED2);
    };
    if (dir === 0) {
      feet(); robe(); ingot(); head(false);
    } else if (dir === 1) {
      feet(); robe(); head(true);
      B(-2, -13, 5, 4, GOLD);   /* 背面也露出元宝一角 */
    } else if (dir === 2) {
      feet(); robe();
      B(6, -13, 5, 4, GOLD); B(7, -12, 3, 3, GOLD2);   /* 元宝抱在左侧 */
      head(false);
      B(-6, -18, 2, 6, RED2);
    } else {
      feet(); robe();
      B(-9, -13, 5, 4, GOLD); B(-8, -12, 3, 3, GOLD2);
      head(false);
      B(6, -18, 2, 6, RED2);
    }
  }
  /* 舞狮：26×20，红金狮子头 + 狮身，四向两帧 */
  function drawLionFrame(c, ox, oy, dir, step) {
    const B = (dx, dy, w, h, col) => pxr(c, ox + dx, oy + dy, w, h, col);
    const sw = step ? 1 : 0;
    const RED = '#c8342c', RED2 = '#e04a3c', GOLD = '#f3c95a', GOLD2 = '#ffe9a8', WHT = '#fbfcff';
    const legs = () => { B(-8, -2 + sw, 3, 2, '#8a5a34'); B(5, -2 - sw, 3, 2, '#8a5a34'); };
    const body = () => { B(-9, -8, 19, 7, RED); B(-9, -4, 19, 1, GOLD); B(-6, -7, 12, 1, RED2); };
    if (dir === 0) {
      legs(); body();
      B(-6, -14, 13, 7, RED); B(-6, -14, 13, 1, GOLD);          /* 狮头 */
      B(-5, -12, 3, 2, WHT); B(2, -12, 3, 2, WHT);               /* 眼 */
      B(-3, -9, 6, 2, GOLD2);                                    /* 嘴 */
      B(-7, -16, 2, 3, GOLD); B(3, -17, 2, 3, GOLD);             /* 角 */
      B(-2, -17, 4, 2, RED2);                                     /* 头顶绒球 */
    } else if (dir === 2 || dir === 3) {
      legs(); body();
      const sx = dir === 3 ? 8 : -8;
      B(sx - 5 + 0, -13, 11, 6, RED); B(sx - 5, -13, 11, 1, GOLD);
      B(sx - 2, -11, 2, 2, WHT);
      B(sx - 6, -15, 2, 3, GOLD);
    } else {
      legs(); body();
      B(-8, -13, 15, 6, RED); B(-8, -13, 15, 1, GOLD);
      B(-5, -11, 3, 2, GOLD); B(-2, -8, 5, 2, RED2);
      B(-10, -15, 3, 3, GOLD); B(4, -15, 3, 3, GOLD);
    }
  }
  /* 节日小帽：给村民加一点红色喜气（圣诞用圣诞帽，中式节日用红帽箍 + 金点） */
  function drawFestHat(c) {
    if (!FEST.on) return;
    if (FEST.theme === 'xmas') { drawSantaHat(c); return; }
    const h = headOf(c);
    if (!h) return;
    const cx = h.cx, ty = Math.max(7, h.top);
    const brimW = Math.max(9, Math.min(13, h.w + 4));
    const half = Math.floor(brimW / 2);
    pxr(c, cx - half, ty - 1, brimW, 2, '#c8342c');
    pxr(c, cx - half + 1, ty - 2, brimW - 2, 1, '#e04a3c');
    pxr(c, cx - 1, ty - 2, 2, 2, '#f3c95a');
  }
  /* 圣诞老人：26×34，脚底 oy，四向两帧 */
  function drawSantaFrame(c, ox, oy, dir, step) {
    const B = (dx, dy, w, h, col) => pxr(c, ox + dx, oy + dy, w, h, col);
    const sw = step ? 1 : 0;
    const RED = '#c8342c', RED2 = '#d94436', WHT = '#fbfcff', BLK = '#2a2a2a', SKIN = '#f2c8a2', GOLD = '#f3c95a', SACK = '#8b5f3a';
    const boots = () => { B(-4, -2 + sw, 4, 2, BLK); B(1, -2 - sw, 4, 2, BLK); B(-4, -5, 4, 3, RED); B(1, -5, 4, 3, RED); };
    const belt = () => { B(-5, -9, 11, 2, BLK); B(-1, -9, 3, 2, GOLD); };
    const beardFront = () => {
      B(-5, -21, 11, 2, WHT); B(-4, -19, 9, 2, WHT);
      B(-3, -17, 7, 2, '#eef2fa'); B(-2, -15, 5, 2, '#eef2fa');
      B(-3, -25, 7, 4, SKIN);
      B(-2, -24, 1, 1, BLK); B(2, -24, 1, 1, BLK);
      B(-1, -22, 2, 1, '#e0a184');
      B(-3, -26, 7, 1, '#e8dcc6');
    };
    const hat = (back) => {
      B(-5, -25, 11, 2, WHT);                 /* 帽檐 */
      B(-4, -29, 9, 4, RED);                  /* 帽身 */
      B(-3, -30, 7, 1, RED2);
      B(-6, -31, 4, 4, WHT);                  /* 绒球垂在左前 */
      B(-6, -27, 2, 2, WHT);
      if (!back) B(-4, -27, 8, 1, WHT);
    };
    if (dir === 0) {
      B(7, -18, 6, 8, SACK); B(7, -18, 6, 2, '#a06b46'); B(9, -15, 3, 1, '#6f4826');
      boots();
      B(-5, -14, 11, 9, RED);                 /* 身子 */
      B(-7, -13, 2, 7, RED2); B(6, -13, 2, 7, RED2);   /* 袖子 */
      B(-7, -7, 2, 2, WHT); B(6, -7, 2, 2, WHT);       /* 白袖口 */
      B(-7, -5, 2, 1, BLK); B(6, -5, 2, 1, BLK);       /* 手套 */
      belt();
      B(-5, -6, 11, 1, WHT);                  /* 下摆白边 */
      beardFront();
      hat(false);
    } else if (dir === 1) {
      boots();
      B(-5, -14, 11, 9, RED);
      B(-7, -13, 2, 7, RED2); B(6, -13, 2, 7, RED2);
      B(-7, -5, 2, 1, BLK); B(6, -5, 2, 1, BLK);
      belt();
      B(-5, -6, 11, 1, WHT);
      B(-4, -22, 9, 3, '#d9d3c8');            /* 后脑勺露出的白毛 */
      hat(true);
      B(2, -19, 11, 9, SACK); B(2, -19, 11, 2, '#a06b46'); B(6, -15, 3, 2, '#6f4826');
    } else {
      const f = dir === 3 ? 1 : -1;           /* 朝右为 1 */
      B(-7 * f, -18, 6, 8, SACK); B(-7 * f, -18, 6, 2, '#a06b46'); B(-5 * f, -15, 3, 1, '#6f4826');
      B(-4, -2 + sw, 4, 2, BLK); B(2, -2 - sw, 4, 2, BLK);
      B(-4, -5, 4, 3, RED); B(2, -5, 4, 3, RED);
      B(-4, -14, 9, 9, RED);                  /* 侧身 */
      B(3 * f, -12, 2, 6, RED2);              /* 前臂 */
      B(3 * f, -6, 2, 2, WHT);
      B(5 * f, -5, 2, 1, BLK);
      B(-4, -9, 9, 2, BLK); B(0, -9, 2, 2, GOLD);
      B(-4, -6, 9, 1, WHT);
      B(0 * f, -25, 7, 4, SKIN);              /* 侧脸 */
      B(5 * f, -20, 2, 2, '#e0a184');
      B(2 * f, -24, 1, 1, BLK);
      B(-1 * f, -22, 8, 3, WHT); B(0, -19, 6, 3, WHT); B(1 * f, -16, 4, 2, '#eef2fa');   /* 大胡子 */
      B(-1, -25, 10, 2, WHT);
      B(0, -29, 9, 4, RED);
      B(1, -30, 7, 1, RED2);
      B(-5 * f, -31, 4, 4, WHT);              /* 绒球在身后 */
    }
  }
  /* 驯鹿（红鼻子）：34×30 */
  function drawReindeerFrame(c, ox, oy, dir, step) {
    const B = (dx, dy, w, h, col) => pxr(c, ox + dx, oy + dy, w, h, col);
    const BODY = '#8a5a3b', BODY2 = '#a0704a', DARK = '#5a3a23', HORN = '#dcc79d', RED = '#e0433a';
    const sw = step ? 1 : 0;
    const legs = () => {
      B(-7, -8 + sw, 3, 8, DARK); B(-3, -8 - sw, 3, 8, BODY);
      B(3, -8 + sw, 3, 8, BODY); B(7, -8 - sw, 3, 8, DARK);
      B(-7, -1 + sw, 3, 1, '#3f2716'); B(-3, -1 - sw, 3, 1, '#3f2716');
      B(3, -1 + sw, 3, 1, '#3f2716'); B(7, -1 - sw, 3, 1, '#3f2716');
    };
    if (dir === 2 || dir === 3) {
      const f = dir === 3 ? 1 : -1;
      legs();
      B(-9, -16, 18, 8, BODY); B(-9, -16, 18, 2, BODY2); B(-9, -10, 18, 1, '#6f4728');
      B(-12, -15, 3, 4, '#f4efe3');           /* 尾巴 */
      B(6 * f, -21, 6, 6, BODY);              /* 脖子 */
      B(8 * f, -27, 8, 7, BODY2);             /* 头 */
      B(13 * f, -22, 4, 3, DARK);             /* 口鼻 */
      B(15 * f, -22, 2, 2, RED);              /* 红鼻子 */
      B(10 * f, -24, 1, 1, '#2b2b2b');        /* 眼 */
      B(9 * f, -19, 4, 1, RED);               /* 项圈 */
      B(10 * f, -19, 1, 2, HORN);             /* 铃铛 */
      B(9 * f, -31, 1, 5, HORN); B(11 * f, -30, 1, 4, HORN);
      B(8 * f, -32, 4, 1, HORN); B(11 * f, -31, 4, 1, HORN);
      B(12 * f, -33, 1, 2, HORN);
    } else {
      legs();
      B(-9, -16, 18, 8, BODY); B(-9, -16, 18, 2, BODY2);
      if (dir === 0) {
        B(-3, -22, 6, 7, BODY);               /* 脖子 */
        B(-4, -27, 9, 6, BODY2);              /* 头 */
        B(-3, -24, 2, 2, '#2b2b2b'); B(2, -24, 2, 2, '#2b2b2b');
        B(-2, -23, 4, 2, DARK); B(-1, -23, 2, 2, RED);
        B(-4, -18, 9, 1, RED); B(-1, -18, 2, 2, HORN);
        B(-4, -32, 1, 5, HORN); B(3, -32, 1, 5, HORN);
        B(-6, -33, 3, 1, HORN); B(2, -33, 4, 1, HORN);
        B(-3, -33, 3, 1, HORN);
      } else {
        B(-5, -22, 11, 7, BODY);              /* 背面：脖子+后脑 */
        B(-3, -27, 7, 5, BODY2);
        B(-4, -32, 1, 5, HORN); B(2, -32, 1, 5, HORN);
        B(-6, -33, 3, 1, HORN); B(1, -33, 4, 1, HORN);
        B(-10, -15, 3, 4, '#f4efe3');
      }
    }
  }
  /* 彩灯串：沿广场/路边缘挂一排小灯 */
  function drawLightString(c, px, py, w) {
    pxr(c, px, py + 2, w, 1, 'rgba(60,50,40,.55)');
    const cols = ['#ffd45e', '#ff6b5e', '#7fd1ff', '#b6f07a'];
    for (let x = 0; x < w; x += 6) pxr(c, px + x, py + 3 + (x % 12 ? 0 : 1), 2, 2, cols[(x / 6 | 0) % 4]);
  }
  /* 地面雪景 + 广场装饰（烘进同一张地皮，零额外开销） */
  const XMAS_SPOTS = [];
  const XMAS_RING = [];
  function bakeXmas(c) {
    XMAS_SPOTS.length = 0;
    /* 1) 薄雪覆盖（只有冬季档期：元旦 / 春节 / 圣诞才铺雪，夏秋节日不铺） */
    if (FEST.snow) for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const px = x * T, py = y * T, tile = map[y][x];
        const h = A.hash(x * 3 + 1, y * 5 + 2);
        if (tile.t === 'water' || tile.t === 'river' || tile.t === 'pond' || tile.t === 'lake' || tile.t === 'sea') {
          /* 雪天水面只加一层很淡的冷色罩，不再逐格画白横线（一格一道白杠太难看），
             只在少数格子上留一点点薄霜亮斑 */
          pxr(c, px, py, T, T, 'rgba(214,236,255,.14)');
          if (h > 0.74) pxr(c, px + 7, py + 10, 15, 3, 'rgba(255,255,255,.10)');
          continue;
        }
        if (tile.t === 'tree') {
          pxr(c, px + 9, py + 3, 18, 4, XM.snow);
          pxr(c, px + 12, py + 7, 12, 2, XM.snow2);
          continue;
        }
        if (tile.t === 'grass') {
          pxr(c, px, py, T, T, 'rgba(252,254,255,' + (0.16 + h * 0.10).toFixed(2) + ')');
          if (h > 0.72) pxr(c, px + 5, py + 24, 20, 2, 'rgba(255,255,255,.28)');
        } else if (tile.t === 'built') {
          pxr(c, px, py, T, T, 'rgba(250,253,255,.18)');
        }
      }
    }
    /* 2) 街边装饰：沿道路两侧的空草地摆圣诞树、雪人、礼物，路上挂彩灯
          （不看"广场"格：小镇没有广场格，只认 road/bridge，任何存档都能布置） */
    const roads = [], grass = [];
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      const t = map[y][x].t;
      if (t === 'road' || t === 'bridge') roads.push({ x, y });
      else if (t === 'grass') grass.push({ x, y });
    }
    const isRoadTile = (x, y) => !!(map[y] && map[y][x] && (map[y][x].t === 'road' || map[y][x].t === 'bridge'));
    /* 街边范围放宽到「离路 2 格内的草地」，小镇盖满房子后路边能摆装饰的地方才够多 */
    const nearRoad = (x, y, r) => {
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.abs(dx) + Math.abs(dy) > r) continue;
        if (isRoadTile(x + dx, y + dy)) return true;
      }
      return false;
    };
    const curb = grass.filter(p => nearRoad(p.x, p.y, 1));
    const curb2 = grass.filter(p => !nearRoad(p.x, p.y, 1) && nearRoad(p.x, p.y, 2));
    const pool = curb.concat(curb2);
    /* 装饰点按「格子坐标」定死（不吃数组下标）：
       铺路 / 清树 / 盖房 / 扩地会重烘地面，但同一个格子上的装饰和种类永远不变，
       不会因为重烘而在街上闪来闪去、换位置 */
    const tileHash = (x, y) => {
      const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
      return s - Math.floor(s);
    };
    const usedSpot = new Set();
    if (pool.length) {
      for (const p of pool) {
        if (map[p.y][p.x].t !== 'grass') continue;
        const h = tileHash(p.x, p.y);
        if (h < 0.55) continue;                     /* 约四成半的路边草地摆装饰，密度稳定 */
        const kk = p.x + ',' + p.y;
        if (usedSpot.has(kk)) continue;
        usedSpot.add(kk);
        XMAS_SPOTS.push({ x: p.x * T + T / 2, y: p.y * T + 16 });
        const kind = Math.floor(h * 997) % 4;
        if (FEST.theme === 'xmas') {
          if (kind === 0) drawXmasTreeArt(c, p.x * T, p.y * T);
          else if (kind === 1) drawSnowmanArt(c, p.x * T, p.y * T);
          else if (kind === 2) drawGiftPile(c, p.x * T, p.y * T);
          else drawStockingArt(c, p.x * T, p.y * T);
        } else {
          /* 中式节日：红灯笼为主，穿插红包堆与当季小物（鞭炮 / 粽子 / 月饼 / 红旗） */
          if (kind === 0 || kind === 3) drawLanternWin(c, p.x * T, p.y * T);
          else if (kind === 1) drawRedPacketPile(c, p.x * T, p.y * T);
          else drawFestItemArt(c, p.x * T, p.y * T);
        }
      }
      /* 再单独密一层：圣诞档挂袜子，中式节日挂红灯笼（同样按格子哈希，不会挪位、不会叠在同一个格上） */
      for (const p of pool) {
        if (map[p.y][p.x].t !== 'grass') continue;
        const h = tileHash(p.x, p.y);
        if (h >= 0.55 || h < 0.25) continue;        /* 只补「没摆主装饰」的一段，避免同格重复 */
        const kk = p.x + ',' + p.y;
        if (usedSpot.has(kk)) continue;
        usedSpot.add(kk);
        XMAS_SPOTS.push({ x: p.x * T + T / 2, y: p.y * T + 14 });
        if (FEST.theme === 'xmas') drawStockingArt(c, p.x * T, p.y * T);
        else drawLanternWin(c, p.x * T, p.y * T);
      }
    }
    if (roads.length) {
      /* 彩灯串也按格子哈希挂，重烘后位置不变 */
      for (const p of roads) {
        if (tileHash(p.x + 37, p.y + 11) < 0.5) continue;
        drawLightString(c, p.x * T + 2, p.y * T + 1, T - 4);
      }
    }
    /* 3) 圣诞老人巡游路线：在路网里取最长的一条路（BFS 两次求直径），
          路上来回走，不穿房子、不飞水面 */
    XMAS_RING.length = 0;
    if (roads.length >= 4) {
      const key = (x, y) => x + ',' + y;
      const roadSet = new Set(roads.map(p => key(p.x, p.y)));
      const bfs = (start) => {
        const dist = new Map([[key(start.x, start.y), 0]]);
        const prev = new Map();
        const q = [start];
        let far = start;
        for (let qi = 0; qi < q.length; qi++) {
          const cur = q[qi], d = dist.get(key(cur.x, cur.y));
          if (d > dist.get(key(far.x, far.y))) far = cur;
          for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = cur.x + ox, ny = cur.y + oy, kk = key(nx, ny);
            if (!roadSet.has(kk) || dist.has(kk)) continue;
            dist.set(kk, d + 1); prev.set(kk, key(cur.x, cur.y)); q.push({ x: nx, y: ny });
          }
        }
        return { far, prev };
      };
      const farA = bfs(roads[0]).far;
      const res = bfs(farA);
      let node = key(res.far.x, res.far.y);
      const pts = [];
      while (node) {
        const [x, y] = node.split(',').map(Number);
        pts.push({ x, y });
        node = res.prev.get(node);
      }
      pts.reverse();
      pts.forEach(p => XMAS_RING.push(p));
    }
  }
  /* 夜里点亮：圣诞树 / 雪人 / 礼物堆周围一圈暖光 + 星星点点 */
  function bakeXmasLights() {
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const c = cv.getContext('2d');
    for (const s of XMAS_SPOTS) {
      const g = c.createRadialGradient(s.x, s.y, 2, s.x, s.y, 34);
      g.addColorStop(0, 'rgba(255,226,140,.55)');
      g.addColorStop(0.5, 'rgba(255,200,90,.22)');
      g.addColorStop(1, 'rgba(255,190,80,0)');
      c.fillStyle = g;
      c.beginPath(); c.arc(s.x, s.y, 34, 0, Math.PI * 2); c.fill();
      for (let i = 0; i < 4; i++) {
        const a = i * 1.7, r = 10 + (i % 2) * 8;
        c.fillStyle = i % 2 ? 'rgba(255,255,220,.95)' : 'rgba(255,205,120,.95)';
        c.fillRect(Math.round(s.x + Math.cos(a) * r), Math.round(s.y + Math.sin(a) * r), 2, 2);
      }
    }
    return cv;
  }

  /* ================= 地面烘焙 ================= */
  const nightNow = () => state.hour >= 19 || state.hour < 6;
  /* ============ 宝箱：照原版 CHEST_TIERS / spawnChest / openChest / drawChest ============ */
  const CHEST_KINDS = ['coins', 'wood', 'stone', 'coal', 'food'];
  const CHEST_TIER_KEYS = ['wood', 'bronze', 'silver', 'gold'];
  const CHEST_TIERS = {
    wood: {
      name: '木宝箱', weight: 50,
      ranges: { coins: [20, 35], wood: [4, 8], stone: [3, 6], coal: [4, 7], food: [3, 6] },
      palette: { body: '#8a5a2a', lid: '#a9764a', trim: '#6b4326', shine: '#c78f56', lock: '#e9c46a', spark: '#fff3b0' }
    },
    bronze: {
      name: '铜宝箱', weight: 28,
      ranges: { coins: [45, 70], wood: [8, 13], stone: [6, 10], coal: [8, 12], food: [6, 10] },
      palette: { body: '#96522f', lid: '#c87842', trim: '#66351e', shine: '#e3a064', lock: '#ffd27a', spark: '#ffe4a8' }
    },
    silver: {
      name: '银宝箱', weight: 16,
      ranges: { coins: [90, 140], wood: [14, 22], stone: [12, 18], coal: [12, 18], food: [10, 16] },
      palette: { body: '#7f8a9a', lid: '#c3ccd8', trim: '#515d6c', shine: '#e5edf6', lock: '#f3f7ff', spark: '#ffffff' }
    },
    gold: {
      name: '金宝箱', weight: 6,
      ranges: { coins: [180, 260], wood: [24, 36], stone: [20, 30], coal: [20, 30], food: [18, 28] },
      palette: { body: '#b47c22', lid: '#e9c46a', trim: '#6f4a12', shine: '#ffe28a', lock: '#fff4b8', spark: '#fff8d0' }
    }
  };
  /* 宝箱的动画/面板钩子在文件后半段的作用域里，这里先占位 */
  const CHEST_UI = { fly: null, float: null, hud: null, quest: null, save: null, repaint: null, toast: null };
  const CHEST_KIND_META = {
    coins: { short: '金', label: '金币', color: '#ffe08a', fly: 'coins' },
    wood: { short: '木', label: '木头', color: '#ffd0a0', fly: 'wood' },
    stone: { short: '石', label: '石头', color: '#e0e6e6', fly: 'stone' },
    coal: { short: '煤', label: '煤', color: '#8a8a8a', fly: 'coal' },
    food: { short: '粮', label: '粮食', color: '#b8e88a', fly: 'food' }
  };
  function rollChestTier() {
    let r = Math.random() * 100;
    for (const key of CHEST_TIER_KEYS) {
      r -= CHEST_TIERS[key].weight;
      if (r < 0) return key;
    }
    return 'wood';
  }
  function chestRewardKinds(tier) {
    const others = CHEST_KINDS.filter(k => k !== 'coins');
    if (tier === 'gold') return CHEST_KINDS.slice();
    if (tier === 'wood') return [others[Math.floor(Math.random() * others.length)]];
    const count = tier === 'bronze' ? 1 : 2;
    const picked = ['coins'];
    while (picked.length < count + 1) {
      const k = others[Math.floor(Math.random() * others.length)];
      if (picked.indexOf(k) < 0) picked.push(k);
    }
    return picked;
  }
  function rollChestRewards(tier) {
    const cfg = CHEST_TIERS[tier] || CHEST_TIERS.wood;
    return chestRewardKinds(tier).map(kind => {
      const range = cfg.ranges[kind];
      return { kind, amount: range[0] + Math.floor(Math.random() * (range[1] - range[0] + 1)) };
    });
  }
  function chestAt(x, y) {
    return (state.chests || []).find(c => c.x === x && c.y === y) || null;
  }
  function spawnChest(silent) {
    if (!Array.isArray(state.chests)) state.chests = [];
    if (state.chests.length >= 3) return false;
    for (let i = 0; i < 40; i++) {
      const x = 1 + Math.floor(Math.random() * Math.max(1, Math.min(16, COLS - 4)));
      const y = 1 + Math.floor(Math.random() * Math.max(1, Math.min(12, ROWS - 4)));
      const t = map[y] && map[y][x];
      if (t && t.t === 'grass' && !t.b && !chestAt(x, y)) {
        const tier = rollChestTier();
        state.chests.push({ x: x, y: y, born: state.day, tier: tier });
        if (!silent) { if (window.CHEST_UI && CHEST_UI.toast) CHEST_UI.toast('镇外的草地上出现了一只' + CHEST_TIERS[tier].name + '。'); }
        return true;
      }
    }
    return false;
  }
  function openChest(c) {
    state.chests = (state.chests || []).filter(x => x !== c);
    const tierKey = CHEST_TIERS[c.tier] ? c.tier : 'wood';
    const tier = CHEST_TIERS[tierKey];
    const rewards = rollChestRewards(tierKey);
    const summary = [];
    rewards.forEach((r, i) => {
      state[r.kind] = (state[r.kind] || 0) + r.amount;
      summary.push(CHEST_KIND_META[r.kind].short + ' +' + r.amount);
      setTimeout(() => { if (CHEST_UI.fly) CHEST_UI.fly(CHEST_KIND_META[r.kind].fly, r.amount, c.x, c.y); }, i * 130);
    });
    if (CHEST_UI.float) CHEST_UI.float(c.x * T + 18, c.y * T + 6, tier.name, tier.palette.spark);
    if (CHEST_UI.repaint) CHEST_UI.repaint();
    if (CHEST_UI.hud) CHEST_UI.hud();
    if (CHEST_UI.toast) CHEST_UI.toast('打开' + tier.name + '：' + summary.join('、') + '。');
    if (CHEST_UI.quest) CHEST_UI.quest();
    try { if (CHEST_UI.save) CHEST_UI.save(); } catch (e) {}
  }
  /* 原版 drawChest 逐行照搬（p() 就是 A.p，坐标用格位偏移） */
  function drawChestAt(c) {
    const tier = CHEST_TIERS[c.tier] || CHEST_TIERS.wood;
    const pal = tier.palette;
    const x = c.x * T, y = c.y * T;
    A.p(x + 6, y + 31, 24, 3, 'rgba(0,0,0,.20)');
    A.p(x + 5, y + 18, 26, 13, pal.body);
    A.p(x + 6, y + 19, 24, 2, pal.shine);
    A.p(x + 5, y + 14, 26, 5, pal.lid);
    A.p(x + 5, y + 14, 26, 2, pal.shine);
    A.p(x + 5, y + 18, 26, 2, pal.trim);
    A.p(x + 15, y + 19, 6, 5, pal.lock);
    A.p(x + 17, y + 20, 2, 2, pal.trim);
    A.p(x + 4, y + 17, 28, 1, pal.trim);
    A.p(x + 10, y + 24, 2, 2, pal.lock);
    A.p(x + 22, y + 24, 2, 2, pal.lock);
    const s = A.hash(c.x, c.y);
    if (s > .3) A.p(x + 28, y + 12, 2, 2, pal.spark);
    if (s > .85) {
      A.p(x + 2, y + 11, 1, 1, pal.spark);
      if (tier === CHEST_TIERS.silver || tier === CHEST_TIERS.gold) A.p(x + 31, y + 22, 1, 2, pal.spark);
      if (tier === CHEST_TIERS.gold) A.p(x + 9, y + 10, 1, 1, pal.spark);
    }
  }
  function drawChests(c) {
    if (!Array.isArray(state.chests)) return;
    for (const ch of state.chests) {
      if (!map[ch.y] || !map[ch.y][ch.x]) continue;
      drawChestAt(ch);
    }
  }

  function bakeGround() {
    /* 照原版 buildTerrainCache：地面按 2 倍尺寸烘焙，显示时再缩一半，
       路面 / 车道线 / 路肩的边缘才是原版那种细腻过渡，而不是一格一格的硬色块 */
    const S = GROUND_SS;
    const cv = document.createElement('canvas');
    cv.width = W * S; cv.height = H * S;
    const c = cv.getContext('2d');
    c.setTransform(S, 0, 0, S, 0, 0);
    c.imageSmoothingEnabled = false;
    A.setCtx(c); A.setSeason(state.season);
    const pal = A.PAL[state.season];
    const isW = (tt) => !!(tt && (tt.t === 'water' || tt.t === 'river' || tt.t === 'pond' || tt.t === 'lake' || tt.t === 'sea'));
    const at = (x, y) => (map[y] && map[y][x]) || null;
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const px = x * T, py = y * T, tile = map[y][x];
        A.p(px, py, T, T, pal.grass[Math.floor(A.hash(x, y) * 3)]);
        if (A.hash(x + 7, y + 3) > 0.55) {
          A.p(px + 6, py + 23, 2, 4, 'rgba(60,90,40,.35)');
          A.p(px + 9, py + 21, 2, 6, 'rgba(60,90,40,.3)');
        }
        if (A.hash(x + 2, y + 9) > 0.8) A.p(px + 24, py + 10, 3, 2, 'rgba(255,255,255,.18)');
        if (isW(tile)) {
          /* 水面：整片一个底色（不按格子做深浅，一格一档就会看成一块块田），
             只在朝陆地的那一侧压两三层渐变泡沫当岸线 */
          const wN = isW(at(x, y - 1)), wS = isW(at(x, y + 1));
          const wW = isW(at(x - 1, y)), wE = isW(at(x + 1, y));
          const wCnt = (wN ? 1 : 0) + (wS ? 1 : 0) + (wW ? 1 : 0) + (wE ? 1 : 0);
          /* 一格宽的水道（河沟、引水渠）：两岸各来一条 1px 白线，逐格看就是「每格一道白杠」。
             这种窄水道不画白泡沫，只给一点暗边，水面干净 */
          const narrow = (wCnt <= 1) || (wN && wS && !wE && !wW) || (wE && wW && !wN && !wS);
          A.p(px, py, T, T, pal.water);
          if (narrow) {
            if (!wN) A.p(px, py, T, 1, 'rgba(26,74,108,.14)');
            if (!wS) A.p(px, py + T - 1, T, 1, 'rgba(26,74,108,.14)');
            if (!wW) A.p(px, py, 1, T, 'rgba(26,74,108,.12)');
            if (!wE) A.p(px + T - 1, py, 1, T, 'rgba(26,74,108,.12)');
          } else {
            if (!wN) {
              A.p(px, py, T, 1, 'rgba(255,255,255,.46)');
              A.p(px, py + 1, T, 1, 'rgba(226,246,255,.26)');
              A.p(px, py + 2, T, 1, 'rgba(226,246,255,.13)');
              A.p(px + 4, py + 3, 9, 1, 'rgba(255,255,255,.22)');
              A.p(px + 22, py + 2, 7, 1, 'rgba(255,255,255,.16)');
            }
            if (!wS) {
              A.p(px, py + T - 1, T, 1, 'rgba(255,255,255,.34)');
              A.p(px, py + T - 2, T, 1, 'rgba(226,246,255,.18)');
              A.p(px + 13, py + T - 4, 10, 1, 'rgba(255,255,255,.14)');
            }
            if (!wW) {
              A.p(px, py, 1, T, 'rgba(255,255,255,.34)');
              A.p(px + 1, py, 1, T, 'rgba(226,246,255,.18)');
              A.p(px + 2, py + 8, 1, 9, 'rgba(255,255,255,.14)');
            }
            if (!wE) {
              A.p(px + T - 1, py, 1, T, 'rgba(255,255,255,.32)');
              A.p(px + T - 2, py, 1, T, 'rgba(226,246,255,.16)');
              A.p(px + T - 3, py + 17, 1, 10, 'rgba(255,255,255,.12)');
            }
          }
        } else if (tile.t === 'bridge') {
          /* 照原版 drawTerrainStatic：桥面朝向按 bridgeAxis，竖桥/横桥两套画法 */
          const vertical = (tile.bridgeAxis || bridgeAxisAt(x, y)) === 'v';
          A.p(px, py, T, T, pal.water);
          if (vertical) {
            A.p(px + 2, py, T - 4, T, '#9a6b42');
            for (let i = 0; i < 5; i++) A.p(px + 3, py + 2 + i * 7, 30, 2, '#7a5230');
            A.p(px, py, 3, T, '#6b4326');
            A.p(px + T - 4, py, 3, T, '#6b4326');
            A.p(px + 1, py, 2, 4, '#d2a06a');
            A.p(px + T - 3, py, 2, 4, '#d2a06a');
          } else {
            A.p(px, py + 2, T, 32, '#9a6b42');
            for (let i = 0; i < 5; i++) A.p(px + 2 + i * 7, py + 3, 2, 30, '#7a5230');
            A.p(px, py, T, 3, '#6b4326');
            A.p(px, py + T - 4, T, 3, '#6b4326');
            A.p(px, py + 1, 4, 2, '#d2a06a');
            A.p(px + T - 4, py + 1, 4, 2, '#d2a06a');
          }
        } else if (tile.t === 'road' || tile.t === 'plaza') {
          A.p(px, py, T, T, pal.road);
          /* 石板碎块，避免整条路是一块平色 */
          A.p(px + 5, py + 7, 8, 3, pal.road2);
          A.p(px + 20, py + 13, 9, 3, pal.road2);
          A.p(px + 10, py + 25, 13, 3, pal.road2);
          const dirs = roadDirsExact(x, y);
          const straight = dirs.length <= 2;
          /* 直路（上下或左右贯通）画两条车道线 */
          if (straight && (dirs.indexOf(0) >= 0 || dirs.indexOf(2) >= 0)) {
            A.p(px + 9, py, 3, T, pal.road2);
            A.p(px + T - 12, py, 3, T, pal.road2);
          }
          if (straight && (dirs.indexOf(1) >= 0 || dirs.indexOf(3) >= 0)) {
            A.p(px, py + 9, T, 3, pal.road2);
            A.p(px, py + T - 12, T, 3, pal.road2);
          }
          /* 只有没接上路的边才画路肩，路口保持连通 */
          if (dirs.indexOf(0) < 0) A.p(px, py, T, 2, pal.road2);
          if (dirs.indexOf(1) < 0) A.p(px + T - 2, py, 2, T, pal.road2);
          if (dirs.indexOf(2) < 0) A.p(px, py + T - 2, T, 2, pal.road2);
          if (dirs.indexOf(3) < 0) A.p(px, py, 2, T, pal.road2);
        } else if (tile.t === 'tree') {
          A.drawTree(px, py, tile, 0, pal);
        } else if (tile.t === 'rock') {
          /* 石头 / 野花：照原版 drawTerrainStatic 原样画，地面资源肉眼可见才能采 */
          A.p(px + 8, py + 18, 20, 13, '#8d9494');
          A.p(px + 10, py + 14, 16, 8, '#a6adad');
          A.p(px + 13, py + 12, 10, 5, '#bcc3c3');
          A.p(px + 7, py + 28, 22, 4, 'rgba(0,0,0,.18)');
        } else if (tile.t === 'flower') {
          A.p(px + 14, py + 22, 2, 8, '#4f8f3f');
          const petal = ['#f3b3c8', '#ffe08a', '#c9a0dc'][Math.floor(A.hash(x, y) * 3)];
          A.p(px + 11, py + 18, 8, 4, petal);
          A.p(px + 14, py + 16, 2, 2, petal);
        }
      }
    }
    /* 水面再补一层「不按格子走」的长波纹：按行找连续水面段，段内随机放长横条，
       这样海面有自己的走势，不会出现方格纹 */
    for (let y = 0; y < ROWS; y++) {
      const row = map[y];
      if (!row) continue;
      let x = 0;
      while (x < COLS) {
        if (!row[x] || !isW(row[x])) { x++; continue; }
        let e = x;
        while (e + 1 < COLS && row[e + 1] && isW(row[e + 1])) e++;
        const segW = (e - x + 1) * T;
        if (segW > T + 6) {
          for (let i = 0; i < 2; i++) {
            const hsh = A.hash(x * 3 + i, y * 11 + 2);
            const len = Math.min(segW - 10, 24 + hsh * 52);
            if (len < 12) continue;
            const sx = x * T + 4 + ((segW - 10 - len) * A.hash(y * 13 + i, x * 5 + i));
            const sy = y * T + 7 + A.hash(y + i * 3, x + 4) * (T - 14);
            A.p(sx, sy, len, 1, 'rgba(226,246,255,' + (0.028 + hsh * 0.03).toFixed(3) + ')');
          }
        }
        x = e + 1;
      }
    }
    if (XMAS) bakeXmas(c);
    drawChests(c);
    return cv;
  }

  /* ================= 存档读写（IndexedDB 暂存，选文件后 reload 重建） ================= */
  const IDB = {
    open() {
      return new Promise((res, rej) => {
        const r = indexedDB.open('lovehome-laya', 1);
        r.onupgradeneeded = () => { try { r.result.createObjectStore('kv'); } catch (e) { } };
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
      });
    },
    async set(k, v) {
      const db = await this.open();
      return new Promise((res, rej) => {
        const tx = db.transaction('kv', 'readwrite');
        tx.objectStore('kv').put(v, k);
        tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error);
      });
    },
    async get(k) {
      const db = await this.open();
      return new Promise((res, rej) => {
        const tx = db.transaction('kv', 'readonly');
        const rq = tx.objectStore('kv').get(k);
        rq.onsuccess = () => res(rq.result); rq.onerror = () => rej(rq.error);
      });
    },
    async del(k) {
      try {
        const db = await this.open();
        await new Promise((res) => {
          const tx = db.transaction('kv', 'readwrite');
          tx.objectStore('kv').delete(k);
          tx.oncomplete = () => res(); tx.onerror = () => res();
        });
      } catch (e) { }
    }
  };

  /* 导出用：建筑上还挂着 Laya 精灵/纹理，直接 stringify 会撞循环引用，这里只留普通数据 */
  function safeJSONStringify(obj) {
    const seen = new WeakSet();
    return JSON.stringify(obj, (k, v) => {
      if (typeof v === 'function') return undefined;
      if (v && typeof v === 'object') {
        const cn = v.constructor && v.constructor.name;
        if (cn && cn !== 'Object' && cn !== 'Array') return undefined;
        if (seen.has(v)) return undefined;
        seen.add(v);
      }
      return v;
    });
  }
  window.__safeJSONStringify = safeJSONStringify;

  /* 导出成和原版同格式的 JSON，方便原版读回去对照 */
  function buildSaveJSON() {
    const bIndex = new Map();
    buildings.forEach((b, i) => bIndex.set(b, i));
    const outMap = map.map(row => row.map(tile => {
      const o = {
        t: tile.t === 'built' ? (tile.b && tile.b.type === 'road' ? 'road' : 'grass') : tile.t,
        b: tile.b && bIndex.has(tile.b) ? bIndex.get(tile.b) : null
      };
      if (tile.bridgeAxis) o.bridgeAxis = tile.bridgeAxis;
      return o;
    }));
    return {
      format: 'lovehome-save',
      appVersion: 'laya-port',
      exportedAt: new Date().toISOString(),
      note: 'Laya 移植版导出，可直接被线上原版读取对照',
      state: {
        day: state.day, hour: state.hour, season: state.season, weather: state.weather,
        coins: state.coins, wood: state.wood, stone: state.stone, coal: state.coal, food: state.food,
        happiness: state.happy, prosperity: state.pros, pop: state.pop, bed: state.bed,
        map: outMap,
        buildings: buildings.map(b => {
          const o = {};
          for (const k in b) if (k !== 'sprite') o[k] = b[k];
          return o;
        }),
        villagers: VILS,
        districts: state.districts.map(d => ({ id: d.id, name: d.name, x: d.x, y: d.y, w: d.w, h: d.h, day: d.day | 0 })),
        estateCards: state.estateCards | 0, doorCards: state.doorCards | 0, renameCards: state.renameCards | 0,
        townExpand: state.townExpand | 0,
        tickets: state.tickets | 0,
        livestock: state.livestock || { chicken: 0, cow: 0 },
        abilities: state.abilities || {},
        studyDay: state.studyDay || {},
        studyLog: state.studyLog || [],
        arms: state.arms || { spear: 0 },
        raidDay: state.raidDay | 0,
        raidLog: state.raidLog || [],
        mail: state.mail || [],
        logiOrders: state.logiOrders || [],
        aiFabPos: state.aiFabPos || null,
        pets: state.pets || {},
        patients: state.patients | 0,
        cured: state.cured | 0,
        stall: (state.stall || []).map(e => ({ k: e.k, n: e.n, price: e.price })),
        livestock: state.livestock || { chicken: 0, cow: 0 },
        abilities: state.abilities || {},
        studyDay: state.studyDay || {},
        studyLog: state.studyLog || [],
        arms: state.arms || { spear: 0 },
        raidDay: state.raidDay | 0,
        raidLog: state.raidLog || [],
        mail: state.mail || [],
        logiOrders: state.logiOrders || [],
        aiFabPos: state.aiFabPos || null,
        pets: state.pets || {},
        patients: state.patients | 0,
        cured: state.cured | 0,
        stall: (state.stall || []).map(e => ({ k: e.k, n: e.n, price: e.price })),
        introDone: !!state.introDone,
        gua: state.gua ? { id: state.gua.id, day: state.gua.day, hour: state.gua.hour, mul: state.gua.mul } : null,
        chests: (state.chests || []).map(c => ({ x: c.x, y: c.y, tier: c.tier })),
        regrow: (state.regrow || []).map(r => ({ x: r.x, y: r.y, t: r.t, day: r.day })),
        chatSaid: state.chatSaid || null,
        farmAdmin: state.farmAdmin ? { auto: !!state.farmAdmin.auto, crew: state.farmAdmin.crew | 0, night: state.farmAdmin.night | 0, perShift: state.farmAdmin.perShift | 0 } : undefined
      }
    };
  }

  function downloadJSON(obj, name) {
    const txt = typeof safeJSONStringify === 'function' ? safeJSONStringify(obj) : JSON.stringify(obj);
    const blob = new Blob([txt], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }

  function pickSaveFile(cb) {
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = '.json,application/json';
    inp.onchange = () => {
      const f = inp.files && inp.files[0];
      if (!f) return;
      const fr = new FileReader();
      fr.onload = () => {
        try { cb(JSON.parse(String(fr.result))); }
        catch (e) { alert('存档解析失败：' + e.message); }
      };
      fr.readAsText(f);
    };
    inp.click();
  }

  /* ================= 直接读「线上原版」的记录 =================
     原版和本移植版同源（同一个域名 → 同一个 localStorage 域），所以原版的
     自动存档 lovehome_save_v1、10 个档位 lovehome_saves_v1 都能直接读出来。
     原版 writes 两种格式：纯 JSON，或 'D1:' + base64(deflate-raw(JSON))。 */
  const ORIG_AUTO_KEY = 'lovehome_save_v1';
  const ORIG_META_KEY = 'lovehome_save_meta_v1';
  const ORIG_SLOTS_KEY = 'lovehome_saves_v1';
  async function unpackOrigSave(raw) {
    if (raw == null) return null;
    if (typeof raw !== 'string') return raw;
    if (raw.indexOf('D1:') !== 0) return JSON.parse(raw);
    const bin = atob(raw.slice(3));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    const buf = await new Response(stream).arrayBuffer();
    return JSON.parse(new TextDecoder().decode(buf));
  }
  function origSlots() {
    try {
      const arr = JSON.parse(localStorage.getItem(ORIG_SLOTS_KEY) || '[]');
      return Array.isArray(arr) ? arr.filter(s => s && s.data) : [];
    } catch (e) { return []; }
  }
  function origMeta() {
    try { return JSON.parse(localStorage.getItem(ORIG_META_KEY) || 'null') || {}; } catch (e) { return {}; }
  }
  const esc = (s) => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const fmtWhen = (ms) => {
    if (!ms) return '';
    const d = new Date(ms);
    const p = n => String(n).padStart(2, '0');
    return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  };

  /* ================= 村民贴图：原版 drawVillager 逐帧烘焙 ================= */
  const VW = 26, VH = 34;
  const V_OX = 13, V_OY = 30;
  const VNAMES = ['宋', '李', '王', '张', '刘', '陈', '杨', '赵', '周', '吴', '徐', '孙'];
  const lookKey = (l) => [l.skin, l.hair, l.hairStyle, l.shirt, l.pants, l.hat, l.face, l.outfit, l.body, l.accent].join('|');

  function lookList() {
    const V = window.VillagerArt;
    if (SAVE && Array.isArray(SAVE.villagers) && SAVE.villagers.length) {
      const seen = {};
      const out = [];
      for (const v of SAVE.villagers) {
        const lk = (v.look && v.look.skin) ? v.look : V.makeLook(v.id || (out.length + 1), v.name || VNAMES[out.length % 12]);
        const k = lookKey(lk);
        if (seen[k]) continue;
        seen[k] = 1;
        out.push(lk);
        if (out.length >= 60) break;
      }
      if (out.length) return out;
    }
    const out2 = [];
    for (let i = 0; i < 12; i++) out2.push(V.makeLook(i + 1, VNAMES[i]));
    return out2;
  }

  function bakeVillagerSet() {
    const V = window.VillagerArt;
    const out = [];
    for (const look of lookList()) {
      for (let dir = 0; dir < 4; dir++) {
        for (let step = 0; step < 4; step++) {
          const cv = document.createElement('canvas');
          cv.width = VW; cv.height = VH;
          const c = cv.getContext('2d');
          c.imageSmoothingEnabled = false;
          try { V.drawVillagerFrame(c, V_OX, V_OY, look, dir, step, true); }
          catch (e) { console.error('bake villager', e); }
          if (XMAS) drawFestHat(c);
          out.push(cv);
        }
      }
    }
    return out;
  }
  /* 按实际绘制结果找头顶：先取最上方的不透明行，再取该行附近几行的水平中心 */
  function headOf(c) {
    let data;
    try { data = c.getImageData(0, 0, VW, VH).data; } catch (e) { return null; }
    let top = -1;
    for (let y = 0; y < VH && top < 0; y++) {
      for (let x = 0; x < VW; x++) {
        if (data[(y * VW + x) * 4 + 3] > 24) { top = y; break; }
      }
    }
    if (top < 0) return null;
    let minX = VW, maxX = -1;
    for (let y = top; y < Math.min(VH, top + 4); y++) {
      for (let x = 0; x < VW; x++) {
        if (data[(y * VW + x) * 4 + 3] > 24) { if (x < minX) minX = x; if (x > maxX) maxX = x; }
      }
    }
    if (maxX < 0) return null;
    return { top, cx: Math.round((minX + maxX) / 2), w: maxX - minX + 1 };
  }
  function drawSantaHat(c) {
    const h = headOf(c);
    if (!h) return;
    const cx = h.cx, ty = Math.max(7, h.top);
    const brimW = Math.max(10, Math.min(13, h.w + 5));
    const half = Math.floor(brimW / 2);
    pxr(c, cx - half, ty - 1, brimW, 2, '#fdfdfd');                    /* 帽檐压在头顶，盖住发顶一行 */
    pxr(c, cx - half + 1, ty - 3, brimW - 2, 2, '#c8342c');
    pxr(c, cx - 3, ty - 5, Math.max(4, brimW - 6), 2, '#d6412f');
    pxr(c, cx - 1, ty - 6, 2, 1, '#e04a3c');
    pxr(c, cx + half - 3, ty - 6, 2, 2, '#ffffff');                    /* 绒球 */
  }
  const FRAMES_PER_LOOK = 16;
  window.__BAKEVIL = bakeVillagerSet;

  /* ================= 启动 ================= */
  function boot() {
    const appEl = document.getElementById('app');
    const appHTML = appEl ? appEl.outerHTML : '';
    const host = document.getElementById('layaHost');
    const rect = (host || document.body).getBoundingClientRect();
    const vw = Math.max(320, Math.round(rect.width) || 960);
    const vh = Math.max(240, Math.round(rect.height) || 560);

    const start = () => {
      if (!document.getElementById('app') && appHTML) document.body.insertAdjacentHTML('beforeend', appHTML);
      const h2 = document.getElementById('layaHost');
      if (!h2) return;
      let canvas = document.getElementById('layaCanvas') || document.querySelector('canvas');
      if (!canvas) return;
      canvas.id = 'layaCanvas';
      h2.appendChild(canvas);
      canvas.style.position = 'absolute';
      canvas.style.left = '0'; canvas.style.top = '0';
      canvas.style.width = '100%'; canvas.style.height = '100%';
      const r2 = h2.getBoundingClientRect();
      const w2 = Math.max(320, Math.round(r2.width)), h3 = Math.max(240, Math.round(r2.height));
      try { Laya.stage.size(w2, h3); } catch (e) { }
      buildWorld(canvas, w2, h3).catch(e => console.error(e));
    };
    const preload = async () => {
      const fresh = new URLSearchParams(location.search).get('fresh') === '1';
      if (!fresh) try {
        const pending = await IDB.get('pending');
        if (pending) { adoptSave(pending); await IDB.del('pending'); }
        else {
          const kept = await IDB.get('active');
          if (kept) adoptSave(kept);
        }
      } catch (e) { console.warn('读取存档失败，改用默认小镇', (e && e.stack) || e); }
      if (!SAVE) buildDefaultTown();
    };
    preload().then(() => {
      if (window.__LOAD) window.__LOAD.step(22);
      if (typeof Laya.init === 'function') {
        let r;
        try { r = Laya.init(vw, vh); } catch (e) { console.error(e); }
        if (r && typeof r.then === 'function') r.then(start).catch(() => start());
        else setTimeout(start, 0);
      } else start();
    });
  }

  async function buildWorld(canvas, vw, vh) {
    Laya.stage.scaleMode = 'noscale';
    Laya.stage.bgColor = '#2a3320';
    const fpsEl = document.getElementById('debugFps');

    const texCache = {};
    const groundCV = bakeGround();
    window.__GROUND = groundCV;
    const vCVs = bakeVillagerSet();
    if (window.__LOAD) window.__LOAD.step(38);

    const urls = [groundCV].concat(vCVs).map(cv => cv.toDataURL('image/png'));
    await Laya.loader.load(urls);
    if (window.__LOAD) window.__LOAD.step(66);
    const tex = urls.map(u => {
      const t = new Laya.Texture(Laya.loader.getRes(u));
      try { if (Laya.FilterMode) t.filterMode = Laya.FilterMode.Bilinear; } catch (e) { }
      return t;
    });

    const world = new Laya.Sprite();
    Laya.stage.addChild(world);
    const g = new Laya.Sprite();
    g.texture = tex[0];
    g.width = W; g.height = H;
    g.zOrder = -10000;
    world.addChild(g);
    const groundSprite = g;
    /* 水面动效层：贴在地面之上、建筑之下。横向波纹缓缓推移 + 明暗起伏，
       静态贴图再细也是一块块方格，动起来才像海 */
    const waterLayer = new Laya.Sprite();
    waterLayer.zOrder = -9500;
    world.addChild(waterLayer);
    /* 水格判断 + 水面「行段」：波纹按一整段水面画连续起伏的线，
       不按单格画横杠，否则每格一条白杠很难看 */
    const isWaterTile = (tl) => {
      const t = tl && tl.t;
      return t === 'water' || t === 'river' || t === 'pond' || t === 'lake' || t === 'sea';
    };
    let waterRuns = [];
    const collectWaterTiles = () => {
      waterRuns = [];
      for (let y = 0; y < ROWS; y++) {
        const row = map[y];
        if (!row) continue;
        let x = 0;
        while (x < COLS) {
          if (!isWaterTile(row[x])) { x++; continue; }
          let e = x;
          while (e + 1 < COLS && isWaterTile(row[e + 1])) e++;
          /* 只有一格宽的这段（窄河沟）不放波纹：不然每格水面里横着一道白线 */
          if (e > x) {
            waterRuns.push({
              x0: x, x1: e, y,
              ph: A.hash(x * 3 + 1, y * 5 + 2) * 6.28,
              sp: 0.35 + A.hash(x + 7, y * 2 + 3) * 0.5,
              lines: A.hash(x * 7 + 5, y * 3 + 1) > 0.45 ? 2 : 1
            });
          }
          x = e + 1;
        }
      }
    };
    collectWaterTiles();
    /* 圣诞夜灯：贴在地面之上、夜色之下会发灰，所以压在夜色层上方 */
    let xmasLight = null;
    if (XMAS && XMAS_SPOTS.length) {
      const lcv = bakeXmasLights();
      xmasLight = new Laya.Sprite();
      xmasLight.zOrder = 8760;   /* 彩灯要在夜景蒙版之上才亮得起来 */
      xmasLight.visible = nightNow();
      world.addChild(xmasLight);
      texOf0(lcv.toDataURL('image/png')).then(t => {
        xmasLight.texture = t; xmasLight.width = W; xmasLight.height = H;
      });
    }
    /* 铺路 / 清树后重烘地面 */
    async function repaintGround() {
      const cv = bakeGround();
      window.__GROUND = cv;
      const t = await texOf0(cv.toDataURL('image/png'));
      groundSprite.texture = t;
      collectWaterTiles();
    }

    /* ================= 市政规划楼：升级 = 向南扩地（照原版 PLANNING_*） ================= */
    const TOWN_ROWS_PER_LEVEL = 3, PLANNING_MAX_LEVEL = 10;
    const PLANNING_UPGRADES = (() => {
      const o = { 2: { cost: { coins: 1800, wood: 320, stone: 240 } }, 3: { cost: { coins: 5200, wood: 700, stone: 560 } } };
      let c = 5200, w = 700, st = 560;
      for (let L = 4; L <= PLANNING_MAX_LEVEL; L++) {
        c = Math.round(c * 1.9 / 100) * 100;
        w = Math.round(w * 1.9 / 10) * 10;
        st = Math.round(st * 1.9 / 10) * 10;
        o[L] = { cost: { coins: c, wood: w, stone: st } };
      }
      return o;
    })();
    const planningLevel = (b) => Math.max(1, Math.min(PLANNING_MAX_LEVEL, parseInt(b && b.level, 10) || 1));
    function layoutRadar() {
      const radar = document.getElementById('radar');
      if (!radar) return null;
      /* 和原版一样固定 120×168 的内部像素，显示尺寸交给 CSS（66×92） */
      radar.width = 120; radar.height = 168;
      radar.style.width = ''; radar.style.height = '';
      return { w: 120, h: 168, x: 0, y: 0 };
    }
    /* 小镇向南长 n 行新地：新地是草地 + 稀疏小树，地图高度 / 地面贴图 / 雷达一起更新 */
    async function growTownSouth(n) {
      const add = Math.max(0, Math.round(n));
      if (!add) return 0;
      for (let i = 0; i < add; i++) {
        const y = map.length, row = [];
        for (let x = 0; x < COLS; x++) {
          const edge = x < 2 || x > COLS - 3;
          row.push({ t: !edge && rnd() < 0.18 ? 'tree' : 'grass' });
        }
        map.push(row);
      }
      ROWS = map.length; H = ROWS * T;
      groundSprite.height = H;
      await repaintGround();
      radarBox = layoutRadar();
      drawRadar();
      applyCam();
      return add;
    }
    function expandTown(b) {
      if (!b || b.type !== 'townPlanning') return;
      const lv = planningLevel(b);
      if (lv >= PLANNING_MAX_LEVEL) { toast('市政规划楼已经满级，小镇到边界了'); return; }
      const next = PLANNING_UPGRADES[lv + 1];
      if (!next) return;
      if (!canAfford(next.cost)) { toast('资源不够，扩不了地'); return; }
      payCost(next.cost);
      b.level = lv + 1;
      state.townExpand = (state.townExpand | 0) + 1;
      growTownSouth(TOWN_ROWS_PER_LEVEL).then(() => {
        syncHUD(); renderModify();
        toast('小镇扩建 · ' + COLS + '×' + ROWS + ' 格');
      });
    }

    /* ================= 建造系统（Phase 3） ================= */
    /* 小区边界层：压在建筑底下 */
    const districtLayer = new Laya.Sprite();
    districtLayer.zOrder = -9000;
    world.addChild(districtLayer);
    const buildLayer = new Laya.Sprite();
    buildLayer.zOrder = 0;
    world.addChild(buildLayer);
    /* 小区标记层（建筑框、门牌标签、框选预览、定位波纹）压在建筑之上 */
    const markLayer = new Laya.Sprite();
    markLayer.zOrder = 8000;
    world.addChild(markLayer);
    /* 小区名牌层：单独画在建筑之上，避免被屋檐压住 */
    const labelLayer = new Laya.Sprite();
    labelLayer.zOrder = 8500;
    world.addChild(labelLayer);
    /* 顶栏版本号 */
    {
      const vt = document.getElementById('versionTag');
      if (vt) { vt.textContent = GAME_VERSION; vt.title = '游戏版本 ' + GAME_VERSION; }
      console.log('我爱家乡 · LayaAir 重制版 ' + GAME_VERSION);
    }

    /* 节日的雪：只有冬季档期（元旦 / 春节 / 圣诞）才飘雪，夏秋节日不飘
       用一个 sprite 的 graphics 批量画，比几百个 sprite 省 draw call */
    const flakes = [];
    let snowG = null;
    if (XMAS && FEST.snow) {
      const snowN = Math.max(520, Math.min(1200, Math.round(W * H / 850)));
      snowG = new Laya.Sprite();
      snowG.zOrder = 8800;   /* 夜晚蒙版之上、气泡之下：雪落在镇子里，夜里也看得见 */
      world.addChild(snowG);
      for (let i = 0; i < snowN; i++) {
        const depth = rnd();                 /* 0 远 / 1 近：近的稍大稍快，但别大得挡视线 */
        const a = (0.42 + depth * 0.38).toFixed(2);
        flakes.push({
          x: rnd() * W, y: rnd() * H,
          vy: 22 + depth * 74, sway: rnd() * 6.28, amp: 4 + depth * 16,
          r: +(0.6 + depth * 1.2).toFixed(2), c: 'rgba(255,255,255,' + a + ')'
        });
      }
    }

    /* 圣诞老人 + 巡鹿：沿路网最长那条路来回巡游（?santa=0 关掉） */
    const SANTA_ON = XMAS && new URLSearchParams(location.search).get('santa') !== '0' && XMAS_RING.length >= 4;
    const santaActors = [];
    let santaTex = [], deerTex = [], santaBubbles = [], santaBubbleIdx = 0;
    /* 气泡文字烘成贴图（Laya.Text 在这套渲染管线里会让整屏变黑，不用它） */
    async function bakeBubble(txt) {
      const text = String(txt == null ? '' : txt);
      const FS = 12, LH = 16, MAXC = 12;
      const lines = [];
      for (let i = 0; i < text.length; i += MAXC) lines.push(text.slice(i, i + MAXC));
      if (!lines.length) lines.push('');
      const probe = document.createElement('canvas').getContext('2d');
      probe.font = 'bold ' + FS + 'px "Microsoft YaHei", sans-serif';
      let w = 40;
      for (const l of lines) w = Math.max(w, Math.ceil(probe.measureText(l).width) + 16);
      w = Math.min(190, w);
      const h = lines.length * LH + 4;
      const cv = document.createElement('canvas');
      cv.width = w; cv.height = h;
      const c0 = cv.getContext('2d');
      c0.font = 'bold ' + FS + 'px "Microsoft YaHei", sans-serif';
      c0.textAlign = 'center'; c0.textBaseline = 'middle';
      c0.lineWidth = 3; c0.strokeStyle = '#8c2f23';
      c0.fillStyle = '#fff6d8';
      for (let i = 0; i < lines.length; i++) {
        const y = 2 + LH * i + LH / 2;
        c0.strokeText(lines[i], w / 2, y);
        c0.fillText(lines[i], w / 2, y);
      }
      return { tex: await texOf0(cv.toDataURL('image/png')), w: w, h: h, txt: text };
    }
    let santaPath = null, santaMsg = null, santaMsgT = 0, santaT = 0, santaMsgClock = 6;
    /* ---- 圣诞老人送礼物：边走边往地上放礼物盒，落地带爆闪、彩屑、暖光 ---- */
    let santaGiftDoors = [];
    const santaGifts = [];
    let santaGiftClock = 1.8, santaGiftFx = null, santaGiftIdx = 0;
    const GIFT_COLORS = FEST.theme === 'xmas'
      ? ['#c8342c', '#2f6f8a', '#3f7f4a', '#c98a2b']
      : ['#c8342c', '#d94a34', '#b8281f', '#e0653a'];
    const GIFT_THANKS = FEST.thanks;
    /* #rrggbb + 透明度 → rgba() */
    function hexA(hex, a) {
      const h = String(hex).replace('#', '');
      const r = parseInt(h.slice(0, 2), 16) || 0, g = parseInt(h.slice(2, 4), 16) || 0, b = parseInt(h.slice(4, 6), 16) || 0;
      return 'rgba(' + r + ',' + g + ',' + b + ',' + Math.max(0, Math.min(1, a)).toFixed(3) + ')';
    }
    function giftFxNode() {
      if (!santaGiftFx) {
        santaGiftFx = new Laya.Sprite();
        santaGiftFx.zOrder = 5200;   /* 礼物压在人和建筑之上，气泡之下 */
        world.addChild(santaGiftFx);
      }
      return santaGiftFx;
    }
    function dropSantaGift(x, y, big) {
      if (santaGifts.length >= 12) santaGifts.shift();
      santaGifts.push({
        x: x, y: y, t: 0, life: (big ? 15 : 12) + Math.random() * 4,
        c: GIFT_COLORS[(santaGiftIdx++) % GIFT_COLORS.length],
        sp: Math.random() * 6.283, big: !!big
      });
    }
    /* 礼物与特效统一画在一个 sprite 的 graphics 里，只画视口内的，不额外增节点 */
    function drawSantaGifts(dt) {
      const node = santaGiftFx;
      if (!node) return;
      const g = node.graphics;
      g.clear();
      const wx0 = cam.x - 80, wy0 = cam.y - 80;
      const wx1 = cam.x + viewW() / cam.zoom + 80, wy1 = cam.y + viewH() / cam.zoom + 80;
      for (let i = santaGifts.length - 1; i >= 0; i--) {
        const q = santaGifts[i];
        q.t += dt;
        if (q.t >= q.life) { santaGifts.splice(i, 1); continue; }
        if (q.x < wx0 || q.x > wx1 || q.y < wy0 || q.y > wy1) continue;
        const t = q.t;
        /* 落地那一下：白光扩散圈 */
        if (t < 0.5) {
          const r = 4 + t * 46, a = Math.max(0, 0.55 * (1 - t / 0.5));
          const N = 14;
          for (let k = 0; k < N; k++) {
            const ang = k / N * 6.283 + q.sp;
            g.drawRect(Math.round(q.x + Math.cos(ang) * r), Math.round(q.y - 3 + Math.sin(ang) * r * 0.6), 2, 2,
              'rgba(255,244,210,' + a.toFixed(3) + ')');
          }
        }
        /* 盒子：从地面弹出、轻微起伏 */
        const pop = Math.min(1, t / 0.45);
        const sc = pop * (1 + Math.sin(t * 7 + q.sp) * 0.04);
        const w = Math.max(4, Math.round((q.big ? 14 : 11) * sc));
        const h = Math.max(3, Math.round((q.big ? 12 : 9) * sc));
        const lift = Math.sin(Math.min(1, t / 1.1) * 1.5708) * 3 + Math.sin(t * 2.2 + q.sp) * 0.8;
        const bx = Math.round(q.x - w / 2), by = Math.round(q.y - h - lift);
        const fade = t > q.life - 2 ? Math.max(0, (q.life - t) / 2) : 1;
        /* 地面暖光斑 */
        for (let k = 3; k >= 1; k--) {
          g.drawRect(bx - k, q.y - 2, w + k * 2, 2, 'rgba(255,214,120,' + (0.10 * fade).toFixed(3) + ')');
        }
        /* 盒身 + 缎带 + 蝴蝶结（中式节日改成红包：红封金扣，竖着立在地上） */
        const body = hexA(q.c, 0.96 * fade);
        if (FEST.theme !== 'xmas') {
          g.drawRect(bx, by + 2, w, h, body);
          g.drawRect(bx, by + 2, w, 1, hexA('#e04a3c', 0.95 * fade));
          g.drawRect(bx + Math.floor(w / 2) - 1, by + 2, 1, h, hexA('#f3c95a', 0.95 * fade));
          g.drawRect(bx + Math.floor(w / 2) - 2, by + 2 + Math.floor(h / 2) - 1, 3, 2, hexA('#ffe9a8', 0.98 * fade));
          g.drawRect(bx, by + h, w, 1, hexA('#7a231d', 0.8 * fade));
        } else {
          g.drawRect(bx, by + 2, w, h, body);
          g.drawRect(bx, by + 2, w, 2, hexA('#ffffff', 0.22 * fade));
          g.drawRect(bx + Math.floor(w / 2) - 1, by + 2, 2, h, hexA('#f3c95a', 0.95 * fade));
          g.drawRect(bx, by + 2 + Math.floor(h / 2) - 1, w, 1, hexA('#f3c95a', 0.8 * fade));
          g.drawRect(bx + Math.floor(w / 2) - 2, by - 1, 4, 3, hexA('#ffe9a8', 0.95 * fade));
        }
        /* 绕着礼物转的星星（前 2.2 秒密，之后偶尔闪） */
        const sparkN = t < 2.2 ? 5 : 2;
        for (let k = 0; k < sparkN; k++) {
          const ang = t * 2.4 + q.sp + k * 6.283 / sparkN;
          const rr = (q.big ? 13 : 10) + Math.sin(t * 3 + k) * 2;
          const sxp = Math.round(q.x + Math.cos(ang) * rr);
          const syp = Math.round(q.y - h - 2 + Math.sin(ang * 1.3) * rr * 0.55);
          const sa = (t < 2.2 ? 0.95 : 0.45 + 0.5 * Math.abs(Math.sin(t * 4 + k))) * fade;
          g.drawRect(sxp - 1, syp, 3, 1, hexA('#fff7d6', sa));
          g.drawRect(sxp, syp - 1, 1, 3, hexA('#fff7d6', sa));
        }
      }
    }
    if (SANTA_ON) {
      /* 圣诞档：圣诞老人 + 驯鹿；中式节日：财神爷 + 舞狮队 */
      const cnActor = FEST.theme !== 'xmas';
      const santaCVs = [], deerCVs = [];
      for (let dir = 0; dir < 4; dir++) for (let st = 0; st < 2; st++) {
        const cv = document.createElement('canvas'); cv.width = 26; cv.height = 34;
        const c1 = cv.getContext('2d'); c1.imageSmoothingEnabled = false;
        if (cnActor) drawCaiShenFrame(c1, 13, 30, dir, st); else drawSantaFrame(c1, 13, 30, dir, st);
        santaCVs.push(cv);
        const dv = document.createElement('canvas'); dv.width = 34; dv.height = 30;
        const c2 = dv.getContext('2d'); c2.imageSmoothingEnabled = false;
        if (cnActor) drawLionFrame(c2, 17, 26, dir, st); else drawReindeerFrame(c2, 17, 26, dir, st);
        deerCVs.push(dv);
      }
      const sTex = santaTex, dTex = deerTex;
      for (const cv of santaCVs) sTex.push(await texOf0(cv.toDataURL('image/png')));
      for (const cv of deerCVs) dTex.push(await texOf0(cv.toDataURL('image/png')));
      /* 路线：路网最长那条路的格心连成折线，走到头再折回来（ping-pong），
         所以 posAt 里按 2*total 取模，里程再大也在这条路上 */
      const P = XMAS_RING.map(p => ({ x: p.x * T + T / 2, y: p.y * T + T / 2 }));
      const seg = [];
      let total = 0;
      for (let i = 0; i < P.length - 1; i++) {
        const a = P[i], b = P[i + 1];
        const d = Math.hypot(b.x - a.x, b.y - a.y);
        seg.push(d); total += d;
      }
      const posAt = (s) => {
        if (total <= 0) return P[0];
        const span = total * 2;
        let m = ((s % span) + span) % span;
        if (m > total) m = span - m;
        let i = 0;
        while (i < seg.length - 1 && m > seg[i]) { m -= seg[i]; i++; }
        const a = P[i], b = P[i + 1];
        const k = seg[i] ? Math.min(1, m / seg[i]) : 0;
        return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
      };
      santaPath = { total, posAt };
      /* 送礼物路线用的「能送礼的地方」：每座建筑的门口（有人住、有店就有礼物） */
      santaGiftDoors = buildings.map(b => doorOf(b)).filter(Boolean);
      const mk = (kind, lag) => {
        const s = new Laya.Sprite();
        s.texture = kind === 'santa' ? sTex[0] : dTex[0];
        if (kind === 'santa') { s.width = 34; s.height = 44; } else { s.width = 34; s.height = 30; }
        world.addChild(s);
        return { s, kind, lag, dir: 3, anim: rnd() * 3, x: 0, y: 0 };
      };
      santaActors.push(mk('santa', 0), mk('deer', 64), mk('deer', 122));
      santaBubbles = [];
      for (const s of (FEST.says.length ? FEST.says : ['节日快乐！'])) santaBubbles.push(await bakeBubble(s));
      santaMsgClock = 4;
      window.__GIFTS = santaGifts;
      window.__XRING = XMAS_RING;
      window.__XSPOTS = XMAS_SPOTS;
      window.__SANTA = santaActors;
      window.__SANTAART = { santa: drawSantaFrame, deer: drawReindeerFrame };
      const startP = posAt(0);
      santaActors[0].x = startP.x; santaActors[0].y = startP.y;
    }

    /* ============ 夜色层：照原版 collectNightLights + buildNightCache 烘焙 ============
       原版夜里是「深蓝暗幕 + 灯下挖洞透光 + 暖色光晕 + 窗口灯」，不是整屏统一压暗，
       所以鼓灯/路灯/店面在夜里会有一圈圈光斑，路面只在灯下亮。 */
    const NIGHT_SS = 2;
    const nightLayer = new Laya.Sprite();
    /* 夜景蒙版要盖住人、动物、游客（原版就是整块压在画面上），只留气泡和飘雪在上面 */
    nightLayer.zOrder = 8700;
    world.addChild(nightLayer);
    nightLayer.visible = nightNow();
    let nightSig = '';
    let nightBusy = false;
    const nightRand = (seed, n) => { const s = Math.sin(seed * 12.9898 + n * 78.233) * 43758.5453; return s - Math.floor(s); };
    /* 灯柱落点：照原版 lampAnchor，用绝对坐标 */
    const lightAnchor = (b) => {
      const side = Math.max(0, Math.min(3, b.side === undefined ? 0 : (b.side | 0)));
      const d = LAMP_DIRS[side];
      return { x: b.x * T + T / 2 + d.dx * (T / 2 - 2), y: b.y * T + T / 2 + d.dy * (T / 2 - 2), side };
    };
    function collectNightLights() {
      const out = [];
      for (const b of buildings) {
        if (b.edge && isEdgeType(b.type)) {
          if (b.type === 'signpost') continue;
          const a = lightAnchor(b);
          const dir = (b.dir !== undefined) ? (b.dir | 0) : a.side;
          if (b.type === 'trafficLight') out.push({ x: a.x, y: a.y - 30, r: 84, cut: 0.42, warm: 0.10, dir, cone: false });
          else out.push({ x: a.x, y: a.y - 13, r: 118, cut: 0.64, warm: 0.30, dir, cone: true });
          continue;
        }
        let r = 0, cut = 0, warm = 0, win = 0;
        const cat = catOf(b.type);
        if (cat === 'housing') { r = 62 + ((b.w | 0) * (b.h | 0) > 1 ? 8 : 0); cut = 0.30; warm = 0.15; win = 2; }
        else if (cat === 'shop') { r = 56; cut = 0.30; warm = 0.18; win = 2; }
        else if (cat === 'life' || cat === 'production' || cat === 'entertainment') { r = 62; cut = 0.32; warm = 0.15; win = 3; }
        else if (b.type === 'tower' || b.type === 'financeTower') { r = 106; cut = 0.42; warm = 0.20; win = 0; }
        if (!r) continue;
        out.push({ x: b.x * T + (b.w || 1) * T / 2, y: b.y * T + (b.h || 1) * T - 6, r, cut, warm, b, win });
      }
      return out;
    }
    function bakeNightLayer() {
      const lights = collectNightLights();
      const S = NIGHT_SS;
      const cv = document.createElement('canvas');
      cv.width = Math.max(2, W * S); cv.height = Math.max(2, H * S);
      const g = cv.getContext('2d');
      g.setTransform(S, 0, 0, S, 0, 0);
      g.clearRect(0, 0, W, H);
      /* 夜幕：深蓝底 + 一层斜向冷光 */
      g.globalCompositeOperation = 'source-over';
      g.fillStyle = 'rgba(4,8,26,.965)';
      g.fillRect(0, 0, W, H);
      const sky = g.createLinearGradient(0, 0, W * 0.7, H);
      sky.addColorStop(0, 'rgba(46,74,150,.13)');
      sky.addColorStop(0.45, 'rgba(20,34,80,.06)');
      sky.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = sky; g.fillRect(0, 0, W, H);
      /* 灯下“挖洞”：把暗幕挖薄，地面本色透出来 */
      g.globalCompositeOperation = 'destination-out';
      for (const l of lights) {
        const gr = g.createRadialGradient(l.x, l.y, 2, l.x, l.y, l.r);
        gr.addColorStop(0, 'rgba(0,0,0,' + l.cut + ')');
        gr.addColorStop(0.36, 'rgba(0,0,0,' + (l.cut * 0.72) + ')');
        gr.addColorStop(0.72, 'rgba(0,0,0,' + (l.cut * 0.24) + ')');
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr;
        g.fillRect(l.x - l.r, l.y - l.r, l.r * 2, l.r * 2);
      }
      /* 路灯：沿灯头朝向再拉出一束光 */
      for (const l of lights) {
        if (!l.cone) continue;
        const d = LAMP_DIRS[Math.max(0, Math.min(3, l.dir | 0))];
        const cr = l.r * 1.32;
        const gr = g.createRadialGradient(l.x, l.y, 8, l.x, l.y, cr);
        gr.addColorStop(0, 'rgba(0,0,0,.52)');
        gr.addColorStop(0.42, 'rgba(0,0,0,.34)');
        gr.addColorStop(0.78, 'rgba(0,0,0,.16)');
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr;
        g.beginPath(); g.moveTo(l.x, l.y); g.arc(l.x, l.y, cr, d.angle - 0.40, d.angle + 0.40); g.closePath(); g.fill();
      }
      /* 暖光直接叠进同一张图 */
      g.globalCompositeOperation = 'lighter';
      for (const l of lights) {
        const gr = g.createRadialGradient(l.x, l.y, 6, l.x, l.y, l.r);
        gr.addColorStop(0, 'rgba(255,214,140,' + (l.warm * 0.9) + ')');
        gr.addColorStop(0.5, 'rgba(255,196,100,' + (l.warm * 0.22) + ')');
        gr.addColorStop(1, 'rgba(255,160,60,0)');
        g.fillStyle = gr;
        g.fillRect(l.x - l.r, l.y - l.r, l.r * 2, l.r * 2);
        if (l.cone) {
          const d = LAMP_DIRS[Math.max(0, Math.min(3, l.dir | 0))];
          const cr = l.r * 1.32;
          const cg = g.createRadialGradient(l.x, l.y, 8, l.x, l.y, cr);
          cg.addColorStop(0, 'rgba(255,232,176,.15)');
          cg.addColorStop(0.45, 'rgba(255,210,130,.08)');
          cg.addColorStop(1, 'rgba(255,170,70,0)');
          g.fillStyle = cg;
          g.beginPath(); g.moveTo(l.x, l.y); g.arc(l.x, l.y, cr, d.angle - 0.40, d.angle + 0.40); g.closePath(); g.fill();
        }
        if (l.cut > 0.7) { g.fillStyle = 'rgba(255,246,205,.9)'; g.fillRect(l.x - 2, l.y - 2, 4, 4); }
        /* 建筑的窗口灯：按建筑 id 稳定分布，不会闪 */
        if (l.b && l.win) {
          const b = l.b, bw = (b.w || 1) * T, bh = (b.h || 1) * T;
          for (let i = 0; i < l.win; i++) {
            const wx = b.x * T + 4 + nightRand(b.id || 0, i) * Math.max(4, bw - 11);
            const wy = b.y * T + 5 + nightRand(b.id || 0, i + 7) * Math.max(3, bh * 0.42);
            g.fillStyle = 'rgba(255,206,128,.30)';
            g.fillRect(wx, wy, 4, 4);
          }
        }
      }
      g.globalCompositeOperation = 'source-over';
      return cv;
    }
    function nightSignatureOf() {
      let h = buildings.length * 7;
      for (const b of buildings) h = (h * 31 + ((b.x | 0) * 7 + (b.y | 0) * 13 + (b.side | 0) * 3 + (b.dir | 0))) | 0;
      return String(h) + ':' + W + 'x' + H;
    }
    async function refreshNightLayer(force) {
      if (nightBusy) return;
      const sig = nightSignatureOf();
      if (!force && sig === nightSig) return;
      nightSig = sig; nightBusy = true;
      try {
        const cv = bakeNightLayer();
        const t = await texOf0(cv.toDataURL('image/png'));
        nightLayer.texture = t;
        nightLayer.width = W; nightLayer.height = H;
        nightLayer.visible = nightNow();
      } catch (e) { console.error(e); } finally { nightBusy = false; }
    }

    const tileOf = (x, y) => (map[y] && map[y][x]) || null;
    /* 大门可以横放 2×1 也能竖放 1×2，其它建筑用表里的尺寸 */
    const SIDE_GATE_DIRS = [
      { id: 0, cn: '朝下' }, { id: 1, cn: '朝上' }, { id: 2, cn: '朝左' }, { id: 3, cn: '朝右' }
    ];
    const GATE_STYLE_LIST = [
      { id: 'steel', cn: '钢筋' }, { id: 'wood', cn: '木质' }, { id: 'arch', cn: '拱桥' }
    ];
    function dimsOf(type, rot) {
      const def = FullArt.BUILD[type] || { w: 1, h: 1 };
      const r = Math.max(0, rot | 0);
      if (type === 'gate') return (r % 2 === 1) ? { w: 1, h: 2 } : { w: 2, h: 1 };
      return { w: def.w || 1, h: def.h || 1 };
    }
    const freeTiles = (type, gx, gy, dim) => {
      if (!FullArt.BUILD[type]) return false;
      const d = dim || dimsOf(type, state.buildRot);
      for (let dy = 0; dy < d.h; dy++) for (let dx = 0; dx < d.w; dx++) {
        const t = tileOf(gx + dx, gy + dy);
        if (!t || t.t !== 'grass') return false;
      }
      return true;
    };
    const canAfford = (cost) => Object.keys(cost || {}).every(k => state[k] >= cost[k]);
    const payCost = (cost) => { for (const k in cost) state[k] -= cost[k]; };

    /* 等级装饰：1 级原样；每升一级多一件家当，右上角一排金点表示等级 */
    function bakeTierDecor(c, b) {
      const lv = bLvOf(b);
      if (lv <= 1) return;
      const bw = b.w * T, bh = b.h * T;
      const P = (x, y, w, h, col) => {
        c.fillStyle = col;
        c.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
      };
      /* 等级星标 */
      for (let i = 0; i < Math.min(10, lv); i++) {
        const sx = bw - 5 - (i % 5) * 4, sy = 3 + Math.floor(i / 5) * 4;
        P(sx, sy, 3, 3, 'rgba(72,54,28,.55)');
        P(sx, sy, 3, 2, '#ffd35c');
      }
      if (lv >= 2) { /* 门前台阶 */
        const sw = Math.max(12, Math.round(bw * 0.34)), sx = Math.round((bw - sw) / 2);
        P(sx, bh - 3, sw, 3, '#b3aa98'); P(sx + 2, bh - 5, sw - 4, 2, '#c9c1ae');
      }
      if (lv >= 3) { P(2, 1, bw - 4, 1, '#e6c46a'); P(2, 2, bw - 4, 1, 'rgba(255,240,190,.5)'); }
      if (lv >= 4) { /* 两侧花箱 */
        P(3, bh - 9, 8, 5, '#8a6a45'); P(4, bh - 12, 6, 3, '#5f9e4a'); P(4, bh - 12, 2, 2, '#e06a5a'); P(7, bh - 12, 2, 2, '#f0c050');
        P(bw - 11, bh - 9, 8, 5, '#8a6a45'); P(bw - 10, bh - 12, 6, 3, '#5f9e4a'); P(bw - 10, bh - 12, 2, 2, '#f0c050'); P(bw - 7, bh - 12, 2, 2, '#e06a5a');
      }
      if (lv >= 5) { /* 屋顶小旗 */
        const fx = Math.round(bw / 2) - 6;
        P(fx, 0, 1, 7, '#8a7a5c'); P(fx + 1, 0, 7, 4, '#e06050'); P(fx + 1, 0, 7, 1, '#f4907a');
      }
      if (lv >= 6) { /* 二层窗带 */
        for (let i = 0; i < 3; i++) {
          const wx = 4 + i * Math.max(7, Math.round((bw - 12) / 3));
          P(wx, 8, 5, 4, '#6f9aab'); P(wx, 8, 5, 1, '#bfe2ee');
        }
      }
      if (lv >= 7) { /* 立式灯箱 */
        P(bw - 7, bh - 24, 6, 12, '#3f4a52'); P(bw - 6, bh - 23, 4, 10, '#ffe9a8'); P(bw - 6, bh - 14, 4, 1, '#c9a86a');
      }
      if (lv >= 8) { /* 阳台护栏 */
        P(2, 15, bw - 4, 1, '#8a6a45');
        for (let x2 = 3; x2 < bw - 3; x2 += 3) P(x2, 13, 1, 3, '#a9835a');
      }
      if (lv >= 9) { /* 塔尖 */
        P(Math.round(bw / 2) - 1, 0, 2, 5, '#b9b2a0'); P(Math.round(bw / 2) - 2, 0, 4, 1, '#e8e2d0');
      }
      if (lv >= 10) { /* 满级金光 */
        P(1, 0, bw - 2, 1, 'rgba(255,232,150,.85)');
        P(4, 5, 2, 2, 'rgba(255,246,196,.9)');
        P(bw - 8, 6, 2, 2, 'rgba(255,246,196,.9)');
        P(Math.round(bw / 2), 3, 2, 2, 'rgba(255,246,196,.9)');
      }
    }
    function bakeBuildingCanvas(b, ghost) {
      const pad = isEdgeType(b.type) ? EDGE_PAD : 0;
      const cv = document.createElement('canvas');
      cv.width = b.w * T + pad * 2; cv.height = b.h * T + pad * 2;
      const c = cv.getContext('2d');
      c.imageSmoothingEnabled = false;
      /* 路边设施在原版里是用 lampAnchor 的绝对坐标画整张地图的，
         这里烘小图要把画布原点挪到 (b.x*T-pad, b.y*T-pad)，绝对坐标才对得上 */
      if (pad) c.setTransform(1, 0, 0, 1, pad - b.x * T, pad - b.y * T);
      A.setCtx(c); A.setSeason(state.season);
      if (typeof A.setHour === 'function') A.setHour(state.hour);
      /* 院子里的动物要动，静态烘焙图里先不画，交给每帧重绘的 yard 层（否则会重影） */
      const yardType = (b.type === 'ranch' || b.type === 'petShelter');
      if (yardType && typeof A.setYardAnimals === 'function') A.setYardAnimals(false);
      FullArt.setArtTime(performance.now() / 1000);
      const artState = FullArt.state;
      artState.map = map; artState.season = state.season;
      artState.phase = (state.hour >= 19 || state.hour < 6) ? 'night' : 'day';
      artState.hour = state.hour;
      artState.selected = null; artState.upgradeFlash = null;
      try {
        if (isEdgeType(b.type)) {
          /* 路边设施保留真实格位，让 lampAnchor 的绝对坐标落到 pad 框里 */
          FullArt.drawBuildingFull(b);
        } else {
          const local = Object.assign({}, b, { x: 0, y: 0 });
          if (b.type === 'house') { A.shadow(0, 0, T, T); A.drawHouseBuilding(local, 0, 0); }
          else FullArt.drawBuildingFull(local);
        }
      } catch (e) { console.error('bake', b.type, e); }
      if (yardType && typeof A.setYardAnimals === 'function') A.setYardAnimals(true);
      /* 等级外观：凡是靠等级吃饭的楼，每一级都要看得出变化（小店只画到 3 级、规划楼/酒店读别的字段，
         这里统一按等级叠「星标 + 逐级装饰」，4 级以上也不会原样不动） */
      try { if (!isEdgeType(b.type) && b.type !== 'farm' && b.type !== 'park') bakeTierDecor(c, b); } catch (e) { }
      return cv;
    }
    /* 红绿灯 0.7 秒一换相位、路面灯昼夜切换：只重烘这几个小精灵，开销可以忽略 */
    let edgeSig = '';
    let edgeTickAt = 0;
    async function edgeAnimTick() {
      if (!buildings.some(b => b.edge && (b.type === 'trafficLight' || b.type === 'lamp'))) return;
      const ph = Math.floor((performance.now() / 1000) * 0.7) % 3;
      const night = (state.hour >= 19 || state.hour < 6) ? 1 : 0;
      const sig = ph + ':' + night;
      if (sig === edgeSig) return;
      edgeSig = sig;
      for (const b of buildings) {
        if (!b.edge || (b.type !== 'trafficLight' && b.type !== 'lamp')) continue;
        try {
          const tex = await texOf(bakeBuildingCanvas(b));
          if (b.sprite) b.sprite.texture = tex;
        } catch (e) { }
      }
    }
    function texOf(cv) {
      const u = cv.toDataURL('image/png');
      return Laya.loader.load([u]).then(() => new Laya.Texture(Laya.loader.getRes(u)));
    }
    async function attachSprite(b) {
      const tex = await texOf(bakeBuildingCanvas(b));
      if (!b.sprite) { b.sprite = new Laya.Sprite(); buildLayer.addChild(b.sprite); }
      const bx = edgeSpriteBox(b);
      b.sprite.texture = tex;
      b.sprite.width = bx.w; b.sprite.height = bx.h;
      b.sprite.pos(bx.x, bx.y);
      attachYard(b);
      return b.sprite;
    }

    /* ================= 院子里的动物（牛/鸡/猫狗）：每帧重绘才走得动 =================
       原版是整张地图每帧重画的，动物跟着时间正弦移动；移植版建筑是烘成贴图的，
       所以牛羊鸡单独放一层 Graphics，每 0.12 秒按同一套美术函数重画一次。 */
    const YARD_TYPES = { ranch: 1, petShelter: 1 };
    const SHELTER_KINDS = ['cat', 'dog', 'rabbit', 'duck', 'goat', 'cat'];
    function shelterKinds(b) {
      if (Array.isArray(b.animals) && b.animals.length) return b.animals;
      const n = Math.min(6, Math.max(0, ((state.pets || {}).shelter | 0)));
      const out = [];
      for (let i = 0; i < n; i++) out.push(SHELTER_KINDS[i % SHELTER_KINDS.length]);
      return out;
    }
    /* 用「只记录 fillRect」的假 ctx 跑一遍原版美术函数，拿到像素块，再交给 Laya Graphics 画 */
    function yardRects(b) {
      const out = [];
      const fake = {
        _f: '#000', globalAlpha: 1, globalCompositeOperation: 'source-over',
        set fillStyle(v) { this._f = v; }, get fillStyle() { return this._f; },
        fillRect(x, y, w, h) { out.push([Math.round(x), Math.round(y), Math.round(w), Math.round(h), this._f]); },
        save() { }, restore() { }, beginPath() { }, closePath() { }, fill() { }, arc() { }, moveTo() { }, lineTo() { },
        clearRect() { }, setTransform() { }, translate() { }, scale() { }
      };
      const prev = A.ctx;
      A.setCtx(fake);
      if (typeof A.setHour === 'function') A.setHour(state.hour);
      try {
        const view = (b.type === 'petShelter') ? Object.assign({}, b, { animals: shelterKinds(b) }) : b;
        A.drawYardAnimals(view, b.x * T, b.y * T, b.w * T, b.h * T, performance.now() / 1000);
      } catch (e) { }
      A.setCtx(prev);
      return out;
    }
    function refreshYard(b) {
      if (!b.yard) return;
      const g = b.yard.graphics;
      g.clear();
      for (const r of yardRects(b)) g.drawRect(r[0] - b.x * T, r[1] - b.y * T, r[2], r[3], r[4]);
    }
    function attachYard(b) {
      if (!YARD_TYPES[b.type]) return;
      if (!b.yard) { b.yard = new Laya.Sprite(); b.yard.zOrder = 2; buildLayer.addChild(b.yard); }
      b.yard.pos(b.x * T, b.y * T);
      refreshYard(b);
    }
    function detachYard(b) {
      if (b && b.yard) { b.yard.removeSelf(); b.yard = null; }
    }
    let yardClock = 0;
    function yardTick(dt) {
      if (!PERF_ON) return;
      yardClock -= (dt || 0.016);
      if (yardClock > 0) return;
      yardClock = 0.12;
      for (const b of buildings) { if (b.yard) refreshYard(b); }
    }

    function newBuilding(type, gx, gy) {
      const def = FullArt.BUILD[type];
      const dim = dimsOf(type, state.buildRot);
      const b = {
        id: nextId++, type, x: gx, y: gy, w: dim.w, h: dim.h,
        prodLevel: 1, growth: 0, harvestReady: false, workers: 0
      };
      if (type === 'farm') { b.crop = FullArt.DEFAULT_CROP; }
      if (type === 'house' || TOWER_CAP[type]) { b.houseLevel = 1; }
      if (type === 'clinic') { b.clinicLevel = 1; }
      if (type === 'townPlanning') { b.level = 1; }
      /* 收容站新建成时原版就有猫、狗各一只 */
      if (type === 'petShelter') { b.animals = ['cat', 'dog']; }
      /* 大门：门头风格；侧门：四向朝向（都能建好后随时改） */
      if (type === 'gate') b.gateStyle = state.gateStyle || 'steel';
      if (type === 'gateSide') b.dir = Math.max(0, Math.min(3, state.buildRot | 0));
      return b;
    }

    function placeBuilding(type, gx, gy, free, mx, my) {
      const def = FullArt.BUILD[type];
      if (!def) return { ok: false, msg: '没有这种建筑' };
      /* 路灯 / 指示牌 / 红绿灯：立在道路边沿，不占格子 */
      if (isEdgeType(type)) {
        const spot = resolveEdgeSpot(gx, gy, mx, my);
        if (!spot) return { ok: false, msg: '路边设施要贴着路放：点道路格或紧挨道路的草地' };
        if (!free && !canAfford(def.cost)) { sfx('error'); return { ok: false, msg: '资源不够' }; }
        if (!free) payCost(def.cost);
        const eb = {
          id: nextId++, type, x: spot.x, y: spot.y, w: 1, h: 1,
          edge: true, side: spot.side, dir: spot.side, workers: 0
        };
        buildings.push(eb);
        attachSprite(eb);
        syncHUD(); runQuestChecks();
        sfx('build');
        return { ok: true, b: eb };
      }
      const dim = dimsOf(type, state.buildRot);
      if (!freeTiles(type, gx, gy, dim)) return { ok: false, msg: '这里放不下，要空草地' };
      if (!free && !canAfford(def.cost)) return { ok: false, msg: '资源不够' };
      if (!free) payCost(def.cost);
      const b = newBuilding(type, gx, gy);
      buildings.push(b);
      for (let dy = 0; dy < b.h; dy++) for (let dx = 0; dx < b.w; dx++) {
        const t = map[gy + dy][gx + dx];
        t.t = 'built'; t.b = b;
      }
      if (isResidence({ type: type })) state.bed += resCapOf({ type: type, houseLevel: 1 });
      attachSprite(b);
      syncHUD();
      runQuestChecks();
      try { pushLog('建成「' + ((FullArt.BUILD[type] || {}).name || type) + '」' + (b.w + '×' + b.h)); } catch (e) { }
      sfx('build');
      try { autoSaveSoon(); } catch (e) { }
      return { ok: true, b };
    }

    /* ---- 建造面板 ---- */
    const panelEl = document.getElementById('panel');
    const previewCache = {};
    function previewURL(type) {
      if (previewCache[type]) return previewCache[type];
      const def = FullArt.BUILD[type] || { w: 1, h: 1 };
      const pw = 72, ph = 72, cv = document.createElement('canvas');
      cv.width = pw * 2; cv.height = ph * 2;
      const c = cv.getContext('2d');
      c.setTransform(2, 0, 0, 2, 0, 0);
      c.imageSmoothingEnabled = false;
      A.setCtx(c); A.setSeason(state.season);
      for (let yy = 0; yy < 8; yy++) for (let xx = 0; xx < 8; xx++) {
        A.p(xx * 9, yy * 9, 9, 9, ((xx + yy) & 1) ? '#a9cb82' : '#a2c47a');
      }
      const bw = def.w * T, bh = def.h * T;
      const sc = Math.min(56 / bw, 56 / bh, 1.5);
      c.save();
      c.translate((pw - bw * sc) / 2, (ph - bh * sc) / 2 + 1);
      c.scale(sc, sc);
      if (type === 'house') { A.shadow(0, 0, T, T); A.drawHouseBuilding({ type: 'house', houseLevel: 1, x: 0, y: 0 }, 0, 0); }
      else {
        FullArt.state.map = map; FullArt.state.phase = 'day'; FullArt.state.hour = 12; FullArt.state.selected = null;
        try { FullArt.drawBuildingFull({ id: 7, type, x: 0, y: 0, w: def.w, h: def.h, prodLevel: 1, crop: FullArt.DEFAULT_CROP, growth: 2, houseLevel: 1, clinicLevel: 1 }); }
        catch (e) { }
      }
      c.restore();
      return (previewCache[type] = cv.toDataURL('image/png'));
    }
    function costHTML(cost) {
      const order = ['coins', 'wood', 'stone', 'coal', 'food'];
      return order.filter(k => cost && cost[k]).map(k => {
        const lack = state[k] < cost[k];
        return '<span class="' + (lack ? 'no' : '') + '"><i style="background:' + RES_COLOR[k] + '"></i><b>' + cost[k] + '</b></span>';
      }).join('');
    }
    /* 原版解锁规则：unlock.pop / unlock.pros，没到门槛的卡片灰掉并写明差多少 */
    function lockText(def) {
      const u = def && def.unlock;
      if (!u) return '';
      const miss = [];
      if (u.pop && state.pop < u.pop) miss.push('人口 ' + state.pop + '/' + u.pop);
      if (u.pros && state.prosperity < u.pros) miss.push('繁荣 ' + state.prosperity + '/' + u.pros);
      return miss.length ? ('未解锁：需要 ' + miss.join(' · ')) : '';
    }
    function districtPlanHTML() {
      const on = !!state.planStage;
      const editD = state.estateEdit ? districtById(state.estateEdit.did) : null;
      if (editD) return estateEditHTML(editD);
      const rows = state.districts.map(d => {
        const n = districtBuildings(d).length;
        const r = districtDoorRange(d);
        return '<div class="workerline"><span><b style="color:' + districtTint(d).fill + '">■</b> ' + districtLabel(d)
          + ' · ' + d.w + '×' + d.h + ' · ' + n + ' 座'
          + (r ? (' · 门牌 ' + r.min + (r.max !== r.min ? '–' + r.max : '') + ' 号') : '')
          + '</span><span class="rowbtns">'
          + '<button class="mini" data-action="locateDistrict" data-id="' + d.id + '">定位</button>'
          + '<button class="mini" data-action="renameDistrict" data-id="' + d.id + '">改名</button>'
          + '<button class="mini danger" data-action="dissolveDistrict" data-id="' + d.id + '">解散</button></span></div>';
      }).join('');
      return '<div class="card bcard" id="planCard"><div class="binfo"><div class="n">小区规划'
        + ' <span class="size">' + state.districts.length + ' 个小区</span></div>'
        + '<div class="desc">' + (on
          ? (state.planStage.step === 1 ? '在地图上点左上角，再点右下角；点左上「取消」或按 Esc 退出。' : '起个名字就建好了。')
          : '在地图上框一块地、起个名字，范围内建筑自动编门牌号；附近的建筑以后还能用改造卡归进来。')
        + '</div></div>'
        + '<div style="align-self:center"><button class="mini' + (on ? ' danger' : '') + '" data-action="plan">' + (on ? '取消规划' : '规划新小区') + '</button></div></div>'
        + (rows ? '<div style="margin:6px 0 2px">' + rows + '</div>' : '');
    }
    /* 改造态面板：小区内 / 附近可移入 两个清单，改动即时生效 */
    function estateEditHTML(d) {
      const members = districtBuildings(d).sort((a, b) => (Number(a.doorNo) || 999) - (Number(b.doorNo) || 999));
      const near = districtNearby(d);
      let html = '<div class="recruitbox" style="border-color:#c9a03a;background:#fdf6e2">'
        + '<div class="rt">正在改造 · ' + districtLabel(d)
        + '<span style="float:right;font-size:11px;font-weight:400;color:#8a6a2a">已用 1 张卡</span></div>'
        + '<div class="rd">地图上：绿框点一下移入小区，金框点一下移出小区；也可以在下面列表里操作，改动即时生效。</div>'
        + '<div class="rd" style="font-weight:700;color:#7a5f1a">小区内（' + members.length + ' 座）</div>';
      if (!members.length) html += '<div class="rd" style="opacity:.7">里面还没有建筑。</div>';
      for (const b of members) {
        html += '<div class="workerline"><span>' + buildingTitle(b) + (b.doorNo ? (' · ' + doorLabel(b)) : '') + '</span>'
          + '<span class="rowbtns">'
          + '<button class="mini" data-action="estateLocate" data-bid="' + b.id + '">定位</button>'
          + '<button class="mini" data-action="estateDoor" data-bid="' + b.id + '">改门牌</button>'
          + '<button class="mini danger" data-action="estateRemove" data-bid="' + b.id + '">移出</button></span></div>';
      }
      html += '<div class="rd" style="font-weight:700;color:#2b6b4c;margin-top:6px">附近可移入（' + near.length + ' 座）</div>';
      if (!near.length) html += '<div class="rd" style="opacity:.7">附近没有可加入的建筑。</div>';
      for (const b of near) {
        html += '<div class="workerline"><span>' + buildingTitle(b) + (b.district ? (' · ' + districtLabel(districtOf(b))) : '') + '</span>'
          + '<span class="rowbtns">'
          + '<button class="mini" data-action="estateLocate" data-bid="' + b.id + '">定位</button>'
          + '<button class="mini add" data-action="estateAdd" data-bid="' + b.id + '">↑ 移入小区</button></span></div>';
      }
      html += '<div class="btnline"><button class="mini" data-action="estateDone">完成改造</button></div></div>';
      return html;
    }
    function estateLocate(bid) {
      const b = buildings.find(x => x.id === bid);
      if (!b) return;
      cam.zoom = Math.max(1.2, cam.zoom);
      cam.x = (b.x + b.w / 2) * T - viewW() / cam.zoom / 2;
      cam.y = (b.y + b.h / 2) * T - viewH() / cam.zoom / 2;
      applyCam();
    }
    function buyEstateCard() {
      if (state.coins < ESTATE_CARD_PRICE) { toast('金币不够，买不了小区改造卡'); return; }
      state.coins -= ESTATE_CARD_PRICE;
      state.estateCards = estateCards() + 1;
      toast('买了 1 张小区改造卡');
      syncHUD(); renderShopPanel(); renderPanel(); renderModify();
    }
    function buyDoorCard() {
      if (state.coins < DOOR_CARD_PRICE) { toast('金币不够，买不了门牌号卡'); return; }
      state.coins -= DOOR_CARD_PRICE;
      state.doorCards = doorCards() + 1;
      toast('买了 1 张门牌号卡');
      syncHUD(); renderShopPanel(); renderPanel(); renderModify();
    }
    function buyRenameCard() {
      if (state.coins < BUILD_RENAME_PRICE) { toast('金币不够，买不了建筑改名卡'); return; }
      state.coins -= BUILD_RENAME_PRICE;
      state.renameCards = renameCards() + 1;
      toast('买了 1 张建筑改名卡');
      syncHUD(); renderShopPanel(); renderPanel(); renderModify();
    }
    /* ================= 英文补充词条 + 面板落字后本地化 =================
       原版 i18n.js 的 EN 字典覆盖的是原版那份文案；移植版新增的标签、建筑名、
       效果行（金 +8/天 · 幸福 +3）等在这里补一张表，渲染完再统一替换一遍。 */
    const ENX = {
      /* 面板骨架 */
      '已建造建筑': 'Built', '查看与定位 ›': 'View & locate ›',
      '全部': 'All', '居住': 'Housing', '生产': 'Production', '商贸': 'Trade',
      '娱乐': 'Leisure', '防御': 'Defense', '民生': 'Civic',
      '人口': 'Pop', '/ 床位': '/ Beds', '· 幸福': '· Joy', '· 繁荣': '· Pros',
      '招募村民': 'Recruit', '招人': 'Hire', '联防队': 'Militia', '本镇乡亲': 'Townsfolk',
      '进修': 'Train', '闲居': 'Idle', '摊主': 'Stall keeper', '面点师': 'Baker',
      '伐木工': 'Logger', '采石工': 'Quarrier', '煤矿工': 'Miner',
      '村民轮班管理 · 成熟收获': 'Villagers tend in shifts · harvest when ripe',
      /* 建筑名 */
      '农田': 'Farm', '伐木场': 'Lumber Camp', '采石场': 'Quarry', '煤矿': 'Coal Mine',
      '农舍': 'Cottage', '面包坊': 'Bakery', '集市': 'Market', '小饭馆': 'Diner',
      '仓库': 'Warehouse', '小公园': 'Small Park', '学堂': 'School', '卫生院': 'Clinic',
      '镇公所': 'Town Office', '市政规划楼': 'Planning Hall', '财政大楼': 'Treasury',
      '路灯': 'Street Lamp', '红绿灯': 'Traffic Light', '指示牌': 'Signpost',
      '防御塔': 'Watchtower', '武器工厂': 'Weapon Factory', '技校': 'Trade School',
      '棋牌室': 'Game Room', '麻将馆': 'Mahjong Club', '花坛': 'Flower Bed',
      '高尔夫球场': 'Golf Course', '游乐场': 'Amusement Park', '养殖场': 'Ranch',
      '跑马场': 'Racecourse', '花店': 'Flower Shop', '草药铺': 'Herb Shop',
      '药材商贸公司': 'Herb Trading Co.', '蔬菜商贸公司': 'Veggie Trading Co.',
      '水果商贸公司': 'Fruit Trading Co.', '粮食商贸公司': 'Grain Trading Co.',
      '水产商贸公司': 'Seafood Trading Co.', '肉类商贸公司': 'Meat Trading Co.',
      '工商局': 'Tax Bureau', '公安局': 'Police Station', '市政府大楼': 'City Hall',
      '电力公司': 'Power Co.', '燃气公司': 'Gas Co.', '游戏厅': 'Arcade',
      '大电视广告牌': 'Billboard Screen', '电视台': 'TV Station', '科技大厦': 'Tech Tower',
      '农业管理局': 'Farm Bureau', '寺庙': 'Temple', '旅行社': 'Travel Agency',
      '宠物店': 'Pet Shop', '宠物医院': 'Pet Clinic', '宠物收容站': 'Shelter',
      '渔港': 'Fishing Port', '运动器材商场': 'Sports Gear Mall',
      '运动服装商场': 'Sportswear Mall', '售票口': 'Ticket Booth',
      '物流公司': 'Logistics Co.', '好鸭超市': 'Duckmart', '大酒店': 'Grand Hotel',
      '酒店': 'Hotel', '居民楼': 'Apartment', '错层楼': 'Split-level Block',
      '叠加楼': 'Stacked Block', '银行': 'Bank', '证券公司': 'Brokerage',
      '烧烤店': 'BBQ Joint', '熟食店': 'Deli', '炸鸡店': 'Fried Chicken',
      '零食店': 'Snack Shop', '烤鱼店': 'Grilled Fish', '水果店': 'Fruit Stand',
      '捏脚店': 'Foot Massage', '美若美发店': 'Hair Salon', '火锅店': 'Hotpot',
      '韩式烤肉店': 'Korean BBQ', '馄饨店': 'Wonton House', '串串香店': 'Skewer House',
      '拉面店': 'Ramen Shop', '饺子馆': 'Dumpling House', '饮料店': 'Drink Shop',
      '小区大门': 'Main Gate', '小区侧门': 'Side Gate',
      /* 效果行里的短词 */
      '游客消费': 'Visitor spend', '夜间自动射击': 'Auto-fires at night',
      '造武器 · 自动补联防队': 'Makes weapons · restocks militia',
      '培养工程师与各类技师': 'Trains engineers and technicians',
      '工商税收 · 税率可调': 'Business tax · rate adjustable',
      '财政报表 · 收支与赤字': 'Ledger · income, spending, debt',
      '收容动物 · 幸福 +6': 'Takes in strays · +6 Joy',
      '送货订单 · 住家下单': 'Delivery orders · homes order',
      '出游': 'Trip', '搜建筑：伐木、学堂、渔港…': 'Search: lumber, school, port…',
      '搜建筑名 / 类型 / 门牌号': 'Search name / type / house no.',
      '小店': 'shop', '全镇': 'town-wide', '每座': 'each', '最高': 'up to',
      '冬季省煤': 'saves coal in winter', '人口上限': 'Pop cap', '保护仓储': 'Protected storage',
      /* 村民页 */
      '要一间空房，另花 60 金 8 粮。': 'Needs a free bed, plus 60 G and 8 F.',
      '每座防御塔带 2 名联防队员；武器工厂有工人时每天打造 1 支长矛（库容 20）。夜里可能有野猪或盗匪，联防队会领矛迎战。':
        'Each watchtower adds 2 militia. A staffed weapon factory forges 1 spear a day (cap 20). Boars or bandits may come at night — the militia meets them with spears.',
      '学堂在镇上：点「进修」送一位乡亲去读书，一天一次。': 'School is built: tap Train to send one villager to study, once a day.',
      '每天每位乡亲只能进修一次：35 金 4 粮，随机涨 1～2 点武力 / 敏捷 / 智力。':
        'One training per villager per day: 35 G and 4 F for +1–2 to Str / Agi / Int at random.',
      '还没有学堂：建造 → 民生 → 学堂，40 金 12 木。': 'No school yet: Build → Civic → School, 40 G 12 W.',
      /* 订单页 */
      '交付资源换金币和幸福度，每天一批，交完要等第二天。': 'Hand in resources for coins and joy. One batch a day; the next batch comes tomorrow.',
      '今天的委托都交完了，明早镇口会贴新的。': "All of today's requests are done — new ones go up tomorrow morning.",
      '住家会自己下单，经理派单、快递员骑摩托送上门。一单路上约 8 小时，送到就给钱。':
        'Homes place orders, the manager dispatches, couriers ride out on scooters. About 8 hours per run, paid on delivery.',
      '还没有物流公司：建造 → 商贸 → 物流公司（要人口 12），雇上经理才接单。':
        'No logistics company yet: Build → Trade → Logistics Co. (needs pop 12); hire a manager to take orders.',
      '这会儿没有住家下单。': 'No home has ordered right now.',
      /* 背包页 */
      '木材、石料、煤炭、粮食都收在这里；点格子看行情，可以直接变现。': 'Wood, stone, coal and food are all stored here. Tap a slot to see prices and sell.',
      '摆到镇口摊位上按两倍行情卖，每天清晨慢慢出手（约四成五的机会卖出一两件）。':
        'Put on a stall at the town gate to sell at double market price; a few go each morning (about a 45% chance for one or two).',
      '行情': 'Market', '卖出单价': 'unit price', '全部卖出可得': 'sell all for',
      '今天还没摆摊。': 'No stall set up today.',
      /* 商店页 */
      '划小区不花钱；要改小区里挂哪些建筑、要改门牌号，才需要用卡。':
        'Zoning a block is free; cards are only needed to change which buildings belong to a block or to renumber houses.',
      '兑换价每季浮动；买价含 20% 摊位费，卖出按行情 85% 结算。用 − / ＋ 调整倍数，一次买卖多份。':
        'Trade prices shift each season. Buy price includes a 20% stall fee; selling pays 85% of market. Use − / ＋ to change the amount and trade several at once.',
      /* 任务页目标 */
      '「村民」页 → 招募村民，要空房和 60 金 8 粮。': 'People → Recruit: needs a free bed, 60 G and 8 F.',
      '「建造」→ 商贸 → 集市，粮、木、石都能换': 'Build → Trade → Market: food, wood and stone can all be traded',
      '「建造」→ 民生 → 卫生院，受伤的人才有地方治': 'Build → Civic → Clinic, so the injured have somewhere to heal',
      '「建造」→ 民生 → 路灯，路边不占草地': 'Build → Civic → Street Lamp, it sits by the road without using grass',
      '「建造」→ 防御 → 防御塔，夜里替你守镇口': 'Build → Defense → Watchtower to guard the town gate at night',
      '「建造」→ 民生 → 寺庙，让镇上重新有香火': 'Build → Civic → Temple to bring incense back to town',
      '「建造」→ 民生 → 宠物店，猫狗也算镇上的乡亲': 'Build → Civic → Pet Shop, cats and dogs count as townsfolk too',
      '「建造」→ 商贸 → 大酒店，来往客商都住这儿': 'Build → Trade → Grand Hotel, where travelling traders stay',
      '「建造」→ 商贸 → 水产商贸公司，海货进镇': 'Build → Trade → Seafood Trading Co. to bring in the catch',
      '「建造」→ 民生 → 科技大厦，全镇产出跟着涨': 'Build → Civic → Tech Tower, town-wide output goes up with it',
      '让镇子出名的最后一程：多盖楼、多办事、把人气攒起来': 'The last stretch to fame: build more, serve more, gather a crowd',
      '「建造」→ 民生 → 指示牌，牌面自己写字': 'Build → Civic → Signpost, write your own sign',
      '「建造」→ 民生 → 红绿灯，贴路边放': 'Build → Civic → Traffic Light, place it beside the road',
      '「改造」页 → 铺路，在草地上点 3 下（每格 1 张改造券）': 'Terraform → Pave: tap 3 road tiles on grass (1 card per tile)',
      '「建造」→ 民生 → 棋牌室，镇上的老人有地方去了': 'Build → Civic → Game Room, so the elders have somewhere to go',
      '「建造」→ 生产 → 渔港，靠水的地段就能放': 'Build → Production → Fishing Port: place it on waterfront',
      '「建造」→ 商贸 → 大酒店，来过的人愿意多留一夜': 'Build → Trade → Grand Hotel makes visitors stay another night',
      '支线随时能做，不分先后，完成即发奖（每条只发一次）。': 'Side quests can be done in any order and pay out once each.',
      '让田里长出东西': 'Make the fields grow', '让离开的人想回来': 'Make people want to come back',
      '主线剧情': 'Main Story', '支线剧情': 'Side Quests', '回到家乡': 'Back Home',
      '直接点地图上的树，换木材石料': 'Tap trees on the map to get wood and stone',
      '「订单」页，凑齐资源后点交付': 'Orders tab: gather the resources, then tap Deliver',
      '「村民」页 → 招募村民，要空房和 60 金 8 粮': 'People → Recruit: needs a free bed, 60 G and 8 F',
      /* 建筑说明（建造页剩下的长句） */
      '挂着红招牌的办公楼，管全镇商户的登记与收税。两位办事员坐班，税率分优惠、标准、加强三档，收得越狠，民心越受影响。':
        'A red-sign office that registers and taxes every shop in town. Two clerks on duty; three tax tiers — discount, standard, strict — and the harder you squeeze, the more joy you lose.',
      '蓝白墙面的派出所，门口停着巡逻车。有警员坐班时，全镇联防队上限每座多 2 人，夜里也更有底气。':
        'A blue-and-white station with a patrol car outside. With an officer on duty, each watchtower gains 2 extra militia and nights feel safer.',
      '镇上最有气派的一栋楼，台阶、立柱和旗杆都有。政务理顺之后，全镇市政开支每座减免 12%，最多减免 30%。':
        'The grandest building in town, with steps, columns and a flagpole. Once the paperwork is sorted, civic upkeep drops 12% per building, up to 30%.',
      '灰墙厂房加一座输电塔。通电以后，各家作坊机器转得更快，冬天取暖也少烧煤。':
        'A grey factory block and a transmission tower. With power on, workshops run faster and winter heating burns less coal.',
      '两只白色储气罐加一间办公楼，橙色管道把燃气送进各家灶台。有工人值班时，冬天取暖少烧一截煤。':
        'Two white gas tanks and an office; orange pipes feed every stove. With a worker on shift, winter heating saves a chunk of coal.',
      '一排街机加两台跳舞机，霓虹招牌一亮，放学的孩子就往里钻。需 2 位店员看场。':
        'Arcade cabinets and two dance machines; when the neon comes on, kids pour in after school. Needs 2 clerks.',
      '立在路口的大屏，循环播放镇上的铺子。每座让全镇小店多赚 4%，最多 12%。':
        'A big screen at the corner looping the shops of the town. Each adds 4% income to every shop, up to 12%.',
      '演播厅加发射塔，镇上有了自己的节目。四人在岗时广告收入满额，并给全镇小店加 6% 营业额。':
        'A studio and transmitter tower, so the town has its own shows. With four on duty, ad income is full and shops gain 6% turnover.',
      '统管农田排班 · 繁荣 +18': 'Manages farm shifts · Pros +18',
      '绿顶小楼，院里晒着谷种。建好之后就能统管全镇农田：派多少人轮班、夜里留几个人值守、每轮下地几个人，自动排或自己调都行。':
        'A green-roofed building with seed grain drying in the yard. Once built it manages every farm: shift size, night watch, how many go out each round — automatic or set by you.',
      '青瓦飞檐的大殿，门口一对石狮子，香炉常年不灭。有庙祝值守时每天能收上香火钱，全镇也更有心气。':
        'A hall with green tiles and flying eaves, stone lions at the door, incense never out. With a keeper on duty you collect incense money daily, and the town feels better.',
      '橱窗里贴满各地风景画，柜台前排着报名的队伍。有人的旅行社能让来镇上逛的游客多出四成，游客也乐意多花点。':
        'Scenery posters fill the window and a queue forms at the counter. With staff, 40% more visitors come to town, and they spend a little more.',
      '两层小楼挂一盏红灯笼，前台、客房、热水都齐。游客和过路客商都乐意在这儿歇一晚。':
        'A two-storey house with a red lantern, front desk, rooms and hot water. Visitors and passing traders are glad to stay a night.',
      '人口上限 +4 · 最高 15 层': 'Pop cap +4 · up to 15 floors',
      '窄高的居民楼，一层层往上盖，最高 15 层（就是 15 层楼）。用工程师逐层加盖。':
        'A tall narrow block built floor by floor, up to 15 storeys. Engineers add floors one at a time.',
      '人口上限 +3 · 最高 20 层': 'Pop cap +3 · up to 20 floors',
      '每层错开半间的楼，采光好、晒衣方便，最高能盖到 20 层。':
        'Floors offset by half a room: good light, easy laundry, up to 20 storeys.',
      '人口上限 +4 · 最高 6 层': 'Pop cap +4 · up to 6 floors',
      '两层高的叠加小楼，一层压一层往上叠，最高 6 层。':
        'A two-storey stacked block, layer on layer, up to 6 floors.',
      '金 +14/天 · 存贷生意': 'G +14/day · deposits and loans',
      '石柱门脸的小银行，镇上存钱贷款都在这儿，钱庄生意最稳。':
        'A small bank with a stone-columned front; deposits and loans all happen here — the steadiest business in town.',
      '金 +16/天 · 08:00–16:00 开市': 'G +16/day · open 08:00–16:00',
      '门口滚动红绿行情牌，8 点到 16 点开市，游客和股民都挤在大厅里下单。':
        'A scrolling ticker over the door; open 8 to 16, visitors and traders crowd the hall to place orders.',
      '霓虹灯一闪一闪，包间里唱到半夜。': 'Neon flickers; private rooms sing till midnight.',
      '炭火一旺，半条街都是孜然味。': 'Once the coals glow, half the street smells of cumin.',
      '卤味、酱肉、凉菜，切好装盒带走。': 'Braised cuts, sauced pork, cold dishes — sliced, boxed, taken away.',
      '油锅咕嘟响，孩子们放学都往这儿挤。': 'The oil hisses; kids crowd in after school.',
      '辣条、话梅、糖果，一整面墙的零嘴。': 'Spicy strips, dried plums, candy — a whole wall of snacks.',
      '铁盘烤鱼端上桌，配菜堆得冒尖。': 'A grilled fish on an iron plate, sides piled high.',
      '门口一排果筐，西瓜切开卖。': 'Baskets of fruit outside; watermelons cut open to sell.',
      '泡脚、修脚、按一按，走累的人都来歇脚。': 'Soak, trim, press — tired walkers come to rest their feet.',
      '转灯一转，剪发、烫头、洗吹一条龙。': 'The barber pole turns: cut, perm, wash and blow-dry in one.',
      '红汤翻滚，一桌人从傍晚吃到夜深。': 'Red broth rolling; a table of people eating from dusk till late.',
      '烤盘上滋滋作响，生菜包肉配小菜。': 'Sizzling on the grill, lettuce wraps with side dishes.',
      '清汤小馄饨，撒一把葱花和虾皮。': 'Clear-broth wontons with scallion and dried shrimp.',
      '一把竹签自己挑，煮好按签子算钱。': 'Pick your skewers; pay by the stick.',
      '师傅当面拉面，汤头熬了一整夜。': 'Noodles pulled in front of you, broth simmered all night.',
      '现包现煮，韭菜鸡蛋和猪肉白菜都有。': 'Wrapped and boiled to order: chive-egg and pork-cabbage.',
      '奶茶、果茶、汽水，加冰不加冰都行。': 'Milk tea, fruit tea, soda — with or without ice.',
      /* 建筑详情 */
      '当前：': 'Now: ', '产出与岗位': 'Output & jobs', '人手': 'Workers',
      '门牌号': 'House no.', '建筑名称': 'Building name', '改名': 'Rename',
      '拆除': 'Demolish', '升级': 'Upgrade', '休息': 'Rest', '改门牌': 'Set no.',
      '后山的林子，够用很久。': 'The woods behind the hill will last a long while.',
      '盖房修路，都离不开石头。': "You cannot build or pave without stone.",
      '挖开山脚的煤层，给镇里添一份燃料。': 'Opens the coal seam at the foot of the hill for fuel.',
      '还没归入小区；先用「小区规划」划一块地，或用小区改造卡把它移进去。':
        'Not in a block yet. Zone a block first (Terraform → block planning), or move it in with a block card.',
      '返还一半造价，腾出这块地。': 'Refunds half the cost and frees the tile.',
      /* 改造页 */
      '改造券': 'Cards', '张 · 金币': ' · Gold',
      '点工具，再点地图上的格子；再点一次工具取消。': 'Pick a tool, then tap map tiles; tap it again to cancel.',
      '取消当前工具': 'Cancel tool', '取消选中（保留移动工具）': 'Clear selection (keep the move tool)',
      '先点地图上要移动的建筑。': 'First tap the building you want to move.',
      /* 背包 / 摊位 */
      '餐饮': 'Dining', '集市兑换': 'Market trade', '木材': 'Wood', '石料': 'Stone',
      '煤炭': 'Coal', '粮食': 'Food', '买入': 'Buy', '卖出': 'Sell', '次': 'x',
      '全卖': 'Sell all', '上架': 'List', '个 · 金/个': '· G each', '摊位还空着。': 'The stall is empty.',
      '粮食都收在这里': 'Food is stored here',
      /* 升级卡（含 <b> 拆开的碎片） */
      '升级到': 'Upgrade to', '外观跟着变样': 'looks change each level',
      '每天幸福': 'Joy/day', '每天幸福/繁荣': 'Joy + Pros/day', '每天出粮': 'Food/day',
      '仓容': 'Storage', '集市进账': 'Market income', '这块田收成': 'Harvest',
      '（等级每级 +25%）': '(each level +25%)', '产能等级': 'Output level',
      '住宅等级': 'Home level', '门牌号': 'House no.', '小区 ID': 'Block ID',
      '升级': 'Upgrade', '拆除': 'Demolish', '改造': 'Terraform', '人手': 'Workers',
      '让他休息': 'Rest', '安排': 'Assign', '休息': 'Rest',
      '当前产出': 'Now', '产出与岗位': 'Output & jobs', '岗位': 'Jobs',
      '位置': 'Spot', '在岗': 'on duty', '空闲': 'idle'
    };
    const ENX_WORDS = [
      ['幸福 +', 'Joy +'], ['繁荣 +', 'Pros +'], ['金 +', 'G +'], ['粮 +', 'F +'],
      ['木 +', 'W +'], ['石 +', 'S +'], ['煤 +', 'Coal +'], ['/天', '/day'],
      ['人口上限 +', 'Pop cap +'], ['保护仓储 +', 'Protected storage +'],
      ['库存', 'stock'], ['客房 ', 'rooms '], ['游客 +', 'Visitors +']
    ];
    function TRX(s) {
      if (s === null || s === undefined) return s;
      const LL = window.LH_LOCALE;
      const code = LL ? LL.getLang() : (window.LH_I18N ? window.LH_I18N.getLang() : 'zh');
      if (code === 'zh') return s;
      const raw = String(s), core = raw.trim();
      if (!core) return raw;
      if (ENX[core]) return raw.replace(core, ENX[core]);
      /* 语言包词条（标签 lex.<中文原文>）：任何语言都先查这一层 */
      const lx = LL ? LL.lex(core) : null;
      if (lx) return raw.replace(core, lx);
      /* 带数字的常见行 */
      let m;
      if ((m = core.match(/^显示 (\d+) 座建筑$/))) return raw.replace(core, 'Showing ' + m[1] + ' buildings');
      if ((m = core.match(/^(\d+) \/ (\d+) 人$/))) return raw.replace(core, m[1] + ' / ' + m[2] + ' people');
      if ((m = core.match(/^(\d+) 位$/))) return raw.replace(core, m[1] + ' people');
      if ((m = core.match(/^共 (\d+) 位乡亲$/))) return raw.replace(core, 'All ' + m[1] + ' folks');
      if ((m = core.match(/^(\d+) 个小区$/))) return raw.replace(core, m[1] + ' blocks');
      if ((m = core.match(/^买 (\d+) 张$/))) return raw.replace(core, 'Buy ' + m[1]);
      if ((m = core.match(/^持有 (\d+) 张。用一张进入某个小区/)))
        return raw.replace(core, 'Holding ' + m[1] + '. Use one to enter a block’s edit mode: add nearby buildings, move ones out; the block lights up while you work.');
      if ((m = core.match(/^持有 (\d+) 张。用一张给小区里的建筑改门牌号/)))
        return raw.replace(core, 'Holding ' + m[1] + '. Use it to renumber a building in a block; numbers can’t repeat. Renumbering while in remodel mode is free.');
      if ((m = core.match(/^持有 (\d+) 张。用一张给任意建筑换个名字/)))
        return raw.replace(core, 'Holding ' + m[1] + '. Use one to rename any building (8 characters max); the new name shows on the door plate, orders and panels.');
      if ((m = core.match(/^(\d+) 金 (\d+) 张。铺路 \/ 铺草 \/ 挖河 \/ 铺桥 \/ 拆桥 \/ 填平各 (\d+) 张，移建筑 (\d+) 张。$/)))
        return raw.replace(core, m[1] + ' G for ' + m[2] + ' cards. Pave / lawn / river / bridge / unbridge / fill cost ' + m[3] + ' card each; moving a building costs ' + m[4] + '.');
      if ((m = core.match(/^升级到 (.+)$/))) return raw.replace(core, 'Upgrade to ' + m[1]);
      if ((m = core.match(/^产能等级 \+1 · 每天产出 \+25%（现在 ×([\d.]+) → ×([\d.]+)）$/)))
        return raw.replace(core, 'Output level +1 · +25% per day (now ×' + m[1] + ' → ×' + m[2] + ')');
      if ((m = core.match(/^产能等级 \+1 · 每天产出 \+25%（现在 ×([\d.]+) → ×([\d.]+)） · 外观跟着变样$/)))
        return raw.replace(core, 'Output level +1 · +25% per day (now ×' + m[1] + ' → ×' + m[2] + ') · looks change each level');
      if ((m = core.match(/^共 (\d+) 条$/))) return raw.replace(core, m[1] + ' items');
      /* 被 <b> 拆开的碎片：交付 61 木（现有 21.7K）在 DOM 里是 「交付」「61」「木（现有 21.7K）」 */
      if (core === '交付') return raw.replace(core, 'Deliver');
      if (core === '要') return raw.replace(core, 'Needs');
      if ((m = core.match(/^([金木石煤粮])（现有\s*([^）]+)\s*）$/)))
        return raw.replace(core, ({ '金': 'G', '木': 'W', '石': 'S', '煤': 'Coal', '粮': 'F' }[m[1]]) + ' (have ' + m[2] + ')');
      if ((m = core.match(/^份([金木石煤粮])（现有\s*([^）]+)\s*）$/)))
        return raw.replace(core, ({ '金': 'G', '木': 'W', '石': 'S', '煤': 'Coal', '粮': 'F' }[m[1]]) + ' (have ' + m[2] + ')');
      if ((m = core.match(/^份([金木石煤粮])$/)))
        return raw.replace(core, ({ '金': 'G', '木': 'W', '石': 'S', '煤': 'Coal', '粮': 'F' }[m[1]]));
      const U = { '金': 'G', '木': 'W', '石': 'S', '煤': 'Coal', '粮': 'F' };
      if ((m = core.match(/^街面上 (\d+) 人 · 赶去上工 (\d+) 人 · 收工回家 (\d+) 人 · 在屋里 (\d+) 人$/)))
        return raw.replace(core, 'On street ' + m[1] + ' · To work ' + m[2] + ' · Heading home ' + m[3] + ' · Indoors ' + m[4]);
      if ((m = core.match(/^武器库：长矛 (\d+) 支 · 守备力 ([\d.]+)$/)))
        return raw.replace(core, 'Armory: ' + m[1] + ' spears · Defense ' + m[2]);
      if ((m = core.match(/^武 (\d+) · 敏 (\d+) · 智 (\d+)$/)))
        return raw.replace(core, 'Str ' + m[1] + ' · Agi ' + m[2] + ' · Int ' + m[3]);
      if ((m = core.match(/^赏金 (\d+) 金 · 幸福 \+2$/)))
        return raw.replace(core, 'Bounty ' + m[1] + ' G · +2 Joy');
      if ((m = core.match(/^交付\s*(\d+)\s*(.)\s*（现有\s*([^）]+)\s*）$/)))
        return raw.replace(core, 'Deliver ' + m[1] + ' ' + (U[m[2]] || m[2]) + ' (have ' + m[3] + ')');
      if ((m = core.match(/^要\s*(\d+)\s*份(.)\s*（现有\s*([^）]+)\s*）$/)))
        return raw.replace(core, 'Needs ' + m[1] + ' ' + (U[m[2]] || m[2]) + ' (have ' + m[3] + ')');
      if ((m = core.match(/^物流订单 (\d+) \/ (\d+) 单 · 快递员 (\d+)\/(\d+)$/)))
        return raw.replace(core, 'Delivery orders ' + m[1] + ' / ' + m[2] + ' · Couriers ' + m[3] + '/' + m[4]);
      if ((m = core.match(/^路上 · 还有 (\d+) 小时$/))) return raw.replace(core, 'On the road · ' + m[1] + 'h left');
      if ((m = core.match(/^(\d+) \/ (\d+) 格 · 共 (.+) 件$/)))
        return raw.replace(core, m[1] + ' / ' + m[2] + ' slots · ' + m[3] + ' items');
      if ((m = core.match(/^行情 ([\d.]+) 金 · 卖出单价 (\d+) 金 · 全部卖出可得 (\d+) 金$/)))
        return raw.replace(core, 'Market ' + m[1] + ' G · unit price ' + m[2] + ' G · sell all for ' + m[3] + ' G');
      if ((m = core.match(/^卖出 (\d+) 个 · \+(\d+) 金$/)))
        return raw.replace(core, 'Sell ' + m[1] + ' · +' + m[2] + ' G');
      if ((m = core.match(/^第 (\d+) 章 · (.+)$/))) return raw.replace(core, 'Chapter ' + m[1] + ' · ' + (ENX[m[2]] || (window.LH_LOCALE ? window.LH_LOCALE.lex(m[2]) : null) || m[2]));
      if ((m = core.match(/^(\d+) \/ (\d+) 单 · 快递员 (\d+)\/(\d+)$/)))
        return raw.replace(core, m[1] + ' / ' + m[2] + ' orders · couriers ' + m[3] + '/' + m[4]);
      if ((m = core.match(/^(.+) · (\d+)×(\d+) · (\d+) 座 · 门牌 (.+)$/)))
        return raw.replace(core, m[1] + ' · ' + m[2] + '×' + m[3] + ' · ' + m[4] + ' buildings · Nos. ' + m[5].replace(/号/g, ''));
      if ((m = core.match(/^(\d+) 张$/))) return raw.replace(core, m[1] + ' cards');
      if ((m = core.match(/^(\d+) 金$/))) return raw.replace(core, m[1] + ' G');
      if (core.indexOf('金 1 张。') === 0) return raw.replace('金 1 张。', 'G each. ');
      if ((m = core.match(/^全卖 · \+(\d+) 金$/))) return raw.replace(core, 'Sell all · +' + m[1] + ' G');
      if ((m = core.match(/^(买入|卖出) (木材|石料|煤炭|粮食)$/)))
        return raw.replace(core, ENX[m[1]] + ' ' + ENX[m[2]]);
      if ((m = core.match(/^(木材|石料|煤炭|粮食) ([\d.]+) 金$/)))
        return raw.replace(core, ENX[m[1]] + ' ' + m[2] + ' G');
      if ((m = core.match(/^(木材|石料|煤炭|粮食) ×(.+)$/)))
        return raw.replace(core, ENX[m[1]] + ' ×' + m[2]);
      if ((m = core.match(/^木材、石料、煤炭、粮食都收在这里；点格子看行情，可以直接变现。累计收成 (\d+) 份。$/)))
        return raw.replace(core, 'Wood, stone, coal and food are stored here. Tap a slot for prices and sell right away. Harvested so far: ' + m[1] + '.');
      if ((m = core.match(/^上架 (\d+) 个$/))) return raw.replace(core, 'List ' + m[1]);
      if ((m = core.match(/^摊位 (\d+) \/ (\d+) 种$/))) return raw.replace(core, 'Stall ' + m[1] + ' / ' + m[2] + ' kinds');
      if ((m = core.match(/^摊位 (\d+) \/ (\d+) 种 · (.+)$/))) return raw.replace(core, 'Stall ' + m[1] + ' / ' + m[2] + ' kinds · ' + m[3]);
      /* 建筑详情 */
      if ((m = core.match(/^每天：(.+?) · (.+)$/)))
        return raw.replace(core, 'Per day: ' + m[1] + ' · ' + (ENX[m[2]] || m[2]));
      if ((m = core.match(/^每天：(.+)$/))) return raw.replace(core, 'Per day: ' + m[1]);
      if ((m = core.match(/^当前：(.+)$/))) return raw.replace(core, 'Now: ' + m[1]);
      if ((m = core.match(/^岗位：(\d+) \/ (\d+) 人（已满）$/))) return raw.replace(core, 'Jobs: ' + m[1] + ' / ' + m[2] + ' (full)');
      if ((m = core.match(/^缺工人 (\d+)\/(\d+)（空闲 (\d+) 人）$/))) return raw.replace(core, 'Needs workers ' + m[1] + '/' + m[2] + ' (' + m[3] + ' idle)');
      if ((m = core.match(/^(.+) · 正在当(.+)$/))) return raw.replace(core, TRX(m[1]) + ' · working as ' + TRX(m[2]));
      if ((m = core.match(/^已经到顶了（Lv\.(\d+)）。$/))) return raw.replace(core, 'Already maxed (Lv.' + m[1] + ').');
      if ((m = core.match(/^持有门牌号卡 (\d+) 张。$/))) return raw.replace(core, 'Holding ' + m[1] + ' house-no. cards.');
      if ((m = core.match(/^现在叫「(.+)」。持有改名卡 (\d+) 张。$/))) return raw.replace(core, 'Called “' + TRX(m[1]) + '”. Holds ' + m[2] + ' rename cards.');
      if ((m = core.match(/^持有改名卡 (\d+) 张。$/))) return raw.replace(core, 'Holds ' + m[1] + ' rename cards.');
      if ((m = core.match(/^花 ([\d.]+) 金$/))) return raw.replace(core, 'Cost ' + m[1] + ' G');
      if ((m = core.match(/^得 ([\d.]+) 金$/))) return raw.replace(core, 'Get ' + m[1] + ' G');
      if ((m = core.match(/^([\d.]+) 金$/))) return raw.replace(core, m[1] + ' G');
      if ((m = core.match(/^×(\d+) · (\d+) ([木石煤粮].+)$/)))
        return raw.replace(core, '×' + m[1] + ' · ' + m[2] + ' ' + (ENX[m[3]] || m[3]));
      if ((m = core.match(/^第 (\d+) 年 · (春|夏|秋|冬)季行情$/)))
        return raw.replace(core, 'Year ' + m[1] + ' · ' + ['Spring', 'Summer', 'Autumn', 'Winter'][['春', '夏', '秋', '冬'].indexOf(m[2])] + ' market');
      const hit = window.LH_I18N.tr(core);
      if (hit !== core) return raw.replace(core, hit);
      let out = core;
      for (const [a, b] of ENX_WORDS) out = out.split(a).join(b);
      if (out !== core) return raw.replace(core, out);
      return raw;
    }
    /* 把一段 DOM 里的中文文字节点过一遍英文表 */
    function LOC(root) {
      if (!root || !root.nodeType) return;
      if (!(window.LH_I18N && window.LH_I18N.getLang() === 'en')) return;
      try {
        const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
        const nodes = [];
        while (w.nextNode()) nodes.push(w.currentNode);
        for (const n of nodes) {
          const v = n.nodeValue;
          if (!v || !/[\u4e00-\u9fa5]/.test(v)) continue;
          const lead = (v.match(/^\s*/) || [''])[0];
          const tail = (v.match(/\s*$/) || [''])[0];
          const out = TRX(v.trim());
          if (out !== v.trim()) n.nodeValue = lead + out + tail;
        }
        root.querySelectorAll('[title],[placeholder]').forEach(el => {
          ['title', 'placeholder'].forEach(k => {
            const t = el.getAttribute(k);
            if (t && /[\u4e00-\u9fa5]/.test(t)) {
              const o = TRX(t);
              if (o !== t) el.setAttribute(k, o);
            }
          });
        });
      } catch (e) { }
    }
    /* 面板渲染完统一过一次英文（renderPanel 内部会调 renderModify，两层都兜住） */
    const renderPanelRaw = renderPanel, renderModifyRaw = renderModify;
    renderPanel = function () { const r = renderPanelRaw.apply(null, arguments); LOC(panelEl); return r; };
    renderModify = function () { const r = renderModifyRaw.apply(null, arguments); LOC(panelEl); return r; };
    /* 其余各标签页（商店/背包/订单/任务/村民）也是直接写 panel，一并兜住 */
    const _rShop = renderShopPanel, _rBag = renderBagPanel, _rOrders = renderOrdersPanel,
      _rQuest = renderQuestPanel, _rPeople = renderPeople;
    renderShopPanel = function () { const r = _rShop.apply(null, arguments); LOC(panelEl); return r; };
    renderBagPanel = function () { const r = _rBag.apply(null, arguments); LOC(panelEl); return r; };
    renderOrdersPanel = function () { const r = _rOrders.apply(null, arguments); LOC(panelEl); return r; };
    renderQuestPanel = function () { const r = _rQuest.apply(null, arguments); LOC(panelEl); return r; };
    renderPeople = function () { const r = _rPeople.apply(null, arguments); LOC(panelEl); return r; };
    function renderPanel() {
      if (!panelEl) return;
      /* 选中了某座建筑：建造标签下直接显示这座建筑的详情 / 升级 / 拆除 */
      if (state.modifyMode && !state.placing && selBuilding()) { renderModify(); return; }
      const keepScroll = panelEl.scrollTop;
      if (state.placing) {
        const def = FullArt.BUILD[state.placing];
        const dim = dimsOf(state.placing, state.buildRot);
        panelEl.scrollTop = keepScroll;
        let rotHTML = '';
        if (state.placing === 'gate') {
          rotHTML = '<div class="card bcard"><div class="binfo"><div class="n">朝向 <span class="size">' + dim.w + '×' + dim.h + '</span></div>'
            + '<div class="desc">横着放两格宽，竖着放两格高；按 <b>R</b> 也能转。</div></div>'
            + '<div style="display:flex;gap:4px;align-self:center">'
            + '<button class="mini' + (state.buildRot % 2 === 0 ? ' on' : '') + '" data-action="buildRot" data-rot="0">横放</button>'
            + '<button class="mini' + (state.buildRot % 2 === 1 ? ' on' : '') + '" data-action="buildRot" data-rot="1">竖放</button></div></div>'
            + '<div class="card bcard"><div class="binfo"><div class="n">门头风格</div><div class="desc">钢筋 / 木质 / 拱桥，建好后也能换。</div></div>'
            + '<div style="display:flex;gap:4px;align-self:center">'
            + GATE_STYLE_LIST.map(s => '<button class="mini' + (state.gateStyle === s.id ? ' on' : '') + '" data-action="gateStyle" data-style="' + s.id + '">' + s.cn + '</button>').join('')
            + '</div></div>';
        } else if (state.placing === 'gateSide') {
          rotHTML = '<div class="card bcard"><div class="binfo"><div class="n">朝向 · ' + SIDE_GATE_DIRS[state.buildRot % 4].cn + '</div>'
            + '<div class="desc">门朝哪边；按 <b>R</b> 也能转。</div></div>'
            + '<div style="display:flex;gap:4px;align-self:center">'
            + SIDE_GATE_DIRS.map(s => '<button class="mini' + (state.buildRot % 4 === s.id ? ' on' : '') + '" data-action="buildRot" data-rot="' + s.id + '">' + s.cn + '</button>').join('')
            + '</div></div>';
        }
        panelEl.innerHTML = '<div class="hintbox" style="margin:0 0 8px">正在放置 <b>' + def.name + '</b>：'
        + (isEdgeType(state.placing) ? '点道路格（或紧挨道路的草地）立在路边，不占格子，可连续放；' : '点地图上的空草地放置，可连续放；')
        + '点地图左上「取消」退出（电脑按 <b>Esc</b> / 右键也行）。</div>'
          + '<div class="card bcard" data-type="' + state.placing + '"><div class="binfo"><div class="n">' + def.name + ' <span class="size">' + dim.w + '×' + dim.h + '</span></div>'
          + '<div class="out">' + def.out + '</div><div class="desc">' + def.desc + '</div>'
          + '<div class="cost">' + costHTML(def.cost) + '</div></div>'
          + '<div class="bpreview"><img src="' + previewURL(state.placing) + '"></div></div>'
          + rotHTML;
        return;
      }
      const keys = Object.keys(FullArt.BUILD).filter(k => state.buildCat === 'all' || catOf(k) === state.buildCat);
      if (state.buildListMode) {
        const rows = buildings.map(b => {
          const nm = b.customName || ((FullArt.BUILD[b.type] || {}).name || b.type);
          const dn = b.district ? ((state.districts.find(d => d.id === b.district) || {}).name || '') : '';
          return '<div class="card bcard"><div class="binfo"><div class="n">' + nm
            + ' <span class="size">' + b.w + '×' + b.h + '</span></div>'
            + '<div class="desc">位置 (' + b.x + ',' + b.y + ')' + (dn ? (' · ' + dn) : '') + '</div></div>'
            + '<div style="align-self:center"><button class="mini" data-action="locateBuilding" data-id="' + b.id + '">定位</button></div></div>';
        }).join('');
        panelEl.innerHTML = '<div class="buildtools"><button type="button" class="builtlistbtn on" data-action="toggleBuiltList">已建造建筑 <i>'
          + buildings.length + '</i><span>返回建造列表 ›</span></button></div>' + rows;
        panelEl.scrollTop = keepScroll;
        return;
      }
      let html = '<div class="buildtools"><button type="button" class="builtlistbtn" data-action="toggleBuiltList">已建造建筑 <i>'
        + buildings.length + '</i><span>查看与定位 ›</span></button><div class="buildcat">'
        + BUILD_CATS.map(c => '<button type="button" class="catbtn' + (state.buildCat === c.id ? ' on' : '') + '" data-cat="' + c.id + '">' + c.name
          + '<i>' + Object.keys(FullArt.BUILD).filter(k => c.id === 'all' || catOf(k) === c.id).length + '</i></button>').join('')
        + '</div>'
        + '<input id="buildSearch" class="buildsearch" placeholder="搜建筑：伐木、学堂、渔港…" value="' + (state.buildSearch || '').replace(/"/g, '&quot;') + '">'
        + '<div class="buildcount">显示 ' + keys.length + ' 座建筑</div></div>';
      /* 小区规划卡只在「改造」页签出现（建造里不再重复一份） */
      for (const key of keys) {
        const def = FullArt.BUILD[key];
        const lock = lockText(def);
        const canPay = canAfford(def.cost);
        html += '<div class="card bcard' + (lock ? ' locked' : '') + '" data-type="' + key + '">'
          + '<div class="binfo"><div class="n">' + def.name + ' <span class="size">' + def.w + '×' + def.h + '</span></div>'
          + '<div class="out">' + def.out + '</div>'
          + '<div class="desc">' + def.desc + '</div>'
          + (lock ? '<div class="out" style="color:#b0452f">' + lock + '</div>' : '')
          + '<div class="cost"' + (!canPay ? ' style="opacity:.75"' : '') + '>' + costHTML(def.cost) + '</div></div>'
          + '<div class="bpreview"><img loading="lazy" src="' + previewURL(key) + '"></div></div>';
      }
      panelEl.innerHTML = html;
      panelEl.scrollTop = keepScroll;
    }
    if (panelEl) panelEl.addEventListener('input', ev => {
      if (ev.target && ev.target.id === 'buildSearch') {
        const q = ev.target.value.trim().toLowerCase();
        state.buildSearch = ev.target.value;
        let shown = 0;
        panelEl.querySelectorAll('.card.bcard').forEach(card => {
          const def = FullArt.BUILD[card.getAttribute('data-type')] || {};
          const hay = (def.name + ' ' + (def.desc || '') + ' ' + (def.out || '')).toLowerCase();
          const ok = !q || hay.indexOf(q) >= 0;
          card.style.display = ok ? '' : 'none';
          if (ok) shown++;
        });
        const bc = panelEl.querySelector('.buildcount');
        if (bc) bc.textContent = q ? ('搜到 ' + shown + ' 座建筑') : ('显示 ' + shown + ' 座建筑');
      } else if (ev.target && ev.target.id === 'villSearch') {
        const q = ev.target.value.trim();
        let shown = 0;
        panelEl.querySelectorAll('.villname').forEach(el => {
          const ok = !q || (el.textContent || '').indexOf(q) >= 0 || (el.getAttribute('data-job') || '').indexOf(q) >= 0;
          el.style.display = ok ? '' : 'none';
          if (ok) shown++;
        });
        const cnt = panelEl.querySelector('.villcount');
        if (cnt) cnt.textContent = q ? ('找到 ' + shown + ' 位乡亲') : ('共 ' + shown + ' 位乡亲');
      }
    });
    if (panelEl) panelEl.addEventListener('click', ev => {
      if (ev.target.closest('#modUp')) { doUpgrade(); return; }
      if (ev.target.closest('#modDel')) { doDemolish(); return; }
      const act = ev.target.closest('[data-action]');
      if (act) {
        const a = act.getAttribute('data-action');
        if (a === 'exchange') { exchangeTrade(act.getAttribute('data-trade'), act.getAttribute('data-mult')); return; }
        if (a === 'marketStep') { stepMarket(act.getAttribute('data-trade'), parseInt(act.getAttribute('data-step'), 10) || 0); return; }
        if (a === 'deliver') { deliverOrder(act.getAttribute('data-oid')); return; }
        if (a === 'logiSend') { logiDispatch(act.getAttribute('data-lid')); return; }
        if (a === 'logiUpgrade') { logiUpgrade(buildings.find(b => String(b.id) === act.getAttribute('data-bid'))); return; }
        if (a === 'petAdopt') {
          const pp = petsEnsure();
          if (pp.shelter <= 0 && shelterTotalAnimals() <= 0) { toast('收容站里现在没有小家伙'); return; }
          const kind = shelterAdoptOne();
          pp.shelter = Math.min(SHELTER_CAP, pp.shelter);
          state.happy = Math.min(100, state.happy + 3);
          toast('领养了一只' + (SHELTER_SPECIES_NAME[kind] || '小家伙') + '回家，全镇幸福 +3');
          syncHUD(); renderModify();
          return;
        }
        if (a === 'bagSlot') { state.bagSel = act.getAttribute('data-good'); renderBagPanel(); return; }
        if (a === 'bagSell') { sellGood(act.getAttribute('data-good'), act.getAttribute('data-n')); return; }
        if (a === 'stallAdd') { stallAdd(act.getAttribute('data-good'), act.getAttribute('data-n')); return; }
        if (a === 'stallOff') { stallOff(parseInt(act.getAttribute('data-i'), 10) || 0); return; }
        if (a === 'recruit') { recruit(); return; }
        if (a === 'study') { studyAtSchool(parseInt(act.getAttribute('data-vid'), 10)); return; }
        if (a === 'pave') { state.paving = !state.paving; renderModify(); return; }
        if (a === 'renovMode') {
          const m = act.getAttribute('data-mode');
          state.renov = state.renov === m ? null : m;
          state.moveSel = null;
          renderModify();
          updateHint();
          refreshRenovMark();
          if (state.renov) toast('工具已选：' + ((RENOV_TOOLS.find(x => x[0] === state.renov) || [])[1] || ''));
          return;
        }
        if (a === 'buyTicket') { buyTicket(act.getAttribute('data-qty')); return; }
        if (a === 'cancelRenov') { state.renov = null; state.moveSel = null; renderModify(); updateHint(); refreshRenovMark(); return; }
        if (a === 'cancelMoveSel') { state.moveSel = null; renderModify(); return; }
        if (a === 'plan') {
          state.planStage = state.planStage ? null : { step: 1, x1: null, y1: null };
          state.hoverTile = null;
          drawDraft();
          renderPanel(); renderModify();
          if (state.planStage) toast('点地图上小区的左上角');
          return;
        }
        if (a === 'locateDistrict') { locateDistrict(parseInt(act.getAttribute('data-id'), 10)); return; }
        if (a === 'dissolveDistrict') { openDissolveDialog(parseInt(act.getAttribute('data-id'), 10)); return; }
        if (a === 'renameDistrict') { openRenameDistrictDialog(parseInt(act.getAttribute('data-id'), 10)); return; }
        if (a === 'estateStart') { startEstateEdit(parseInt(act.getAttribute('data-id'), 10)); return; }
        if (a === 'estateDone') { endEstateEdit(); return; }
        if (a === 'estateAdd') { assignBuildingToDistrict(parseInt(act.getAttribute('data-bid'), 10), state.estateEdit ? state.estateEdit.did : -1); return; }
        if (a === 'estateRemove') { removeBuildingFromDistrict(parseInt(act.getAttribute('data-bid'), 10)); return; }
        if (a === 'estateLocate') { estateLocate(parseInt(act.getAttribute('data-bid'), 10)); return; }
        if (a === 'estateDoor') { openDoorDialog(parseInt(act.getAttribute('data-bid'), 10)); return; }
        if (a === 'doorEdit') { openDoorDialog(parseInt(act.getAttribute('data-id'), 10)); return; }
        if (a === 'buyEstateCard') { buyEstateCard(); return; }
        if (a === 'useEstateCard') { openEstatePickDialog(); return; }
        if (a === 'buyDoorCard') { buyDoorCard(); return; }
        if (a === 'buyRenameCard') { buyRenameCard(); return; }
        if (a === 'renameBuilding') { openRenameBuildingDialog(parseInt(act.getAttribute('data-id'), 10)); return; }
        if (a === 'toggleBuiltList') { state.buildListMode = !state.buildListMode; renderPanel(); return; }
        if (a === 'expandTown') {
          const bb = buildings.find(x => x.id === parseInt(act.getAttribute('data-id'), 10)) || selBuilding();
          expandTown(bb); return;
        }
        if (a === 'demolishSel') { doDemolish(); return; }
        if (a === 'lampDir') {
          const bb = buildings.find(x => x.id === parseInt(act.getAttribute('data-id'), 10));
          if (!bb || !isEdgeType(bb.type)) return;
          bb.dir = Math.max(0, Math.min(3, parseInt(act.getAttribute('data-dir'), 10) || 0));
          if (state.hour >= 6 && state.hour < 19) { /* 白天直接重烘 */ }
          attachSprite(bb);
          renderPanel();
          toast((bb.type === 'signpost' ? '把指示牌牌面转向了' : bb.type === 'trafficLight' ? '把红绿灯灯面转向了' : '把路灯灯头转向了') + LAMP_DIRS[bb.dir].cn + '。');
          return;
        }
        if (a === 'signText') {
          const bb = buildings.find(x => x.id === parseInt(act.getAttribute('data-id'), 10));
          if (!bb || bb.type !== 'signpost') return;
          const inp = document.getElementById('signTextInput');
          const v = inp ? String(inp.value || '').trim().slice(0, 12) : '';
          bb.customName = v;
          attachSprite(bb);
          renderPanel();
          toast(v ? ('指示牌上写好了「' + v + '」。') : '把指示牌上的字擦干净了。');
          return;
        }
        if (a === 'farmAuto') {
          const fa = farmPlan();
          fa.auto = !fa.auto;
          if (!fa.auto) { fa.crew = Math.max(1, fa.crew); fa.perShift = Math.max(1, fa.perShift); }
          renderModify();
          toast(fa.auto ? '农业管理局：自动排班' : '农业管理局：手动排班');
          return;
        }
        if (a === 'farmAdj') {
          const fa = farmPlan();
          fa.auto = false;
          const k = act.getAttribute('data-k'), d = parseInt(act.getAttribute('data-d'), 10) || 0;
          const min = k === 'crew' ? 0 : (k === 'perShift' ? 1 : 0);
          const max = k === 'crew' ? people.length : (k === 'night' ? Math.max(0, fa.crew) : 6);
          fa[k] = Math.max(min, Math.min(max, (fa[k] | 0) + d));
          if (fa.night > fa.crew) fa.night = fa.crew;
          renderModify();
          return;
        }
        if (a === 'locateBuilding') {
          const b = buildings.find(x => x.id === parseInt(act.getAttribute('data-id'), 10));
          if (!b) return;
          cam.zoom = Math.max(1.2, cam.zoom);
          cam.x = (b.x + b.w / 2) * T - viewW() / cam.zoom / 2;
          cam.y = (b.y + b.h / 2) * T - viewH() / cam.zoom / 2;
          applyCam();
          selectBuilding(b);
          return;
        }
        if (a === 'cropcat') { state.cropCat = act.getAttribute('data-cat'); renderModify(); return; }
        if (a === 'setCrop') { setFarmCrop(selBuilding(), act.getAttribute('data-crop')); return; }
        if (a === 'harvestFarm') { const bb = buildings.find(x => x.id === parseInt(act.getAttribute('data-id'), 10)) || selBuilding(); if (bb) harvestFarm(bb); return; }
        if (a === 'assignWorker') { assignWorker(buildings.find(x => x.id === parseInt(act.getAttribute('data-id'), 10))); return; }
        if (a === 'restWorker') { restWorker(buildings.find(x => x.id === parseInt(act.getAttribute('data-id'), 10)), parseInt(act.getAttribute('data-vid'), 10)); return; }
        if (a === 'buildRot') {
          const r = parseInt(act.getAttribute('data-rot'), 10) || 0;
          if (state.placing) {
            state.buildRot = r;
            renderPanel();
            refreshGhost();
          } else {
            applyGateRot(selBuilding(), r);
          }
          return;
        }
        if (a === 'gateStyle') {
          const st2 = act.getAttribute('data-style') || 'steel';
          state.gateStyle = st2;
          const b2 = selBuilding();
          if (!state.placing && b2 && b2.type === 'gate') {
            b2.gateStyle = st2;
            attachSprite(b2);
            renderModify();
            toast('门头换成' + (GATE_STYLE_LIST.find(s => s.id === st2) || {}).cn);
          } else {
            renderPanel();
            refreshGhost();
          }
          return;
        }
      }
      const cat = ev.target.closest('.catbtn');
      if (cat) { state.buildCat = cat.getAttribute('data-cat'); renderPanel(); return; }
      const card = ev.target.closest('.card.bcard');
      if (card && card.getAttribute('data-type')) {
        const t = card.getAttribute('data-type');
        const lk = lockText(FullArt.BUILD[t]);
        if (lk) { toast(lk); return; }
        clearSel(); state.modifyMode = false; startPlacing(t);
      }
    });

    /* ---- 放置幽灵 ---- */
    const ghost = new Laya.Sprite();
    ghost.alpha = 0.72;
    ghost.visible = false;
    buildLayer.addChild(ghost);
    const ghostBox = new Laya.Sprite();
    ghostBox.visible = false;
    buildLayer.addChild(ghostBox);
    /* ---- 改造工具的地块准星（照原版 drawHover：半透明填色 + 描边，红=不能用） ---- */
    const renovFill = new Laya.Sprite();
    renovFill.alpha = 0.45;
    renovFill.visible = false;
    renovFill.zOrder = 19000;
    world.addChild(renovFill);
    const renovEdge = new Laya.Sprite();
    renovEdge.visible = false;
    renovEdge.zOrder = 19001;
    world.addChild(renovEdge);
    function renovBank(x, y) {
      const solid = (sx, sy) => { const tt = map[sy] && map[sy][sx]; return !!(tt && tt.t !== 'water'); };
      return solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1);
    }
    function refreshRenovMark() {
      const hv = state.hoverTile;
      const mode = state.renov;
      if (!hv || !mode || mode === 'move' || state.placing || state.planStage || state.estateEdit) {
        renovFill.visible = false; renovEdge.visible = false;
        return;
      }
      const t = map[hv.y] && map[hv.y][hv.x];
      if (!t) { renovFill.visible = false; renovEdge.visible = false; return; }
      let ok = false;
      if (mode === 'road') ok = t.t === 'grass' && !t.b;
      else if (mode === 'lawn') ok = t.t === 'road' && !t.b;
      else if (mode === 'water') ok = (t.t === 'grass' || t.t === 'road') && !t.b;
      else if (mode === 'grass') ok = t.t === 'water' && !t.b;
      else if (mode === 'bridge') ok = t.t === 'water' && renovBank(hv.x, hv.y);
      else if (mode === 'unbridge') ok = t.t === 'bridge';
      const fill = ok
        ? (mode === 'water' ? '#5fa8d3' : mode === 'road' ? '#e9c46a' : mode === 'bridge' ? '#a8794c' : mode === 'unbridge' ? '#5fa8d3' : '#7fae4a')
        : '#e06050';
      const edge = ok ? '#fff4c8' : '#ffb0a0';
      const x = hv.x * T, y = hv.y * T;
      renovFill.graphics.clear();
      renovFill.graphics.drawRect(x, y, T, T, fill);
      renovFill.visible = true;
      renovEdge.graphics.clear();
      renovEdge.graphics.drawRect(x + 1, y + 1, T - 2, T - 2, null, edge, 2);
      renovEdge.visible = true;
    }
    window.__refreshRenovMark = refreshRenovMark;
    const ghostCache = {};
    function ghostTex(type, ok, dim) {
      const d = dim || dimsOf(type, state.buildRot);
      const k = type + ':' + d.w + 'x' + d.h + (ok ? ':ok' : ':no');
      if (ghostCache[k]) return ghostCache[k];
      const pad = isEdgeType(type) ? EDGE_PAD : 0;
      const cv = document.createElement('canvas');
      cv.width = d.w * T + pad * 2; cv.height = d.h * T + pad * 2;
      const c = cv.getContext('2d');
      if (pad) c.setTransform(1, 0, 0, 1, pad, pad);
      A.setCtx(c); A.setSeason(state.season);
      FullArt.setArtTime(0);
      FullArt.state.map = map; FullArt.state.phase = 'day'; FullArt.state.hour = 12; FullArt.state.selected = null;
      if (type === 'house') { A.shadow(0, 0, T, T); A.drawHouseBuilding({ type: 'house', houseLevel: 1, x: 0, y: 0 }, 0, 0); }
      else {
        try {
          FullArt.drawBuildingFull({
            id: 5, type, x: 0, y: 0, w: d.w, h: d.h, prodLevel: 1, crop: FullArt.DEFAULT_CROP, growth: 2,
            houseLevel: 1, clinicLevel: 1, gateStyle: state.gateStyle || 'steel', dir: state.buildRot % 4,
            side: state.buildRot % 4, edge: isEdgeType(type)
          });
        } catch (e) { }
      }
      if (!ok) {
        c.globalCompositeOperation = 'source-atop';
        c.fillStyle = 'rgba(200,60,50,.55)';
        c.fillRect(-pad, -pad, cv.width, cv.height);
        c.globalCompositeOperation = 'source-over';
      }
      const u = cv.toDataURL('image/png');
      return (ghostCache[k] = { u, w: cv.width, h: cv.height });
    }
    let ghostPos = { x: -1, y: -1 };
    async function startPlacing(type) {
      if (!FullArt.BUILD[type]) return;
      state.placing = type;
      refreshRenovMark();
      if (type === 'gate' || type === 'gateSide') state.buildRot = 0;
      renderPanel();
      updateHint();
      ghost.visible = true; ghostBox.visible = true;
      ghostPos = {
        x: Math.floor((cam.x + viewW() / cam.zoom / 2) / T),
        y: Math.floor((cam.y + viewH() / cam.zoom / 2) / T)
      };
      toast(isEdgeType(type)
        ? ('点道路格或紧挨道路的草地，把「' + FullArt.BUILD[type].name + '」立在路边 · 点左上「取消」退出')
        : ('点地图上的空草地放置「' + FullArt.BUILD[type].name + '」 · 点左上「取消」退出'));
      await refreshGhost();
    }
    function stopPlacing() {
      state.placing = null;
      ghost.visible = false; ghostBox.visible = false;
      renderPanel();
      updateHint();
      refreshRenovMark();
    }
    async function refreshGhost() {
      if (!state.placing) return;
      const def = FullArt.BUILD[state.placing];
      const dim = dimsOf(state.placing, state.buildRot);
      if (isEdgeType(state.placing)) {
        const hp = state.hoverPx || {};
        const spot = resolveEdgeSpot(ghostPos.x, ghostPos.y, hp.x, hp.y);
        const ok = !!spot && canAfford(def.cost);
        const t = ghostTex(state.placing, ok, { w: 1, h: 1 });
        ghost.texture = await texOf0(t.u);
        ghost.width = t.w; ghost.height = t.h;
        const gx = (spot ? spot.x : ghostPos.x) * T, gy = (spot ? spot.y : ghostPos.y) * T;
        ghost.pos(gx - EDGE_PAD, gy - EDGE_PAD);
        ghostBox.graphics.clear();
        ghostBox.graphics.drawRect(gx, gy, T, T, null, ok ? '#5fbf5a' : '#d0503c', 2);
        return;
      }
      const ok = freeTiles(state.placing, ghostPos.x, ghostPos.y, dim) && canAfford(def.cost);
      const t = ghostTex(state.placing, ok, dim);
      ghost.texture = await texOf0(t.u);
      ghost.width = t.w; ghost.height = t.h;
      ghost.pos(ghostPos.x * T, ghostPos.y * T);
      ghostBox.graphics.clear();
      ghostBox.graphics.drawRect(ghostPos.x * T, ghostPos.y * T, dim.w * T, dim.h * T, null, ok ? '#5fbf5a' : '#d0503c', 2);
    }
    /* 建造中按 R / 点按钮转朝向（大门横竖、侧门四向） */
    async function rotatePlacing() {
      if (!state.placing) return;
      if (state.placing === 'gate') { state.buildRot = ((state.buildRot || 0) + 1) % 2; toast(state.buildRot ? '大门竖放 1×2' : '大门横放 2×1'); }
      else if (state.placing === 'gateSide') {
        state.buildRot = ((state.buildRot || 0) + 1) % 4;
        toast('侧门' + SIDE_GATE_DIRS[state.buildRot].cn);
      } else return;
      renderPanel();
      await refreshGhost();
    }
    /* 建好之后改朝向：先看新尺寸占不占地，再重排贴图 */
    function applyGateRot(b, rot) {
      if (!b) return;
      const dim = dimsOf(b.type, rot);
      const ox = b.x, oy = b.y;
      /* 先把自己的旧格子腾空，避免自己挡自己 */
      for (let dy = 0; dy < b.h; dy++) for (let dx = 0; dx < b.w; dx++) {
        const t = tileOf(b.x + dx, b.y + dy);
        if (t && t.b === b) { t.t = 'grass'; t.b = null; }
      }
      if (!freeTiles(b.type, ox, oy, dim)) {
        for (let dy = 0; dy < b.h; dy++) for (let dx = 0; dx < b.w; dx++) {
          const t = tileOf(b.x + dx, b.y + dy);
          if (t) { t.t = 'built'; t.b = b; }
        }
        toast('这块地方不够大，转不过来');
        return;
      }
      b.w = dim.w; b.h = dim.h;
      if (b.type === 'gate') b.gateStyle = b.gateStyle || 'steel';
      if (b.type === 'gateSide') b.dir = Math.max(0, Math.min(3, rot | 0));
      for (let dy = 0; dy < b.h; dy++) for (let dx = 0; dx < b.w; dx++) {
        const t = tileOf(b.x + dx, b.y + dy);
        if (t) { t.t = 'built'; t.b = b; }
      }
      if (b.sprite) { b.sprite.width = b.w * T; b.sprite.height = b.h * T; }
      attachSprite(b);
      renderModify(); renderPanel();
    }
    function texOf0(url) {
      if (texCache[url]) return Promise.resolve(texCache[url]);
      return Laya.loader.load([url]).then(() => {
        const t = new Laya.Texture(Laya.loader.getRes(url));
        /* 地面贴图是 2 倍烘焙、缩一半显示，必须线性过滤才和原版一样细腻 */
        try { if (Laya.FilterMode) t.filterMode = Laya.FilterMode.Bilinear; } catch (e) { }
        return (texCache[url] = t);
      });
    }

    function screenToTile(sx, sy) {
      const wx = (sx + cam.x * cam.zoom) / cam.zoom;
      const wy = (sy + cam.y * cam.zoom) / cam.zoom;
      return { x: Math.floor(wx / T), y: Math.floor(wy / T) };
    }

    function pickRoadTile() {
      for (let i = 0; i < 300; i++) {
        const x = ri(0, COLS - 1), y = ri(0, ROWS - 1);
        if (isRoad(x, y)) return { x, y };
      }
      return { x: 15, y: 12 };
    }

    /* ---- 人流分布：按 6×6 格的占用打分，别把人都堆在一处、也别让半张地图空着 ---- */
    const OCC_CELL = 6;
    const occKey = (x, y) => Math.floor(x / OCC_CELL) + ':' + Math.floor(y / OCC_CELL);
    function occupancyMap() {
      const m = new Map();
      const bump = (wx, wy) => { const k = occKey(wx / T, wy / T); m.set(k, (m.get(k) || 0) + 1); };
      for (const p2 of people) if (!p2.inside) bump(p2.px, p2.py);
      for (const p of performers) bump(p.px, p.py);
      return m;
    }
    const occAt = (m, tx, ty) => m.get(occKey(tx, ty)) || 0;
    /* 在候选里挑一处人最少的（同分随机），把人流摊开 */
    function pickSparse(list, posOf, occ, tries) {
      if (!list.length) return null;
      const m = occ || occupancyMap();
      const n = Math.min(list.length, tries || 8);
      let best = null, bestS = 1e9;
      for (let i = 0; i < n; i++) {
        const it = list[ri(0, list.length - 1)];
        const p = posOf(it);
        const s = occAt(m, p.x / T, p.y / T) + rnd() * 0.8;
        if (s < bestS) { bestS = s; best = it; }
      }
      return best;
    }
    /* 抽一批路格，挑最空的那个当落脚点 */
    function pickRoadTileSparse() {
      const m = occupancyMap();
      let best = null, bestS = 1e9;
      for (let i = 0; i < 24; i++) {
        const t = pickRoadTile();
        const s = occAt(m, t.x, t.y) + rnd() * 0.8;
        if (s < bestS) { bestS = s; best = t; }
      }
      return best || pickRoadTile();
    }
    /* 庙门口附近的路格（香客从这里冒出来、香客也只从住得近的人里挑） */
    function roadTilesNear(x0, y0, rad) {
      const out = [];
      for (let y = Math.max(0, y0 - rad); y <= Math.min(map.length - 1, y0 + rad); y++) {
        for (let x = Math.max(0, x0 - rad); x <= Math.min(map[0].length - 1, x0 + rad); x++) {
          if (isRoad(x, y)) out.push({ x, y });
        }
      }
      return out;
    }
    function roadTileNearTemple(rad) {
      const temples = buildings.filter(b => b.type === 'temple' && venueDoor(b));
      if (!temples.length) return null;
      const d = venueDoor(temples[ri(0, temples.length - 1)]);
      if (!d) return null;
      const list = roadTilesNear(d.x, d.y, rad || 5);
      return list.length ? list[ri(0, list.length - 1)] : null;
    }

    const vTex = tex.slice(1);
    const people = [];
    const clampTile = (v, max) => Math.max(0, Math.min(max - 1, Math.round(Number(v) || 0)));
    const srcList = SAVE && Array.isArray(SAVE.villagers) && SAVE.villagers.length ? SAVE.villagers : null;
    const personCount = srcList ? Math.min(srcList.length, 600) : VILLAGERS;
    const LOOKS = lookList();
    const LOOK_AT = {};
    LOOKS.forEach((l, i) => { LOOK_AT[lookKey(l)] = i; });

    /* ---- 作息：住处 / 上班地点 / 门口的路格 ---- */
    let housesList = buildings.filter(isResidence);
    let worksList = buildings.filter(b => ((FullArt.BUILD[b.type] || {}).jobs || 0) > 0);
    function doorOf(b) {
      if (!b) return null;
      if (b._door !== undefined) return b._door;
      let best = null, bestD = 1e9;
      for (let r = 1; r <= 5 && !best; r++) {
        for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
          const x = b.x + dx, y = b.y + dy;
          if (!isRoad(x, y)) continue;
          const d = Math.abs(dx) + Math.abs(dy);
          if (d < bestD) { bestD = d; best = { x, y }; }
        }
      }
      b._door = best;
      return best;
    }
    function homeOfWork(v, i) {
      let work = null;
      if (v && v.assigned != null) work = buildings.find(b => b.id === v.assigned) || null;
      if (!work && v && v.jobType) work = buildings.find(b => b.type === v.jobType) || null;
      if (!work && worksList.length) work = worksList[i % worksList.length];
      const home = housesList.length ? housesList[(i * 7 + 3) % housesList.length] : null;
      return { work, home };
    }

    function spawnPerson(v, idx) {
      const i = idx != null ? idx : people.length;
      const s = new Laya.Sprite();
      const lookIdx = (v && v.look && LOOK_AT[lookKey(v.look)] != null) ? LOOK_AT[lookKey(v.look)] : ri(0, LOOKS.length - 1);
      s.texture = vTex[lookIdx * FRAMES_PER_LOOK];
      s.width = VW; s.height = VH;
      let t0 = pickRoadTile();
      if (v && v.tx != null && v.ty != null) {
        const sx = clampTile(v.tx, COLS), sy = clampTile(v.ty, ROWS);
        const tile = map[sy] && map[sy][sx];
        if (tile && (tile.t === 'road' || tile.t === 'plaza')) t0 = { x: sx, y: sy };
      }
      const px = t0.x * T + T / 2, py = t0.y * T + T / 2;
      s.pos(px - V_OX, py - V_OY);
      s.zOrder = py;
      world.addChild(s);
      const hw = homeOfWork(v, i);
      const strollOk = (personCount <= 12 ? (i < 2) : (i % 17 === 0));
      /* 一部分人回家前会在楼下站一会儿（楼道口透口气、跟邻居搭话），楼门口才有人味 */
      const porchOk = (i % 3 === 0);
      people.push({
        s, lookIdx, tx: t0.x, ty: t0.y, px, py, spd: 22 + rnd() * 26, moving: false, anim: rnd() * 3, strollOk: strollOk, porchOk: porchOk,
        name: v ? v.name : null, vid: v ? v.id : null, home: hw.home, work: hw.work, mode: null, inside: false,
        goal: null, path: null, hj: (rnd() * 1.4 - 0.7), stuck: 0, wslot: i + ri(0, 5), idx: i, hold: 0, lastFarm: null,
        /* 开局人在屋里：街上只会有出门办事的那几个人 */
        inside: true
      });
      s.visible = false;
    }
    /* 开局只放存档里的村民；新镇不放测试人群，人靠「招募」一位位加 */
    for (let i = 0; i < personCount; i++) spawnPerson(srcList ? srcList[i] : (VILS[i] || null), i);

    /* 把地图上所有建筑（默认房屋 / 存档里的 249 栋）都生成为贴图精灵 */
    for (const b of buildings) await attachSprite(b);

    /* 相机 */
    const viewW = () => Laya.stage.width || vw;
    const viewH = () => Laya.stage.height || vh;
    const cam = {
      x: W / 2 - viewW() / 2, y: H / 2 - viewH() / 2,
      zoom: parseFloat(new URLSearchParams(location.search).get('zoom') || '') || 1
    };
    function applyCam() {
      cam.zoom = Math.max(0.35, Math.min(2.4, cam.zoom));
      cam.x = Math.max(0, Math.min(W - viewW() / cam.zoom, cam.x));
      cam.y = Math.max(0, Math.min(H - viewH() / cam.zoom, cam.y));
      world.scale(cam.zoom, cam.zoom);
      world.pos(-cam.x * cam.zoom, -cam.y * cam.zoom);
      drawRadar();
    }
    /* 手机横竖屏切换 / 浏览器工具栏收起：舞台跟着容器重新量一次，画面不拉伸 */
    let relayoutT = 0;
    function relayoutView() {
      const host = document.getElementById('layaHost') || document.getElementById('mapWrap');
      if (!host) return;
      const r = host.getBoundingClientRect();
      const w = Math.max(260, Math.round(r.width)), h = Math.max(200, Math.round(r.height));
      if (Math.abs(w - viewW()) < 2 && Math.abs(h - viewH()) < 2) return;
      try { Laya.stage.size(w, h); } catch (e) { }
      try { layoutRadar(); } catch (e) { }
      applyCam();
    }
    window.addEventListener('resize', () => { clearTimeout(relayoutT); relayoutT = setTimeout(relayoutView, 160); });
    window.addEventListener('orientationchange', () => setTimeout(relayoutView, 320));
    /* 指针坐标换算：Laya 的 stageX/Y 在这套布局里带页面偏移，统一用 DOM 事件自己算 */
    function localXY(ev) {
      const r = canvas.getBoundingClientRect();
      const kx = (Laya.stage.width || r.width) / r.width;
      const ky = (Laya.stage.height || r.height) / r.height;
      return { x: (ev.clientX - r.left) * kx, y: (ev.clientY - r.top) * ky };
    }
    /* ---- 地图控制（照原版）：拖动平移、滚轮上下、Shift+滚轮左右；缩放走「放大/原图」按钮与雷达 ＋ / － ---- */
    let panInfo = null, downPt = null;
    function mapZoomStep(dir) {
      cam.zoom = Math.max(0.35, Math.min(2.4, cam.zoom * (dir > 0 ? 1.2 : 1 / 1.2)));
      const hv = state.hoverTile;
      applyCam();
      if (hv) {
        const cx = (hv.x + .5) * T, cy = (hv.y + .5) * T;
        cam.x = cx - viewW() / cam.zoom / 2;
        cam.y = cy - viewH() / cam.zoom / 2;
        applyCam();
      }
      const lb = document.getElementById('btnMapZoom');
      if (lb) lb.textContent = cam.zoom > 1.1 ? '原图' : '放大';
    }
    let mapZoomed = false;
    /* 双指捏合缩放：手机上没有滚轮，用两根手指的距离比换缩放，中点处的世界坐标保持不动 */
    const touchPts = new Map();
    let pinch = null;
    canvas.addEventListener('pointerdown', ev => {
      const p = localXY(ev);
      touchPts.set(ev.pointerId, p);
      if (touchPts.size === 2) {
        const [a, b] = [...touchPts.values()];
        const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        pinch = {
          d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, z0: cam.zoom, mid,
          wx: cam.x + mid.x / cam.zoom, wy: cam.y + mid.y / cam.zoom
        };
        panInfo = null; downPt = null;
        return;
      }
      panInfo = { x: p.x, y: p.y, t: Date.now(), drag: false, cx: cam.x, cy: cam.y };
      downPt = p;
    });
    canvas.addEventListener('pointermove', ev => {
      const p = localXY(ev);
      if (touchPts.has(ev.pointerId)) touchPts.set(ev.pointerId, p);
      if (pinch && touchPts.size >= 2) {
        const [a, b] = [...touchPts.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y) || 1;
        const z = Math.max(0.35, Math.min(2.4, pinch.z0 * d / pinch.d0));
        cam.zoom = z;
        cam.x = pinch.wx - pinch.mid.x / z;
        cam.y = pinch.wy - pinch.mid.y / z;
        applyCam();
        updateHint();
        return;
      }
      if (panInfo) {
        const dx = p.x - panInfo.x, dy = p.y - panInfo.y;
        if (Math.hypot(dx, dy) > 6) panInfo.drag = true;
        if (panInfo.drag) {
          cam.x = panInfo.cx - dx / cam.zoom;
          cam.y = panInfo.cy - dy / cam.zoom;
          applyCam();
        }
      }
      state.hoverTile = screenToTile(p.x, p.y);
      state.hoverPx = { x: p.x, y: p.y };
      updateHint();
      refreshRenovMark();
      if (state.placing && state.hoverTile) {
        const t = state.hoverTile;
        if (t.x !== ghostPos.x || t.y !== ghostPos.y) { ghostPos = t; refreshGhost(); }
      }
    });
    canvas.addEventListener('pointerleave', () => { state.hoverTile = null; updateHint(); refreshRenovMark(); });
    canvas.addEventListener('pointerup', ev => {
      touchPts.delete(ev.pointerId);
      if (touchPts.size < 2) pinch = null;
      const info = panInfo; panInfo = null;
      const p = localXY(ev);
      const moved = downPt ? Math.hypot(p.x - downPt.x, p.y - downPt.y) : 99;
      downPt = null;
      if (!info) return;
      if (info.drag || moved > 6 || Date.now() - info.t > 700) return;   /* 拖动画面 / 长按不算点击 */
      const t = screenToTile(p.x, p.y);
      window.__LASTCLICK = { sx: p.x, sy: p.y, t };
      if (state.placing) {
        const type = state.placing;
        const r = placeBuilding(type, t.x, t.y, false, p.x, p.y);
        toast(r.ok ? '已建好「' + FullArt.BUILD[type].name + '」' : r.msg);
        renderPanel();
        if (r.ok) { ghostPos = { x: -1, y: -1 }; refreshGhost(); }
      } else {
        onTileClick(t);
      }
      refreshRenovMark();
    });
    canvas.addEventListener('pointercancel', ev => { touchPts.delete(ev.pointerId); if (touchPts.size < 2) pinch = null; });
    canvas.addEventListener('wheel', ev => {
      if (!state || Math.abs(ev.deltaY) < 0.5) return;
      ev.preventDefault();
      cam.y += ev.deltaY * 1.2;
      if (ev.shiftKey) cam.x += ev.deltaY * 0.4;
      applyCam();
      if (state.hoverTile) updateHint();
    }, { passive: false });
    /* 「放大 / 原图」按钮：跟原版一样 1× ↔ 1.45×，对准鼠标处或选中建筑 */
    const mapZoomBtn = document.getElementById('btnMapZoom');
    if (mapZoomBtn) mapZoomBtn.addEventListener('click', () => {
      mapZoomed = !mapZoomed;
      cam.zoom = mapZoomed ? 1.45 : 1;
      const hv = state.hoverTile, sb = selBuilding();
      if (hv) {
        cam.x = (hv.x + .5) * T - viewW() / cam.zoom / 2;
        cam.y = (hv.y + .5) * T - viewH() / cam.zoom / 2;
      } else if (sb) {
        cam.x = (sb.x + sb.w / 2) * T - viewW() / cam.zoom / 2;
        cam.y = (sb.y + sb.h / 2) * T - viewH() / cam.zoom / 2;
      } else if (!mapZoomed) { cam.x = 0; cam.y = 0; }
      applyCam();
      mapZoomBtn.textContent = mapZoomed ? '原图' : '放大';
      updateHint();
    });

    /* ---- 手机：面板做成底部抽屉（点标签拉起、点关闭/遮罩收起） ---- */
    {
      const isPhone = () => window.matchMedia('(max-width:960px), (max-height:520px)').matches;
      const sheetOpen = () => document.body.classList.contains('sheet-open');
      const setSheet = v => {
        document.body.classList.toggle('sheet-open', !!v);
        if (v && panelEl) { try { panelEl.scrollTop = 0; } catch (e) { } }
      };
      const backdrop = document.getElementById('msheetBackdrop');
      if (backdrop) backdrop.addEventListener('click', () => setSheet(false));
      const closeBtn = document.getElementById('btnSheetClose');
      if (closeBtn) closeBtn.addEventListener('click', () => setSheet(false));
      document.querySelectorAll('aside .tabs button').forEach(b => {
        b.addEventListener('click', () => { if (isPhone()) setSheet(true); }, true);
      });
      const bq = document.getElementById('btnBuildQuick');
      if (bq) bq.addEventListener('click', () => { if (isPhone()) setSheet(true); }, true);
      /* 手机上把地图区域拉满：抽屉打开时面板自己滚动即可 */
      window.addEventListener('resize', () => { if (!isPhone() && sheetOpen()) setSheet(false); });
      window.__SHEET = { open: () => setSheet(true), close: () => setSheet(false), isOpen: sheetOpen };
    }

    /* ---- 放置交互：跟着鼠标的幽灵 + 点击落地 ---- */
    function toast(msg) {
      const el = document.getElementById('toast');
      if (!el) return;
      el.textContent = (typeof TRX === 'function') ? TRX(msg) : msg;
      el.classList.add('on');
      clearTimeout(toast._t);
      toast._t = setTimeout(() => el.classList.remove('on'), 1900);
    }
    /* ---- PC 大号鼠标指针（照原版 initCursors：奶白箭头 + 黄色热区箭头） ---- */
    function cursorArrowURL(size, fill, edge) {
      const c = document.createElement('canvas');
      c.width = c.height = size;
      const g = c.getContext('2d');
      const s = size / 32;
      g.scale(s, s);
      g.beginPath();
      g.moveTo(4, 2); g.lineTo(4, 25); g.lineTo(10, 20); g.lineTo(14, 30);
      g.lineTo(18.6, 28.2); g.lineTo(14.6, 18.4); g.lineTo(23, 18.4);
      g.closePath();
      g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 2.5; g.shadowOffsetX = 1; g.shadowOffsetY = 1;
      g.fillStyle = fill; g.fill();
      g.shadowColor = 'transparent';
      g.lineJoin = 'round'; g.lineWidth = 2.6; g.strokeStyle = edge; g.stroke();
      return 'url(' + c.toDataURL('image/png') + ') ' + Math.round(4 * s) + ' ' + Math.round(2 * s) + ', auto';
    }
    function initCursors() {
      let fine = true;
      try { fine = !!(window.matchMedia && window.matchMedia('(hover:hover) and (pointer:fine)').matches); } catch (e) { }
      if (!fine) return;
      const arrow = cursorArrowURL(36, '#fff8de', '#231507');
      const hot = cursorArrowURL(36, '#ffd04a', '#3a2106');
      let st2 = document.getElementById('lhCursors');
      if (!st2) { st2 = document.createElement('style'); st2.id = 'lhCursors'; document.head.appendChild(st2); }
      st2.textContent =
        'body,#mapWrap,#layaHost,#layaHost canvas,.mapwrap,canvas{cursor:' + arrow + ' !important;}' +
        'button,a,[data-action],.card,.bcard,.catbtn,.bagslot,.tab,.tabs button,.tbtn,label,' +
        '.builtrow,.workerline button,.dialog button,#radarWrap,#radarToggle,.vsort,' +
        'input[type=checkbox],input[type=range],summary{cursor:' + hot + ' !important;}' +
        'input[type=text],input[type=search],input[type=number],textarea{cursor:text;}' +
        'button[disabled],.card.locked,.mini[disabled],.big[disabled]{cursor:not-allowed !important;}';
    }
    initCursors();

    /* 资源/文字飞行动画（照原版 flyResource / floatText，用 DOM 做，不占 Laya 绘制） */
    function worldToScreen(wx, wy) {
      const r = canvas.getBoundingClientRect();
      const kx = r.width / (Laya.stage.width || r.width);
      return { x: r.left + (wx - cam.x) * cam.zoom * kx, y: r.top + (wy - cam.y) * cam.zoom * kx };
    }
    function floatText(tx, ty, text, color) {
      const p = worldToScreen(tx, ty);
      const el = document.createElement('div');
      el.className = 'lh-float';
      el.textContent = text;
      el.style.cssText = 'position:fixed;left:' + p.x + 'px;top:' + p.y + 'px;transform:translate(-50%,-50%);' +
        'font:900 15px/1 "Microsoft YaHei",sans-serif;color:' + (color || '#ffe08a') + ';' +
        'text-shadow:0 0 3px #2a1a0c,1px 1px 0 #2a1a0c;pointer-events:none;z-index:9998;transition:all .9s ease-out;opacity:1';
      document.body.appendChild(el);
      requestAnimationFrame(() => {
        el.style.top = (p.y - 42) + 'px';
        el.style.opacity = '0';
      });
      setTimeout(() => el.remove(), 950);
    }
    function flyResource(kind, amount, tx, ty) {
      const dst = document.querySelector('.resitem[data-res="' + kind + '"]');
      const p = worldToScreen((tx + .5) * T, (ty + .5) * T);
      const el = document.createElement('div');
      el.style.cssText = 'position:fixed;left:' + p.x + 'px;top:' + p.y + 'px;width:12px;height:12px;border-radius:50%;' +
        'background:' + (RES_COLOR[kind] || '#ffe08a') + ';box-shadow:0 0 6px rgba(0,0,0,.45);pointer-events:none;z-index:9999;' +
        'transition:all .62s cubic-bezier(.4,.1,.7,1);opacity:.95';
      document.body.appendChild(el);
      let dx = p.x, dy = p.y;
      if (dst) { const r = dst.getBoundingClientRect(); dx = r.left + r.width / 2; dy = r.top + r.height / 2; }
      requestAnimationFrame(() => {
        el.style.left = (dx - 6) + 'px';
        el.style.top = (dy - 6) + 'px';
        el.style.transform = 'scale(.55)';
        el.style.opacity = '.2';
      });
      setTimeout(() => {
        el.remove();
        if (dst) { dst.classList.remove('bump'); void dst.offsetWidth; dst.classList.add('bump'); }
      }, 650);
    }
    canvas.addEventListener('contextmenu', ev => {
      if (state.placing) { ev.preventDefault(); stopPlacing(); }
    });
    /* Esc / 手机上的「取消」按钮走同一套：先退出当前这一步操作 */
    function escapeAction() {
      if (state.planStage) { state.planStage = null; drawDraft(); renderPanel(); renderModify(); updateHint(); toast('取消小区规划'); return; }
      if (state.estateEdit) { endEstateEdit(); return; }
      if (state.placing) { stopPlacing(); toast('已取消放置'); return; }
      if (state.renov) { state.renov = null; state.moveSel = null; renderModify(); updateHint(); refreshRenovMark(); toast('已退出改造工具'); return; }
      clearSel(); state.modifyMode = false;
    }
    window.addEventListener('keydown', ev => {
      if (ev.key === 'Escape') {
        escapeAction();
      }
      /* R 键：建造时转朝向（大门横竖、侧门四向）——照原版 */
      if ((ev.key === 'r' || ev.key === 'R') && state.placing) {
        const tg = ev.target;
        if (tg && (tg.tagName === 'INPUT' || tg.tagName === 'TEXTAREA')) return;
        ev.preventDefault();
        rotatePlacing();
      }
    });

    /* 小地图 */
    const radar = document.getElementById('radar');
    const radarCtx = radar ? radar.getContext('2d') : null;
    let radarBox = null;
    if (radar) {
      /* 小地图按地图长宽比定尺寸，横版地图不会再上下留黑边 */
      radarBox = layoutRadar();
    }
    /* 缩放下限：整张地图刚好铺满视野（原版 minCamZoom 同义） */
    const minCamZoom = () => Math.max(0.2, Math.min(viewW() / W, viewH() / H));
    /* 雷达重绘比较重（整张地面缩略图 + 每栋建筑一个矩形），合并到 ~10fps */
    let radarTimer = null, radarDirty = false;
    function drawRadar() {
      if (!radarCtx || !radarBox) return;
      radarDirty = true;
      if (radarTimer) return;
      radarTimer = setTimeout(() => { radarTimer = null; if (radarDirty) { radarDirty = false; drawRadarNow(); } }, 90);
    }
    /* 雷达配色照原版 RADAR_TERRAIN：草地绿、路米色、水蓝、桥棕、树深绿、石灰、花浅绿 */
    const RADAR_TERRAIN = {
      grass: '#6f9f45', road: '#b9a98a', water: '#3f7fa6', bridge: '#a8794c',
      tree: '#41602f', rock: '#8b9293', flower: '#8fb45a', plaza: '#c3b391', built: '#6f9f45'
    };
    function drawRadarNow() {
      if (!radarCtx || !radarBox) return;
      const w = radar.width, h = radar.height;
      const sx = w / COLS, sy = h / ROWS;
      radarCtx.setTransform(1, 0, 0, 1, 0, 0);
      radarCtx.clearRect(0, 0, w, h);
      radarCtx.fillStyle = '#16220f';
      radarCtx.fillRect(0, 0, w, h);
      /* 地形：一格一个色块（原版就是这么画的，看得清树/石/水的分布） */
      for (let y = 0; y < ROWS; y++) {
        const row = map[y];
        if (!row) continue;
        for (let x = 0; x < COLS; x++) {
          const tile = row[x];
          if (!tile) continue;
          radarCtx.fillStyle = RADAR_TERRAIN[tile.t] || '#5b6b46';
          radarCtx.fillRect(x * sx, y * sy, Math.ceil(sx), Math.ceil(sy));
        }
      }
      /* 建筑：浅色块 + 顶边深色，缩略图上像一座座小房子 */
      for (const b of buildings) {
        const edge = b.w === 1 && b.h === 1 && ['lamp', 'signpost', 'trafficLight'].includes(b.type);
        radarCtx.fillStyle = edge ? '#6b5a3a' : '#e3cf9a';
        radarCtx.fillRect(b.x * sx, b.y * sy, Math.max(1.5, b.w * sx), Math.max(1.5, b.h * sy));
        radarCtx.fillStyle = edge ? '#3b3222' : '#8a6b39';
        radarCtx.fillRect(b.x * sx, b.y * sy, Math.max(1.5, b.w * sx), Math.max(1, 1));
      }
      /* 村民：2px 亮点（原版用 state.villagers 的 x/y，这里用当场坐标） */
      radarCtx.fillStyle = '#ffd76e';
      for (const p of people) {
        if (p.inside) continue;
        radarCtx.fillRect(p.px / W * w - 1, p.py / H * h - 1, 2, 2);
      }
      /* 当前视野：黄框 */
      const vwWorld = viewW() / cam.zoom, vhWorld = viewH() / cam.zoom;
      radarCtx.strokeStyle = '#ffe08a';
      radarCtx.lineWidth = 2;
      radarCtx.strokeRect(cam.x / W * w, cam.y / H * h, vwWorld / W * w, vhWorld / H * h);
      const zl = document.getElementById('radarZoom');
      const zNow = Math.max(minCamZoom(), Math.min(2, cam.zoom || 1));
      if (zl) zl.textContent = (Math.abs(zNow - 1) < 0.02 ? '1' : (zNow < 0.1 ? zNow.toFixed(2) : zNow.toFixed(1))) + '×';
      const zin = document.getElementById('radarZoomIn'), zout = document.getElementById('radarZoomOut');
      if (zin) zin.disabled = zNow >= 1.99;
      if (zout) zout.disabled = zNow <= minCamZoom() + 0.001;
    }
    /* ＋/－：以当前视野中心为轴缩放，最小到看全图，最大 2×
       等比步长 1.25 会跨过 1.0（读档窄长地图下限 0.5 时 0.9766→1.22 跳档），
       这里在「当前值与下一步分处 1 的两侧」时直接吸附到 1.0，保证任何地图都能调回 1×。 */
    function radarZoomStep(dir) {
      const cx = cam.x + viewW() / cam.zoom / 2, cy = cam.y + viewH() / cam.zoom / 2;
      const cur = Math.max(minCamZoom(), Math.min(2, cam.zoom));
      let next = Math.max(minCamZoom(), Math.min(2, dir > 0 ? cur * 1.25 : cur / 1.25));
      /* 跨越 1.0（或已经很接近）就精确落到 1.0，不再跳过这一档 */
      if ((cur < 1 && next >= 1) || (cur > 1 && next <= 1) || Math.abs(next - 1) < 0.05) next = 1;
      cam.zoom = next;
      cam.x = cx - viewW() / cam.zoom / 2;
      cam.y = cy - viewH() / cam.zoom / 2;
      applyCam();
      drawRadar();
    }
    (function bindRadarZoom() {
      const zin = document.getElementById('radarZoomIn');
      const zout = document.getElementById('radarZoomOut');
      if (zin) zin.addEventListener('click', ev => { ev.stopPropagation(); if (!zin.disabled) radarZoomStep(1); });
      if (zout) zout.addEventListener('click', ev => { ev.stopPropagation(); if (!zout.disabled) radarZoomStep(-1); });
      const wrap = document.getElementById('radarWrap');
      const tog = document.getElementById('radarToggle');
      let collapsed = false;
      try { collapsed = localStorage.getItem('lovehome_laya_radarcol') === '1'; } catch (e) {}
      const paintTog = () => {
        if (!wrap || !tog) return;
        wrap.classList.toggle('collapsed', collapsed);
        tog.textContent = collapsed ? '🗺' : '▾';
        tog.title = collapsed ? '展开雷达地图' : '收起雷达地图';
      };
      paintTog();
      if (tog) tog.addEventListener('click', ev => {
        ev.stopPropagation();
        collapsed = !collapsed;
        try { localStorage.setItem('lovehome_laya_radarcol', collapsed ? '1' : '0'); } catch (e) {}
        paintTog();
      });
    })();
    /* 雷达：照原版 —— 按住拖动是挪小地图这块面板本身（位置记住），
       松手时如果没拖动就当作点击，把视野跳到那一点。 */
    if (radar) {
      const wrap = document.getElementById('radarWrap');
      const box = document.getElementById('mapWrap');
      const pos = { x: null, y: null };
      try {
        const p = JSON.parse(localStorage.getItem('lovehome_laya_radarpos') || 'null');
        if (p && isFinite(p.x) && isFinite(p.y)) { pos.x = p.x; pos.y = p.y; }
      } catch (e) { }
      function applyPos() {
        if (!wrap || !box) return;
        if (pos.x == null) { wrap.style.left = ''; wrap.style.top = ''; wrap.style.right = ''; return; }
        const bw = box.clientWidth, bh = box.clientHeight, w = wrap.offsetWidth, h = wrap.offsetHeight;
        pos.x = Math.max(0, Math.min(Math.max(0, bw - w), pos.x));
        pos.y = Math.max(0, Math.min(Math.max(0, bh - h), pos.y));
        wrap.style.left = pos.x + 'px';
        wrap.style.top = pos.y + 'px';
        wrap.style.right = 'auto';
      }
      applyPos();
      window.addEventListener('resize', applyPos);
      if (wrap && box) {
        let drag = null;
        wrap.addEventListener('pointerdown', ev => {
          if (ev.target && ev.target.closest && ev.target.closest('#radarToggle, #radarZoomBtns')) return;
          ev.preventDefault();
          const br = box.getBoundingClientRect(), wr = wrap.getBoundingClientRect();
          if (pos.x == null) { pos.x = wr.left - br.left; pos.y = wr.top - br.top; }
          drag = { sx: ev.clientX, sy: ev.clientY, x0: pos.x, y0: pos.y, moved: false };
          wrap.classList.add('dragging');
          try { wrap.setPointerCapture(ev.pointerId); } catch (e) { }
        });
        wrap.addEventListener('pointermove', ev => {
          if (!drag) return;
          ev.preventDefault();
          const dx = ev.clientX - drag.sx, dy = ev.clientY - drag.sy;
          if (!drag.moved && Math.hypot(dx, dy) > 5) drag.moved = true;
          if (!drag.moved) return;
          pos.x = drag.x0 + dx; pos.y = drag.y0 + dy;
          applyPos();
        });
        const stop = ev => {
          if (!drag) return;
          const moved = drag.moved;
          drag = null;
          wrap.classList.remove('dragging');
          try { wrap.releasePointerCapture(ev.pointerId); } catch (e) { }
          if (moved) {
            try { localStorage.setItem('lovehome_laya_radarpos', JSON.stringify({ x: Math.round(pos.x), y: Math.round(pos.y) })); } catch (e) { }
            return;
          }
          /* 点一下：视野中心挪到这里 */
          const r = radar.getBoundingClientRect();
          const nx = Math.max(0, Math.min(1, (ev.clientX - r.left) / (r.width || 1)));
          const ny = Math.max(0, Math.min(1, (ev.clientY - r.top) / (r.height || 1)));
          cam.x = nx * W - viewW() / cam.zoom / 2;
          cam.y = ny * H - viewH() / cam.zoom / 2;
          applyCam(); drawRadar();
        };
        wrap.addEventListener('pointerup', stop);
        wrap.addEventListener('pointercancel', () => { drag = null; wrap.classList.remove('dragging'); });
      }
    }
    applyCam();

    /* 顶栏 / 时间 */
    const $ = id => document.getElementById(id);
    const fmt = n => {
      const en = (window.LH_I18N ? window.LH_I18N.getLang() : 'zh') === 'en';
      const v = Number(n) || 0;
      if (en) {
        const units = [[1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'K']];
        for (const [u, s] of units) if (Math.abs(v) >= u) return (v / u).toFixed(1) + s;
        return String(Math.round(v));
      }
      return v >= 10000 ? (v / 10000).toFixed(1) + '万' : String(v);
    };
    /* 把动画/面板钩子交给前面的宝箱逻辑 */
    CHEST_UI.fly = flyResource; CHEST_UI.float = floatText; CHEST_UI.hud = syncHUD; CHEST_UI.repaint = repaintGround; CHEST_UI.toast = toast;
    CHEST_UI.quest = (typeof runQuestChecks === 'function') ? runQuestChecks : null;
    if (typeof saveNow === 'function') CHEST_UI.save = saveNow;
    const SEASON_EN = ['Spring', 'Summer', 'Autumn', 'Winter'];
    function en18() { return !!(window.LH_I18N && window.LH_I18N.getLang() === 'en'); }
    function syncHUD() {
      if ($('dayChip')) $('dayChip').textContent = (en18() ? ('Day ' + state.day) : ('第 ' + state.day + ' 天'));
      if ($('phaseChip')) $('phaseChip').textContent = ((state.hour >= 19 || state.hour < 6)
        ? (en18() ? '🌙 Night ' : '🌙 夜晚 ') : (en18() ? '☀ Day ' : '☀ 白天 ')) + String(state.hour).padStart(2, '0') + ':00';
      if ($('seasonChip')) $('seasonChip').textContent = en18() ? (SEASON_EN[state.season] || SEASON_NAME[state.season]) : SEASON_NAME[state.season];
      if ($('weatherChip')) {
        const wn = WEATHER_NAME[state.season][state.weather];
        const wEn = { '晴': 'Clear', '雨': 'Rain', '风': 'Wind', '雪': 'Snow' }[wn] || wn;
        $('weatherChip').textContent = (en18() ? wEn : wn) + (XMAS ? (' · ' + (en18() ? FEST.chipEn : FEST.chipZh)) : '');
      }
      if ($('rCoins')) $('rCoins').textContent = fmt(state.coins);
      if ($('rWood')) $('rWood').textContent = fmt(state.wood);
      if ($('rStone')) $('rStone').textContent = fmt(state.stone);
      if ($('rCoal')) $('rCoal').textContent = fmt(state.coal);
      if ($('rFood')) $('rFood').textContent = fmt(state.food);
      if ($('rPop')) $('rPop').textContent = state.pop + '/' + state.bed;
      if ($('rHappy')) $('rHappy').textContent = state.happy;
      if ($('rPros')) $('rPros').textContent = state.pros;
      if ($('goalMini')) {
        /* 照原版 updateHUD：小镇目标·阶段：繁荣 x / 目标 · 改造券 N 张 · 仓储上限 M */
        const tiers = [{ name: '初级', goal: 120 }, { name: '中级', goal: 50000 }, { name: '高级', goal: 1000000 }];
        let idx = 0;
        for (let i = 0; i < tiers.length; i++) {
          if (state.pros >= tiers[i].goal) idx = Math.min(i + 1, tiers.length - 1); else { idx = i; break; }
        }
        const t = tiers[idx];
        const tierEn = ['Beginner', 'Growing', 'Famous'][idx] || t.name;
        /* 仓储：每座仓库 1000 为基数，仓库每升一级再 +25% 容量；入仓量 = min(总量, 上限) */
        let cap = 0;
        for (const b of buildings) if (b.type === 'warehouse') cap += Math.round(1000 * lvMulOf(bLvOf(b)));
        state.wstore = state.wstore || { wood: 0, stone: 0, coal: 0, food: 0 };
        let stored = 0;
        for (const k of ['wood', 'stone', 'coal', 'food']) {
          const v = Math.min(Number(state[k]) || 0, cap);
          state.wstore[k] = v;
          stored += v;
        }
        state.cap = cap;
        $('goalMini').innerHTML = (en18() ? ('Town goal · ' + tierEn + ': prosperity ') : ('小镇目标·' + t.name + '：繁荣 '))
          + '<span>' + state.pros + '</span> / ' + fmt(t.goal)
          + '<span style="color:#cfe2ff;margin-left:12px">' + (en18() ? ('Cards ' + (state.tickets | 0)) : ('改造券 ' + (state.tickets | 0) + ' 张')) + '</span>'
          + '<span style="color:#ffd86a;margin-left:12px" title="' + (en18() ? 'How much warehouses can hold; the rest sits on the ground' : '仓库里存得住的上限；超出的东西只能堆在地上') + '">'
          + (en18() ? 'Storage ' : '仓储 ') + fmt(stored) + ' / ' + fmt(cap) + '</span>';
      }
      try { updateQuestUI(); refreshAIFab(); } catch (e) {}
    }
    /* 图上的悬停提示条（#hint）：放置 / 规划 / 改造 / 建筑 / 地块，跟原版一致 */
    const TILE_CN = { grass: '空地', road: '石板路', water: '水面', plaza: '广场', bridge: '小桥', tree: '树', rock: '石头', flower: '野花', built: '建筑' };
    /* 地图上的「取消」条：放置 / 小区规划 / 改造工具时出现，手机上不用 Esc 也能退出 */
    function syncActBar() {
      const bar = document.getElementById('actBar');
      if (!bar) return;
      const nEl = document.getElementById('abName'), sEl = document.getElementById('abSub');
      let name = '', sub = '';
      if (state.placing) {
        const def = FullArt.BUILD[state.placing] || {};
        name = '放置「' + (def.name || '') + '」';
        sub = '点地图上空地放下';
      } else if (state.planStage) {
        name = '小区规划';
        sub = state.planStage.step === 1 ? '点这块地的左上角' : '点右下角';
      } else if (state.estateEdit) {
        const d = districtById(state.estateEdit.did);
        name = '正在改造「' + (d ? districtLabel(d) : '小区') + '」';
        sub = '点绿框建筑移入小区';
      } else if (state.renov && state.renov !== 'move') {
        name = (RENOV_TOOLS.find(x => x[0] === state.renov) || [])[1] || '改造';
        sub = '点地图格子施工';
      }
      if (nEl) nEl.textContent = name;
      if (sEl) sEl.textContent = sub;
      bar.classList.toggle('on', !!name);
    }
    document.addEventListener('click', ev => {
      const btn = ev.target && ev.target.closest ? ev.target.closest('#abCancel') : null;
      if (!btn) return;
      ev.preventDefault();
      ev.stopPropagation();
      escapeAction();
    });
    function updateHint() {
      syncActBar();
      const el = document.getElementById('hint');
      if (!el) return;
      if (state.planStage) {
        el.style.display = 'block';
        el.textContent = '小区规划 · 点这块地的' + (state.planStage.step === 1 ? '左上角' : '右下角') + ' · 点左上「取消」退出';
        return;
      }
      if (state.estateEdit) {
        const d = districtById(state.estateEdit.did);
        el.style.display = 'block';
        el.textContent = '正在改造「' + (d ? districtLabel(d) : '小区') + '」· 点绿框建筑即可移入 · 地图上方「完成改造」收工';
        return;
      }
      if (state.renov && state.renov !== 'move') {
        const label = (RENOV_TOOLS.find(x => x[0] === state.renov) || [])[1] || '改造';
        el.style.display = 'block';
        el.textContent = label + '·点击地图格子（' + (RENOV_COST[state.renov] || 1) + ' 张券，现有 ' + (state.tickets | 0) + ' 张）· 点左上「取消」退出';
        return;
      }
      if (state.placing) {
        const def = FullArt.BUILD[state.placing] || {};
        const rotTip = state.placing === 'gate'
          ? ' · 按 R 切换横放 2×1 / 竖放 1×2'
          : (state.placing === 'gateSide' ? ' · 当前' + SIDE_GATE_DIRS[(state.buildRot || 0) % 4].cn + ' · 按 R 转动朝向' : '');
        el.style.display = 'block';
        el.textContent = '放置「' + (def.name || '') + '」 · 点击草地 · 点左上「取消」退出' + rotTip;
        return;
      }
      const hv = state.hoverTile;
      if (!hv) { el.style.display = 'none'; el.textContent = ''; return; }
      const tile = tileOf(hv.x, hv.y);
      const b = tile && tile.b;
      if (b) {
        const def = FullArt.BUILD[b.type] || {};
        let t = (b.customName || def.name || b.type) + ' · ' + (def.out || '');
        if (isResidence(b)) t = (b.customName || (TOWER_CAP[b.type] ? (FullArt.BUILD[b.type] || {}).name || '住宅' : '住宅')) + (TOWER_CAP[b.type] ? (' · ' + bLvOf(b) + ' 层') : '') + ' · 床位 ' + resCapOf(b) + ' 人';
        if (b.type === 'gateSide') t += ' · ' + SIDE_GATE_DIRS[(b.dir | 0) % 4].cn + ' · 按 R 转动';
        if (b.harvestReady) t += ' · 成熟可收，点击收获';
        if (def.jobs) t += ' · 岗位 ' + (Array.isArray(b.workers) ? b.workers.length : (b.workers | 0)) + '/' + def.jobs;
        el.style.display = 'block'; el.textContent = t;
        return;
      }
      if (!tile) { el.style.display = 'none'; el.textContent = ''; return; }
      const cn = TILE_CN[tile.t] || tile.t;
      const tail = (tile.t === 'tree' || tile.t === 'rock' || tile.t === 'flower') ? ' · 点击采集' : ' · 点击查看';
      el.style.display = 'block';
      el.textContent = cn + tail;
    }
    function endDay() {
      state.day++;
      /* 原版每天 30% 概率在草地上刷一只宝箱（最多 3 只） */
      if (Math.random() < 0.3) spawnChest(false);
      /* 树 / 石头 / 野花按原版天数慢慢长回来 */
      if (Array.isArray(state.regrow) && state.regrow.length) {
        let grew = 0;
        state.regrow = state.regrow.filter(r => {
          if (state.day < r.day) return true;
          const t = tileOf(r.x, r.y);
          if (t && !t.b && t.t === 'grass') { t.t = r.t; grew++; return false; }
          return false;
        });
        if (grew) repaintGround();
      }
      /* 新的一天：镇口重新贴三张订单 */
      state.orders = []; state.ordersDone = false; genOrders(3);
      /* 摊位上摆着的东西清晨慢慢卖出去 */
      tickStall();
      /* 物流：住家清晨下单 */
      if (logiCompany()) { logiSpawn(true); if (Math.random() < 0.4) logiSpawn(true); }
      /* 宠物店 / 收容站 / 卫生院 */
      try { petTick(); patientTick(); } catch (e) { console.error(e); }
      /* 收容站清晨收容新来的小动物（原版每天一次，有工人值守才收） */
      try { shelterDailyIntake(); shelterReconcile(); } catch (e) { console.error(e); }
      const workers = state.pop;
      state.wood += workers * 2; state.stone += workers; state.food += workers * 2; state.coins += workers * 3;
      /* 每座建筑的日产（数值照原版，产能等级每级 +25%） */
      for (const b of buildings) {
        const lvMul = 1 + Math.min(9, Math.max(0, (parseInt(b.prodLevel, 10) || 1) - 1)) * 0.25;
        const lvN = (v) => Math.max(0, Math.round(v * lvMul));
        /* 小店 / 餐馆 / 娱乐：照原版按「每天进账 income 金」结算，等级每级 +25%；
           有人值守才算全款，缺人只做半价生意（店照样开着，但赚不满） */
        const sdef = shopDefOf(b);
        if (sdef) {
          const shopBase = shopIncomeAt(b, bLvOf(b));
          const bdef = FullArt.BUILD[b.type] || {};
          const wn = Array.isArray(b.workers) ? b.workers.length : (b.workers | 0);
          const staffed = !(bdef.jobs > 0) || wn > 0;
          state.coins += staffed ? shopBase : Math.max(1, Math.round(shopBase * 0.5));
          continue;
        }
        switch (b.type) {
          case 'lumber':   state.wood += lvN(4); break;
          case 'quarry':   state.stone += lvN(3); break;
          case 'coalMine': state.coal += lvN(2); break;
          case 'bakery':
            if (state.food >= 2) { state.food -= 2; state.coins += lvN(12); }
            break;
          case 'market':   state.coins += lvN(Math.floor(state.pop / 2) + 2); break;
          case 'school':   state.happy += lvN(4); break;
          case 'clinic':   state.happy += lvN(6); break;
          case 'petHospital':
            state.happy += lvN(6); state.pros = (state.pros | 0) + lvN(6);
            petsEnsure().vetCured = (petsEnsure().vetCured | 0) + (1 + Math.floor(Math.random() * 2)) + Math.round((lvMul - 1) * 2);
            break;
          case 'weapon': {
            /* 武器工厂：有工人就每天打 1 支矛，库满自动停工 */
            const ar = armoryEnsure();
            const ww = Array.isArray(b.workers) ? b.workers.length : (b.workers | 0);
            if (ww > 0 && ar.spear < ARMORY_CAP) ar.spear++;
            break;
          }
          case 'ranch': {
            /* 养殖场：饲养员隔天去赶一只鸡、一头牛回来，栏里就此添丁，粮 +5/天 */
            state.livestock = state.livestock || { chicken: 0, cow: 0 };
            const rw = Array.isArray(b.workers) ? b.workers.length : (b.workers | 0);
            if (rw > 0) {
              const next = state.nextBuyAnimal === 'cow' ? 'cow' : 'chicken';
              state.livestock[next] = (Number(state.livestock[next]) || 0) + 1;
              state.nextBuyAnimal = next === 'chicken' ? 'cow' : 'chicken';
              if (CHEST_UI && CHEST_UI.toast) CHEST_UI.toast('养殖场添了' + (next === 'cow' ? '一头牛' : '一只鸡'));
            }
            state.food += lvN(5);
            break;
          }
          case 'park':     state.happy += lvN(5); break;
          case 'hotel':    state.coins += lvN(25); break;
          case 'inn':      state.coins += lvN(11); break;
          case 'farm': {
            const crop = FullArt.CROPS[b.crop] || FullArt.CROPS[FullArt.DEFAULT_CROP];
            if (!b.harvestReady) {
              b.growth = (b.growth || 0) + 1;
              if (b.growth >= crop.days) { b.growth = crop.days; b.harvestReady = true; }
              attachSprite(b);
            }
            break;
          }
        }
      }

      state.food = Math.max(0, state.food - Math.ceil(state.pop / 2));
      state.happy = Math.max(0, Math.min(100, state.happy + (state.food > state.pop ? 1 : -2)));
      let bPros = 0;
      for (const b of buildings) bPros += (FullArt.BUILD[b.type] || {}).pros || 0;
      /* 读档进来的镇子已经繁荣几千，不能按新镇公式压回 120 */
      if (SAVE) state.pros = Math.max(0, state.pros + Math.max(0, bPros - bPros0));
      else state.pros = Math.min(120, Math.floor(state.pop / 2) + bPros);
      bPros0 = bPros;
      state.weather = rnd() > 0.7 ? 1 - state.weather : 0;
      /* 有空房就有人搬进来 */
      if (state.bed > state.pop && rnd() > 0.35) state.pop++;
      /* 节日档期：每天一份礼物（元旦/春节发红包，端午送粽子，中秋送月饼…） */
      if (XMAS) {
        const G = FEST.giftZh;
        const pre = (en18() ? (FEST.en + ' gift: ') : (FEST.zh + '礼物：'));
        const gifts = [
          () => { state.coins += 40 + ri(0, 40); toast(pre + G[0]); },
          () => { state.food += 20 + ri(0, 15); toast(pre + G[1]); },
          () => { state.wood += 15 + ri(0, 10); toast(pre + G[2]); },
          () => { state.happy = Math.min(100, state.happy + 6); toast(pre + G[3] + (en18() ? ' (Joy +6)' : '，幸福 +6')); }
        ];
        gifts[ri(0, gifts.length - 1)]();
      }
    }
    /* ---- 昼夜换色：跨过 19 点 / 6 点重烘地面与夜景窗光 ---- */
    let lastNight = nightNow();
    let bPros0 = 0;
    for (const b of buildings) bPros0 += (FullArt.BUILD[b.type] || {}).pros || 0;
    function refreshNight() {
      const now = nightNow();
      if (now === lastNight) return;
      lastNight = now;
      nightFadeTarget = now ? 1 : 0;
      nightLayer.visible = true;              /* 淡出期间还要看得见，靠 alpha 收 */
      if (now) nightLayer.alpha = Math.max(nightLayer.alpha, 0);
      if (xmasLight) xmasLight.visible = now;
      if (now) { try { nightRaid(); } catch (e) { console.error(e); } refreshNightLayer(true); }
      /* 人不用再抬到蒙版之上：夜景蒙版本来就压在人和游客上面（原来那行 +10000 会让夜里行人亮得像白天） */
      for (const p2 of people) p2.s.zOrder = Math.round(p2.py) + 40;
    }

    /* ---- 推进 4 小时的过渡：大字提示 + 时间变化，再加一层整屏天色薄幕 ---- */
    let stepFxTimer = null;
    const isEnNow = () => (document.body && document.body.dataset && document.body.dataset.lang === 'en');
    function showStepFx(fromH, toH, day) {
      const el = $('stepFx');
      if (!el) return;
      const en = isEnNow();
      const hh = (n) => (n < 10 ? '0' + n : '' + n) + ':00';
      el.innerHTML = '<div class="sfxbox"><div class="sfbig">' + (en ? '+4 HOURS' : '+4 小时') + '</div>'
        + '<div class="sfsm">' + (en ? ('Day ' + day + ' · ') : ('第 ' + day + ' 天 · '))
        + hh(fromH) + ' → ' + hh(toH) + '</div></div>';
      el.classList.remove('hidden');
      const box = el.firstChild;
      if (box) { box.style.animation = 'none'; void box.offsetWidth; box.style.animation = ''; }
      clearTimeout(stepFxTimer);
      stepFxTimer = setTimeout(function () { el.classList.add('hidden'); }, 1750);
    }
    /* 天色薄幕：入夜/天亮时整屏掠一层靛蓝或暖金，普通一步只是轻轻一亮 */
    function skyWash(kind) {
      const el = $('skyWash');
      if (!el) return;
      el.style.transition = 'none';
      if (kind === 'night') {
        el.style.background = 'radial-gradient(circle at 50% 42%, rgba(26,34,78,.62), rgba(5,8,22,.9))';
        el.style.opacity = '0.85';
      } else if (kind === 'day') {
        el.style.background = 'radial-gradient(circle at 50% 42%, rgba(255,222,150,.5), rgba(255,170,80,.78))';
        el.style.opacity = '0.72';
      } else {
        el.style.background = 'radial-gradient(circle at 50% 45%, rgba(255,244,210,.2), rgba(120,90,40,.34))';
        el.style.opacity = '0.55';
      }
      void el.offsetWidth;
      el.style.transition = 'opacity ' + (kind === 'step' ? '.62s' : '1.25s') + ' ease-out';
      el.style.opacity = '0';
    }
    /* 夜景蒙版淡入淡出（原来是硬切，推一步天黑得发愣） */
    let nightFadeTarget = nightNow() ? 1 : 0;
    function nightFadeTick(dt) {
      const a = nightLayer.alpha;
      if (Math.abs(a - nightFadeTarget) < 0.02) {
        if (a !== nightFadeTarget) nightLayer.alpha = nightFadeTarget;
        if (nightFadeTarget === 0 && nightLayer.visible) nightLayer.visible = false;
        return;
      }
      nightLayer.alpha = a + (nightFadeTarget - a) * Math.min(1, dt * 3.2);
    }

    function advance(h) {
      const prevHour = state.hour;
      const prevDay = state.day;
      const prevNightNow = nightNow();
      state.hour += h;
      if (typeof logiTick === 'function' && logiTick(h)) { if (curTab === 'orders') renderOrdersPanel(); }
      while (state.hour >= 24) { state.hour -= 24; endDay(); }
      /* ---- 游客消费结算（数值层）：按 4 小时一步、白天结算，公式照原版 ----
         钱在这里一次算清；表演层的游客只是把「这一步来了几位」演出来，绝不重复进账。 */
      if (PERF_ON && typeof venueList === 'function') {
        const venues = venueList();
        const dayNow = ((prevHour % 24) >= 6 && (prevHour % 24) < 20);
        if (venues.length && dayNow) {
          const pros = Math.max(0, Number(state.pros) || 0);
          const agencies = buildings.filter(b => b.type === 'travelAgency').length;
          const cap = Math.min(venues.length * 2, 3 + Math.floor(pros / 40));
          const waveMul = 1 + Math.min(1.2, 0.4 * agencies);
          const n = Math.max(1, Math.min(cap, Math.round(cap * (0.35 + Math.min(0.45, pros / 300)) * (0.85 + Math.random() * 0.3) * waveMul)));
          const unit = Math.max(1, Math.round((2 + Math.min(8, Math.floor(pros / 25))) * (1 + Math.min(0.45, 0.15 * agencies))));
          const pay = n * unit;
          state.coins = Math.floor((state.coins || 0) + pay);
          if (typeof queuePerfWave === 'function') queuePerfWave(Math.min(n, 3));
          state.stats = state.stats || {};
          state.stats.visitorIncome = (state.stats.visitorIncome || 0) + pay;
        }
      }
      syncHUD();
      refreshNight();
      /* 过渡演出：大字 + 时间飞过，跨昼夜时整屏换一次天色 */
      showStepFx(prevHour % 24, state.hour % 24, state.day);
      const nowNightNow = nightNow();
      if (nowNightNow !== prevNightNow) skyWash(nowNightNow ? 'night' : 'day');
      else skyWash('step');
      runQuestChecks();
      /* 每天 08:00 起一卦（同一天只起一次） */
      if (state.hour >= 8 && state.hour < 12 && !guaToday()) drawGua(false);
      try { if (state.day !== prevDay) pushLog('进入第 ' + state.day + ' 天'); } catch (e) { }
      try { sfx(state.day !== prevDay ? 'day' : 'click'); } catch (e) { }
      try { autoSaveSoon(); } catch (e) { }
    }
    syncHUD();

    const btnNext = $('btnNext');
    if (btnNext) btnNext.onclick = () => { advance(4); autoReset(); };
    const btnAuto = $('btnAuto');
    /* 自动推进：按钮上直接显示还有几秒到下一次（原来只写「自动 · 开」，看不出节奏） */
    const AUTO_MS = 25000;
    let autoTimer = null, autoNextAt = 0;
    function paintAuto() {
      if (!btnAuto) return;
      const en = (window.LH_I18N ? window.LH_I18N.getLang() : 'zh') === 'en';
      if (!autoTimer) { btnAuto.textContent = en ? 'Auto · Off' : '自动 · 关'; btnAuto.classList.remove('on'); return; }
      const left = Math.max(0, Math.ceil((autoNextAt - performance.now()) / 1000));
      btnAuto.textContent = en ? ('Auto · On ' + left + 's') : ('自动 · 开 ' + left + 's');
      btnAuto.classList.add('on');
    }
    function autoReset() { if (autoTimer) autoNextAt = performance.now() + AUTO_MS; paintAuto(); }
    function autoStop() {
      if (autoTimer) { clearInterval(autoTimer); autoTimer = null; }
      autoNextAt = 0; paintAuto();
    }
    function autoStart() {
      autoStop();
      autoNextAt = performance.now() + AUTO_MS;
      autoTimer = setInterval(() => {
        const now = performance.now();
        if (now < autoNextAt) { paintAuto(); return; }
        autoNextAt = now + AUTO_MS;
        paintAuto();
        try { advance(4); } catch (e) { console.error(e); }
      }, 250);
      paintAuto();
    }
    if (btnAuto) btnAuto.onclick = () => { if (autoTimer) autoStop(); else autoStart(); };
    paintAuto(); /* 开机就按当前语言把「自动 · 关 / Auto · Off」写上 */

    /* ---- 点建筑：农田收成 / 看信息 ---- */
    const HOUSE_NAME = ['农舍', '平房', '楼房', '别墅', '豪华别墅', '城堡'];
    function harvestFarm(b) {
      const crop = FullArt.CROPS[b.crop] || FullArt.CROPS[FullArt.DEFAULT_CROP];
      const gm = (state.gua && state.gua.day === state.day && +state.gua.mul) ? +state.gua.mul : 1;
      const got = Math.round(crop.yield * (1 + ((b.prodLevel || 1) - 1) * 0.25) * gm);
      state.food += got;
      b.growth = 0; b.harvestReady = false;
      attachSprite(b);
      state.stats.harvested = (state.stats.harvested || 0) + got;
      syncHUD();
      toast('收了 ' + crop.name + '，粮 +' + got);
      runQuestChecks();
    }
    /* ================= 小区规划（照原版：划一块地起名，范围内建筑自动编号） ================= */
    const DOOR_EXEMPT = { lamp: 1, trafficLight: 1, signpost: 1, flower: 1, park: 1 };
    const DISTRICT_NEAR_PAD = 4;         /* 小区范围外 4 格内的建筑可以归入 */
    const ESTATE_CARD_PRICE = 260;
    const DOOR_CARD_PRICE = 120;
    const BUILD_RENAME_PRICE = 220;
    const DISTRICT_CN_MAX = 8;
    const doorApplicable = (b) => !!b && !DOOR_EXEMPT[b.type];
    const needsDoorNo = (b) => doorApplicable(b) && b.type !== 'gate' && b.type !== 'gateSide';
    const districtLabel = (d) => String((d && d.name) || '').trim() || '小区';
    const districtById = (id) => state.districts.find(d => d.id === id) || null;
    const estateCards = () => Math.max(0, state.estateCards | 0);
    const doorCards = () => Math.max(0, state.doorCards | 0);
    const renameCards = () => Math.max(0, state.renameCards | 0);
    const isEditing = (did) => !!(state.estateEdit && state.estateEdit.did === did);
    function districtOf(b) { return b && b.district != null ? districtById(b.district) : null; }
    function districtTint(d) {
      let i = state.districts.findIndex(x => x.id === (d && d.id));
      if (i < 0) i = Math.abs(Number(d && d.id) || 0);
      return DISTRICT_TINTS[i % DISTRICT_TINTS.length];
    }
    function districtBuildings(d) { return d ? buildings.filter(b => b.district === d.id) : []; }
    function districtDoorRange(d) {
      const n = districtBuildings(d).map(b => Number(b.doorNo)).filter(v => isFinite(v) && v > 0);
      return n.length ? { min: Math.min.apply(null, n), max: Math.max.apply(null, n) } : null;
    }
    function districtUsedDoorNos(d, exceptId) {
      const set = {};
      for (const b of buildings) {
        if (!d || b.district !== d.id || b.id === exceptId) continue;
        const k = String(b.doorNo || '').trim();
        if (k) set[k] = true;
      }
      return set;
    }
    function nextDoorNo(d) {
      const used = districtUsedDoorNos(d);
      let n = 1;
      while (used[String(n)]) n++;
      return String(n);
    }
    const doorLabel = (b) => { const s = String((b && b.doorNo) || '').trim(); return s ? s + ' 号' : ''; };
    const buildingAddress = (b) => { const d = districtOf(b); return d ? (districtLabel(d) + (b.doorNo ? ' · ' + doorLabel(b) : '')) : ''; };
    function districtNearby(d) {
      if (!d) return [];
      const x0 = d.x * T, y0 = d.y * T, x1 = (d.x + d.w) * T, y1 = (d.y + d.h) * T;
      const pad = DISTRICT_NEAR_PAD * T;
      return buildings.filter(b => {
        if (b.district === d.id || !doorApplicable(b)) return false;
        const bx0 = b.x * T, by0 = b.y * T, bx1 = (b.x + b.w) * T, by1 = (b.y + b.h) * T;
        const dx = Math.max(x0 - bx1, 0, bx0 - x1);
        const dy = Math.max(y0 - by1, 0, by0 - y1);
        return Math.hypot(dx, dy) <= pad;
      });
    }

    /* ---- 视觉：淡色地块 + 会呼吸的边框 + 四角小勾 + 名牌（Graphics 实时画，不烘贴图） ---- */
    const labelCache = {};
    async function labelTex(text, edit) {
      const key = (edit ? 'e:' : 'n:') + text;
      if (labelCache[key]) return labelCache[key];
      const probe = document.createElement('canvas').getContext('2d');
      probe.font = 'bold 11px "Microsoft YaHei", sans-serif';
      const w = Math.ceil(probe.measureText(text).width) + 15;
      const cv = document.createElement('canvas');
      cv.width = w; cv.height = 17;
      const c = cv.getContext('2d');
      c.font = 'bold 11px "Microsoft YaHei", sans-serif';
      c.textBaseline = 'middle';
      c.fillStyle = edit ? 'rgba(74,50,8,.90)' : 'rgba(30,52,20,.84)';
      c.fillRect(0, 0, w, 17);
      c.strokeStyle = edit ? 'rgba(255,228,150,.9)' : 'rgba(170,226,130,.75)';
      c.lineWidth = 1;
      c.strokeRect(0.5, 0.5, w - 1, 16);
      c.fillStyle = edit ? '#ffe9a8' : '#dff5c4';
      c.fillText(text, 7, 9);
      const tex = await texOf0(cv.toDataURL('image/png'));
      return (labelCache[key] = { tex, w, h: 17 });
    }
    function ensureChild(d, key, layer, z) {
      let s = d[key];
      if (!s) { s = new Laya.Sprite(); s.zOrder = z; layer.addChild(s); d[key] = s; }
      return s;
    }
    function buildDistrictVisual(d) {
      const x = d.x * T, y = d.y * T, w = d.w * T, h = d.h * T;
      const tint = districtTint(d);
      const editing = isEditing(d.id);
      /* 地块底色（呼吸靠 alpha 动画） */
      const g = ensureChild(d, 'gsp', districtLayer, -600);
      g.graphics.clear();
      g.graphics.drawRect(0, 0, w, h, editing ? '#ffcf3f' : tint.fill);
      g.pos(x, y);
      g.alpha = editing ? 0.32 : 0.10;
      /* 边框 + 四角小勾 */
      const f = ensureChild(d, 'fsp', districtLayer, -590);
      f.graphics.clear();
      const stroke = editing ? '#ffe26e' : ('rgba(' + tint.strokeRgb + ',1)');
      const lw = editing ? 3.6 : 3;
      /* 先压一圈暗线，雪地和绿地上都看得清边界 */
      f.graphics.drawRect(1.5, 1.5, w - 3, h - 3, null, editing ? 'rgba(96,64,10,.45)' : 'rgba(26,48,20,.5)', lw + 3);
      f.graphics.drawRect(1.5, 1.5, w - 3, h - 3, null, stroke, lw);
      f.graphics.drawRect(5, 5, w - 10, h - 10, null, stroke, 1.2);
      const cl = 13;
      f.graphics.drawLine(2, 2 + cl, 2, 2, stroke, lw);
      f.graphics.drawLine(2, 2, 2 + cl, 2, stroke, lw);
      f.graphics.drawLine(w - 2 - cl, 2, w - 2, 2, stroke, lw);
      f.graphics.drawLine(w - 2, 2, w - 2, 2 + cl, stroke, lw);
      f.graphics.drawLine(2, h - 2 - cl, 2, h - 2, stroke, lw);
      f.graphics.drawLine(2, h - 2, 2 + cl, h - 2, stroke, lw);
      f.graphics.drawLine(w - 2 - cl, h - 2, w - 2, h - 2, stroke, lw);
      f.graphics.drawLine(w - 2, h - 2, w - 2, h - 2 - cl, stroke, lw);
      f.pos(x, y);
      f.alpha = editing ? 0.95 : 0.86;
      /* 名牌：单独一层，压在建筑之上 */
      const lbl = ensureChild(d, 'lsp', labelLayer, 9800);
      lblTexPending(d, lbl, x, y, editing);
    }
    function lblTexPending(d, lbl, x, y, editing) {
      labelTex(districtLabel(d), editing).then(t => {
        if (lbl.destroyed) return;
        lbl.texture = t.tex;
        lbl.width = t.w; lbl.height = t.h;
        lbl.pos(x + 6, y + 6);
      });
    }
    /* 小区内的建筑：平时跟小区同色轻轻套一圈，改造态变金色并标门牌号 */
    const memberG = new Laya.Sprite();
    memberG.zOrder = 9500;
    markLayer.addChild(memberG);
    function drawMemberFrames() {
      memberG.graphics.clear();
      for (const d of state.districts) {
        const editing = isEditing(d.id);
        const tint = districtTint(d);
        for (const b of buildings) {
          if (b.district !== d.id) continue;
          const x = b.x * T + 3, y = b.y * T + 3, w = b.w * T - 6, h = b.h * T - 6;
          if (editing) memberG.graphics.drawRect(x, y, w, h, 'rgba(255,214,90,.16)', 'rgba(255,240,170,.95)', 2.2);
          else memberG.graphics.drawRect(x, y, w, h, 'rgba(' + tint.rgb + ',.06)', 'rgba(' + tint.strokeRgb + ',.55)', 1.5);
        }
        if (editing) {
          for (const b of districtNearby(d)) {
            const x = b.x * T + 2, y = b.y * T + 2, w = b.w * T - 4, h = b.h * T - 4;
            memberG.graphics.drawRect(x, y, w, h, 'rgba(90,210,140,.12)', 'rgba(120,232,160,.9)', 1.8);
          }
        }
      }
      syncDoorTags();
    }
    /* 改造态：把门牌号直接标在建筑上 */
    const doorTags = {};
    function syncDoorTags() {
      const keep = {};
      for (const d of state.districts) {
        if (!isEditing(d.id)) continue;
        for (const b of districtBuildings(d)) {
          if (!b.doorNo) continue;
          keep[b.id] = true;
          let tag = doorTags[b.id];
          if (!tag) {
            tag = new Laya.Sprite();
            tag.zOrder = 9550;
            labelLayer.addChild(tag);
            doorTags[b.id] = tag;
          }
          const posx = b.x * T + (b.w * T) / 2, posy = (b.y + b.h) * T - 16;
          labelTex(String(b.doorNo) + ' 号', true).then(t => {
            if (tag.destroyed) return;
            tag.texture = t.tex; tag.width = t.w; tag.height = t.h;
            tag.pos(posx - t.w / 2, posy);
          });
        }
      }
      for (const k in doorTags) {
        if (!keep[k]) { doorTags[k].destroy(); delete doorTags[k]; }
      }
    }
    /* 定位高亮：打亮 6 秒，外面一圈圈波纹扩散，顶上箭头下指 */
    const pinG = new Laya.Sprite();
    pinG.zOrder = 9900;
    markLayer.addChild(pinG);
    const draftG = new Laya.Sprite();
    draftG.zOrder = 9400;
    markLayer.addChild(draftG);
    function drawPinShape(d, left) {
      const x = d.x * T, y = d.y * T, w = d.w * T, h = d.h * T;
      const fade = Math.min(1, left / 0.9), hp = 0.5 + 0.5 * Math.sin(dClock * 6);
      pinG.graphics.clear();
      pinG.graphics.drawRect(x, y, w, h, 'rgba(255,234,160,.28)', null, 0);
      pinG.graphics.drawRect(x + 2, y + 2, w - 4, h - 4, null, '#fffdf0', 4.5);
      for (let k = 0; k < 3; k++) {
        const ph = ((dClock / 1.25) + k / 3) % 1;
        const g = 4 + ph * 54;
        pinG.graphics.drawRect(x - g, y - g, w + g * 2, h + g * 2, null, 'rgba(255,222,110,' + (1 - ph).toFixed(2) + ')', 3);
      }
      /* 顶部跳动箭头 */
      const ax = x + w / 2, ay = y - 12 - Math.abs(Math.sin(dClock * 3)) * 9;
      pinG.graphics.drawRect(ax - 3, ay - 8, 6, 12, '#ffcf4a', '#6b4a2f', 1);
      pinG.graphics.drawRect(ax - 8, ay + 2, 16, 5, '#ffcf4a', '#6b4a2f', 1);
      pinG.alpha = fade * (0.85 + hp * 0.15);
    }
    function drawDraft() {
      if (!draftG) return;
      draftG.graphics.clear();
      const s = state.planStage;
      if (!s || s.step !== 1 || s.x1 == null) return;
      const hv = state.hoverTile || { x: s.x1, y: s.y1 };
      const x0 = Math.min(s.x1, hv.x), y0 = Math.min(s.y1, hv.y);
      const w = Math.abs(hv.x - s.x1) + 1, hh = Math.abs(hv.y - s.y1) + 1;
      draftG.graphics.drawRect(x0 * T, y0 * T, w * T, hh * T, 'rgba(255,236,150,.22)', '#ffd85e', 2.6);
      draftG.graphics.drawRect(s.x1 * T + 1, s.y1 * T + 1, T - 2, T - 2, null, '#7ad46a', 2);
      draftG.graphics.drawRect((hv.x) * T + 1, (hv.y) * T + 1, T - 2, T - 2, null, '#7ad46a', 2);
    }
    let dClock = 0, memberClock = 0;
    function districtsTick(dt) {
      /* 没小区、没在规划、没定位波纹时整段跳过 */
      if (!state.districts.length && !state.planStage && !state.districtPin) return;
      dClock += dt;
      for (const d of state.districts) {
        const editing = isEditing(d.id);
        const pulse = (Math.sin(dClock * (editing ? 3.6 : 2.9) + d.id * 0.8) + 1) / 2;
        if (d.gsp) d.gsp.alpha = editing ? (0.22 + pulse * 0.22) : (0.13 + pulse * 0.16);
        if (d.fsp) d.fsp.alpha = editing ? (0.88 + pulse * 0.12) : (0.66 + pulse * 0.32);
      }
      memberClock += dt;
      if (memberClock > 0.5) { memberClock = 0; if (state.estateEdit) drawMemberFrames(); }
      const pin = state.districtPin;
      if (pin) {
        pin.t -= dt;
        const d = districtById(pin.id);
        if (!d || pin.t <= 0) { state.districtPin = null; pinG.graphics.clear(); }
        else drawPinShape(d, pin.t);
      }
      drawDraft();
    }
    function refreshAllDistricts() {
      for (const d of state.districts) buildDistrictVisual(d);
      drawMemberFrames();
      syncEstateBar();
      syncHUD();
    }
    function createDistrict(x1, y1, x2, y2, name) {
      const x = Math.max(0, Math.min(COLS - 1, Math.min(x1, x2)));
      const y = Math.max(0, Math.min(ROWS - 1, Math.min(y1, y2)));
      const w = Math.min(COLS - x, Math.abs(x2 - x1) + 1), h = Math.min(ROWS - y, Math.abs(y2 - y1) + 1);
      if (w < 2 || h < 2) { toast('小区至少要 2×2 格'); return null; }
      const id = (state.districts.reduce((m, d) => Math.max(m, d.id), 0) || 0) + 1;
      const d = { id, name: String(name || '').trim().slice(0, DISTRICT_CN_MAX) || ('小区' + id), x, y, w, h, day: state.day | 0, color: DISTRICT_TINTS[(id - 1) % DISTRICT_TINTS.length].fill };
      /* 范围内的建筑自动归入，按从上到下、从左到右编门牌；路灯花坛这类不挂门牌 */
      const inside = buildings.filter(b => doorApplicable(b) && b.x >= d.x && b.y >= d.y && b.x + b.w <= d.x + d.w && b.y + b.h <= d.y + d.h)
        .sort((a, b) => (a.y - b.y) || (a.x - b.x));
      state.districts.push(d);
      for (const b of inside) {
        b.district = id;
        b.doorNo = needsDoorNo(b) ? nextDoorNo(d) : '';
      }
      refreshAllDistricts();
      toast('规划了「' + d.name + '」（' + w + '×' + h + ' 格）' + (inside.length ? '，' + inside.length + ' 座建筑编好门牌号' : ''));
      renderPanel(); renderModify();
      return d;
    }
    function dissolveDistrict(id) {
      const d = districtById(id);
      if (!d) return;
      buildings.forEach(b => { if (b.district === id) { b.district = null; b.doorNo = ''; } });
      for (const k of ['gsp', 'fsp', 'lsp']) if (d[k]) { d[k].destroy(); d[k] = null; }
      state.districts = state.districts.filter(x => x.id !== id);
      if (state.estateEdit && state.estateEdit.did === id) state.estateEdit = null;
      if (state.districtPin && state.districtPin.id === id) state.districtPin = null;
      refreshAllDistricts();
      toast('「' + districtLabel(d) + '」已解散，里面的建筑恢复无门牌状态');
      renderPanel(); renderModify();
    }
    function locateDistrict(id) {
      const d = districtById(id);
      if (!d) return;
      const cx = (d.x + d.w / 2) * T, cy = (d.y + d.h / 2) * T;
      cam.zoom = Math.max(0.9, Math.min(1.6, Math.min(viewW() / (d.w * T * 1.6), viewH() / (d.h * T * 1.6))));
      cam.x = cx - viewW() / cam.zoom / 2;
      cam.y = cy - viewH() / cam.zoom / 2;
      applyCam();
      /* 地图上打亮 6 秒，免得点完定位不知道在哪 */
      state.districtPin = { id: d.id, t: 6 };
      window.__DISTPIN = state.districtPin;
    }

    /* ---- 弹窗：小区命名 / 改名 / 改门牌 / 解散确认 / 改造卡选小区 ---- */
    let dlgHandler = null;
    function ensureOverlay() {
      let ov = document.getElementById('dlgOverlay');
      if (!ov) {
        ov = document.createElement('div');
        ov.id = 'dlgOverlay';
        ov.style.cssText = 'position:fixed;inset:0;background:rgba(8,12,8,.82);z-index:140;display:none;align-items:center;justify-content:center;';
        const box = document.createElement('div');
        box.className = 'dialog';
        box.id = 'dlgBox';
        ov.appendChild(box);
        document.body.appendChild(ov);
        ov.addEventListener('mousedown', ev => { if (ev.target === ov) dlgClose(); });
      }
      return ov;
    }
    function dlgOpen(html, handler) {
      const ov = ensureOverlay();
      const box = document.getElementById('dlgBox');
      box.innerHTML = html;
      try { if (typeof LOC === 'function') LOC(box); } catch (e) { }
      ov.style.display = 'flex';
      dlgHandler = handler || null;
      box.querySelectorAll('[data-dlg]').forEach(btn => {
        btn.onclick = () => {
          const a = btn.getAttribute('data-dlg');
          if (a === 'close') { dlgClose(); return; }
          if (dlgHandler) dlgHandler(a, box);
        };
      });
      const inp = box.querySelector('input');
      if (inp) setTimeout(() => inp.focus(), 40);
      return box;
    }
    function dlgClose() {
      const ov = document.getElementById('dlgOverlay');
      if (ov) ov.style.display = 'none';
      dlgHandler = null;
    }
    const nameOK = (v, exceptId) => {
      const s = String(v || '').trim();
      if (!s) return { ok: false, name: s, why: '先起个名字。' };
      if (s.length > DISTRICT_CN_MAX) return { ok: false, name: s, why: '名字最多 ' + DISTRICT_CN_MAX + ' 个字。' };
      if (state.districts.some(d => d.id !== exceptId && districtLabel(d) === s)) return { ok: false, name: s, why: '已经有同名小区了，换一个名字。' };
      return { ok: true, name: s, why: '名字可用，确认后就把这块地规划成小区。' };
    };
    function openDistrictNameDialog() {
      const s = state.planStage;
      if (!s || s.step !== 2) return;
      const w = Math.abs(s.x2 - s.x1) + 1, h = Math.abs(s.y2 - s.y1) + 1;
      const def = '小区' + (state.districts.length + 1);
      const box = dlgOpen(
        '<h2 style="font-size:26px;letter-spacing:4px">小区规划</h2>'
        + '<div class="en">' + w + ' × ' + h + ' 格 · 起个名字</div>'
        + '<div class="savebox"><input id="districtName" class="saveinput" type="text" maxlength="16" autocomplete="off" value="' + def + '">'
        + '<span id="districtLen" style="align-self:center;font-size:11px;color:#8a6a45">' + def.length + ' / ' + DISTRICT_CN_MAX + '</span></div>'
        + '<div id="districtHint" style="font-size:11px;color:#6b5a44;margin:4px 0 0">中文最多 ' + DISTRICT_CN_MAX + ' 个字，重名会挡下。</div>'
        + '<div class="dbtns"><button data-dlg="close">重新划</button>'
        + '<button class="primary" id="districtOk" data-dlg="ok">建这个小区</button></div>',
        (act, bx) => {
          if (act !== 'ok') return;
          const inp = bx.querySelector('#districtName');
          const chk = nameOK(inp ? inp.value : '', null);
          if (!chk.ok) { const hh = bx.querySelector('#districtHint'); if (hh) { hh.textContent = chk.why; hh.style.color = '#b0452f'; } return; }
          const st = state.planStage;
          dlgClose();
          state.planStage = null;
          if (st) createDistrict(st.x1, st.y1, st.x2, st.y2, chk.name);
          drawDraft();
        });
      const inp = box.querySelector('#districtName');
      const hint = box.querySelector('#districtHint');
      const lenEl = box.querySelector('#districtLen');
      const okBtn = box.querySelector('#districtOk');
      const refresh = () => {
        const chk = nameOK(inp.value, null);
        if (lenEl) lenEl.textContent = inp.value.trim().length + ' / ' + DISTRICT_CN_MAX;
        if (hint) { hint.textContent = chk.why; hint.style.color = chk.ok ? '#4f6b2a' : '#b0452f'; }
        if (okBtn) okBtn.disabled = !chk.ok;
      };
      inp.addEventListener('input', refresh);
      inp.addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); if (!okBtn.disabled) okBtn.click(); } });
      refresh();
    }
    function openRenameDistrictDialog(id) {
      const d = districtById(id);
      if (!d) return;
      const box = dlgOpen(
        '<h2 style="font-size:26px;letter-spacing:4px">给小区改名</h2>'
        + '<div class="en">' + d.w + ' × ' + d.h + ' 格</div>'
        + '<div class="savebox"><input id="districtName" class="saveinput" type="text" maxlength="16" autocomplete="off" value="' + districtLabel(d).replace(/"/g, '&quot;') + '">'
        + '<span id="districtLen" style="align-self:center;font-size:11px;color:#8a6a45"></span></div>'
        + '<div id="districtHint" style="font-size:11px;color:#6b5a44;margin:4px 0 0"></div>'
        + '<div class="dbtns"><button data-dlg="close">算了</button><button class="primary" id="districtOk" data-dlg="ok">改名</button></div>',
        (act, bx) => {
          if (act !== 'ok') return;
          const inp = bx.querySelector('#districtName');
          const chk = nameOK(inp ? inp.value : '', d.id);
          if (!chk.ok) { const hh = bx.querySelector('#districtHint'); if (hh) { hh.textContent = chk.why; hh.style.color = '#b0452f'; } return; }
          d.name = chk.name;
          dlgClose();
          refreshAllDistricts();
          renderPanel(); renderModify();
          toast('改名为「' + d.name + '」');
        });
      const inp = box.querySelector('#districtName');
      const hint = box.querySelector('#districtHint');
      const lenEl = box.querySelector('#districtLen');
      const okBtn = box.querySelector('#districtOk');
      const refresh = () => {
        const chk = nameOK(inp.value, d.id);
        if (lenEl) lenEl.textContent = inp.value.trim().length + ' / ' + DISTRICT_CN_MAX;
        if (hint) { hint.textContent = chk.why; hint.style.color = chk.ok ? '#4f6b2a' : '#b0452f'; }
        if (okBtn) okBtn.disabled = !chk.ok;
      };
      inp.addEventListener('input', refresh);
      inp.addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); if (!okBtn.disabled) okBtn.click(); } });
      refresh();
    }
    function openDissolveDialog(id) {
      const d = districtById(id);
      if (!d) return;
      const n = districtBuildings(d).length;
      dlgOpen('<h2 style="font-size:26px;letter-spacing:4px">解散小区</h2>'
        + '<div class="en">' + districtLabel(d) + '</div>'
        + '<p>解散后这块地不再算小区，里面 ' + n + ' 座建筑的门牌号会一起清掉。建筑本身不会拆。</p>'
        + '<div class="dbtns"><button data-dlg="close">再想想</button><button class="primary" data-dlg="ok">确定解散</button></div>',
        (act) => { if (act === 'ok') { dlgClose(); dissolveDistrict(id); } });
    }
    /* 门牌号：改造期内免卡；平时要一张门牌号卡，同小区不重复 */
    function openDoorDialog(bid) {
      const b = buildings.find(x => x.id === bid);
      if (!b) return;
      const d = districtOf(b);
      if (!d) { toast('这座建筑还没归入小区'); return; }
      const editing = isEditing(d.id);
      if (!editing && doorCards() < 1) {
        toast('还没有门牌号卡，先去「商店 → 杂货铺」买一张');
        return;
      }
      const nowTxt = b.doorNo ? doorLabel(b) : '还没编号';
      const box = dlgOpen(
        '<h2 style="font-size:26px;letter-spacing:4px">改门牌号</h2>'
        + '<div class="en">' + (editing ? '改造期间免费 · 同小区不重复' : '用一张门牌号卡 · 同小区不重复') + '</div>'
        + '<p>' + districtLabel(d) + ' · 现在挂 ' + nowTxt + '</p>'
        + '<div class="savebox"><input id="doorName" class="saveinput" type="text" maxlength="8" autocomplete="off" value="' + String(b.doorNo || '').replace(/"/g, '&quot;') + '">'
        + '<span id="doorLen" style="align-self:center;font-size:11px;color:#8a6a45"></span></div>'
        + '<div id="doorHint" style="font-size:11px;color:#6b5a44;margin:4px 0 0">同一小区内门牌号不能重复，最多 8 个字。</div>'
        + '<div class="dbtns"><button data-dlg="close">算了</button><button class="primary" id="doorOk" data-dlg="ok">改门牌</button></div>',
        (act, bx) => {
          if (act !== 'ok') return;
          const inp = bx.querySelector('#doorName');
          const s = String(inp ? inp.value : '').trim();
          if (!s) { const hh = bx.querySelector('#doorHint'); if (hh) { hh.textContent = '门牌号不能空着。'; hh.style.color = '#b0452f'; } return; }
          if (s.length > 8) { const hh = bx.querySelector('#doorHint'); if (hh) { hh.textContent = '门牌号最多 8 个字。'; hh.style.color = '#b0452f'; } return; }
          const used = districtUsedDoorNos(d, b.id);
          if (used[s]) { const hh = bx.querySelector('#doorHint'); if (hh) { hh.textContent = '门牌 ' + s + ' 号已经被同小区的建筑用了。'; hh.style.color = '#b0452f'; } return; }
          if (!editing) { state.doorCards = Math.max(0, doorCards() - 1); }
          b.doorNo = s;
          dlgClose();
          refreshAllDistricts();
          renderModify();
          toast('门牌号改成 ' + s + ' 号');
        });
      const inp = box.querySelector('#doorName');
      const lenEl = box.querySelector('#doorLen');
      inp.addEventListener('input', () => { if (lenEl) lenEl.textContent = inp.value.trim().length + ' / 8'; });
      if (lenEl) lenEl.textContent = String(b.doorNo || '').length + ' / 8';
    }
    /* 建筑改名卡：8 个字以内，清空就恢复默认名 */
    function openRenameBuildingDialog(bid) {
      const b = buildings.find(x => x.id === bid);
      if (!b) return;
      if (renameCards() < 1) { toast('还没有建筑改名卡，先去「商店 → 杂货铺」买一张'); return; }
      const def = FullArt.BUILD[b.type] || {};
      const nowName = b.customName || def.name || '建筑';
      const box = dlgOpen(
        '<h2 style="font-size:26px;letter-spacing:4px">建筑改名</h2>'
        + '<div class="en">一张卡 · 改一座建筑</div>'
        + '<p>' + (def.name || '') + ' · 位置 (' + b.x + ',' + b.y + ')，现在叫「' + nowName + '」</p>'
        + '<div class="savebox"><input id="bnName" class="saveinput" type="text" maxlength="8" autocomplete="off" value="' + String(b.customName || '').replace(/"/g, '&quot;') + '">'
        + '<span id="bnLen" style="align-self:center;font-size:11px;color:#8a6a45"></span></div>'
        + '<div id="bnHint" style="font-size:11px;color:#6b5a44;margin:4px 0 0">最多 8 个字；空着就恢复原名「' + (def.name || '建筑') + '」。</div>'
        + '<div class="dbtns"><button data-dlg="close">算了</button><button class="primary" id="bnOk" data-dlg="ok">改名</button></div>',
        (act, bx) => {
          if (act !== 'ok') return;
          const inp = bx.querySelector('#bnName');
          const s = String(inp ? inp.value : '').trim().slice(0, 8);
          state.renameCards = Math.max(0, renameCards() - 1);
          if (s) b.customName = s; else delete b.customName;
          dlgClose();
          renderModify(); renderPanel();
          toast(s ? ('改名叫「' + s + '」') : '恢复了原名');
        });
      const inp = box.querySelector('#bnName');
      const lenEl = box.querySelector('#bnLen');
      inp.addEventListener('input', () => { if (lenEl) lenEl.textContent = inp.value.trim().length + ' / 8'; });
      if (lenEl) lenEl.textContent = String(b.customName || '').length + ' / 8';
    }
    function openEstatePickDialog() {
      if (!state.districts.length) { toast('还没有小区，先在「改造 → 小区规划」划一个'); return; }
      const rows = state.districts.map(d => {
        const n = districtBuildings(d).length;
        return '<div class="workerline"><span>' + districtLabel(d) + ' · ' + d.w + '×' + d.h + ' · ' + n + ' 座</span>'
          + '<button class="mini add" data-pick="' + d.id + '">改造</button></div>';
      }).join('');
      const box = dlgOpen('<h2 style="font-size:26px;letter-spacing:4px">小区改造</h2>'
        + '<div class="en">一张卡 · 改造一个小区</div>'
        + '<p>选一个小区进入编辑状态，可以在里面添加周边建筑，或把建筑移出小区。</p>'
        + rows
        + '<p style="font-size:11px">剩余小区改造卡 ' + estateCards() + ' 张。</p>'
        + '<div class="dbtns"><button data-dlg="close">算了</button></div>', null);
      box.querySelectorAll('[data-pick]').forEach(btn => {
        btn.onclick = () => {
          const did = parseInt(btn.getAttribute('data-pick'), 10);
          dlgClose();
          startEstateEdit(did);
        };
      });
    }
    /* ---- 改造态：一张小区改造卡换一次编辑权 ---- */
    function startEstateEdit(did) {
      const d = districtById(did);
      if (!d) return;
      if (estateCards() < 1) { toast('还没有小区改造卡，先去「商店 → 杂货铺」买一张'); return; }
      state.estateCards = Math.max(0, estateCards() - 1);
      state.estateEdit = { did: d.id, day: state.day | 0 };
      selId = null; selBox.graphics.clear();
      state.planStage = null;
      if (state.placing) stopPlacing();
      state.paving = false;
      const cx = (d.x + d.w / 2) * T, cy = (d.y + d.h / 2) * T;
      cam.zoom = Math.max(0.9, Math.min(1.7, Math.min(viewW() / (d.w * T * 1.7), viewH() / (d.h * T * 1.7))));
      cam.x = cx - viewW() / cam.zoom / 2;
      cam.y = cy - viewH() / cam.zoom / 2;
      applyCam();
      state.districtPin = { id: d.id, t: 6 };
      refreshAllDistricts();
      renderModify(); renderShopPanel();
      toast('改造状态：绿框点一下移入小区，金框点一下移出');
    }
    function endEstateEdit() {
      state.estateEdit = null;
      refreshAllDistricts();
      renderModify();
      toast('改造完成');
    }
    function assignBuildingToDistrict(bid, did) {
      const b = buildings.find(x => x.id === bid), d = districtById(did);
      if (!b || !d) return;
      if (!doorApplicable(b)) { toast('路灯、花坛这类点缀不挂门牌'); return; }
      if (b.district === d.id) { toast('它已经在这个小区里了'); return; }
      if (!districtNearby(d).some(x => x.id === b.id)) { toast('离这个小区太远了，先把小区范围划大一点'); return; }
      const old = districtOf(b);
      b.district = d.id;
      b.doorNo = needsDoorNo(b) ? nextDoorNo(d) : '';
      refreshAllDistricts();
      renderModify();
      toast('「' + buildingTitle(b) + '」' + (old ? ('从「' + districtLabel(old) + '」转到「') : '归入了「') + districtLabel(d) + '」'
        + (b.doorNo ? ('，门牌号 ' + b.doorNo + ' 号') : ''));
    }
    function removeBuildingFromDistrict(bid) {
      const b = buildings.find(x => x.id === bid);
      if (!b) return;
      b.district = null; b.doorNo = '';
      refreshAllDistricts();
      renderModify();
      toast('「' + buildingTitle(b) + '」移出了小区');
    }
    const buildingTitle = (b) => b.customName || ((FullArt.BUILD[b.type] || {}).name || b.type);
    function syncEstateBar() {
      const el = document.getElementById('estateBar');
      if (!el) return;
      const d = state.estateEdit ? districtById(state.estateEdit.did) : null;
      if (!d) { el.className = ''; return; }
      const n = districtBuildings(d).length;
      const nm = document.getElementById('ebName'), sb = document.getElementById('ebSub'), dn = document.getElementById('ebDone');
      if (nm) nm.textContent = '正在改造 · ' + districtLabel(d);
      if (sb) sb.textContent = '小区内 ' + n + ' 座 · 绿框点一下移入 · 金框点一下移出';
      if (dn) dn.textContent = '✓ 完成改造';
      el.className = 'on';
    }
    {
      const dn = document.getElementById('ebDone');
      if (dn) dn.addEventListener('click', () => { if (state.estateEdit) endEstateEdit(); });
    }

    function onTileClick(t) {
      const tile = tileOf(t.x, t.y);
      /* 路灯 / 指示牌 / 红绿灯不占格子，按灯柱实际位置认 */
      if (!state.placing && !state.renov && !state.planStage && !state.estateEdit && !state.moveSel) {
        const lamp = (!tile || !tile.b) ? pickLampAt(t) : null;
        if (lamp) { selectBuilding(lamp); return; }
      }
      /* 宝箱优先：原版里点宝箱先开箱 */
      const ch = chestAt(t.x, t.y);
      if (ch && !state.placing && !state.renov && !state.planStage && !state.moveSel) { openChest(ch); return; }
      /* 小区规划：点两下画一个矩形，第二下之后弹命名框 */
      if (state.planStage) {
        if (state.planStage.step !== 1 || state.planStage.x1 == null) {
          state.planStage = { step: 1, x1: t.x, y1: t.y };
          toast('左上角定在 (' + t.x + ',' + t.y + ')，再点右下角');
          return;
        }
        const w = Math.abs(t.x - state.planStage.x1) + 1, h = Math.abs(t.y - state.planStage.y1) + 1;
        if (w < 2 || h < 2) { toast('小区至少要 2×2 格'); return; }
        state.planStage = { step: 2, x1: state.planStage.x1, y1: state.planStage.y1, x2: t.x, y2: t.y };
        drawDraft();
        openDistrictNameDialog();
        return;
      }
      /* 改造态：点小区里的建筑 → 移出；点附近的建筑 → 移入 */
      if (state.estateEdit) {
        const d = districtById(state.estateEdit.did);
        const hit = tile && tile.b;
        if (d && hit) {
          if (hit.district === d.id) { removeBuildingFromDistrict(hit.id); return; }
          if (districtNearby(d).some(x => x.id === hit.id)) { assignBuildingToDistrict(hit.id, d.id); return; }
          toast('这座建筑离小区太远，先把小区范围划大一点');
          return;
        }
      }
      /* 改造工具：地形 / 移建筑，按券消耗 */
      if (state.renov && tile) { applyRenov(t); return; }
      /* 铺路模式：草地 → 石板路，每格 2 石 */
      if (state.paving) {
        if (!tile) return;
        if (tile.t !== 'grass') { toast('只能铺在草地上'); return; }
        if (state.stone < 2) { toast('石料不够（每格 2 石）'); return; }
        state.stone -= 2;
        tile.t = 'road';
        state.stats.roads = (state.stats.roads || 0) + 1;
        repaintGround();
        syncHUD();
        runQuestChecks();
        return;
      }
      const b = tile && tile.b;
      if (!b) {
        /* 脚下的格子自己就有树 / 石头 / 野花：优先采这块地 */
        if (tile && (tile.t === 'tree' || tile.t === 'rock' || tile.t === 'flower')) {
          clearGroundRes(t.x, t.y); return;
        }
        /* 树冠 / 石头比一格高：点在格子下半截、正下方那格有资源就顺手采掉（照原版） */
        if (tile && tile.t === 'grass') {
          const p = window.__LASTCLICK;
          const frac = p ? (p.sy / cam.zoom + cam.y) / T - t.y : 0;
          if (frac > 0.55) {
            const below = tileOf(t.x, t.y + 1);
            if (below && !below.b && (below.t === 'tree' || below.t === 'rock' || below.t === 'flower')) {
              clearGroundRes(t.x, t.y + 1); return;
            }
          }
        }
        /* 点在村民身上：打个招呼（照原版 talk） */
        const v = personAt(t.x, t.y);
        if (v) { talkTo(v); return; }
        clearSel();
        state.hoverTile = t;
        updateHint();
        return;
      }
      /* 成熟作物点一下就收（原版优先收获，不管当前在哪个页签） */
      if (b.harvestReady && b.type === 'farm') { harvestFarm(b); return; }
      selectBuilding(b);
    }

    /* ---- 地面资源采集：树 +2 木、石头 +2 石、野花 +1 福，含飞行/飘字反馈与再生 ---- */
    const RES_CN = { wood: '木', stone: '石', happy: '福' };
    function clearGroundRes(tx, ty) {
      const tile = tileOf(tx, ty);
      if (!tile || tile.b || (tile.t !== 'tree' && tile.t !== 'rock' && tile.t !== 'flower')) {
        toast('这里没有可采集的东西'); return null;
      }
      let got = null;
      if (tile.t === 'tree') {
        tile.t = 'grass'; state.wood += 2;
        state.regrow.push({ x: tx, y: ty, t: 'tree', day: state.day + 5 + ri(0, 4) });
        got = { kind: 'wood', text: '+2 木', color: '#ffe08a' };
      } else if (tile.t === 'rock') {
        tile.t = 'grass'; state.stone += 2;
        state.regrow.push({ x: tx, y: ty, t: 'rock', day: state.day + 7 + ri(0, 4) });
        got = { kind: 'stone', text: '+2 石', color: '#d8e1dc' };
      } else {
        tile.t = 'grass'; state.happy = Math.min(100, state.happy + 1);
        state.regrow.push({ x: tx, y: ty, t: 'flower', day: state.day + 3 + ri(0, 2) });
        got = { kind: 'happy', text: '+1 福', color: '#f3b3c8' };
      }
      state.stats.cleared = (state.stats.cleared || 0) + 1;
      repaintGround();
      syncHUD();
      flyResource(got.kind, 1, tx, ty);
      floatText(tx * T + 18, ty * T + 8, got.text, got.color);
      toast(got.kind === 'wood' ? '砍下一棵树 · +2 木' : got.kind === 'stone' ? '敲下一块石头 · +2 石' : '采了一束野花 · +1 福');
      updateHint();
      runQuestChecks();
      return got;
    }
    /* 点到村民：照原版打个招呼，各工种一句自嘲 */
    function personAt(tx, ty) {
      const cx = (tx + .5) * T, cy = (ty + .5) * T;
      let best = null, bd = 1e9;
      for (const p of people) {
        if (p.inside) continue;
        const d = Math.hypot(p.px - cx, (p.py - 10) - cy);
        if (d <= 20 && d < bd) { bd = d; best = p; }
      }
      return best;
    }
    const TALK_POOL = {
      farm: ['这一垄菜长得比我精神。', '太阳再毒点，我就先给苗打伞。'],
      lumber: ['树是好树，就是我的腰不是好腰。', '锯子一响，鸟儿先搬家。'],
      quarry: ['石头没脾气，我有。', '再砸两锤，今晚加个鸡腿。'],
      default: ['今天的活干得踏实。', '镇上日子不错，就是脚底板累。', '要是有碗热汤就更好了。']
    };
    function talkTo(p) {
      const job = p.work ? p.work.type : 'default';
      const pool = TALK_POOL[job] || TALK_POOL.default;
      const nm = p.name ? NPCN(p.name) : '乡亲';
      floatText(p.px, p.py - 26, nm + '：' + TALK(pool[ri(0, pool.length - 1)]), '#fff3cf');
    }

    /* ================= NPC 表演层（纯视觉，绝不碰结算数值） ================= */
    /* 消费 / 旅游场所：游客与闲逛乡亲会「有目的地」走到这些建筑门口 */
    const VENUE_TYPES = {
      park:1, chessRoom:1, mahjong:1, restaurant:1, bakery:1, golf:1, amusement:1,
      racecourse:1, flowerShop:1, petShop:1, temple:1, hotel:1, inn:1, arcade:1,
      ktv:1, footMassage:1, hairSalon:1, hotpot:1, bbq:1, koreanBbq:1, wonton:1,
      skewers:1, ramen:1, dumpling:1, drinks:1, deli:1, friedChicken:1, snacks:1,
      grilledFish:1, fruitStore:1, bank:1, market:1, ranch:1, petShelter:1,
      /* 政务 / 公共 / 大型设施：办事的、上班的、参观的都得有人进出 */
      townhall:1, townPlanning:1, financeTower:1, cityHall:1, taxOffice:1, police:1,
      school:1, vocational:1, clinic:1, agriBureau:1, powerCo:1, gasCo:1,
      tvStation:1, techTower:1, securities:1, travelAgency:1, logistics:1,
      haoyaMarket:1, herbShop:1, herbTrade:1, vegTrade:1, fruitTrade:1, grainTrade:1,
      fishTrade:1, meatTrade:1, petHospital:1, sportsGear:1, sportsWear:1,
      ticketBooth:1
    };
    /* 街口闲聊段子（表演台词，说过的尽量不重复） */
    const CHAT_LINES = [
      ['东头老李家那口井，今早打上来一条草鱼。', '井里有鱼？', '他家井挨着河，我猜是自己游进去的。'],
      ['我决定从今天开始减肥。', '你昨天也这么说。', '昨天是预热，今天才是正式。'],
      ['这雨说下一个礼拜了，一滴没落。', '云在上头开会呢。', '议题大概是「下不下」。'],
      ['听说街角要开新饭馆了。', '第三家了。', '镇上就一条街，饭碗倒是越来越多。'],
      ['我家孩子说长大要当联防队员。', '有志气。', '他说那样可以天天站在街口。'],
      ['昨晚广场舞跳到快子时了。', '我梦里全是鼓点。', '你梦里干啥了？', '跟着跳。'],
      ['去过庙里没有？听说挺灵。', '求什么了？', '求别下雨。', '灵吗？', '灵，第二天就下了。'],
      ['今年这稻子长得比我还高。', '你上回量不是才到腰？', '所以我说它长得快。'],
      ['路口装了红绿灯，我站那儿看了半天，一辆车没有。', '那它红给谁看？', '红给我看，我等了一分钟。'],
      ['晚上街口的灯亮起来，比白天好看。', '红绿灯也在那儿一闪一闪。', '半夜没人它照样换色。'],
      ['送快递那小子拐弯都不减速。', '赶时间呗。', '赶时间也得看红绿灯。'],
      ['我家那单货说三天到，结果一天半就到了。', '现在骑车那伙计快得很。', '快到我还没想好买啥。']
    ];
    /* 小商贩吆喝 */
    const PEDDLER_CALLS = ['糖葫芦～又甜又脆！', '卖针线、顶针、花手绢～', '磨剪子嘞，戗菜刀～', '凉茶～解暑的凉茶～', '豆腐脑～热乎的豆腐脑～', '香烟火柴，瓜子花生～'];
    /* 各工种在岗时的自言自语（进建筑做事的表演台词） */
    const WORK_CHATTER = {
      bank:['这笔账我算了三遍。'], restaurant:['后厨的火正好。'], bakery:['这批面包马上出炉。'],
      market:['今天的菜新鲜。'], ktv:['包间刚收拾好。'], hotel:['客房都铺好了。'],
      inn:['热水烧好了。'], school:['同学们坐好。'], clinic:['下一位。'],
      default:['活儿还算顺手。', '再加把劲就干完了。']
    };

    /* ---- 选中建筑 → 改造页签 ---- */
    let selId = null;
    const selBox = new Laya.Sprite();
    buildLayer.addChild(selBox);
    function clearSel() {
      selId = null; state.selId = null;
      selBox.graphics.clear();
    }
    function selectBuilding(b) {
           selId = b.id; state.selId = b.id;
      state.modifyMode = true;
      selBox.graphics.clear();
      selBox.graphics.drawRect(b.x * T, b.y * T, b.w * T, b.h * T, null, '#f0c464', 2);
      /* 点建筑看详情：留在「建造」标签下，不跳到「改造」 */
      curTab = 'build';
      const tabBtn = document.querySelector('nav.tabs button[data-tab="build"]');
      if (tabBtn) {
        document.querySelectorAll('nav.tabs button').forEach(x => x.classList.remove('active'));
        tabBtn.classList.add('active');
      }
      renderPanel();
    }
    const selBuilding = () => {
      const id = (state.selId !== undefined && state.selId !== null) ? state.selId : selId;
      return buildings.find(x => x.id === id) || null;
    };
    const HOUSE_BED = [2, 4, 8, 14, 22, 34];
    /* ---- 等级：上限（按建筑类型；不依赖后面的 const，烘焙阶段也能调） ---- */
    function bLvCapOf(t) {
      if (t === 'house') return 6;
      if (TOWER_CAP[t]) return TOWER_CAP[t].max;
      if (t === 'planning') return 10;
      if (t === 'townhall') return 5;
      if (t === 'hotel' || t === 'inn') return 3;
      if (t === 'park') return 5;
      if (t === 'logistics') return 5;
      if (['farm', 'lumber', 'quarry', 'coalMine', 'bakery', 'market', 'warehouse'].includes(t)) return 10;
      if (window.FullArt && FullArt.SMALL_SHOPS && FullArt.SMALL_SHOPS[t]) return 5;
      return 3;
    }
    const prodCap = (t) => bLvCapOf(t);
    /* ---- 等级：一栋楼现在是几级、每级加成多少（生产/小店/服务/仓储都按这一套算） ---- */
    function bLvOf(b) {
      if (!b) return 1;
      const capL = bLvCapOf(b.type);
      if (b.type === 'house' || TOWER_CAP[b.type]) return Math.max(1, Math.min(capL, parseInt(b.houseLevel, 10) || 1));
      if (b.type === 'logistics') return Math.max(1, Math.min(capL, parseInt(b.logiLevel, 10) || 1));
      if (b.type === 'planning' || b.type === 'townhall') return Math.max(1, Math.min(capL, parseInt(b.level, 10) || parseInt(b.prodLevel, 10) || 1));
      if (b.type === 'hotel' || b.type === 'inn') return Math.max(1, Math.min(capL, parseInt(b.hotelLevel, 10) || parseInt(b.prodLevel, 10) || 1));
      return Math.max(1, Math.min(capL, parseInt(b.prodLevel, 10) || 1));
    }
    /* 升级要把等级写回这栋楼「自己那个字段」，否则美术读不到、看着跟没升一样 */
    function bLvSet(b, lv) {
      if (b.type === 'house' || TOWER_CAP[b.type]) { b.houseLevel = lv; return; }
      if (b.type === 'logistics') { b.logiLevel = lv; return; }
      if (b.type === 'planning' || b.type === 'townhall') { b.level = lv; b.prodLevel = lv; return; }
      if (b.type === 'hotel' || b.type === 'inn') { b.hotelLevel = lv; b.prodLevel = lv; return; }
      b.prodLevel = lv;
      if (window.FullArt && FullArt.SMALL_SHOPS && FullArt.SMALL_SHOPS[b.type]) b.shopLevel = lv;
    }
    function lvMulOf(lv) { return 1 + Math.min(9, Math.max(0, (parseInt(lv, 10) || 1) - 1)) * 0.25; }
    function shopDefOf(b) { return (b && window.FullArt && FullArt.SMALL_SHOPS) ? (FullArt.SMALL_SHOPS[b.type] || null) : null; }
    /* 小店本级的每天进账（原版 income × 等级加成） */
    function shopIncomeAt(b, lv) {
      const s = shopDefOf(b);
      if (!s) return 0;
      return Math.max(1, Math.round((s.income || 0) * lvMulOf(lv)));
    }
    /* 每天产出/福利的真实数值（按等级换算，面板上直接显示，不再照抄静态文案） */
    function prodDailyText(b) {
      if (!b) return '';
      const m = lvMulOf(bLvOf(b));
      const R = (v) => Math.round(v * m);
      switch (b.type) {
        case 'lumber': return '木 +' + R(4) + '/天';
        case 'quarry': return '石 +' + R(3) + '/天';
        case 'coalMine': return '煤 +' + R(2) + '/天';
        case 'bakery': return '金 +' + R(12) + '/天（耗粮 2）';
        case 'market': return '金 +' + R(Math.floor(state.pop / 2) + 2) + '/天';
        case 'school': return '幸福 +' + R(4) + '/天';
        case 'clinic': return '幸福 +' + R(6) + '/天';
        case 'park': return '幸福 +' + R(5) + '/天';
        case 'petHospital': return '幸福 +' + R(6) + ' · 繁荣 +' + R(6) + '/天';
        case 'ranch': return '粮 +' + R(5) + '/天';
        default: return '';
      }
    }
    /* 升级卡上「升了能得到什么」的一句话，按建筑类型给真实数字 */
    function levelGainText(b, lvNow, lvNext) {
      const t = b.type;
      const cur = (v) => Math.round(v * lvMulOf(lvNow)), nxt = (v) => Math.round(v * lvMulOf(lvNext));
      if (shopDefOf(b)) return '每天进账 <b>' + cur(shopDefOf(b).income) + ' 金</b> → <b>' + nxt(shopDefOf(b).income) + ' 金</b>（缺人手时只做半价生意）';
      if (t === 'house') return '床位 <b>' + HOUSE_BED[lvNow - 1] + ' 人</b> → <b>' + HOUSE_BED[lvNext - 1] + ' 人</b>';
      if (TOWER_CAP[t]) return '层数 <b>' + lvNow + ' 层</b> → <b>' + lvNext + ' 层</b> · 人口上限 <b>' + TOWER_CAP[t].cap(lvNow) + '</b> → <b>' + TOWER_CAP[t].cap(lvNext) + '</b>';
      if (t === 'lumber') return '木材 <b>+' + cur(4) + '/天</b> → <b>+' + nxt(4) + '/天</b>';
      if (t === 'quarry') return '石料 <b>+' + cur(3) + '/天</b> → <b>+' + nxt(3) + '/天</b>';
      if (t === 'coalMine') return '煤 <b>+' + cur(2) + '/天</b> → <b>+' + nxt(2) + '/天</b>';
      if (t === 'bakery') return '每日烤面包 <b>+' + cur(12) + ' 金</b> → <b>+' + nxt(12) + ' 金</b>';
      if (t === 'market') return '集市进账 <b>+' + cur(Math.floor(state.pop / 2) + 2) + '/天</b> → <b>+' + nxt(Math.floor(state.pop / 2) + 2) + '/天</b>';
      if (t === 'warehouse') return '仓容 <b>' + fmt(cur(1000)) + '</b> → <b>' + fmt(nxt(1000)) + '</b>';
      if (t === 'farm') return '这块田收成 <b>×' + lvMulOf(lvNow).toFixed(2) + '</b> → <b>×' + lvMulOf(lvNext).toFixed(2) + '</b>（等级每级 +25%）';
      if (t === 'school') return '每天幸福 <b>+' + cur(4) + '</b> → <b>+' + nxt(4) + '</b>';
      if (t === 'clinic') return '每天幸福 <b>+' + cur(6) + '</b> → <b>+' + nxt(6) + '</b>';
      if (t === 'park') return '每天幸福 <b>+' + cur(5) + '</b> → <b>+' + nxt(5) + '</b>';
      if (t === 'petHospital') return '每天幸福/繁荣 <b>+' + cur(6) + '</b> → <b>+' + nxt(6) + '</b>';
      if (t === 'ranch') return '每天出粮 <b>+' + cur(5) + '</b> → <b>+' + nxt(5) + '</b>';
      return '产能等级 +1 · 每天产出 +25%（现在 ×' + lvMulOf(lvNow).toFixed(2) + ' → ×' + lvMulOf(lvNext).toFixed(2) + '）';
    }
    function upgradeCost(b) {
      const lv = b.type === 'house' ? (b.houseLevel || 1) : (b.prodLevel || 1);
      return { coins: 60 * lv, wood: 30 * lv, stone: 20 * lv };
    }
    const CROP_CATS = [{ id: 'vegetable', name: '蔬菜' }, { id: 'grain', name: '粮食' }, { id: 'fruit', name: '水果' }, { id: 'herb', name: '药材' }];
    function farmModifyHTML(b) {
      const C = FullArt.CROPS;
      const crop = C[b.crop] || C[FullArt.DEFAULT_CROP];
      const cat = state.cropCat || 'vegetable';
      const pct = b.harvestReady ? 100 : Math.min(100, Math.round((b.growth || 0) / crop.days * 100));
      const outN = Math.round(crop.yield * (1 + ((b.prodLevel || 1) - 1) * 0.25));
      const status = b.harvestReady
        ? '<b style="color:#3f7f35">已成熟</b>，点一下田就能收 ' + outN + ' 粮'
        : '生长 <b>' + (b.growth || 0) + ' / ' + crop.days + '</b> 天（每天推进一次）';
      const harvestRow = b.harvestReady
        ? '<button class="big" data-action="harvestFarm" data-id="' + b.id + '" style="margin:6px 0">收获 ' + outN + ' 粮</button>'
        : '<div style="height:8px;background:rgba(90,70,40,.18);border-radius:4px;overflow:hidden;margin:6px 0">'
          + '<i style="display:block;height:100%;width:' + pct + '%;background:linear-gradient(90deg,#8fbd52,#5f9a34)"></i></div>';
      const bars = CROP_CATS.map(c => '<button class="catbtn' + (cat === c.id ? ' on' : '') + '" data-action="cropcat" data-cat="' + c.id + '">' + c.name + '</button>').join('');
      const list = Object.keys(C).filter(k => C[k].cat === cat).map(k => {
        const d = C[k];
        return '<button class="cropcard' + (k === b.crop ? ' on' : '') + '" data-action="setCrop" data-crop="' + k + '">'
          + '<b>' + d.name + '</b><span>' + d.days + ' 天 · ' + d.yield + ' 粮</span></button>';
      }).join('');
      const crewN = farmCrewPeople().length, crewT = farmsNow().length ? farmPlan().crew : 0;
      const tender = farmCrewPeople().find(p2 => p2.farmTarget === b.id);
      const crewRow = '<div class="hintbox" style="margin:0 0 8px">轮班管理 <b>' + crewN + ' / ' + crewT + '</b> 位村民'
        + (tender ? ' · 这块田现在由 <b>' + (tender.name || '村民') + '</b> 管' : ' · 暂无村民轮到这块') + '</div>';
      return '<div class="hintbox" style="margin:0 0 8px">作物：<b>' + crop.name + '</b> · ' + status + '</div>'
        + harvestRow
        + crewRow
        + '<div class="buildcat" style="margin-bottom:6px">' + bars + '</div>'
        + '<div class="cropgrid">' + list + '</div>';
    }
    /* ---- 岗位：安排 / 让他休息（照原版 workerline） ---- */
    function workersOf(b) { if (!Array.isArray(b.workers)) b.workers = []; return b.workers; }
    function villagerById(id) { return VILS.find(v => v.id === id) || null; }
    function idleVillagers() { return VILS.filter(v => v.assigned == null && !v.jobType && !v.training); }
    function workerRowsHTML(b, def) {
      const ids = workersOf(b), rows = [];
      for (const id of ids) {
        const v = villagerById(id);
        rows.push('<div style="display:flex;align-items:center;gap:6px;padding:3px 0">'
          + '<span style="flex:1">' + (v ? NPCN(v.name || '村民') : ('村民#' + id)) + ' · 正在当' + def.name + '</span>'
          + '<button class="mini" data-action="restWorker" data-id="' + b.id + '" data-vid="' + id + '">让他休息</button></div>');
      }
      if (ids.length < def.jobs) {
        const idle = idleVillagers().length;
        rows.push('<div style="display:flex;align-items:center;gap:6px;padding:3px 0">'
          + '<span style="flex:1">缺' + def.name + ' ' + ids.length + '/' + def.jobs + '（空闲 ' + idle + ' 人）</span>'
          + (idle ? '<button class="mini" data-action="assignWorker" data-id="' + b.id + '">安排' + def.name + '</button>'
            : '<span style="font-size:10px;color:#a0522d">先建农舍引人来</span>') + '</div>');
      }
      return '<div class="card bcard"><div class="binfo" style="flex:1"><div class="n">人手</div>' + rows.join('') + '</div></div>';
    }
    function assignWorker(b) {
      if (!b) return;
      const def = defOf(b.type), ids = workersOf(b);
      if (ids.length >= (def.jobs || 0)) { toast('岗位已经满了'); return; }
      const idle = idleVillagers();
      if (!idle.length) { toast('没有空闲村民，先建农舍引人来'); return; }
      const v = idle[0];
      v.assigned = b.id; v.jobType = b.type;
      ids.push(v.id);
      for (const p of people) if (p.vid === v.id) p.work = b;
      toast(NPCN(v.name || '村民') + '开始当' + def.name);
      renderModify();
    }
    function restWorker(b, vid) {
      const ids = workersOf(b), k = ids.indexOf(vid);
      if (k >= 0) ids.splice(k, 1);
      const v = villagerById(vid);
      if (v) { v.assigned = null; v.jobType = null; }
      for (const p of people) if (p.vid === vid) p.work = null;
      toast(NPCN(v && v.name ? v.name : '村民') + '回去歇着了');
      renderModify();
    }
    function setFarmCrop(b, crop) {
      if (!b || b.type !== 'farm' || !FullArt.CROPS[crop]) return;
      b.crop = crop;
      b.growth = 0;
      b.harvestReady = false;
      attachSprite(b);
      renderModify();
      toast('改种「' + FullArt.CROPS[crop].name + '」，' + FullArt.CROPS[crop].days + ' 天一收');
    }
    /* ---- 改造：改造券 + 地形工具（照原版 renderRenov / renovAt） ---- */
    const TICKET_PRICE = 50;
    const RENOV_COST = { road: 1, lawn: 1, water: 1, bridge: 1, unbridge: 1, grass: 1, move: 2 };
    const RENOV_TOOLS = [
      ['road', '铺路', '草地→石板路 · 1券'],
      ['lawn', '铺草', '石板路→草地 · 1券'],
      ['water', '挖河', '草地/路→河 · 1券'],
      ['bridge', '铺桥', '河面→木桥 · 1券'],
      ['unbridge', '拆桥', '木桥→水面 · 1券'],
      ['grass', '填平', '河→草地 · 1券'],
      ['move', '移建筑', '选建筑→空地 · 2券']
    ];
    function spendTickets(n) {
      const have = state.tickets | 0;
      if (have < n) { toast('改造券不够：需要 ' + n + ' 张，现有 ' + have + ' 张'); return false; }
      state.tickets = have - n;
      return true;
    }
    function buyTicket(qty) {
      let n = Math.max(1, Math.min(10, parseInt(qty, 10) || 1));
      const cost = n * TICKET_PRICE;
      if (state.coins < cost) { toast('金币不够，' + n + ' 张改造券要 ' + cost + ' 金'); return; }
      state.coins -= cost;
      state.tickets = (state.tickets | 0) + n;
      syncHUD(); renderModify();
      toast('买了 ' + n + ' 张改造券');
    }
    function ticketPacksHTML() {
      return '<div style="display:flex;gap:6px;margin-top:4px">' + [1, 5, 10].map(n =>
        '<button class="mini" data-action="buyTicket" data-qty="' + n + '" style="flex:1">' + n + ' 张<span style="display:block;font-size:10px;font-weight:400">' + (n * TICKET_PRICE) + ' 金</span></button>'
      ).join('') + '</div>';
    }
    function renovToolsHTML() {
      const mode = state.renov;
      const tk = state.tickets | 0;
      let h = '<div class="hintbox" style="margin:0 0 8px">改造券 <b>' + tk + '</b> 张 · 金币 <b>' + fmt(state.coins) + '</b>'
        + '<br>点工具，再点地图上的格子；再点一次工具取消。</div>'
        + '<div class="card bcard"><div class="binfo"><div class="n">买改造券</div>'
        + '<div class="desc">' + TICKET_PRICE + ' 金 1 张。铺路 / 铺草 / 挖河 / 铺桥 / 拆桥 / 填平各 1 张，移建筑 2 张。</div>'
        + ticketPacksHTML() + '</div></div>'
        + '<div class="card bcard"><div class="binfo"><div class="n">地形工具</div>'
        + '<div style="display:flex;flex-wrap:wrap;gap:6px;margin:6px 0">'
        + RENOV_TOOLS.map(t => '<button class="mini' + (mode === t[0] ? ' on' : '') + '" data-action="renovMode" data-mode="' + t[0] + '" style="flex:1 1 45%;min-height:48px;text-align:center">'
          + t[1] + '<span style="display:block;font-size:10px;font-weight:400;color:#7a6244;line-height:1.5;white-space:normal">' + t[2] + '</span></button>').join('')
        + '</div></div></div>';
      if (mode === 'move') {
        const mv = state.moveSel != null ? buildings.find(x => x.id === state.moveSel) : null;
        h += '<div class="hintbox" style="margin:0 0 8px;color:#6b4a2f">'
          + (mv ? ('已选「' + (mv.customName || (defOf(mv.type).name || mv.type)) + '」，现在点目标空地放下。') : '先点地图上要移动的建筑。')
          + '</div>'
          + (mv ? '<button class="mini" data-action="cancelMoveSel" style="margin-bottom:6px">取消选中（保留移动工具）</button>' : '');
      }
      if (mode) h += '<button class="mini danger" data-action="cancelRenov" style="margin-bottom:6px">取消当前工具</button>';
      return h;
    }
    /* 改造一次地形：规则、券的消耗和原版 renovAt 一致 */
    async function applyRenov(t) {
      const mode = state.renov;
      if (!mode) return;
      const tile = map[t.y] && map[t.y][t.x];
      if (!tile) return;
      if (mode === 'move') { await renovMove(t.x, t.y); return; }
      if (tile.b) { toast('这里有建筑，先把建筑移走或拆掉'); return; }
      if (mode === 'road') {
        if (tile.t === 'road') { toast('这里已经是路了'); return; }
        if (tile.t !== 'grass') { toast('路面只能铺在草地上，树、石头和花先清掉'); return; }
      } else if (mode === 'water') {
        if (tile.t === 'water') { toast('这里已经是河了'); return; }
        if (tile.t !== 'grass' && tile.t !== 'road') { toast('只有草地或路面能挖成河'); return; }
      } else if (mode === 'grass') {
        if (tile.t !== 'water') { toast('只有水面能填平'); return; }
      } else if (mode === 'lawn') {
        if (tile.t === 'grass') { toast('这里已经是草地了'); return; }
        if (tile.t !== 'road') { toast('只有石板路能铺回草地'); return; }
      } else if (mode === 'bridge') {
        if (tile.t === 'bridge') { toast('这里已经有桥了'); return; }
        if (tile.t !== 'water') { toast('桥只能铺在水面上'); return; }
        const solid = (sx, sy) => { const tt = map[sy] && map[sy][sx]; return !!(tt && tt.t !== 'water'); };
        if (!(solid(t.x - 1, t.y) || solid(t.x + 1, t.y) || solid(t.x, t.y - 1) || solid(t.x, t.y + 1))) {
          toast('桥要从岸边或已有桥面开始铺'); return;
        }
      } else if (mode === 'unbridge') {
        if (tile.t !== 'bridge') { toast('这里不是桥，拆不了'); return; }
      }
      if (!spendTickets(RENOV_COST[mode] || 1)) return;
      tile.t = mode === 'lawn' ? 'grass' : (mode === 'unbridge' ? 'water' : mode);
      /* 照原版：铺桥按两岸决定桥的走向，拆桥清掉走向 */
      if (mode === 'bridge') tile.bridgeAxis = bridgeAxisFromNeighbors(t.x, t.y);
      if (mode === 'unbridge') tile.bridgeAxis = null;
      if (mode === 'road') state.stats.roads = (state.stats.roads || 0) + 1;
      state.regrow = (state.regrow || []).filter(r => !(r.x === t.x && r.y === t.y));
      await repaintGround();
      drawRadar(); syncHUD(); renderModify();
      refreshRenovMark(); updateHint();
      const label = (RENOV_TOOLS.find(x => x[0] === mode) || [])[1] || '改造';
      toast(label + '完成，用了 ' + (RENOV_COST[mode] || 1) + ' 张改造券');
    }
    function canMoveTo(b, x, y) {
      if (x < 0 || y < 0 || x + b.w > COLS || y + b.h > ROWS) return false;
      for (let dy = 0; dy < b.h; dy++) for (let dx = 0; dx < b.w; dx++) {
        const tile = map[y + dy] && map[y + dy][x + dx];
        if (!tile || tile.t !== 'grass' || tile.b) return false;
      }
      return true;
    }
    async function renovMove(x, y) {
      if (state.moveSel == null) {
        const tile = map[y] && map[y][x];
        const hp = state.hoverPx || {};
        const b = (tile && tile.b) || pickLampAt({ x, y, mx: hp.x, my: hp.y });
        if (!b) { toast('先点一座要移动的建筑'); return; }
        state.moveSel = b.id;
        renderModify();
        toast('已选「' + (b.customName || (defOf(b.type).name || b.type)) + '」，点目标空地放下');
        return;
      }
      const b = buildings.find(v => v.id === state.moveSel);
      if (!b) { state.moveSel = null; renderModify(); return; }
      /* 路边设施：只挪到空闲的路边，一段路边只放一个 */
      if (isEdgeType(b.type)) {
        const hp = state.hoverPx || {};
        const spot = resolveEdgeSpot(x, y, hp.x, hp.y);
        if (!spot) { toast('路边设施只能挪到道路边沿：点道路格或紧挨道路的草地'); return; }
        if (spot.x === b.x && spot.y === b.y && spot.side === (b.side | 0)) { state.moveSel = null; renderModify(); return; }
        const taken = buildings.some(o => o !== b && o.edge && o.x === spot.x && o.y === spot.y);
        if (taken) { toast('这段路边已经有东西了，换一段路边'); return; }
        if (!spendTickets(RENOV_COST.move)) return;
        b.x = spot.x; b.y = spot.y; b.side = spot.side;
        if (b.dir === undefined) b.dir = spot.side;
        state.moveSel = null;
        await attachSprite(b);
        drawRadar(); renderModify();
        toast('把「' + (b.customName || (defOf(b.type).name || b.type)) + '」挪到了 (' + spot.x + ',' + spot.y + ')，用了 2 张改造券');
        return;
      }
      const here = map[y] && map[y][x];
      if (here && here.b && here.b.id === b.id) { state.moveSel = null; renderModify(); return; }
      if (!canMoveTo(b, x, y)) { toast('目标位置要整块空草地，不能压到路、水面或其他建筑'); return; }
      if (!spendTickets(RENOV_COST.move)) return;
      for (let dy = 0; dy < b.h; dy++) for (let dx = 0; dx < b.w; dx++) {
        const tl = map[b.y + dy] && map[b.y + dy][b.x + dx];
        if (tl && tl.b === b) { tl.b = null; tl.t = 'grass'; }
      }
      b.x = x; b.y = y;
      for (let dy = 0; dy < b.h; dy++) for (let dx = 0; dx < b.w; dx++) {
        const tl = map[y + dy][x + dx];
        tl.t = 'built'; tl.b = b;
      }
      state.moveSel = null;
      await attachSprite(b);
      await repaintGround();
      drawRadar(); renderModify();
      toast('把「' + (b.customName || (defOf(b.type).name || b.type)) + '」挪到了 (' + x + ',' + y + ')，用了 2 张改造券');
    }
    function renderModify() {
      if (!panelEl) return;
      const b = selBuilding();
      if (!b) {
        panelEl.innerHTML = renovToolsHTML() + districtPlanHTML();
        return;
      }
      const def = FullArt.BUILD[b.type] || { name: b.type, out: '' };
      const isHouse = b.type === 'house';
      /* 市政规划楼：升级不是加产能，而是向南拓地 */
      if (isEdgeType(b.type)) {
        const dir = Math.max(0, Math.min(3, b.dir !== undefined ? (b.dir | 0) : (b.side | 0)));
        const isSign = b.type === 'signpost';
        const isTraffic = b.type === 'trafficLight';
        const dirTitle = isSign ? '牌面朝向' : (isTraffic ? '灯面朝向' : '灯头朝向');
        const note = isSign
          ? '指示牌立在路边，不占格子。牌面上想写什么就写什么，路过的人抬头就能看见。'
          : isTraffic
            ? '红绿灯立在路口边沿，不占格子。红黄绿三色自己轮着换，像是屋里有人在拨开关。'
            : '路灯贴着路边站立，不占用格子。转动灯头，让光顺着想照亮的路段照过去。';
        panelEl.innerHTML = '<div class="hintbox" style="margin:0 0 8px"><b>' + (b.customName || def.name) + '</b> · '
          + b.w + '×' + b.h + ' · 路边设施<br>位置 (' + b.x + ',' + b.y + ') · ' + def.out + '</div>'
          + '<div class="card bcard"><div class="binfo"><div class="n">' + dirTitle
          + ' <span style="font-size:11px;color:#8a6a2a">' + LAMP_DIRS[dir].cn + '</span></div>'
          + '<div class="desc">' + note + '</div></div>'
          + '<div style="display:flex;gap:4px;align-self:center;flex-wrap:wrap">'
          + LAMP_DIRS.map((d, i) => '<button class="mini' + (i === dir ? ' on' : '') + '" data-action="lampDir" data-id="' + b.id + '" data-dir="' + i + '">' + d.cn + '</button>').join('')
          + '</div></div>'
          + (isSign
            ? '<div class="card bcard"><div class="binfo"><div class="n">牌上写什么</div>'
              + '<div class="desc">最多 12 个字，写满会按牌面缩字号。</div></div></div>'
              + '<div class="searchrow" style="margin-top:4px"><input id="signTextInput" class="buildsearch" type="text" maxlength="12" value="'
              + escHtml(String(b.customName || '').trim()).replace(/"/g, '&quot;') + '" placeholder="例：欢迎来我家门口"></div>'
              + '<div style="display:flex;gap:6px;margin-top:6px"><button class="mini" data-action="signText" data-id="' + b.id + '">写上牌面</button>'
              + '<button class="mini" data-action="demolishSel">拆除</button></div>'
            : '<div style="display:flex;gap:6px;margin-top:6px"><button class="mini" data-action="demolishSel">拆除</button></div>');
        return;
      }
      if (b.type === 'townPlanning') {
        const plv = planningLevel(b);
        const nx = PLANNING_UPGRADES[plv + 1];
        panelEl.innerHTML = '<div class="hintbox" style="margin:0 0 8px"><b>' + (b.customName || '市政规划楼') + '</b> · Lv.' + plv
          + ' / ' + PLANNING_MAX_LEVEL + '<br>当前小镇：' + COLS + '×' + ROWS + ' 格<br>每次扩建向南拓 '
          + TOWN_ROWS_PER_LEVEL + ' 行新地</div>'
          + (nx
            ? '<div class="card bcard"><div class="binfo"><div class="n">扩建到 Lv.' + (plv + 1) + '</div>'
              + '<div class="desc">小镇向南拓 ' + TOWN_ROWS_PER_LEVEL + ' 行，变成 ' + COLS + '×' + (ROWS + TOWN_ROWS_PER_LEVEL) + ' 格</div>'
              + '<div class="cost">' + costHTML(nx.cost) + '</div></div></div>'
            : '<div class="hintbox" style="margin:0 0 8px">市政规划楼已经满级，小镇到边界了。</div>')
          + '<div style="display:flex;gap:6px;margin-top:6px">'
          + '<button class="mini" data-action="expandTown" data-id="' + b.id + '">' + (nx ? '扩建' : '已满级') + '</button>'
          + '<button class="mini" data-action="demolishSel">拆除</button></div>';
        return;
      }
      /* 农业管理局：农田排班 */
      if (b.type === 'agriBureau') {
        const fa = farmPlan();
        const nf = farmsNow().length;
        const row = (k, label, hint, val, min, max) => '<div class="card bcard"><div class="binfo"><div class="n">' + label
          + '</div><div class="desc">' + hint + '</div></div>'
          + '<div style="display:flex;align-items:center;gap:4px;align-self:center">'
          + '<button class="mini" data-action="farmAdj" data-k="' + k + '" data-d="-1">－</button>'
          + '<b style="min-width:26px;text-align:center">' + val + '</b>'
          + '<button class="mini" data-action="farmAdj" data-k="' + k + '" data-d="1">＋</button></div></div>';
        panelEl.innerHTML = '<div class="hintbox" style="margin:0 0 8px"><b>农业管理局</b> · 全镇农田 '
          + nf + ' 块 · 在册村民 ' + people.length + ' 人<br>'
          + '现在：<b>' + fa.crew + '</b> 人轮班下地，每轮 <b>' + fa.perShift + '</b> 人，夜间值守 <b>' + fa.night + '</b> 人</div>'
          + '<div class="card bcard"><div class="binfo"><div class="n">自动排班</div>'
          + '<div class="desc">按农田数量和人口自动算人数；关掉就能自己调下面三项。</div></div>'
          + '<div style="align-self:center"><button class="mini" data-action="farmAuto">' + (fa.auto ? '自动（点击改为手动）' : '手动（点击改为自动）') + '</button></div></div>'
          + row('crew', '轮班总人数', '分几班轮流下地，用的人数', fa.crew, 0, people.length)
          + row('night', '夜间值守', '夜里留在田头 / 局里守着的人数', fa.night, 0, Math.max(0, fa.crew))
          + row('perShift', '每轮下地人数', '一輪同时下田的人数', fa.perShift, 1, 6)
          + '<div style="display:flex;gap:6px;margin-top:6px"><button class="mini" data-action="demolishSel">拆除</button></div>';
        return;
      }
      /* 小区大门 / 侧门：朝向随时改、大门还能换门头风格（照原版，都不收钱） */
      if (b.type === 'gate' || b.type === 'gateSide') {
        const isGate = b.type === 'gate';
        const curRot = isGate ? ((b.w > b.h) ? 0 : 1) : (b.dir | 0) % 4;
        const rotBtns = isGate
          ? '<button class="mini' + (curRot === 0 ? ' on' : '') + '" data-action="buildRot" data-rot="0">横放 2×1</button>'
            + '<button class="mini' + (curRot === 1 ? ' on' : '') + '" data-action="buildRot" data-rot="1">竖放 1×2</button>'
          : SIDE_GATE_DIRS.map(s => '<button class="mini' + (curRot === s.id ? ' on' : '') + '" data-action="buildRot" data-rot="' + s.id + '">' + s.cn + '</button>').join('');
        panelEl.innerHTML = '<div class="hintbox" style="margin:0 0 8px"><b>' + (b.customName || def.name) + '</b> · '
          + b.w + '×' + b.h + (isGate ? (' · ' + (GATE_STYLE_LIST.find(s => s.id === (b.gateStyle || 'steel')) || {}).cn + '门头') : (' · ' + SIDE_GATE_DIRS[curRot].cn))
          + '<br>' + def.out + ' · 位置 (' + b.x + ',' + b.y + ')</div>'
          + '<div class="card bcard"><div class="binfo"><div class="n">' + (isGate ? '大门朝向' : '侧门朝向') + '</div>'
          + '<div class="desc">随时能改，不收钱。</div></div>'
          + '<div style="display:flex;gap:4px;align-self:center;flex-wrap:wrap">' + rotBtns + '</div></div>'
          + (isGate
            ? '<div class="card bcard"><div class="binfo"><div class="n">门头样式</div><div class="desc">钢筋结实、木质温润、拱桥气派。</div></div>'
              + '<div style="display:flex;gap:4px;align-self:center">'
              + GATE_STYLE_LIST.map(s => '<button class="mini' + ((b.gateStyle || 'steel') === s.id ? ' on' : '') + '" data-action="gateStyle" data-style="' + s.id + '">' + s.cn + '</button>').join('')
              + '</div></div>'
            : '')
          + '<div class="card bcard" id="modName"><div class="binfo"><div class="n">建筑名称</div>'
          + '<div class="desc">现在叫「' + (b.customName || def.name) + '」。' + (renameCards() ? ('持有改名卡 ' + renameCards() + ' 张。') : '还没有改名卡，去「商店 → 杂货铺」买。') + '</div></div>'
          + '<div style="align-self:center"><button class="mini" data-action="renameBuilding" data-id="' + b.id + '"'
          + (renameCards() > 0 ? '' : ' disabled style="opacity:.45"') + '>改名</button></div></div>'
          + '<div class="card bcard" id="modDel"><div class="binfo"><div class="n" style="color:#b0452f">拆除</div>'
          + '<div class="desc">返还一半造价。</div></div></div>';
        return;
      }
      const lv = bLvOf(b);
      const cap = prodCap(b.type);
      const cost = upgradeCost(b);
      const afford = canAfford(cost);
      const lvName = isHouse ? ('第 ' + lv + ' 级') : TOWER_CAP[b.type] ? (lv + ' 层') : ('Lv.' + lv);
      const outText = isResidence(b) ? ('床位 ' + resCapOf(b) + ' 人')
        : shopDefOf(b) ? ('金 +' + shopIncomeAt(b, lv) + '/天')
          : b.type === 'warehouse' ? ('仓容 ' + fmt(Math.round(1000 * lvMulOf(lv))))
            : (prodDailyText(b) || def.out);
      const dInfo = districtOf(b);
      /* 产出与岗位：照原版把「这栋楼干什么、要几个人、一天出多少」直接写在面板上 */
      const jobN = Array.isArray(b.workers) ? b.workers.length : (b.workers | 0);
      let perDay = isResidence(b)
        ? (state.pop + '/' + resCapOf(b) + ' 人入住')
        : (def.out || '—');
      const petLine = petsPanelText(b);
      if (petLine) perDay = (def.out || '') + ' · ' + petLine;
      if (b.type === 'logistics') {
        perDay = '接单派件 · 快递员名额 ' + logiCapOf(b) + ' 位（' + logiLevelOf(b) + ' 级）';
      }
      if (shopDefOf(b)) {
        const sdc = shopDefOf(b);
        const sc = shopIncomeAt(b, lv);
        perDay = '金 +' + sc + '/天（Lv.' + lv + ' 加成 ×' + lvMulOf(lv).toFixed(2) + '）· 主营 ' + (sdc.goods || []).slice(0, 2).join('、');
      }
      if (b.type === 'warehouse') {
        perDay = '仓容 ' + fmt(Math.round(1000 * lvMulOf(lv))) + '（每级 +25%）';
      }
      if (prodDailyText(b)) perDay = prodDailyText(b) + (def.desc ? ' · ' + def.desc : '');
      if (b.type === 'ranch') {
        const ls = state.livestock || { chicken: 0, cow: 0 };
        perDay = '粮 +' + Math.round(5 * lvMulOf(lv)) + '/天 · 本镇购入 ' + (ls.chicken || 0) + ' 只鸡 · ' + (ls.cow || 0) + ' 头牛';
      }
      const jobCapB = b.type === 'logistics' ? logiCapOf(b) : def.jobs;
      const prodRow = jobCapB
        ? '<div class="card bcard"><div class="binfo"><div class="n">产出与岗位</div>'
          + '<div class="desc">每天：' + perDay + '<br>' + (b.type === 'logistics' ? '快递员：' : '岗位：') + jobN + ' / ' + jobCapB + ' 人' + (jobN < jobCapB ? '（缺人，产出打折）' : '（已满）') + '</div></div></div>'
          + workerRowsHTML(b, def)
        : '<div class="card bcard"><div class="binfo"><div class="n">产出一览</div>'
          + '<div class="desc">每天：' + perDay + '<br>' + (def.desc || '') + '</div></div></div>';
      panelEl.innerHTML = '<div class="hintbox" style="margin:0 0 8px"><b>' + (b.customName || (isHouse ? HOUSE_NAME[Math.min(5, lv - 1)] : def.name)) + '</b> · ' + lvName
        + ' <span class="size">' + b.w + '×' + b.h + '</span><br>当前：' + outText
        + (dInfo ? ('<br>小区：<b style="color:' + dInfo.color + '">' + dInfo.name + '</b>' + (b.doorNo ? (' · ' + b.doorNo + ' 号') : '')) : '')
        + '</div>'
        + prodRow
        + (b.type === 'logistics' ? logiUpgradeHTML(b) : '')
        + ((b.type === 'logistics' || b.edge) ? '' : (lv < cap
          ? '<div class="card bcard" id="modUp"><div class="binfo"><div class="n">升级到 ' + (isHouse ? HOUSE_NAME[Math.min(5, lv)] : ('Lv.' + (lv + 1)))
          + '</div><div class="desc">' + levelGainText(b, lv, lv + 1) + ' · 外观跟着变样</div>'
          + '<div class="cost">' + costHTML(cost) + '</div></div></div>'
          : '<div class="hintbox" style="margin:0 0 8px">已经到顶了（' + lvName + '）。</div>'))
        + (b.type === 'farm' ? farmModifyHTML(b) : '')
        + (b.type === 'petShelter' ? petShelterPanelHTML(b) : '')
        + (doorApplicable(b)
          ? '<div class="card bcard"><div class="binfo"><div class="n">门牌号</div>'
            + '<div class="desc">' + (dInfo
              ? ('所属「' + districtLabel(dInfo) + '」· 现在挂 ' + (b.doorNo || '暂未编号') + (needsDoorNo(b) ? '' : '（这类门头不占门牌）'))
              : '还没归入小区；先用「小区规划」划一块地，或用小区改造卡把它移进去。')
            + (isEditing(dInfo ? dInfo.id : -1) ? '<br>改造期间改门牌免费。' : (doorCards() ? ('<br>持有门牌号卡 ' + doorCards() + ' 张。') : '<br>还没有门牌号卡，去「商店 → 杂货铺」买。'))
            + '</div></div>'
            + '<div style="align-self:center"><button class="mini" data-action="doorEdit" data-id="' + b.id + '"'
            + ((dInfo && (isEditing(dInfo.id) || doorCards() > 0)) ? '' : ' disabled style="opacity:.45"') + '>改门牌</button></div></div>'
          : '')
        + '<div class="card bcard" id="modName"><div class="binfo"><div class="n">建筑名称</div>'
        + '<div class="desc">现在叫「' + (b.customName || def.name) + '」。' + (renameCards() ? ('持有改名卡 ' + renameCards() + ' 张。') : '还没有改名卡，去「商店 → 杂货铺」买。') + '</div></div>'
        + '<div style="align-self:center"><button class="mini" data-action="renameBuilding" data-id="' + b.id + '"'
        + (renameCards() > 0 ? '' : ' disabled style="opacity:.45"') + '>改名</button></div></div>'
        + '<div class="card bcard" id="modDel"><div class="binfo"><div class="n" style="color:#b0452f">拆除</div>'
        + '<div class="desc">返还一半造价，腾出这块地。</div></div></div>'
        + (afford ? '' : '<div class="hintbox" style="margin:8px 0 0">资源不够，先攒一攒。</div>');
    }
    function doUpgrade() {
      const b = selBuilding();
      if (!b) return;
      const cost = upgradeCost(b);
      if (!canAfford(cost)) { toast('资源不够'); sfx('error'); return; }
      const cap = prodCap(b.type);
      const lv = bLvOf(b);
      if (lv >= cap) { toast('已经到顶了'); return; }
      payCost(cost);
      if (b.type === 'house') { bLvSet(b, lv + 1); state.bed += HOUSE_BED[lv] - HOUSE_BED[lv - 1]; }
      else if (TOWER_CAP[b.type]) { const wasB = resCapOf(b); bLvSet(b, lv + 1); state.bed += resCapOf(b) - wasB; }
      else bLvSet(b, lv + 1);
      b.sprite && b.sprite.destroy();
      b.sprite = null;
      attachSprite(b);
      syncHUD(); renderModify();
      try { autoSaveSoon(); } catch (e) { }
      try { pushLog('「' + ((FullArt.BUILD[b.type] || {}).name || b.type) + '」升到 ' + (b.type === 'house' ? HOUSE_NAME[Math.min(5, b.houseLevel - 1)] : ('Lv.' + bLvOf(b)))); } catch (e) { }
      toast('升级完成：' + (b.type === 'house' ? HOUSE_NAME[Math.min(5, b.houseLevel - 1)] : ('Lv.' + bLvOf(b))) + (shopDefOf(b) ? (' · 每天金 +' + shopIncomeAt(b, bLvOf(b))) : ''));
      sfx('build');
    }
    function doDemolish() {
      const b = selBuilding();
      if (!b) return;
      const def = FullArt.BUILD[b.type] || {};
      const back = {};
      for (const k in (def.cost || {})) back[k] = Math.floor(def.cost[k] * 0.5);
      for (const k in back) state[k] += back[k];
      if (isResidence(b)) state.bed = Math.max(0, state.bed - resCapOf(b));
      if (!b.edge) {
        for (let dy = 0; dy < b.h; dy++) for (let dx = 0; dx < b.w; dx++) {
          const tile = map[b.y + dy] && map[b.y + dy][b.x + dx];
          if (tile && tile.b === b) { tile.b = null; tile.t = 'grass'; }
        }
      }
      if (b.sprite) { b.sprite.destroy(); b.sprite = null; }
      detachYard(b);
      buildings.splice(buildings.indexOf(b), 1);
      clearSel();
      syncHUD(); renderModify();
      try { autoSaveSoon(); } catch (e) { }
      try { pushLog('拆掉了「' + (def.name || b.type) + '」'); } catch (e) { }
      toast('已拆除「' + (def.name || b.type) + '」');
    }

    /* ================= Phase 7：集市 / 背包 / 订单 / 任务 ================= */
    let curTab = 'build';
    const MARKET_GOODS = {
      wood: { name: '木材', base: 4.2 },
      stone: { name: '石料', base: 5.2 },
      coal: { name: '煤炭', base: 3.8 },
      food: { name: '粮食', base: 1.9 }
    };
    const GOOD_KEYS = ['wood', 'stone', 'coal', 'food'];
    const MARKET_TRADES = [
      { id: 'buyWood', side: 'buy', good: 'wood', qty: 6 },
      { id: 'buyStone', side: 'buy', good: 'stone', qty: 4 },
      { id: 'buyCoal', side: 'buy', good: 'coal', qty: 6 },
      { id: 'buyFood', side: 'buy', good: 'food', qty: 8 },
      { id: 'sellWood', side: 'sell', good: 'wood', qty: 6 },
      { id: 'sellStone', side: 'sell', good: 'stone', qty: 4 },
      { id: 'sellCoal', side: 'sell', good: 'coal', qty: 6 },
      { id: 'sellFood', side: 'sell', good: 'food', qty: 8 }
    ];
    const marketQIndex = () => Math.floor(((state.day || 1) - 1) / 12);
    function marketPrice(good) {
      const gd = MARKET_GOODS[good];
      if (!gd) return 0;
      const idx = GOOD_KEYS.indexOf(good);
      const q = marketQIndex();
      const wave = ((((q * 7 + idx * 5) % 11) + 11) % 11 - 5) / 20;
      return Math.round(gd.base * (1 + wave) * 100) / 100;
    }
    function marketSeasonText() {
      const q = marketQIndex();
      return '第 ' + (Math.floor(q / 4) + 1) + ' 年 · ' + SEASON_NAME[q % 4] + '季行情';
    }
    function marketValue(side, good, qty) {
      const p = marketPrice(good);
      if (side === 'buy') return { cost: Math.max(1, Math.ceil(p * qty * 1.2)), gain: 0 };
      return { cost: 0, gain: Math.max(1, Math.floor(p * qty * 0.85)) };
    }
    const curMult = (id) => Math.max(1, Math.min(99, parseInt(state.marketQty[id], 10) || 1));
    function marketMaxMult(t) {
      if (t.side === 'buy') {
        const unit = Math.max(1, Math.ceil(marketPrice(t.good) * 1.2));
        return Math.max(1, Math.min(99, Math.floor(state.coins / unit / t.qty)));
      }
      return Math.max(1, Math.min(99, Math.floor((state[t.good] || 0) / t.qty)));
    }
    function shopHTML() {
      const prices = GOOD_KEYS.map(k => '<span>' + MARKET_GOODS[k].name + ' ' + marketPrice(k).toFixed(1) + ' 金</span>').join('');
      const cards = MARKET_TRADES.map(t => {
        const maxMult = marketMaxMult(t);
        const mult = Math.min(curMult(t.id), maxMult);
        const qty = t.qty * mult;
        const v = marketValue(t.side, t.good, qty);
        const lack = t.side === 'buy' ? state.coins < v.cost : state[t.good] < qty;
        const act = t.side === 'buy' ? '买入 ' : '卖出 ';
        const priceText = t.side === 'buy' ? ('花 ' + v.cost + ' 金') : ('得 ' + v.gain + ' 金');
        return '<div class="tradecard' + (t.side === 'sell' ? ' sell' : '') + (lack ? ' lack' : '') + '">'
          + '<div class="tcname">' + act + MARKET_GOODS[t.good].name + '</div>'
          + '<div class="tstep">'
          + '<button class="stepbtn" data-action="marketStep" data-trade="' + t.id + '" data-step="-1"' + (mult <= 1 ? ' disabled' : '') + '>−</button>'
          + '<b class="tmult">×' + mult + ' · ' + qty + ' ' + MARKET_GOODS[t.good].name + '</b>'
          + '<button class="stepbtn" data-action="marketStep" data-trade="' + t.id + '" data-step="1"' + (mult >= maxMult ? ' disabled' : '') + '>＋</button>'
          + '</div>'
          + '<button class="tradebtn' + (t.side === 'sell' ? ' sell' : '') + (lack ? ' lack' : '') + '" data-action="exchange" data-trade="' + t.id + '" data-mult="' + mult + '">'
          + '<span class="tp">' + priceText + '</span></button></div>';
      }).join('');
      return '<div class="marketbox"><div class="rt"><b>集市兑换</b><span style="font-size:10px;color:#8a6a2a">' + marketSeasonText() + '</span></div>'
        + '<div class="rd">兑换价每季浮动；买价含 20% 摊位费，卖出按行情 85% 结算。用 − / ＋ 调整倍数，一次买卖多份。</div>'
        + '<div class="marketprices">' + prices + '</div>'
        + '<div class="tradegrid">' + cards + '</div></div>'
        + '<div class="recruitbox" style="border-color:#c9a03a;background:#fdf6e2"><div class="rt">杂货铺 · 小区用品</div>'
        + '<div class="rd">划小区不花钱；要改小区里挂哪些建筑、要改门牌号，才需要用卡。</div>'
        + '<div class="card bcard"><div class="binfo"><div class="n">小区改造卡 <span class="size">' + ESTATE_CARD_PRICE + ' 金</span></div>'
        + '<div class="desc">持有 ' + estateCards() + ' 张。用一张进入某个小区的编辑状态：可以把附近建筑归进来，也能把里面的建筑移出去；改造时小区范围会亮起来。</div></div>'
        + '<div style="align-self:center;display:flex;flex-direction:column;gap:4px">'
        + '<button class="mini" data-action="buyEstateCard"' + (state.coins >= ESTATE_CARD_PRICE ? '' : ' disabled style="opacity:.45"') + '>买 1 张</button>'
        + '<button class="mini add" data-action="useEstateCard"' + (estateCards() ? '' : ' disabled style="opacity:.45"') + '>使用</button></div></div>'
        + '<div class="card bcard"><div class="binfo"><div class="n">门牌号卡 <span class="size">' + DOOR_CARD_PRICE + ' 金</span></div>'
        + '<div class="desc">持有 ' + doorCards() + ' 张。用一张给小区里的建筑改门牌号；同小区内不能重复。改造期间改门牌不花卡。</div></div>'
        + '<div style="align-self:center"><button class="mini" data-action="buyDoorCard"' + (state.coins >= DOOR_CARD_PRICE ? '' : ' disabled style="opacity:.45"') + '>买 1 张</button></div></div>'
        + '<div class="card bcard"><div class="binfo"><div class="n">建筑改名卡 <span class="size">' + BUILD_RENAME_PRICE + ' 金</span></div>'
        + '<div class="desc">持有 ' + renameCards() + ' 张。用一张给任意建筑换个名字（最多 8 个字），门牌、订单、改造面板里都会显示新名字。</div></div>'
        + '<div style="align-self:center"><button class="mini" data-action="buyRenameCard"' + (state.coins >= BUILD_RENAME_PRICE ? '' : ' disabled style="opacity:.45"') + '>买 1 张</button></div></div>'
        + '</div>';
    }
    function renderShopPanel() { if (panelEl) { panelEl.innerHTML = shopHTML(); } }
    function stepMarket(id, step) {
      const t = MARKET_TRADES.find(x => x.id === id);
      if (!t) return;
      const max = marketMaxMult(t);
      state.marketQty[id] = Math.max(1, Math.min(max, curMult(id) + step));
      renderShopPanel();
    }
    function exchangeTrade(id, mult) {
      const t = MARKET_TRADES.find(x => x.id === id);
      if (!t) return;
      const m = Math.max(1, Math.min(99, parseInt(mult, 10) || 1));
      const qty = t.qty * m;
      const v = marketValue(t.side, t.good, qty);
      if (t.side === 'buy') {
        if (state.coins < v.cost) { toast('金币不够，买不了这么多'); return; }
        state.coins -= v.cost; state[t.good] += qty;
      } else {
        if (state[t.good] < qty) { toast(MARKET_GOODS[t.good].name + '不够，卖不了这么多'); return; }
        state[t.good] -= qty; state.coins += v.gain;
      }
      toast(t.side === 'buy' ? ('换了 ' + qty + ' ' + MARKET_GOODS[t.good].name + '，花费 ' + v.cost + ' 金')
        : ('卖出 ' + qty + ' ' + MARKET_GOODS[t.good].name + '，得 ' + v.gain + ' 金'));
      syncHUD(); renderShopPanel(); runQuestChecks();
    }
    /* ---- 摆摊：背包里上架，清晨慢慢卖（照原版 STALL_SIZE / STALL_MARKUP / tickStall） ---- */
    const STALL_SIZE = 3;
    const STALL_MARKUP = 2;
    function stallEnsure() {
      if (!Array.isArray(state.stall)) state.stall = [];
      state.stall = state.stall.filter(e => e && GOOD_KEYS.indexOf(e.k) >= 0 && (parseInt(e.n, 10) || 0) > 0).slice(0, STALL_SIZE);
      return state.stall;
    }
    function stallPriceOf(k) { return Math.max(1, Math.round(marketPrice(k) * STALL_MARKUP)); }
    function stallAdd(k, n) {
      const stall = stallEnsure();
      const qty = n === 'all' ? Math.floor(state[k] || 0) : Math.min(Math.floor(state[k] || 0), parseInt(n, 10) || 0);
      if (qty <= 0) { toast('没有可上架的东西'); return; }
      let e = stall.find(x => x.k === k);
      if (!e) {
        if (stall.length >= STALL_SIZE) { toast('摊位已经摆满了 ' + STALL_SIZE + ' 种，先下架一个'); return; }
        e = { k: k, n: 0, price: stallPriceOf(k) };
        stall.push(e);
      }
      state[k] -= qty;
      e.n += qty;
      e.price = stallPriceOf(k);
      toast('上架 ' + qty + ' 个' + RES_NAME[k] + '，单价 ' + e.price + ' 金');
      syncHUD(); renderBagPanel();
    }
    function stallOff(i) {
      const stall = stallEnsure();
      const e = stall[i];
      if (!e) return;
      state[e.k] = (state[e.k] || 0) + e.n;
      stall.splice(i, 1);
      toast('已下架 ' + e.n + ' 个' + RES_NAME[e.k] + '，放回背包');
      syncHUD(); renderBagPanel();
    }
    function tickStall() {
      const stall = stallEnsure();
      if (!stall.length) return;
      let sold = 0, gain = 0;
      for (let i = stall.length - 1; i >= 0; i--) {
        const e = stall[i];
        if (Math.random() < 0.55) continue;
        const qty = Math.min(e.n, 1 + Math.floor(Math.random() * 2));
        e.n -= qty;
        sold += qty;
        const g = qty * (e.price || 10);
        gain += g;
        state.coins += g;
        if (e.n <= 0) stall.splice(i, 1);
      }
      if (sold) {
        toast('摆摊卖出去 ' + sold + ' 件，进账 ' + gain + ' 金');
        if (state.stats) state.stats.stallIncome = (state.stats.stallIncome || 0) + gain;
      }
    }

    /* ---- 背包（本版按资源库存做格子，收成与野外所得都并进粮食） ---- */
    function bagHTML() {
      const sel = state.bagSel || 'food';
      const slots = GOOD_KEYS.map(k => '<button class="bagslot filled' + (k === sel ? ' on' : '') + '" data-action="bagSlot" data-good="' + k + '">'
        + '<b>' + RES_NAME[k] + '</b><em>' + fmt(state[k]) + '</em></button>').join('');
      const unit = Math.max(1, Math.floor(marketPrice(sel) * 0.85));
      const n = Math.floor(state[sel] || 0);
      const detail = '<div class="bagdetail">'
        + '<div class="bt">' + MARKET_GOODS[sel].name + ' ×' + fmt(n) + '</div>'
        + '<div class="rd">行情 ' + marketPrice(sel).toFixed(1) + ' 金 · 卖出单价 ' + unit + ' 金 · 全部卖出可得 ' + (unit * n) + ' 金</div>'
        + '<div class="bagacts">'
        + '<button data-action="bagSell" data-good="' + sel + '" data-n="1"' + (n >= 1 ? '' : ' disabled') + '>卖出 1 个 · +' + unit + ' 金</button>'
        + '<button data-action="bagSell" data-good="' + sel + '" data-n="10"' + (n >= 10 ? '' : ' disabled') + '>卖出 10 个 · +' + (unit * 10) + ' 金</button>'
        + '<button data-action="bagSell" data-good="' + sel + '" data-n="all"' + (n >= 1 ? '' : ' disabled') + '>全卖 · +' + (unit * n) + ' 金</button>'
        + '<button data-action="stallAdd" data-good="' + sel + '" data-n="1"' + (n >= 1 ? '' : ' disabled') + '>' + (en18() ? ('List 1 · ' + stallPriceOf(sel) + ' G each') : ('上架 1 个 · ' + stallPriceOf(sel) + ' 金/个')) + '</button>'
        + '<button data-action="stallAdd" data-good="' + sel + '" data-n="10"' + (n >= 10 ? '' : ' disabled') + '>' + (en18() ? 'List 10' : '上架 10 个') + '</button>'
        + '</div></div>';
      const st = stallEnsure();
      const stallBox = '<div class="recruitbox" style="margin-top:8px"><div class="rt">' + (en18() ? 'Stall ' : '摊位 ') + '<span class="size">' + st.length + ' / ' + STALL_SIZE + (en18() ? ' kinds' : ' 种') + '</span></div>'
        + '<div class="rd">摆到镇口摊位上按两倍行情卖，每天清晨慢慢出手（约四成五的机会卖出一两件）。</div>'
        + (st.length
          ? st.map((e, i) => '<div class="card bcard"><div class="binfo"><div class="n">' + RES_NAME[e.k] + ' ×' + e.n + ' <span class="size">' + e.price + ' 金/个</span></div>'
            + '<div class="desc">全卖完可得 ' + (e.n * e.price) + ' 金</div></div>'
            + '<div style="align-self:center"><button class="mini" data-action="stallOff" data-i="' + i + '">下架</button></div></div>').join('')
          : '<div class="rd">摊位还空着。</div>')
        + '</div>';
      return '<div class="bagbox"><div class="baghead"><b>背包</b><span>4 / 4 格 · 共 ' + fmt(state.wood + state.stone + state.coal + state.food) + ' 件</span></div>'
        + '<div class="rd">木材、石料、煤炭、粮食都收在这里；点格子看行情，可以直接变现。累计收成 ' + (state.stats.harvested || 0) + ' 份。</div>'
        + '<div class="baggrid">' + slots + '</div>'
        + detail + stallBox + '</div>';
    }
    function renderBagPanel() { if (panelEl) panelEl.innerHTML = bagHTML(); }
    function sellGood(good, n) {
      const unit = Math.max(1, Math.floor(marketPrice(good) * 0.85));
      const have = Math.floor(state[good] || 0);
      const qty = n === 'all' ? have : Math.min(have, parseInt(n, 10) || 0);
      if (qty <= 0) { toast('没有可卖的东西'); return; }
      state[good] -= qty; state.coins += unit * qty;
      toast('卖出 ' + qty + ' ' + MARKET_GOODS[good].name + '，得 ' + (unit * qty) + ' 金');
      syncHUD(); renderBagPanel(); runQuestChecks();
    }
    /* ---- 订单：每天一批，交完等第二天 ---- */
    function genOrder() {
      const res = ['wood', 'stone', 'food'][ri(0, 2)];
      const amount = 5 + Math.floor(state.day / 2) + ri(0, 3);
      const unit = res === 'food' ? 4 : 5;
      const reward = amount * unit + 10;
      const titles = { wood: '修栅栏缺木料', stone: '村口的路要补石料', food: '镇上人家要囤粮' };
      return { id: 'o' + Math.random().toString(36).slice(2, 8), res, amount, reward, title: titles[res] };
    }
    function genOrders(n) {
      state.orders = state.orders || [];
      for (let i = 0; i < n; i++) state.orders.push(genOrder());
    }
    /* ---- 物流订单：住家下单 → 经理派单 → 快递员送上门（照原版的简化实现） ---- */
    const LOGI_MAX = 10;
    const LOG_MAX_LEVEL = 5;
    /* 照原版：每升一级多 1 个快递员名额，最高 5 级 */
    const LOG_LEVELS = [
      { level: 1, carriers: 1, cost: null },
      { level: 2, carriers: 2, cost: { coins: 180, wood: 70, stone: 40 } },
      { level: 3, carriers: 3, cost: { coins: 280, wood: 110, stone: 60 } },
      { level: 4, carriers: 4, cost: { coins: 400, wood: 160, stone: 95 } },
      { level: 5, carriers: 5, cost: { coins: 560, wood: 220, stone: 140 } }
    ];
    const LOGI_GOODS = [
      { k: 'food', w: 8 }, { k: 'wood', w: 5 }, { k: 'stone', w: 3 }, { k: 'coal', w: 2 }
    ];
    function logiEnsure() {
      if (!Array.isArray(state.logiOrders)) state.logiOrders = [];
      /* 只要还挂在真实住家、且货物是当前资源表里认得的单子；老存档里 veg/cloth 之类的旧货物直接清掉 */
      state.logiOrders = state.logiOrders.filter(o => o && RES_NAME[o.key || o.k] && buildings.some(b => b.id === o.houseId));
      if (state.logiOrders.length > LOGI_MAX) state.logiOrders.length = LOGI_MAX;
      return state.logiOrders;
    }
    function logiCompany() { return buildings.find(b => b.type === 'logistics') || null; }
    function logiLevelOf(b) { return Math.max(1, Math.min(LOG_MAX_LEVEL, b && b.logiLevel || 1)); }
    function logiCapOf(b) { return LOG_LEVELS[logiLevelOf(b) - 1].carriers; }
    function logiUpgrade(b) {
      if (!b || b.type !== 'logistics') return;
      const lv = logiLevelOf(b);
      const next = LOG_LEVELS[lv];
      if (!next) { toast('已经是最高等级，5 个快递员名额全开'); return; }
      if (!canAfford(next.cost)) { toast('资源不够：' + costText(next.cost)); return; }
      payCost(next.cost);
      b.logiLevel = lv + 1;
      toast('物流公司升到 ' + b.logiLevel + ' 级，快递员上限扩到 ' + logiCapOf(b) + ' 人');
      syncHUD(); renderModify(); if (curTab === 'orders') renderOrdersPanel();
    }
    function costText(cost) {
      const nm = { coins: '金币', wood: '木材', stone: '石料', coal: '煤炭', food: '粮食' };
      return Object.keys(cost || {}).map(k => (nm[k] || k) + ' ' + cost[k]).join(' · ');
    }
    function logiUpgradeHTML(b) {
      const lv = logiLevelOf(b);
      const next = LOG_LEVELS[lv] || null;
      const cap = logiCapOf(b);
      const used = Array.isArray(b.workers) ? b.workers.length : (b.workers | 0);
      let h = '<div class="card bcard"><div class="binfo"><div class="n">名额 · ' + lv + ' 级 / 共 ' + LOG_MAX_LEVEL + ' 级</div>'
        + '<div class="desc">' + cap + ' 位快递员名额（现在 ' + used + ' 位）· 每升一级多 1 位，升级只花材料。</div></div></div>';
      if (next) {
        h += '<div class="card bcard" id="modLogiUp"><div class="binfo"><div class="n">升级物流公司</div>'
          + '<div class="desc">下一级：' + next.level + ' 级 · ' + next.carriers + ' 位快递员</div>'
          + '<div class="cost">' + costHTML(next.cost) + '</div></div>'
          + '<div style="align-self:center"><button class="mini" data-action="logiUpgrade" data-bid="' + b.id + '"'
          + (canAfford(next.cost) ? '' : ' disabled style="opacity:.45"') + '>升级</button></div></div>';
      } else {
        h += '<div class="hintbox" style="margin:0 0 8px">已经是最高等级，5 个快递员名额全开。</div>';
      }
      return h;
    }
    function logiCouriers() {
      /* 每座物流公司按工人数提供快递员（至少 1，最多 5） */
      let n = 0;
      for (const b of buildings) {
        if (b.type !== 'logistics') continue;
        const w = Array.isArray(b.workers) ? b.workers.length : (b.workers | 0);
        n += Math.min(logiCapOf(b), Math.max(1, w || 1));
      }
      return n;
    }
    function logiCarrying() { return logiEnsure().filter(o => o.stage === 'carry').length; }
    function houseAddr(b) {
      if (!b) return '住家';
      const d = districtOf(b);
      const nm = b.customName || HOUSE_NAME[Math.min(5, ((b.level || b.lv) || 1) - 1)] || '住家';
      if (d && b.doorNo) return d.name + ' ' + b.doorNo + ' 号 · ' + nm;
      return nm + ' (' + b.x + ',' + b.y + ')';
    }
    function logiSpawn(quiet) {
      if (!logiCompany()) return null;
      const houses = buildings.filter(b => b.type === 'house');
      if (!houses.length) return null;
      const list = logiEnsure();
      if (list.length >= LOGI_MAX) return null;
      const house = houses[Math.floor(Math.random() * houses.length)];
      const g = LOGI_GOODS[Math.floor(Math.random() * LOGI_GOODS.length)];
      const qty = 1 + Math.floor(Math.random() * 3);
      const unit = Math.max(2, Math.round(marketPrice(g.k) * 1.6));
      const o = {
        id: 'L' + Math.random().toString(36).slice(2, 8),
        houseId: house.id, addr: houseAddr(house),
        k: g.k, qty: qty, price: unit, day: state.day | 0,
        stage: 'wait', left: 0
      };
      list.unshift(o);
      if (!quiet) toast('「' + o.addr + '」下了个单：要 ' + qty + ' 份' + RES_NAME[g.k]);
      return o;
    }
    function logiDispatch(id) {
      const o = logiEnsure().find(x => x.id === id);
      if (!o) return;
      if (!logiCompany()) { toast('先建一座物流公司'); return; }
      if (o.stage === 'carry') { toast('这一单已经在路上了'); return; }
      if (logiCarrying() >= logiCouriers()) { toast('快递员都出门了，等他们回来'); return; }
      const rk = o.key || o.k;
      if ((state[rk] | 0) < o.qty) { toast((RES_NAME[rk] || rk) + '不够，凑齐 ' + o.qty + ' 份再派'); return; }
      state[rk] -= o.qty;
      o.stage = 'carry';
      o.left = 2;
      toast('派件：' + o.qty + ' 份' + (RES_NAME[rk] || rk) + ' → ' + o.addr + '，约 8 小时送到');
      syncHUD(); renderOrdersPanel();
    }
    function logiTick(h) {
      const list = logiEnsure();
      let changed = false;
      for (let i = list.length - 1; i >= 0; i--) {
        const o = list[i];
        if (o.stage !== 'carry') continue;
        o.left = Math.max(0, (o.left | 0) - Math.max(1, Math.round((h || 4) / 4)));
        if (o.left > 0) { changed = true; continue; }
        const earn = o.qty * o.price;
        state.coins = (state.coins | 0) + earn;
        state.stats.logiIncome = (state.stats.logiIncome || 0) + earn;
        state.stats.logiDone = (state.stats.logiDone || 0) + 1;
        toast('「' + o.addr + '」收到货，进账 ' + earn + ' 金');
        list.splice(i, 1);
        changed = true;
      }
      return changed;
    }
    function logiHTML() {
      const has = !!logiCompany();
      const list = logiEnsure();
      const cap = logiCouriers(), busy = logiCarrying();
      const rows = list.map(o => {
        /* 兼容两种字段名：老存档写 key，中间版本写过 k */
        const rk = o.key || o.k;
        if (o.left == null || isNaN(o.left)) o.left = 2;   /* 一单约 8 小时 = 2 个 4 小时格 */
        const enough = (state[rk] | 0) >= o.qty;
        const btn = o.stage === 'carry'
          ? '<button class="mini" disabled style="opacity:.5">路上 · 还有 ' + (o.left * 4) + ' 小时</button>'
          : '<button class="mini" data-action="logiSend" data-lid="' + o.id + '"' + (has && enough && busy < cap ? '' : ' disabled style="opacity:.45"') + '>派件</button>';
        return '<div class="order"><div class="t">' + o.addr + '</div>'
          + '<div class="req">要 <b>' + o.qty + '</b> 份' + (RES_NAME[rk] || rk || '货') + '（现有 ' + fmt(Math.floor(state[rk] || 0)) + '）</div>'
          + '<div class="rw">' + (o.qty * o.price) + ' 金 · 单价 ' + o.price + ' 金</div>'
          + '<div class="btnline">' + btn + '</div></div>';
      }).join('');
      return '<div class="recruitbox" style="margin-top:10px"><div class="rt">物流订单 <span class="size">' + list.length + ' / ' + LOGI_MAX + ' 单 · 快递员 ' + busy + '/' + cap + '</span></div>'
        + '<div class="rd">' + (has ? '住家会自己下单，经理派单、快递员骑摩托送上门。一单路上约 8 小时，送到就给钱。' : '还没有物流公司：建造 → 商贸 → 物流公司（要人口 12），雇上经理才接单。') + '</div>'
        + (rows || '<div class="rd">这会儿没有住家下单。</div>')
        + '</div>';
    }
    function ordersHTML() {
      if (!state.orders.length) return '<div class="desc">今天的委托都交完了，明早镇口会贴新的。</div>' + logiHTML();
      let html = '<div style="font-size:11px;color:#7a6244;margin-bottom:8px">交付资源换金币和幸福度，每天一批，交完要等第二天。</div>';
      for (const o of state.orders) {
        const have = Math.floor(state[o.res] || 0);
        const pct = Math.max(0, Math.min(100, have / o.amount * 100));
        html += '<div class="order"><div class="t">' + o.title + '</div>'
          + '<div class="req">交付 <b>' + o.amount + '</b> ' + RES_NAME[o.res] + '（现有 ' + fmt(have) + '）</div>'
          + '<div class="bar"><div class="fill" style="width:' + pct + '%"></div></div>'
          + '<div class="rw">赏金 ' + o.reward + ' 金 · 幸福 +2</div>'
          + '<div class="btnline"><button class="mini" data-action="deliver" data-oid="' + o.id + '"' + (have >= o.amount ? '' : ' disabled style="opacity:.45"') + '>交付</button></div></div>';
      }
      return html + logiHTML();
    }
    function renderOrdersPanel() { if (panelEl) panelEl.innerHTML = ordersHTML(); }
    function deliverOrder(id) {
      const o = state.orders.find(x => x.id === id);
      if (!o) return;
      if ((state[o.res] || 0) < o.amount) { toast('资源不够'); return; }
      state[o.res] -= o.amount;
      state.coins += o.reward;
      state.happy = Math.min(100, state.happy + 2);
      state.orders = state.orders.filter(x => x.id !== o.id);
      state.stats.orders = (state.stats.orders || 0) + 1;
      if (!state.orders.length) state.ordersDone = true;
      toast('交付完成，收到 ' + o.reward + ' 金币');
      try { pushLog('交付订单：' + (o.amount || '') + ' 份' + (o.res || '资源') + '，拿到 ' + o.reward + ' 金币'); } catch (e) { }
      syncHUD(); renderOrdersPanel(); runQuestChecks();
    }
    /* ---- 任务：主线四章 + 支线 ---- */
    const QUEST_CH = [
      { id: 1, t: '回到家乡' }, { id: 2, t: '让田里长出东西' },
      { id: 3, t: '让镇子转起来' }, { id: 4, t: '让离开的人想回来' }
    ];
    const has = (t) => buildings.some(b => b.type === t);
    const cnt = (t) => buildings.filter(b => b.type === t).length;
    const QUESTS = [
      { c: 1, t: '建一块农田', d: '右侧「建造」→ 农田，点一块草地放下', rw: 20, done: () => has('farm') },
      { c: 1, t: '清掉 3 处树或石头', d: '直接点地图上的树，换木材石料', rw: 25, done: () => (state.stats.cleared || 0) >= 3 },
      { c: 1, t: '再盖一座农舍', d: '「建造」→ 农舍，人口上限 +2', rw: 30, done: () => cnt('house') >= 2 },
      { c: 1, t: '招募 1 位村民', d: '「村民」页 → 招募村民，要空房和 60 金 8 粮', rw: 35, done: () => (state.stats.recruited || 0) >= 1 },
      { c: 1, t: '完成 1 张订单', d: '「订单」页，凑齐资源后点交付', rw: 50, done: () => (state.stats.orders || 0) >= 1 },
      { c: 2, t: '建一座伐木场', d: '「建造」→ 生产 → 伐木场，木材会自己长出来', rw: 40, done: () => has('lumber') },
      { c: 2, t: '建一座采石场', d: '「建造」→ 生产 → 采石场，石料别再靠手捡', rw: 45, done: () => has('quarry') },
      { c: 2, t: '建一座面包坊', d: '「建造」→ 生产 → 面包坊，把粮换成金币', rw: 50, done: () => has('bakery') },
      { c: 2, t: '建一座仓库', d: '「建造」→ 商贸 → 仓库，把物资存起来', rw: 70, done: () => has('warehouse') },
      { c: 2, t: '建一座集市', d: '「建造」→ 商贸 → 集市，粮、木、石都能换', rw: 80, done: () => has('market') },
      { c: 3, t: '人口达到 6 人', d: '多盖农舍，再去「村民」页招募新乡亲', rw: 80, done: () => state.pop >= 6 },
      { c: 3, t: '建一座学堂', d: '人口满 6 后，「建造」→ 民生 → 学堂', rw: 100, done: () => has('school') },
      { c: 3, t: '建一座卫生院', d: '「建造」→ 民生 → 卫生院，受伤的人才有地方治', rw: 120, done: () => has('clinic') },
      { c: 3, t: '点亮一盏路灯', d: '「建造」→ 民生 → 路灯，路边不占草地', rw: 90, done: () => has('lamp') },
      { c: 3, t: '建一座防御塔', d: '「建造」→ 防御 → 防御塔，夜里替你守镇口', rw: 100, done: () => has('tower') },
      { c: 4, t: '建一座小公园', d: '「建造」→ 民生 → 小公园，让乡亲们歇歇脚', rw: 60, done: () => has('park') },
      { c: 4, t: '重新点起一炷香', d: '「建造」→ 民生 → 寺庙，让镇上重新有香火', rw: 200, done: () => has('temple') },
      { c: 4, t: '开一家宠物店', d: '「建造」→ 民生 → 宠物店，猫狗也算镇上的乡亲', rw: 70, done: () => has('petShop') },
      { c: 4, t: '开一家旅馆', d: '「建造」→ 商贸 → 大酒店，来往客商都住这儿', rw: 90, done: () => has('hotel') },
      { c: 4, t: '建一座水产商贸公司', d: '「建造」→ 商贸 → 水产商贸公司，海货进镇', rw: 150, done: () => has('fishTrade') },
      { c: 4, t: '建一座科技大厦', d: '「建造」→ 民生 → 科技大厦，全镇产出跟着涨', rw: 300, done: () => has('techTower') },
      { c: 4, t: '繁荣度达到 120', d: '让镇子出名的最后一程：多盖楼、多办事、把人气攒起来', rw: 600, done: () => (state.pros || 0) >= 120 }
    ];
    const SIDE_QUESTS = [
      { id: 'signpost', t: '给路口写一句话', d: '「建造」→ 民生 → 指示牌，牌面自己写字', rw: 40, done: () => buildings.some(b => b.type === 'signpost') },
      { id: 'traffic', t: '路口装上红绿灯', d: '「建造」→ 民生 → 红绿灯，贴路边放', rw: 40, done: () => has('trafficLight') },
      { id: 'harvest', t: '收满 100 份庄稼', d: '农田成熟后点田收成，慢慢攒', rw: 60, done: () => (state.stats.harvested || 0) >= 100 },
      { id: 'road', t: '铺 3 格石板路', d: '「改造」页 → 铺路，在草地上点 3 下（每格 1 张改造券）', rw: 45, done: () => (state.stats.roads || 0) >= 3 },
      { id: 'chess', t: '开一间棋牌室', d: '「建造」→ 民生 → 棋牌室，镇上的老人有地方去了', rw: 60, done: () => has('chessRoom') },
      { id: 'fishing', t: '修一座渔港', d: '「建造」→ 生产 → 渔港，靠水的地段就能放', rw: 90, done: () => has('fishingPort') },
      { id: 'hotel', t: '开一家旅馆', d: '「建造」→ 商贸 → 大酒店，来过的人愿意多留一夜', rw: 90, done: () => has('hotel') },
      { id: 'pet', t: '开一家宠物店', d: '「建造」→ 民生 → 宠物店，猫狗也算镇上的乡亲', rw: 70, done: () => has('petShop') }
    ];
    function questHTML() {
      const total = QUESTS.length;
      const done = Math.min(state.quest, total);
      let html = '<div class="questhead"><span>主线剧情</span><span>' + done + ' / ' + total + '</span></div>'
        + '<div class="qbar"><i style="width:' + (done / total * 100) + '%"></i></div>';
      let chapterNow = null;
      QUESTS.forEach((q, i) => {
        if (q.c !== chapterNow) {
          chapterNow = q.c;
          const ch = QUEST_CH.find(x => x.id === q.c);
          html += '<div class="questhead" style="margin-top:10px;opacity:.85"><span>第 ' + q.c + ' 章 · ' + (ch ? ch.t : '') + '</span></div>';
        }
        const cls = i < done ? 'done' : (i === done ? 'now' : '');
        const mark = i < done ? '✓' : (i === done ? '●' : '○');
        html += '<div class="qrow ' + cls + '"><span class="qmark">' + mark + '</span>'
          + '<div class="qmain"><b>' + q.t + '</b><span>' + q.d + '</span></div>'
          + '<span class="qrw">+' + q.rw + ' 金</span></div>';
      });
      html += done >= total
        ? '<div style="font-size:11px;color:#4f8f3a;margin-top:8px;font-weight:700">主线走完了，接下来自由经营吧。</div>'
        : '<div style="font-size:11px;color:#7a6244;margin-top:8px;line-height:1.6">完成当前一条会自动发放金币，并解锁下一条。</div>';
      const sd = SIDE_QUESTS.filter(q => state.sideDone.indexOf(q.id) >= 0).length;
      html += '<div class="questhead" style="margin-top:14px"><span>支线任务</span><span>' + sd + ' / ' + SIDE_QUESTS.length + '</span></div>'
        + '<div class="qbar"><i style="width:' + (sd / SIDE_QUESTS.length * 100) + '%"></i></div>';
      for (const q of SIDE_QUESTS) {
        const ok = state.sideDone.indexOf(q.id) >= 0;
        html += '<div class="qrow ' + (ok ? 'done' : '') + '"><span class="qmark">' + (ok ? '✓' : '○') + '</span>'
          + '<div class="qmain"><b>' + q.t + '</b><span>' + q.d + '</span></div>'
          + '<span class="qrw">+' + q.rw + ' 金</span></div>';
      }
      html += '<div style="font-size:11px;color:#7a6244;margin-top:8px;line-height:1.6">支线随时能做，不分先后，完成即发奖（每条只发一次）。</div>';
      return html;
    }
    function renderQuestPanel() { if (panelEl) panelEl.innerHTML = questHTML(); }
    let questBusy = false;
    function runQuestChecks() {
      if (questBusy || !state.started) return;
      questBusy = true;
      try {
        let got = false;
        while (state.quest < QUESTS.length) {
          const q = QUESTS[state.quest];
          let ok = false;
          try { ok = !!q.done(); } catch (e) { ok = false; }
          if (!ok) break;
          state.coins += q.rw; state.quest++; got = true;
          toast('任务完成 · ' + q.t + '（+' + q.rw + ' 金）');
        }
        for (const q of SIDE_QUESTS) {
          if (state.sideDone.indexOf(q.id) >= 0) continue;
          let ok = false;
          try { ok = !!q.done(); } catch (e) { ok = false; }
          if (!ok) continue;
          state.sideDone.push(q.id);
          state.coins += q.rw; got = true;
          toast('支线完成 · ' + q.t + '（+' + q.rw + ' 金）');
        }
        if (got) {
          syncHUD();
          if (curTab === 'quest') renderQuestPanel();
        }
      } finally { questBusy = false; }
    }
    /* ---- 村民页：招募 ---- */
    function recruitCost() { return { coins: 60, food: 8 }; }
    function recruit() {
      if (state.pop >= state.bed) { toast('没有空房，先盖农舍'); return; }
      const cost = recruitCost();
      if (!canAfford(cost)) { toast('要 60 金 8 粮'); return; }
      payCost(cost);
      state.pop++;
      const NAMES = ['小林', '阿珍', '大成', '秀英', '石头', '小满', '阿福', '景山', '杏儿', '水生'];
      const nv = { id: VILS.reduce((m, v) => Math.max(m, v.id | 0), 0) + 1, name: NAMES[ri(0, NAMES.length - 1)], jobType: '', assigned: null };
      VILS.push(nv);
      spawnPerson(nv, people.length);
      state.stats.recruited = (state.stats.recruited || 0) + 1;
      toast('一位新乡亲加入了小镇');
      syncHUD(); renderPeople(); runQuestChecks();
    }

    /* ---- 页签与面板 ---- */
    const PEOPLE_JOB = {
      farmer: '农夫', lumber: '伐木工', quarry: '采石工', coalMine: '煤矿工', bakery: '面点师',
      market: '摊主', teacher: '先生', doctor: '郎中', guard: '联防队员', engineer: '工程师',
      agronomist: '农艺师', artisan: '匠师', courier: '快递员', banker: '银行职员'
    };
    /* ---- 学堂进修 / 学习日志（照原版 studyAtSchool + recordStudy 的简化版） ---- */
    const STUDY_COST = { coins: 35, food: 4 };
    const ABILITY_KEYS = ['str', 'agi', 'int'];
    const ABILITY_NAME = { str: '武力', agi: '敏捷', int: '智力' };
    function abilitiesOf(vid) {
      state.abilities = state.abilities || {};
      const a = state.abilities[vid] = state.abilities[vid] || {};
      for (const k of ABILITY_KEYS) if (!Number.isFinite(+a[k])) a[k] = 45;
      return a;
    }
    function studyLogEnsure() {
      if (!Array.isArray(state.studyLog)) state.studyLog = [];
      if (state.studyLog.length > 60) state.studyLog.length = 60;
      return state.studyLog;
    }
    function schoolOf() { return buildings.find(b => b.type === 'school') || null; }
    function studyAtSchool(vid) {
      if (!schoolOf()) { toast('先建一座学堂'); return; }
      const v = villagerById(vid);
      if (!v) { toast('找不到这位乡亲'); return; }
      const rec = state.studyDay || (state.studyDay = {});
      if (rec[vid] === state.day) { toast(NPCN(v.name) + '今天已经进过学堂了，明天再来'); return; }
      if (state.coins < STUDY_COST.coins || state.food < STUDY_COST.food) {
        toast('进修要 ' + STUDY_COST.coins + ' 金 ' + STUDY_COST.food + ' 粮，现在不够');
        return;
      }
      state.coins -= STUDY_COST.coins; state.food -= STUDY_COST.food;
      const key = ABILITY_KEYS[Math.floor(Math.random() * ABILITY_KEYS.length)];
      const gain = 1 + Math.floor(Math.random() * 2);
      const ab = abilitiesOf(vid);
      const before = ab[key];
      ab[key] = Math.min(99, before + gain);
      rec[vid] = state.day;
      const real = ab[key] - before;
      studyLogEnsure().unshift({ d: state.day, h: state.hour, n: v.name, k: key, g: real, now: ab[key] });
      toast(NPCN(v.name) + '去学堂进修，' + ABILITY_NAME[key] + ' +' + real + '（现 ' + ab[key] + '）');
      syncHUD();
      renderPeople();
    }
    function studyLogHTML() {
      const list = studyLogEnsure().slice(0, 8);
      if (!list.length) return '';
      const en = localeOn();
      const fmtRow = (e) => {
        const dd = (e.d == null || isNaN(e.d)) ? '—' : e.d;
        const hh = String(e.h == null ? 0 : e.h).padStart(2, '0');
        if (en) return '<div class="kv"><b>Day ' + dd + ' ' + hh + ':00 · ' + NPCN(e.n || '') + '</b><i>'
          + (window.LH_I18N ? window.LH_I18N.tr(ABILITY_NAME[e.k] || e.k) : ABILITY_NAME[e.k]) + ' +' + e.g + ' → ' + e.now + '</i></div>';
        return '<div class="kv"><b>第 ' + dd + ' 天 ' + hh + ':00 · ' + NPCN(e.n || '') + '</b><i>'
          + ABILITY_NAME[e.k] + ' +' + e.g + ' → ' + e.now + '</i></div>';
      };
      return '<div class="recruitbox" style="margin-top:8px"><div class="rt">' + (en ? 'Study log' : '学习日志') + ' <span class="size">' + (en ? 'latest ' + list.length : '最近 ' + list.length + ' 条') + '</span></div>'
        + '<div class="rd">' + (en
          ? 'Each villager can study once a day: 35 G + 4 F, and one of Strength / Agility / Intellect rises by 1–2.'
          : '每天每位乡亲只能进修一次：35 金 4 粮，随机涨 1～2 点武力 / 敏捷 / 智力。') + '</div>'
        + list.map(fmtRow).join('')
        + '</div>';
    }
    /* ---- 联防队 / 武器库 / 夜里御敌（照原版 tower + weapon + 夜袭的思路做了简化版） ---- */
    const ARMORY_CAP = 20;
    const ARMS_NAME = { spear: '长矛' };
    function armoryEnsure() {
      state.arms = state.arms || { spear: 0 };
      state.arms.spear = Math.max(0, Math.min(ARMORY_CAP, state.arms.spear | 0));
      return state.arms;
    }
    function guardsMax() { return buildings.filter(b => b.type === 'tower').length * 2; }
    function guardCount() { return Math.min(state.pop, guardsMax()); }
    function guardPower() {
      /* 联防队员的武力（45 为基准）越高，守得越稳 */
      let sum = 0;
      const gs = guardCount();
      for (let i = 0; i < gs; i++) {
        const v = VILS[i];
        const ab = v ? abilitiesOf(v.id) : { str: 45 };
        sum += 1 + (ab.str - 45) / 100;
      }
      return sum + buildings.filter(b => b.type === 'tower').length;
    }
    function raidLogEnsure() {
      if (!Array.isArray(state.raidLog)) state.raidLog = [];
      if (state.raidLog.length > 20) state.raidLog.length = 20;
      return state.raidLog;
    }
    function nightRaid() {
      if (state.day < 3) return;
      if (state.raidDay === state.day) return;
      if (Math.random() > 0.35) return;
      state.raidDay = state.day;
      const armory = armoryEnsure();
      const guards = guardCount();
      const drawArms = Math.min(guards, armory.spear);
      const def = guardPower() + drawArms * 0.5;
      const threat = 1 + Math.random() * 2 + state.day / 20;
      const boar = Math.random() < 0.5;
      const who = boar ? '野猪' : '盗匪';
      const rec = { d: state.day, who: who, guards: guards, arms: drawArms, def: +def.toFixed(2), threat: +threat.toFixed(2), win: def >= threat };
      try { pushLog('夜袭：' + who + '来袭，联防 ' + guards + ' 人' + (def >= threat ? ' 击退了' : ' 没挡住')); } catch (e) { }
      if (def >= threat) {
        state.happy = Math.min(100, state.happy + 2);
        toast('联防队' + (guards ? ('（' + guards + ' 人，领了 ' + drawArms + ' 支矛）') : '') + '击退了' + who + '，幸福 +2');
        rec.txt = '击退' + who;
      } else {
        if (boar) {
          const farms = buildings.filter(b => b.type === 'farm' && b.harvestReady);
          const f = farms[Math.floor(Math.random() * Math.max(1, farms.length))];
          if (f) { f.harvestReady = false; f.growth = 0; attachSprite(f); }
          toast('野猪拱了田！' + (f ? '一块熟田被糟蹋了。' : '好在田里没熟的东西。') + ' 建防御塔、练联防队。');
          rec.txt = '野猪拱田';
        } else {
          const w = state.wstore || {};
          let lost = 0;
          for (const k of ['wood', 'stone', 'coal', 'food']) {
            const take = Math.min(Math.floor((w[k] || 0) * 0.1), state[k] | 0);
            if (take > 0) { state[k] -= take; lost += take; }
          }
          if (!lost) lost = 0;
          toast('盗匪摸了仓库！' + (lost ? ('被搬走 ' + lost + ' 件物资。') : '仓库是空的，只砸坏几个箱子。') + ' 记得建武器工厂，让联防队拿上家伙。');
          rec.txt = '盗匪摸仓' + (lost ? '，损失 ' + lost : '');
        }
        state.happy = Math.max(0, state.happy - 2);
      }
      raidLogEnsure().unshift(rec);
      /* 战报同时寄一封信 */
      sendMail({
        from: '联防队',
        title: '第 ' + state.day + ' 夜战报 · ' + (rec.win ? ('击退' + who) : ('被' + who + '得手')),
        body: '来袭：' + who + '\n联防队员：' + guards + ' 人（领矛 ' + drawArms + ' 支）\n守备力：' + rec.def + ' / 来袭强度：' + rec.threat
          + '\n结果：' + (rec.win ? '守住了，幸福 +2。' : (boar ? '野猪拱了一块田。' : '仓库被搬走了一些物资。')) + '\n\n' + (rec.win
            ? '队长留言：夜里有人守着，睡得就踏实。'
            : '队长留言：塔不够、矛不够、人也不够，请尽快补齐。')
      });
      syncHUD();
    }
    function militiaHTML() {
      armoryEnsure();
      const guards = guardCount(), cap = guardsMax(), arms = state.arms.spear;
      const logs = raidLogEnsure().slice(0, 4);
      return '<div class="recruitbox" style="margin:8px 0"><div class="rt">联防队 <span class="size">' + guards + ' / ' + cap + ' 人</span></div>'
        + '<div class="rd">每座防御塔带 2 名联防队员；武器工厂有工人时每天打造 1 支长矛（库容 ' + ARMORY_CAP + '）。夜里'
        + (state.day < 3 ? '第 3 天起' : '') + '可能有野猪或盗匪，联防队会领矛迎战。'
        + '<br>武器库：长矛 ' + arms + ' 支 · 守备力 ' + guardPower().toFixed(2) + '</div>'
        + (logs.length ? logs.map(e => '<div class="kv"><b>第 ' + e.d + ' 夜 · ' + e.txt + '</b><i>守备 ' + e.def + ' / 来袭 ' + e.threat + '</i></div>').join('') : '')
        + '</div>';
    }
    /* ---- 信箱：本镇来信 / 战报 / 以后服务端下发的公告 ---- */
    const MAIL_MAX = 60;
    function mailEnsure() {
      if (!Array.isArray(state.mail)) state.mail = [];
      if (state.mail.length > MAIL_MAX) state.mail.length = MAIL_MAX;
      return state.mail;
    }
    function mailUnread() { return mailEnsure().filter(m => !m.read).length; }
    function mailBadge() {
      const dot = document.getElementById('mailDot');
      if (!dot) return;
      dot.classList.toggle('hidden', mailUnread() <= 0);
    }
    function sendMail(opt) {
      const list = mailEnsure();
      const m = {
        id: 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
        day: state.day | 0, hour: state.hour | 0,
        from: opt.from || '镇公所',
        title: opt.title || '无题',
        body: opt.body || '',
        read: false
      };
      list.unshift(m);
      if (list.length > MAIL_MAX) list.length = MAIL_MAX;
      mailBadge();
      if (!opt.silent) toast('收到一封信：' + m.title);
      return m;
    }
    function mailTime(m) { return '第 ' + m.day + ' 天 ' + String(m.hour || 0).padStart(2, '0') + ':00'; }
    function mailListHTML() {
      const list = mailEnsure();
      if (!list.length) return '<div class="empty">信箱是空的。镇上的事、夜里的战报，都会寄到这里。</div>';
      return list.map(m => '<div class="mrow' + (m.read ? '' : ' unread') + '" data-mid="' + m.id + '">'
        + '<div class="mtop">' + (m.read ? '' : '<span class="dot"></span>')
        + '<b>' + esc(m.title) + '</b><span style="flex:1"></span>' + esc(m.from) + ' · ' + mailTime(m) + '</div>'
        + '<div class="mbody">' + esc(m.body) + '</div></div>').join('');
    }
    function mailRender() {
      const list = document.getElementById('mailList');
      if (list) list.innerHTML = mailListHTML();
      const cnt = document.getElementById('mailCount');
      if (cnt) cnt.textContent = '共 ' + mailEnsure().length + ' 封 · 未读 ' + mailUnread();
      mailBadge();
    }
    function mailOpen() {
      let wrap = document.getElementById('mailWrap');
      if (!wrap) {
        wrap = document.createElement('div');
        wrap.id = 'mailWrap';
        wrap.innerHTML = '<div id="mailBox"><div class="mhead"><b>信箱</b><span class="sz" id="mailCount"></span>'
          + '<button type="button" data-mail="readall">全部已读</button>'
          + '<button type="button" data-mail="clear">清空</button>'
          + '<button type="button" data-mail="close">关闭</button></div>'
          + '<div id="mailList"></div></div>';
        document.body.appendChild(wrap);
        let clearArmed = false;
        wrap.addEventListener('click', ev => {
          const btn = ev.target.closest('[data-mail]');
          if (btn) {
            const act = btn.getAttribute('data-mail');
            if (act === 'close') { wrap.classList.remove('on'); return; }
            if (act === 'readall') { mailEnsure().forEach(m => m.read = true); mailRender(); if (typeof window.__SAVE === 'function') window.__SAVE(); else if (window.__API && typeof window.__API.save === 'function') window.__API.save(); return; }
            if (act === 'clear') {
              if (!clearArmed) { clearArmed = true; btn.textContent = '再点一次清空'; setTimeout(() => { clearArmed = false; btn.textContent = '清空'; }, 2500); return; }
              state.mail = [];
              mailRender();
              toast('信箱已清空');
              return;
            }
          }
          const row = ev.target.closest('.mrow');
          if (row) {
            const m = mailEnsure().find(x => x.id === row.getAttribute('data-mid'));
            if (!m) return;
            m.read = true;
            row.classList.add('open');
            row.classList.remove('unread');
            const dot = row.querySelector('.dot'); if (dot) dot.remove();
            mailRender();
            const again = document.querySelector('[data-mid="' + m.id + '"]');
            if (again) again.classList.add('open');
            return;
          }
          if (ev.target === wrap) wrap.classList.remove('on');
        });
      }
      wrap.classList.add('on');
      mailRender();
    }
    (function bindMail() {
      const btn = document.getElementById('btnMail');
      if (btn) btn.onclick = () => mailOpen();
      mailEnsure();
      mailBadge();
    })();
    /* ================= 顶栏：中英文 / 设置 / 帮助 / 下载中心 ================= */
    const I18N = window.LH_I18N || null;
    const localeOn = () => !!(window.LH_LOCALE && window.LH_LOCALE.getLang() !== 'zh');
    const langNow = () => (I18N ? I18N.getLang() : 'zh');
    /* 语言包里的建筑名/说明先贴一遍（中文时回退到原文，等于没改） */
    try { applyBldLocale(); } catch (e) { }
    const TR = (s) => (I18N ? I18N.tr(s) : s);
    function applyStaticLang() {
      const en = langNow() === 'en';
      document.body.dataset.lang = en ? 'en' : 'zh';
      document.documentElement.lang = en ? 'en' : 'zh-CN';
      document.title = en ? 'Love My Hometown' : '我爱家乡';
      const brand = document.querySelector('.brand .title');
      if (brand) brand.textContent = en ? 'Love My Hometown' : '我爱家乡';
      const sub = document.querySelector('.brand .sub');
      if (sub) sub.textContent = en ? 'Cozy town builder' : '小镇建设 · 经营';
      /* 标签页 */
      document.querySelectorAll('nav.tabs button').forEach(btn => {
        const pair = I18N && I18N.TAB_LABEL && I18N.TAB_LABEL[btn.dataset.tab];
        if (!pair) return;
        const node = Array.from(btn.childNodes).find(n => n.nodeType === 3);
        if (node) node.nodeValue = en ? pair[1] : pair[0];
      });
      /* 底栏按钮（推进按钮里带 <kbd>，不改） */
      const setBtn = (id, zh, enT) => { const b = document.getElementById(id); if (b && !b.querySelector('kbd')) b.textContent = en ? enT : zh; };
      setBtn('btnSave', '保存', 'Save');
      setBtn('btnLoad', '读取', 'Load');
      setBtn('btnNew', '新开', 'New');
      setBtn('btnLog', '记录', 'Log');
      setBtn('btnBuildQuick', '建造', 'Build');
      setBtn('btnVisit', '邻镇样板', 'Model Town');
      /* 推进按钮文字（保留 <kbd>N</kbd>） */
      const nb = document.getElementById('btnNext');
      if (nb) {
        const kbd = nb.querySelector('kbd');
        nb.textContent = '';
        nb.appendChild(document.createTextNode(en ? 'Advance 4h ' : '推进 4 小时 '));
        if (kbd) nb.appendChild(kbd);
      }
      /* 时间流 / 卦象 chip 的静态态 */
      const flow = document.getElementById('flowChip');
      if (flow && /运行中|已暂停|Running|Paused/.test(flow.textContent)) {
        flow.textContent = en ? (/暂停|Paused/.test(flow.textContent) ? '⏸ Paused' : '▶ Running') : (/暂停|Paused/.test(flow.textContent) ? '⏸ 已暂停' : '▶ 运行中');
        flow.title = en ? 'No income while time is paused' : '时间暂停时不产生任何收益';
      }
      const gc = document.getElementById('guaChip');
      if (gc && /未起卦|No reading/.test(gc.textContent)) {
        gc.textContent = en ? '☯ No reading yet' : '☯ 未起卦';
        gc.title = en ? "See today's hexagram" : '查看今天这一卦';
      }
      const langBtn = document.getElementById('btnLang');
      if (langBtn) { langBtn.textContent = en ? '中文' : 'EN'; langBtn.title = en ? 'Switch to Chinese' : '切换中英文'; }
      try { if (typeof paintAuto === 'function') paintAuto(); } catch (e) { }
      const setB = document.getElementById('btnSettings'); if (setB) { setB.title = en ? 'Settings' : '设置'; }
      const helpB = document.getElementById('btnHelp'); if (helpB) { helpB.title = en ? 'How to play' : '玩法说明'; }
      const dlB = document.getElementById('btnExportData');
      if (dlB) { dlB.title = en ? 'Downloads' : '下载'; dlB.setAttribute('aria-label', en ? 'Downloads' : '下载'); }
      /* 镇长助理（NPC 小禾）与工具条、抽屉标题等静态文案 */
      const AIN = NPCN('小禾');
      const setTxt = (id, zh, enT) => { const e = document.getElementById(id); if (e) e.textContent = en ? enT : zh; };
      setTxt('aiFabName', '小禾', AIN);
      setTxt('aiName', '小禾', AIN);
      setTxt('aiRole', '镇长助理', 'Town Assistant');
      setTxt('aiSend', '发送', 'Send');
      const fab = document.getElementById('aiFab'); if (fab) fab.setAttribute('aria-label', en ? 'Town Assistant' : '镇长助理');
      const aiPanel = document.getElementById('aiPanel'); if (aiPanel) aiPanel.setAttribute('aria-label', en ? 'Town Assistant' : '镇长助理');
      const aiIn = document.getElementById('aiInput');
      if (aiIn) aiIn.placeholder = en ? 'Say something to the Town Assistant…' : '和镇长助理说点什么…';
      const CHIP_EN = { '收作物': 'Harvest', '起卦': 'Read the gua', '算算种什么': 'What to plant' };
      document.querySelectorAll('#aiChips button').forEach(b => {
        const zh = b.dataset.zhLabel || b.textContent.trim();
        if (!b.dataset.zhLabel) b.dataset.zhLabel = zh;
        b.textContent = en ? (CHIP_EN[zh] || zh) : zh;
      });
      const sheetHead = document.querySelector('.sheethead > b');
      if (sheetHead) sheetHead.textContent = en ? 'Build & Manage' : '建造与经营';
      const sheetClose = document.getElementById('btnSheetClose');
      if (sheetClose) sheetClose.textContent = en ? 'Close' : '关闭';
      const aiFabHint = document.getElementById('aiFabHint');
      if (aiFabHint) aiFabHint.textContent = en ? 'Unlocks at 100 Pros' : '繁荣100解锁';
      /* 资源单位 */
      document.querySelectorAll('.resitem').forEach(el => {
        const u = I18N && I18N.RES_UNIT && I18N.RES_UNIT[el.dataset.res];
        const span = el.querySelector('span:not(.resico)');
        if (span && u) span.textContent = en ? u[1] : u[0];
      });
      if (typeof syncHUD === 'function') { try { syncHUD(); } catch (e) { } }
    }
    function toggleLang() {
      if (!I18N) return;
      I18N.setLang(langNow() === 'en' ? 'zh' : 'en');
      if (window.LH_LOCALE) window.LH_LOCALE.setLang(I18N.getLang());
      try { localStorage.setItem('lovehome_lang', I18N.getLang()); } catch (e) { }
      try { applyBldLocale(); } catch (e) { }
      applyStaticLang();
      try { renderPanel(); } catch (e) { }
      try { renderModify(); } catch (e) { }
      try { updateHint(); } catch (e) { }
      try { renderShopPanel(); } catch (e) { }
      try { renderOrdersPanel(); } catch (e) { }
      try { refreshAIFab(); } catch (e) { }
      try { paintAuto(); } catch (e) { }
      toast(langNow() === 'en' ? 'Language: English' : '语言：中文');
    }
    /* ---- 帮助：怎么玩 ---- */
    function showHelp() {
      const en = langNow() === 'en';
      if (en) {
        dlgOpen('<h2 style="font-size:24px;letter-spacing:2px">How to Play</h2>'
          + '<div class="rule">'
          + '1. Pick a building in <b>Build</b>. On a phone, drag the marker, nudge with the arrows, then tap <b>Place</b>; Esc / the on-screen cancel quits.<br>'
          + '2. Production buildings need <b>staff</b>: tap the building and assign the trade it asks for (loggers, quarriers, miners, bakers…). Workers only work inside the building; on the road they just walk.<br>'
          + '3. Every day costs food, and the town burns coal in winter. Running out hits morale.<br>'
          + '4. Tap a building to see its detail, upgrade it and demolish it — all inside the <b>Build</b> tab, no need to switch.<br>'
          + '5. <b>Advance 4h</b> (or the N key) moves time; <b>Auto</b> repeats it on a timer with a countdown.<br>'
          + '6. <b>Save / Load</b> keep slots on this device. Saving opens a slot page where you can overwrite or delete a save.<br>'
          + '7. <b>Terraform</b> paves roads, lays lawns, digs rivers, moves buildings and plans districts (name a block, and homes inside get house numbers).<br>'
          + '8. Districts: draw a block, name it, and every home inside gets a number; couriers use district + number as the address.<br>'
          + '9. <b>Orders</b> trade goods for coins; new orders arrive each day. <b>Quests</b> pay starter rewards.<br>'
          + '10. Night runs 20:00–08:00: boars raid farms, bandits hit warehouses, and the militia answers. Wounded members go to the clinic and rest 30+ days.<br>'
          + '11. Festivals: temple fairs every ten days, and the street decor follows the real calendar — New Year, Spring Festival, Lantern Festival, Dragon Boat, Mid-Autumn, National Day, Christmas.<br>'
          + '12. The mailbox (✉) keeps night battle reports and town notices; a server can push letters later.<br>'
          + '13. The Gua stall draws one hexagram each morning after 08:00; it sets the day\'s weather, harvest and luck, then closes itself after a few seconds.<br>'
          + '14. The town goal goes beginner → mid → advanced at 120 / 50,000 / 1,000,000 prosperity.'
          + '</div>'
          + '<div class="dbtns"><button class="primary" data-dlg="close">Got it</button></div>');
        return;
      }
      dlgOpen('<h2 style="font-size:24px;letter-spacing:4px">怎么玩</h2>'
        + '<div class="rule">'
        + '1. 右侧「建造」选建筑；手机上是拖动地图上的准星、用箭头微调，再点「放置」确认。想取消按 Esc，或点界面上的「取消」——手机没有 Esc。<br>'
        + '2. 生产建筑需要<b>人手</b>：点建筑，按它要的称呼安排（伐木工、采石工、煤矿工、面包师…）。工人只在建筑里干活，路上只走路闲逛。<br>'
        + '3. 每天消耗粮食，冬天所有设施还要烧煤取暖；不够会掉民心。<br>'
        + '4. 点建筑就能在「建造」页看它的详情、升级、拆除——不会跳到「改造」页。<br>'
        + '5. 「推进 4 小时」或 N 键推进时间；「自动」按倒计时自己推进，开着的时候按钮上会显示还剩多久。<br>'
        + '6. 「保存 / 读取」把存档存在本机：点保存会弹出存档页，可以覆盖、删除、另存。<br>'
        + '7. 「改造」页可以铺路、铺草、挖河、移建筑，还能<b>规划小区</b>：划一块地起个名字，里面的住宅自动分到不重复的门牌号。<br>'
        + '8. 物流公司按「小区 + 门牌」派单：住家下单，快递员骑摩托取货再送过去。<br>'
        + '9. 「订单」用资源换金币，每天交付一批，交完要等第二天；「任务」页有新手任务发金币。<br>'
        + '10. 夜里 20:00–08:00：野猪拱田、盗匪抢仓库，联防队员迎击。受伤的队员送卫生院急救，再躺病床至少 30 天。<br>'
        + '11. 节日：庙会每十天一次；逢元旦、春节、元宵、端午、中秋、国庆按真实日期自动布置节日街景（红灯笼、红包、鞭炮），还有财神爷和舞狮沿街送礼。<br>'
        + '12. 顶栏 ✉ 是信箱：夜袭战报和镇公所通知都收在里面，以后架了服务端还能收到外面的信。<br>'
        + '13. 卦摊每天早上 08:00 之后起一卦，管当天的天时、收成和吉凶，卦象显示几秒后自己收起来。<br>'
        + '14. 小镇目标分初级 / 中级 / 高级，繁荣度 120 / 5 万 / 100 万各进一档。<br>'
        + '15. 小镇里的居民会从楼门出来在楼下活动、回屋、去市政府和电视台办事；办事的人会在门口报一句自己来办什么。<br>'
        + '16. 左下角的像素小人「小禾」是镇长助理，繁荣度够了就解锁；顶栏 EN 切中英文，⚙ 是设置，⤓ 是下载中心。'
        + '</div>'
        + '<div class="dbtns"><button class="primary" data-dlg="close">知道了</button></div>');
    }
    /* ================= 音效 + 背景音乐（照原版搬：全部程序化合成，不依赖音频文件） ================= */
    const AUD_KEY = 'lovehome_audio';
    const AUD = (() => {
      try {
        const o = JSON.parse(localStorage.getItem(AUD_KEY) || '{}') || {};
        const cl = (v, d) => (Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : d);
        return { sound: o.sound !== false, music: o.music !== false, sfxVol: cl(o.sfxVol, 0.7), musicVol: cl(o.musicVol, 0.5) };
      } catch (e) { return { sound: true, music: true, sfxVol: 0.7, musicVol: 0.5 }; }
    })();
    const audSave = () => { try { localStorage.setItem(AUD_KEY, JSON.stringify(AUD)); } catch (e) { } };
    let actx = null, sfxGain = null, musicGain = null, musicMode = '', musicStep = 0, musicNext = 0;
    function ensureAudio() {
      try {
        if (!actx) {
          const AC = window.AudioContext || window.webkitAudioContext;
          if (!AC) return null;
          actx = new AC();
          sfxGain = actx.createGain();
          musicGain = actx.createGain();
          sfxGain.connect(actx.destination);
          musicGain.connect(actx.destination);
        }
        if (actx.state === 'suspended') actx.resume();
        applyAudioVolumes();
        return actx;
      } catch (e) { return null; }
    }
    function applyAudioVolumes() {
      if (!actx) return;
      const t = actx.currentTime;
      if (sfxGain) sfxGain.gain.setTargetAtTime(AUD.sound ? AUD.sfxVol : 0, t, 0.05);
      if (musicGain) musicGain.gain.setTargetAtTime(AUD.music ? 0.17 * AUD.musicVol : 0, t, 0.18);
    }
    function tone(freq, when, dur, type, vol, dest, glideTo) {
      if (!actx) return;
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = type || 'triangle';
      o.frequency.setValueAtTime(freq, when);
      if (glideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, glideTo), when + dur);
      g.gain.setValueAtTime(Math.max(0.0001, vol), when);
      g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
      o.connect(g); g.connect(dest || sfxGain || actx.destination);
      o.start(when); o.stop(when + dur + 0.03);
    }
    function sfx(kind) {
      if (!AUD.sound) return;
      const c = ensureAudio();
      if (!c) return;
      try {
        const t0 = c.currentTime;
        let f1 = 440, f2 = 440, dur = 0.09, type = 'square', vol = 0.04;
        if (kind === 'coin') { f1 = 880; f2 = 1320; dur = 0.12; type = 'triangle'; }
        if (kind === 'build') { f1 = 330; f2 = 660; dur = 0.2; type = 'square'; }
        if (kind === 'error') { f1 = 180; f2 = 120; dur = 0.16; type = 'sawtooth'; vol = 0.035; }
        if (kind === 'day') { f1 = 520; f2 = 780; dur = 0.16; type = 'triangle'; }
        if (kind === 'click') { f1 = 620; f2 = 620; dur = 0.05; vol = 0.025; }
        if (kind === 'alarm') {
          [740, 660, 740, 520].forEach((f, i) => {
            tone(f, t0 + i * 0.16, i === 3 ? 0.28 : 0.11, i === 3 ? 'square' : 'sawtooth', i === 3 ? 0.05 : 0.035, sfxGain, f - 90);
          });
          return;
        }
        tone(f1, t0, dur, type, vol, sfxGain, f2);
      } catch (e) { }
    }
    /* ---- 程序化背景音乐：白天 / 夜里 / 危险三套 ---- */
    const MUSIC_DAY = { step: 0.31, len: 16, mel: [72, 74, 76, 79, 76, 74, 72, 0, 69, 72, 76, 74, 72, 69, 67, 0], bass: [48, 48, 53, 55], chords: [[60, 64, 67], [57, 60, 64], [65, 69, 72], [55, 59, 62]] };
    const MUSIC_NIGHT = { step: 0.72, len: 16, mel: [57, 0, 60, 0, 64, 0, 60, 0, 55, 0, 59, 0, 62, 0, 59, 0], bass: [45, 45, 41, 43], chords: [[57, 60, 64], [53, 57, 60], [50, 54, 57], [52, 55, 59]] };
    const MUSIC_DANGER = { step: 0.22, len: 8, mel: [45, 45, 47, 45, 45, 49, 47, 45], bass: [40, 40, 40, 40], chords: [[45, 49, 52], [45, 49, 52], [44, 48, 51], [45, 49, 52]] };
    function resetMusicClock() {
      musicMode = '';
      musicStep = 0;
      musicNext = actx ? actx.currentTime + 0.08 : 0;
    }
    function musicTick() {
      if (!actx || !musicGain || !state.started) return;
      if (!AUD.music) { musicGain.gain.setTargetAtTime(0, actx.currentTime, 0.2); return; }
      if (document.hidden) return;
      const mode = nightNow() ? 'night' : 'day';
      const cfg = mode === 'night' ? MUSIC_NIGHT : MUSIC_DAY;
      if (mode !== musicMode) { musicMode = mode; musicStep = 0; musicNext = actx.currentTime + 0.08; }
      const ahead = actx.currentTime + 0.7;
      let guard = 0;
      while (musicNext < ahead && guard++ < 6) {
        const t = musicNext, s = musicStep, c = cfg;
        const mid = c.mel[s % c.len];
        if (mid) {
          const freq = 440 * Math.pow(2, (mid - 69) / 12);
          tone(freq, t, c.step * 1.35, 'triangle', mode === 'night' ? 0.055 : 0.07, musicGain);
          if (mode === 'day' && s % 4 === 0) tone(freq * 1.25, t + 0.02, c.step * 0.9, 'sine', 0.035, musicGain);
        }
        if (s % 4 === 0) {
          const bi = Math.floor(s / 4) % c.bass.length;
          const bf = 440 * Math.pow(2, (c.bass[bi] - 69) / 12);
          tone(bf, t, c.step * 3.4, 'sine', 0.05, musicGain);
          for (const n of c.chords[bi % c.chords.length]) tone(440 * Math.pow(2, (n - 69) / 12), t, c.step * 3.2, 'triangle', 0.018, musicGain);
        }
        if (mode === 'day' && s % 8 === 4) tone(1040, t + 0.06, 0.12, 'sine', 0.02, musicGain);
        musicStep = (musicStep + 1) % c.len;
        musicNext += c.step;
      }
    }
    /* 第一次点击再开声音（浏览器要求用户手势才能起 AudioContext） */
    document.addEventListener('pointerdown', function () { ensureAudio(); }, { once: true });
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) { ensureAudio(); applyAudioVolumes(); resetMusicClock(); }
    });
    try { setInterval(musicTick, 150); } catch (e) { }
    window.__AUDIO = { get: () => AUD, set: (k, v) => { if (k in AUD) { AUD[k] = v; audSave(); applyAudioVolumes(); if (k === 'music') resetMusicClock(); } }, sfx, ensureAudio };

    /* ---- 设置 ---- */
    function openSettings() {
      const en = langNow() === 'en';
      const autoOn = !!autoTimer;
      const sfxPct = Math.round(AUD.sfxVol * 100), musicPct = Math.round(AUD.musicVol * 100);
      const rows = ''
        + '<div class="setrow"><span class="slabel">' + (en ? 'Sound FX' : '音效') + '</span>'
        + '<input type="checkbox" class="audsw" data-aud="sound"' + (AUD.sound ? ' checked' : '') + '>'
        + '<input type="range" class="audrg" min="0" max="100" step="1" value="' + sfxPct + '" data-aud="sfxVol">'
        + '<span class="sval" id="sfxVal">' + sfxPct + '%</span></div>'
        + '<div class="setrow"><span class="slabel">' + (en ? 'Music' : '音乐') + '</span>'
        + '<input type="checkbox" class="audsw" data-aud="music"' + (AUD.music ? ' checked' : '') + '>'
        + '<input type="range" class="audrg" min="0" max="100" step="1" value="' + musicPct + '" data-aud="musicVol">'
        + '<span class="sval" id="musicVal">' + musicPct + '%</span></div>'
        + '<div class="setrow"><span class="slabel">' + (en ? 'Language' : '语言') + '</span>'
        + '<button class="mini" data-dlg="lang">' + (en ? 'English' : '中文') + '</button>'
        + '<span style="font-size:11px;color:#7a5a34;margin-left:auto">' + (en ? 'Interface switches instantly' : '点一下立刻切换界面语言') + '</span></div>'
        + '<div class="setrow"><span class="slabel">' + (en ? 'Auto' : '自动推进') + '</span>'
        + '<button class="mini" data-dlg="auto">' + (autoOn ? (en ? 'On' : '已开启') : (en ? 'Off' : '已关闭')) + '</button>'
        + '<span style="font-size:11px;color:#7a5a34;margin-left:auto">' + (en ? 'Tap to toggle; countdown shows on the button' : '点一下开关；开着时按钮上显示倒计时') + '</span></div>'
        + '<div class="setrow"><span class="slabel">' + (en ? 'Saves' : '本机存档') + '</span>'
        + '<button class="mini" data-dlg="slots">' + (en ? 'Slot page' : '存档页') + '</button>'
        + '<button class="mini" data-dlg="export">' + (en ? 'Export JSON' : '导出 JSON') + '</button></div>'
        + '<div class="setrow"><span class="slabel">' + (en ? 'Help' : '玩法') + '</span>'
        + '<button class="mini" data-dlg="help">' + (en ? 'How to play' : '玩法说明') + '</button>'
        + '<button class="mini" data-dlg="download">' + (en ? 'Downloads' : '下载中心') + '</button></div>'
        + '<div class="setnote">' + (en
          ? 'Version ' + (window.GAME_VERSION || '') + ' · saves stay on this device (IndexedDB) and never leave it.'
          : '版本 ' + (window.GAME_VERSION || '') + ' · 存档只存在这台设备的浏览器里（IndexedDB），不会上传。') + '</div>';
      const box = dlgOpen('<h2 style="font-size:22px;letter-spacing:3px">' + (en ? 'Settings' : '设置') + '</h2>'
        + '<div class="settings">' + rows + '</div>'
        + '<div class="dbtns"><button class="primary" data-dlg="close">' + (en ? 'Done' : '好了') + '</button></div>',
        (act) => {
          if (act === 'lang') { toggleLang(); openSettings(); return; }
          if (act === 'auto') { if (autoTimer) autoStop(); else autoStart(); openSettings(); return; }
          if (act === 'slots') { dlgClose(); openLoadDialog(); return; }
          if (act === 'export') { downloadJSON(buildSaveJSON(), 'lovehome-laya-day' + state.day + '.json'); toast(en ? 'Save exported as JSON' : '已导出存档 JSON'); return; }
          if (act === 'help') { showHelp(); return; }
          if (act === 'download') { openDownloadPage(); return; }
        });
      /* ---- 音效 / 音乐：开关 + 音量滑杆（存本机，切换即时生效） ---- */
      if (box) {
        box.querySelectorAll('input[data-aud]').forEach(el => {
          const k = el.getAttribute('data-aud');
          const isSw = el.type === 'checkbox';
          if (isSw) {
            el.onchange = () => {
              window.__AUDIO.set(k, !!el.checked);
              ensureAudio();
              if (el.checked) sfx('click');
            };
          } else {
            const lab = box.querySelector(k === 'sfxVol' ? '#sfxVal' : '#musicVal');
            el.oninput = () => {
              const v = Math.max(0, Math.min(1, (+el.value) / 100));
              window.__AUDIO.set(k, v);
              if (lab) lab.textContent = Math.round(v * 100) + '%';
              if (k === 'sfxVol') sfx('click');
            };
          }
        });
      }
      return box;
    }
    /* ---- 下载中心：以后放 App / 小游戏的下载入口 ---- */
    function openDownloadPage() {
      const en = langNow() === 'en';
      const ver = window.GAME_VERSION || '';
      const card = (icon, title, desc, badge) => ''
        + '<div class="dlcard">'
        + '<div class="dlico">' + icon + '</div>'
        + '<div class="dlinfo"><div class="dlt">' + title + '</div><div class="dld">' + desc + '</div></div>'
        + '<div class="dlact"><button class="mini" disabled>' + badge + '</button></div>'
        + '</div>';
      const html = ''
        + '<div class="dlhead">'
        + '<div><div class="dlh1">' + (en ? 'Download Center' : '下载中心') + '</div>'
        + '<div class="dlh2">' + (en ? 'Get Love My Hometown on your phone, tablet or desktop' : '把《我爱家乡》装到手机、平板或电脑上') + '</div></div>'
        + '<div class="dlver">' + (en ? 'Web build ' : '网页版 ') + ver + '</div>'
        + '</div>'
        + '<div class="dlgrid">'
        + card('📱', en ? 'WeChat mini program' : '微信小游戏', en ? 'Search “Love My Hometown” in WeChat, or scan the QR code once it ships.' : '在微信里搜「我爱家乡」，或等上线后扫二维码直接进。', en ? 'Coming soon' : '即将开放')
        + card('🤖', en ? 'Android APK' : '安卓 APK', en ? 'Install the full game, works offline with local saves.' : '下载安装包，离线也能玩，存档留在手机本地。', en ? 'Coming soon' : '即将开放')
        + card('🍎', en ? 'iOS / iPadOS' : 'iOS / iPadOS', en ? 'App Store build in review.' : 'App Store 版本准备中。', en ? 'Coming soon' : '即将开放')
        + card('🖥', en ? 'Windows desktop' : 'Windows 桌面版', en ? 'Standalone client with a bigger view and hotkeys.' : '独立客户端，画面更大，键盘操作更顺。', en ? 'Coming soon' : '即将开放')
        + '</div>'
        + '<div class="dlnote">' + (en
          ? 'Every build shares the same save format: export a JSON here (Settings → Export) and carry it over. Meanwhile you can play right in the browser.'
          : '所有端共用同一种存档格式：在「设置 → 导出 JSON」把存档导出，换端后导回去就能接着玩。现在先用浏览器直接玩。') + '</div>'
        + '<div class="dbtns">'
        + '<button data-dlg="help">' + (en ? 'How to play' : '玩法说明') + '</button>'
        + '<button class="primary" data-dlg="close">' + (en ? 'Back to town' : '回到小镇') + '</button>'
        + '</div>';
      const box = dlgOpen(html, (act) => { if (act === 'help') showHelp(); });
      box.classList.add('dlpage');
    }
    (function bindTopButtons() {
      applyStaticLang();
      const lb = document.getElementById('btnLang');
      if (lb) lb.onclick = () => toggleLang();
      const sb = document.getElementById('btnSettings');
      if (sb) sb.onclick = () => openSettings();
      const hb = document.getElementById('btnHelp');
      if (hb) hb.onclick = () => showHelp();
      const db = document.getElementById('btnExportData');
      if (db) db.onclick = () => openDownloadPage();
    })();
    /* 对外推送接口：以后架了服务端，直接把信推给玩家 */
    window.__MAIL = { push: (m) => sendMail(m || {}), list: mailEnsure, open: mailOpen, unread: mailUnread };
    /* 新镇开场寄一封欢迎信（只寄一次） */
    if (!state.mailWelcomed) {
      state.mailWelcomed = true;
      sendMail({
        from: '镇公所',
        title: '欢迎回家',
        body: '你走的那年，镇口的老槐树还在。\n\n信箱以后替你把镇上所有的事收着：夜里的战报、镇公所的通知，以及以后从外面寄来的信。\n点顶栏的 ✉ 就能翻。',
        silent: true
      });
    }
    /* ---- 宠物（宠物店 / 收容站 / 领养）与病人（卫生院） ---- */
    const SHELTER_CAP = 12;
    /* 收容站里能收的物种（照原版 SHELTER_SPECIES 十种；每座笼位上限照原版 8） */
    const SHELTER_SPECIES_KEYS = ['cat', 'dog', 'rabbit', 'parrot', 'hamster', 'duck', 'goat', 'hedgehog', 'turtle', 'canary'];
    const SHELTER_SPECIES_NAME = {
      cat: '橘猫', dog: '小土狗', rabbit: '灰兔', parrot: '鹦鹉', hamster: '仓鼠',
      duck: '小鸭', goat: '山羊', hedgehog: '刺猬', turtle: '乌龟', canary: '金丝雀'
    };
    const SHELTER_SPECIES_COLOR = {
      cat: '#d8914f', dog: '#a9764a', rabbit: '#9aa0a0', parrot: '#5f9e7a', hamster: '#e0b45a',
      duck: '#78b9d8', goat: '#e8e2d6', hedgehog: '#8a7a5a', turtle: '#7aa06a', canary: '#e0c060'
    };
    const SHELTER_BOX_CAP = 8;
    function shelterAnimalsOf(b) {
      if (!Array.isArray(b.animals)) b.animals = [];
      return b.animals;
    }
    function shelterShelters() { return buildings.filter(b => b.type === 'petShelter'); }
    function shelterTotalAnimals() {
      let n = 0;
      for (const b of shelterShelters()) n += shelterAnimalsOf(b).length;
      return n;
    }
    /* 每日清晨：有工人值守、笼位未满就收容一只新来的（照原版 8130–8141） */
    function shelterDailyIntake() {
      let n = 0;
      for (const b of shelterShelters()) {
        const staff = Array.isArray(b.workers) ? b.workers.length : (b.workers | 0);
        if (!staff) continue;
        const arr = shelterAnimalsOf(b);
        if (arr.length >= SHELTER_BOX_CAP) continue;
        const fresh = SHELTER_SPECIES_KEYS.filter(k => arr.indexOf(k) < 0);
        const pool = fresh.length ? fresh : SHELTER_SPECIES_KEYS;
        arr.push(pool[((state.day | 0) + (b.id | 0)) % pool.length]);
        n++;
      }
      if (n) {
        const p = petsEnsure();
        p.shelter = Math.min(SHELTER_CAP, shelterTotalAnimals());
        sendMail({ from: '收容站', title: '清晨收容了 ' + n + ' 只小动物', body: '宠物收容站今早又收容了 ' + n + ' 只没人要的小家伙，笼位还算宽裕。' });
      }
      return n;
    }
    /* 数字（state.pets.shelter）与各站真实动物名册对齐：多了补、少了减 */
    function shelterReconcile() {
      const arrs = shelterShelters().map(shelterAnimalsOf);
      if (!arrs.length) return;
      const p = petsEnsure();
      let total = arrs.reduce((n, a) => n + a.length, 0);
      let guard = 0;
      while (total < p.shelter && guard++ < 60) {
        const a = arrs[total % arrs.length];
        if (a.length < SHELTER_BOX_CAP) {
          const fresh = SHELTER_SPECIES_KEYS.filter(k => a.indexOf(k) < 0);
          const pool = fresh.length ? fresh : SHELTER_SPECIES_KEYS;
          a.push(pool[total % pool.length]);
        }
        total++;
      }
      while (total > p.shelter && guard++ < 120) {
        const a = arrs.filter(x => x.length).sort((x, y) => y.length - x.length)[0];
        if (!a) break;
        a.pop(); total--;
      }
      p.shelter = Math.min(SHELTER_CAP, shelterTotalAnimals());
      for (const b of shelterShelters()) if (b.yard) refreshYard(b);
    }
    /* 领养一只：从名册里真拿走一只，返回物种 key */
    function shelterAdoptOne() {
      const arrs = shelterShelters().map(shelterAnimalsOf).filter(a => a.length);
      if (!arrs.length) return null;
      const a = arrs.sort((x, y) => y.length - x.length)[0];
      const idx = Math.floor(Math.random() * a.length);
      const kind = a.splice(idx, 1)[0];
      const p = petsEnsure();
      p.adopted = (p.adopted | 0) + 1;
      p.shelter = Math.min(SHELTER_CAP, shelterTotalAnimals());
      for (const b of shelterShelters()) if (b.yard) refreshYard(b);
      return kind;
    }
    /* 收容站面板：照原版 shelterbox（N/8、进度条、在收动物名单、每日收容说明、领养） */
    function petShelterPanelHTML(b) {
      const arr = shelterAnimalsOf(b).slice();
      const n = arr.length;
      const cap = SHELTER_BOX_CAP;
      const pets = arr.length
        ? arr.map(k => '<span class="petp"><i style="background:' + (SHELTER_SPECIES_COLOR[k] || '#d8914f') + '"></i>'
            + (SHELTER_SPECIES_NAME[k] || k) + '</span>').join('')
        : '<span class="petempty">还没有收容动物。</span>';
      return '<div class="recruitbox shelterbox">'
        + '<div class="rt">宠物收容站 <span style="font-size:11px;color:#8a6a2a">' + n + ' / ' + cap + '</span></div>'
        + '<div class="rd">现在收容了 ' + n + ' 只小动物。每只额外 <b>+1 幸福</b>，收容站本身 +6。</div>'
        + '<div class="cropbar"><i style="width:' + Math.round(n / cap * 100) + '%"></i></div>'
        + '<div class="shelterpets">' + pets + '</div>'
        + '<div class="rd" style="margin-top:6px">每天清晨，有人值守时会自动收容一只走丢的小动物；收容满 ' + cap + ' 只后暂停。</div>'
        + '<div style="display:flex;gap:6px;align-items:center;margin-top:2px">'
        + '<button class="mini" data-action="petAdopt" data-id="' + b.id + '"'
        + (n > 0 ? '' : ' disabled style="opacity:.45"') + '>领养一只</button>'
        + '<span class="rd" style="margin:0">领一只回家，全镇幸福 +3。</span></div>'
        + '</div>';
    }
    function petsEnsure() {
      state.pets = state.pets || { shelter: 0, adopted: 0, shopSales: 0, shopRevenue: 0 };
      const p = state.pets;
      p.shelter = Math.max(0, Math.min(SHELTER_CAP, p.shelter | 0));
      p.adopted = Math.max(0, p.adopted | 0);
      p.shopSales = Math.max(0, p.shopSales | 0);
      p.shopRevenue = Math.max(0, p.shopRevenue | 0);
      return p;
    }
    function petTick() {
      const p = petsEnsure();
      const hasShop = buildings.some(b => b.type === 'petShop');
      const shelter = buildings.filter(b => b.type === 'petShelter');
      const hasShelter = shelter.length > 0;
      if (hasShop) {
        const n = 1 + Math.floor(Math.random() * 3);
        p.shopSales += n;
        p.shopRevenue += n * 8;
        state.coins = (state.coins | 0) + n * 8;
        state.happy = Math.min(100, state.happy + 1);
      }
      if (hasShelter) {
        if (p.shelter < SHELTER_CAP && Math.random() < 0.6) p.shelter++;
        if (p.shelter > 0 && Math.random() < 0.35) {
          const kind = shelterAdoptOne();
          if (kind) {
            toast('有人从收容站领养了' + (SHELTER_SPECIES_NAME[kind] || '一只小动物') + '，幸福 +1');
            state.happy = Math.min(100, state.happy + 1);
          }
        }
        if (p.shelter >= SHELTER_CAP && Math.random() < 0.2) {
          toast('收容站满了，门口还蹲着两只没人要的小家伙');
        }
        shelterReconcile();
      }
    }
    function patientsEnsure() {
      state.patients = Math.max(0, state.patients | 0);
      state.cured = Math.max(0, state.cured | 0);
      return state.patients;
    }
    function patientTick() {
      patientsEnsure();
      const clinics = buildings.filter(b => b.type === 'clinic' || b.type === 'hospital' || b.type === 'petHospital');
      const staff = clinics.reduce((n, b) => n + (Array.isArray(b.workers) ? b.workers.length : (b.workers | 0)), 0);
      /* 人多的地方总有人闹病；卫生院有医生就治得快 */
      const newCases = Math.min(20, Math.round(state.pop / 40) + (Math.random() < 0.35 ? 1 : 0));
      state.patients += newCases;
      const cure = clinics.length ? (2 + staff) * 2 : 1;
      const healed = Math.min(state.patients, cure);
      state.patients -= healed;
      state.cured += healed;
      if (state.patients >= 6) {
        state.happy = Math.max(0, state.happy - 2);
        toast('镇上病号排起了队（' + state.patients + ' 人），卫生院得多派几个医生');
      }
      if (healed > 0 && Math.random() < 0.5) toast('卫生院今天治好了 ' + healed + ' 位病号');
    }
    function petsPanelText(b) {
      const p = petsEnsure();
      if (b.type === 'petShop') return '接待顾客 ' + p.shopSales + ' 人 · 营业额 ' + p.shopRevenue + ' 金';
      if (b.type === 'petShelter') return '收容 ' + p.shelter + '/' + SHELTER_CAP + ' 只 · 已领养 ' + p.adopted + ' 只';
      if (b.type === 'petHospital') return '在诊宠物 ' + p.shelter + ' 只 · 累计看好 ' + (p.vetCured | 0) + ' 只';
      if (b.type === 'clinic' || b.type === 'hospital' || b.type === 'petHospital') return '在诊病号 ' + patientsEnsure() + ' 人 · 累计治好 ' + (state.cured | 0) + ' 人';
      return '';
    }
    function renderPeople() {
      if (!panelEl) return;
      const onSite = people.filter(p => p.inside).length;
      const onRoad = people.filter(p => !p.inside && p.mode === 'stroll').length;
      const working = people.filter(p => p.mode === 'work' && !p.inside).length;
      const goingHome = people.filter(p => p.mode === 'home' && !p.inside).length;
      const byJob = {};
      const src = (SAVE && Array.isArray(SAVE.villagers) && SAVE.villagers.length) ? SAVE.villagers : [];
      for (const v of src) {
        const k = v.jobType || 'idle';
        byJob[k] = (byJob[k] || 0) + 1;
      }
      const jobLabel = (k) => {
        if (k === 'idle') return localeOn() ? 'Idle' : '闲居';
        const zh = PEOPLE_JOB[k] || (FullArt.BUILD[k] ? FullArt.BUILD[k].name + '工' : k);
        if (!localeOn()) return zh;
        const L = window.LH_LOCALE;
        const jt = L && L.t('job.' + k);
        if (jt) return jt;
        if (PEOPLE_JOB[k] && L) { const lx = L.lex(PEOPLE_JOB[k]); if (lx) return lx; }
        if (FullArt.BUILD[k]) return FullArt.BUILD[k].name + ' staff';
        return zh;
      };
      const rows = Object.keys(byJob).sort((a, b) => byJob[b] - byJob[a]).slice(0, 12)
        .map(k => '<div class="kv"><b>' + jobLabel(k) + '</b><i>' + byJob[k] + (localeOn() ? ' people' : ' 人') + '</i></div>').join('');
      const names = src.slice(0, 18).map(v => ({ n: NPCN(v.name), j: v.jobType })).filter(x => x.n);
      panelEl.innerHTML = '<div class="hintbox" style="margin:0 0 8px">'
        + '人口 <b>' + state.pop + '</b> / 床位 <b>' + state.bed + '</b> · 幸福 <b>' + state.happy + '</b> · 繁荣 <b>' + state.pros + '</b></div>'
        + '<div class="hintbox" style="margin:0 0 8px">街面上 ' + onRoad + ' 人 · 赶去上工 ' + working + ' 人 · 收工回家 ' + goingHome + ' 人 · 在屋里 ' + onSite + ' 人</div>'
        + '<div class="card bcard" id="recCard"><div class="binfo"><div class="n">招募村民</div>'
        + '<div class="desc">要一间空房，另花 60 金 8 粮。</div>'
        + '<div class="cost"><span class="' + (state.coins >= 60 ? '' : 'no') + '"><i style="background:' + RES_COLOR.coins + '"></i><b>60</b></span>'
        + '<span class="' + (state.food >= 8 ? '' : 'no') + '"><i style="background:' + RES_COLOR.food + '"></i><b>8</b></span></div></div>'
        + '<div style="align-self:center"><button class="mini" data-action="recruit"' + (state.pop < state.bed ? '' : ' disabled') + '>招人</button></div></div>'
        + militiaHTML()
        + '<div class="recruitbox" style="margin:8px 0"><div class="rt">本镇乡亲 <span class="size">' + VILS.length + ' 位</span></div>'
        + '<div class="rd">' + (schoolOf() ? '学堂在镇上：点「进修」送一位乡亲去读书，一天一次。' : '还没有学堂，先建一座才能进修。') + '</div>'
        + VILS.map(v => {
            const ab = abilitiesOf(v.id);
            const done = (state.studyDay || {})[v.id] === state.day;
            return '<div class="card bcard"><div class="binfo"><div class="n">' + NPCN(v.name)
              + ' <span class="size">武 ' + ab.str + ' · 敏 ' + ab.agi + ' · 智 ' + ab.int + '</span></div>'
              + '<div class="desc">' + (v.jobType ? (PEOPLE_JOB[v.jobType] || v.jobType) : '闲居')
              + (done ? ' · 今天已进修' : '') + '</div></div>'
              + '<div style="align-self:center"><button class="mini" data-action="study" data-vid="' + v.id + '"'
              + (schoolOf() && !done && state.coins >= STUDY_COST.coins && state.food >= STUDY_COST.food ? '' : ' disabled style="opacity:.45"')
              + '>进修</button></div></div>';
          }).join('')
        + '</div>'
        + studyLogHTML()
        + (rows || '<div class="hintbox" style="margin:0 0 8px">还没读存档，先看顶栏数字。读档后这里会列出各工种的乡亲。</div>')
        + (names.length ? '<div class="hintbox" style="margin:8px 0 0"><input id="villSearch" class="buildsearch" placeholder="搜乡亲名字或工种…">'
          + '<div class="villcount" style="margin:4px 0">共 ' + names.length + ' 位乡亲</div>'
          + names.map(x => '<span class="villname" data-job="' + jobLabel(x.j || 'idle') + '">' + x.n + '</span>').join('、') + '…</div>' : '');
    }
    document.querySelectorAll('nav.tabs button').forEach(btn => {
      btn.onclick = () => {
        document.querySelectorAll('nav.tabs button').forEach(x => x.classList.remove('active'));
        btn.classList.add('active');
        const tab = btn.getAttribute('data-tab');
        curTab = tab;
        state.paving = false;
        if (state.placing && tab !== 'build') stopPlacing();
        if (tab === 'build') { state.modifyMode = false; clearSel(); renderPanel(); }
        else if (tab === 'renov') { state.modifyMode = true; renderModify(); }
        else if (tab === 'people') { state.modifyMode = false; renderPeople(); }
        else if (tab === 'shop') { state.modifyMode = false; renderShopPanel(); }
        else if (tab === 'bag') { state.modifyMode = false; renderBagPanel(); }
        else if (tab === 'orders') { state.modifyMode = false; renderOrdersPanel(); }
        else if (tab === 'quest') { state.modifyMode = false; renderQuestPanel(); }
        else if (panelEl) panelEl.innerHTML = '<div class="hintbox" style="margin:0">这一页还在搬。</div>';
      };
    });
    renderPanel();
    genOrders(3);
    runQuestChecks();
    refreshAllDistricts();

    /* 调试/截图用：?demo=1 自动摆几座建筑 */
    if (new URLSearchParams(location.search).has('demo')) {
      placeBuilding('farm', 26, 15);
      placeBuilding('lumber', 28, 15);
      placeBuilding('quarry', 26, 17);
      placeBuilding('park', 29, 17);
      if (buildings.length) {
        cam.x = buildings[0].x * T - viewW() / cam.zoom / 2 + T;
        cam.y = buildings[0].y * T - viewH() / cam.zoom / 2 + T;
        applyCam();
      }
    }
    window.__PEOPLEDBG = () => people.map(p => ({ i: p.idx, m: p.mode, tx: p.tx, ty: p.ty, px: Math.round(p.px), py: Math.round(p.py), hold: +(p.hold||0).toFixed(1), vis: !!p.inside, hasFarm: !!p.lastFarm, goal: p.goal, plen: p.path ? p.path.length : -1, work: p.work ? p.work.type : null }));
    window.__DIST = {
      create: createDistrict, locate: locateDistrict, dissolve: dissolveDistrict,
      edit: startEstateEdit, done: endEstateEdit, door: openDoorDialog, plan: () => state.planStage,
      info: () => ({
        list: state.districts.map(d => ({
          id: d.id, name: d.name, x: d.x, y: d.y, w: d.w, h: d.h,
          n: districtBuildings(d).length, range: districtDoorRange(d),
          members: districtBuildings(d).slice(0, 6).map(b => [b.type, b.doorNo])
        })),
        edit: state.estateEdit, cards: [estateCards(), doorCards()], pin: state.districtPin
      })
    };
    /* ============ Phase 23：开场剧情 / 新手引导条 / 小禾 / 起卦 ============ */
    const INTRO_ZH = [
      { t: '那年你走的黄昏', p: [
        '你走的那年，镇上还有三家铺子、一口甜水井，和一棵一到夏天就往人脖子里掉黏虫的槐树。',
        '十年后回来，铺子只剩一间，井水发苦，槐树倒还在。祠堂的门轴锈住了，广场舞的喇叭早就不响。',
        '你在树下站了很久，最后把行李放下——这次，不走了。'
      ] },
      { t: '先让田里长出东西', p: [
        '这镇子底子薄，地却是肥的。先划一块农田：点右侧「建造」，再点地图上的草地。',
        '木、石、粮是三样老本。粮食每天都要被人吃掉，断了就掉民心；木材石料用来盖房、修路、扩镇。',
        '订单、宝箱、路过的旅人，还有夜里吓人的动静，都会让这座镇子慢慢转起来。'
      ] },
      { t: '让镇子转起来', p: [
        '生产建筑要安排人手：点开建筑，再点「安排伐木工」这类按钮。伐木场请伐木工，采石场请采石工，煤矿请煤矿工。招新村民要空房，外加 60 金 8 粮。',
        '时间按 4 小时一格往前走。天黑了，野猪会拱田、盗匪会摸仓库——先盖瞭望塔和武器工厂，联防队才拿得起家伙。',
        '镇口那副旧卦摊还在。每天清晨 08:00 替你起一卦，管一整天——今天这卦已经起了，第二天早上再换新的。'
      ] },
      { t: '让离开的人想回来', p: [
        '民心与繁荣一点点攒，攒到 120，家乡就出了名——走出去的人，会自己找回来。',
        '街上还会有红绿灯、指示牌、水产公司、肉类公司、科技大厦……以及你亲手写上去的字。',
        '慢慢来。镇子是长出来的，不是一天盖出来的。'
      ] }
    ];
    let introPage = null;
    function showIntro(page) {
      const idx = Math.max(0, Math.min(INTRO_ZH.length - 1, parseInt(page, 10) || 0));
      introPage = idx;
      const pg = INTRO_ZH[idx];
      const last = idx >= INTRO_ZH.length - 1;
      dlgOpen(
        '<h2 style="font-size:26px;letter-spacing:4px">' + pg.t + '</h2>'
        + '<div class="en">' + (idx + 1) + ' / ' + INTRO_ZH.length + '</div>'
        + pg.p.map(t => '<p>' + t + '</p>').join('')
        + '<div class="dbtns">'
        + (last
          ? '<button class="primary" data-dlg="introskip">开始新生活</button>'
          : '<button class="primary" data-dlg="intronext" data-page="' + idx + '">继续</button>'
            + '<button data-dlg="introskip">跳过</button>')
        + '</div>',
        (act, box) => {
          if (act === 'intronext') { showIntro((parseInt(box.querySelector('[data-dlg="intronext"]').getAttribute('data-page'), 10) || 0) + 1); return; }
          if (act === 'introskip') { finishIntro(); return; }
        }
      );
    }
    function finishIntro() {
      introPage = null;
      state.introDone = true;
      state.started = true;
      dlgClose();
      syncHUD();
      updateQuestUI();
      refreshAIFab();
      renderPanel();
      drawGua(false);
    }
    window.__INTRO = { show: showIntro, finish: finishIntro };

    /* ---- 新手引导条（照原版 updateQuestUI，用的是同一份 QUESTS） ---- */
    function updateQuestUI() {
      const bar = document.getElementById('questBar');
      if (!bar) return;
      if (!state.started) { bar.style.display = 'none'; return; }
      const total = QUESTS.length;
      if (state.questBarClosed && state.quest >= total) { bar.style.display = 'none'; return; }
      bar.style.display = 'flex';
      bar.classList.toggle('all', state.quest >= total);
      const dots = QUESTS.map((q, i) => '<span class="qdot' + (i < state.quest ? ' on' : '') + '"></span>').join('');
      const text = state.quest >= total
        ? (en18() ? 'All starter quests done' : '新手任务已全部完成')
        : (en18() ? ('Step ' + (state.quest + 1) + '/' + total + ' · ' + TRX(QUESTS[state.quest].t))
          : ('第 ' + (state.quest + 1) + '/' + total + ' 步 · ' + QUESTS[state.quest].t));
      bar.innerHTML = '<span class="qbadge">' + (en18() ? 'Guide' : '新手引导') + '</span>'
        + dots
        + '<span class="qtext">' + text + '</span>'
        + '<span class="qgo">' + (state.quest >= total ? (en18() ? 'View' : '查看') : (en18() ? 'Do it ›' : '去完成 ›')) + '</span>'
        + (state.quest >= total ? '<button class="qclose" type="button" data-qclose="1" title="' + (en18() ? 'Hide the guide' : '关闭新手任务提示') + '" aria-label="' + (en18() ? 'Close' : '关闭') + '">×</button>' : '');
      const close = bar.querySelector('[data-qclose]');
      if (close) close.onclick = (ev) => { ev.stopPropagation(); state.questBarClosed = true; bar.style.display = 'none'; };
      bar.onclick = (ev) => {
        if (ev.target && ev.target.closest && ev.target.closest('[data-qclose]')) return;
        const btn = document.querySelector('nav.tabs button[data-tab="quest"]');
        if (btn) btn.click();
      };
    }

    /* ---- 小禾：镇长助理。繁荣 100 解锁；本地应答，不联网 ---- */
    const AI_UNLOCK_PR = 100;
    const AI_LOG = [];
    function aiUnlocked() { return (Number(state.pros) || 0) >= AI_UNLOCK_PR; }
    function refreshAIFab() {
      const fab = document.getElementById('aiFab');
      if (!fab) return;
      const unlock = aiUnlocked();
      fab.classList.toggle('hidden', !state.started);
      fab.classList.toggle('locked', !unlock);
      const hint = document.getElementById('aiFabHint');
      const enR = langNow() === 'en';
      if (hint) hint.textContent = enR ? ('Unlocks at ' + AI_UNLOCK_PR + ' Pros') : ('繁荣' + AI_UNLOCK_PR + '解锁');
      const nm = document.getElementById('aiFabName');
      if (nm) nm.textContent = NPCN('小禾');
    }
    function aiRender() {
      const box = document.getElementById('aiMsgs');
      if (!box) return;
      box.innerHTML = AI_LOG.map(m => '<div class="aimsg ' + m.role + '">' + esc(m.text) + '</div>').join('');
      box.scrollTop = box.scrollHeight;
    }
    function aiSay(role, text) {
      AI_LOG.push({ role: role, text: text });
      if (AI_LOG.length > 40) AI_LOG.shift();
      aiRender();
    }
    function aiBestCrop() {
      const C = (window.FullArt && FullArt.CROPS) || {};
      let best = null;
      for (const k in C) {
        const c = C[k];
        if (!c || !c.yield || !c.days) continue;
        const per = c.yield / c.days;
        if (!best || per > best.per) best = { id: k, name: c.name, per: per, days: c.days, yield: c.yield };
      }
      return best;
    }
    function aiAnswer(q) {
      const s = String(q || '');
      const pros = Number(state.pros) || 0;
      if (/卦|运势|运气/.test(s)) { drawGua(false); aiSay('bot', '卦摊替你起了一卦，牌面就在地图上。'); return; }
      if (/种什么|种啥|赚|收益|划算/.test(s)) {
        const b0 = aiBestCrop();
        aiSay('bot', b0
          ? ('按每天产出算，' + b0.name + '最划算：' + b0.days + ' 天收 ' + b0.yield + ' 粮，平均每天 ' + b0.per.toFixed(1) + '。急着回粮就种土豆，想省事就种小麦。')
          : '作物表还没读进来，先建一块农田试试。');
        return;
      }
      if (/收|作物|田/.test(s)) {
        const ready = buildings.filter(b => b.type === 'farm' && b.harvestReady).length;
        const farms = buildings.filter(b => b.type === 'farm').length;
        aiSay('bot', farms
          ? ('镇上有 ' + farms + ' 块田，其中 ' + ready + ' 块已经熟了。熟了的田直接点一下就能收，不用翻页签。')
          : '还没有田。点「建造」→ 农田，再点一块草地，两天就能收一茬土豆。');
        return;
      }
      if (/种什么|赚|收益/.test(s)) {
        const b = aiBestCrop();
        aiSay('bot', b
          ? ('按每天产出算，' + b.name + '最划算：' + b.days + ' 天收 ' + b.yield + ' 粮，平均每天 ' + b.per.toFixed(1) + '。急着回粮就种土豆，想省事就种小麦。')
          : '作物表还没读进来，先建一块农田试试。');
        return;
      }
      if (/钱|金币|穷/.test(s)) {
        aiSay('bot', '现在有 ' + fmt(state.coins) + ' 金。最快的来钱路：先把熟田收掉，再去「商店」把多余的木石换成金币，订单能交就交。');
        return;
      }
      if (/人|村民|招/.test(s)) {
        aiSay('bot', '人口 ' + state.pop + ' / 床位 ' + state.bed + '。空床才招得下人：先盖农舍，再去「村民」页招募，60 金 8 粮一位。');
        return;
      }
      if (/繁荣|目标|解锁/.test(s)) {
        aiSay('bot', '繁荣 ' + pros + '/120 出初级名。到了 100，我就正式当班——现在' + (aiUnlocked() ? '已经解锁了。' : '还差 ' + (AI_UNLOCK_PR - pros) + ' 点。'));
        return;
      }
      if (/订单/.test(s)) {
        const ok = (state.orders || []).filter(o => (state[o.res] || 0) >= o.amount).length;
        aiSay('bot', '今天 ' + (state.orders || []).length + ' 张订单，' + ok + ' 张现在就能交。交完要等第二天早上才有新的。');
        return;
      }
      if (/夜|灯|黑/.test(s)) {
        aiSay('bot', '天黑前记得点路灯：「建造」→ 民生 → 路灯，贴着路边放，灯头还能转向。');
        return;
      }
      aiSay('bot', '我在。可以问我：田里的收成、种什么划算、钱怎么来、人手怎么排、今天几张订单。');
    }
    function aiOpen() {
      const panel = document.getElementById('aiPanel');
      if (!panel) return;
      if (!aiUnlocked()) {
        toast('小禾还没当班：繁荣到 ' + AI_UNLOCK_PR + ' 就解锁');
        return;
      }
      panel.classList.remove('hidden');
      if (!AI_LOG.length) {
        aiSay('bot', '我是小禾，镇长助理。镇子的事你问我：田、人、钱、订单、卦，都行。');
      }
    }
    function aiClosePanel() {
      const panel = document.getElementById('aiPanel');
      if (panel) panel.classList.add('hidden');
    }
    /* 小禾浮标可拖动：拖到顺手的位置，位置按视口比例记在本地（换窗口大小也不跑偏） */
    (function bindAIDrag() {
      const fab = document.getElementById('aiFab');
      if (!fab) return;
      const KEY = 'lovehome_laya_aifab';
      const clampPos = (x, y) => {
        const w = fab.offsetWidth || 64, hh = fab.offsetHeight || 74;
        const vw = window.innerWidth, vh = window.innerHeight;
        return { x: Math.max(4, Math.min(vw - w - 4, x)), y: Math.max(4, Math.min(vh - hh - 4, y)) };
      };
      const applyPos = (p, save) => {
        if (!p) return;
        const q = clampPos(p.x, p.y);
        fab.style.left = q.x + 'px';
        fab.style.top = q.y + 'px';
        fab.style.bottom = 'auto';
        if (save) {
          try { localStorage.setItem(KEY, JSON.stringify({ x: q.x / window.innerWidth, y: q.y / window.innerHeight })); } catch (e) {}
        }
      };
      const restore = () => {
        let p = null;
        try {
          const raw = localStorage.getItem(KEY);
          if (raw) { const r = JSON.parse(raw); p = { x: r.x * window.innerWidth, y: r.y * window.innerHeight }; }
        } catch (e) {}
        if (!p && state.aiFabPos && typeof state.aiFabPos.x === 'number') {
          p = { x: state.aiFabPos.x * window.innerWidth, y: state.aiFabPos.y * window.innerHeight };
        }
        if (p) applyPos(p, false);
      };
      restore();
      window.addEventListener('resize', () => {
        if (fab.style.top) applyPos({ x: parseFloat(fab.style.left) || 0, y: parseFloat(fab.style.top) || 0 }, false);
      });
      let down = null, moved = false;
      fab.addEventListener('pointerdown', ev => {
        if (ev.button != null && ev.button !== 0) return;
        const r = fab.getBoundingClientRect();
        down = { px: ev.clientX, py: ev.clientY, ox: r.left, oy: r.top };
        moved = false;
        try { fab.setPointerCapture(ev.pointerId); } catch (e) {}
      });
      fab.addEventListener('pointermove', ev => {
        if (!down) return;
        const dx = ev.clientX - down.px, dy = ev.clientY - down.py;
        if (!moved && Math.hypot(dx, dy) < 5) return;
        moved = true;
        fab.classList.add('dragging');
        applyPos({ x: down.ox + dx, y: down.oy + dy }, false);
        ev.preventDefault();
      });
      const finish = () => {
        if (!down) return;
        const wasMoved = moved;
        down = null; moved = false;
        fab.classList.remove('dragging');
        if (wasMoved) {
          const x = parseFloat(fab.style.left) || 0, y = parseFloat(fab.style.top) || 0;
          applyPos({ x, y }, true);
          state.aiFabPos = { x: x / window.innerWidth, y: y / window.innerHeight };
        } else {
          aiOpen();
        }
      };
      fab.addEventListener('pointerup', finish);
      fab.addEventListener('pointercancel', finish);
      fab.onclick = ev => ev.preventDefault();
    })();
    (function bindAI() {
      const fab = document.getElementById('aiFab');
      if (fab) fab.onclick = ev => ev.preventDefault();
      const cl = document.getElementById('aiClose');
      if (cl) cl.onclick = () => aiClosePanel();
      const chips = document.getElementById('aiChips');
      if (chips) chips.onclick = (ev) => {
        const b = ev.target && ev.target.closest && ev.target.closest('[data-aiq]');
        if (!b) return;
        const q = b.getAttribute('data-aiq');
        aiSay('me', q);
        aiAnswer(q);
      };
      const send = document.getElementById('aiSend');
      const input = document.getElementById('aiInput');
      const submit = () => {
        if (!input) return;
        const q = input.value.trim();
        if (!q) return;
        input.value = '';
        aiSay('me', q);
        aiAnswer(q);
      };
      if (send) send.onclick = submit;
      if (input) input.addEventListener('keydown', ev => {
        if (ev.key === 'Enter' && !ev.shiftKey) { ev.preventDefault(); submit(); }
      });
    })();

    /* ---- 起卦：每天 08:00 一卦，管一整天（照原版 BAGUA 的八经卦） ---- */
    const BAGUA8 = [
      { id: 'qian', name: '乾', sym: '☰', nature: '天', element: '金', luck: 4, luckName: '大吉', prefer: '晴',
        duan: '天行健，君子以自强不息。刚健之气当令，诸事可为，唯忌骄躁。',
        advice: '趁晴抢收粮食，木石采运也顺；别把工期拖到落雨那天。', mul: 1.15 },
      { id: 'kun', name: '坤', sym: '☷', nature: '地', element: '土', luck: 3, luckName: '吉', prefer: '晴',
        duan: '地势坤，君子以厚德载物。土气厚实，宜耕作、宜蓄养、宜安民。',
        advice: '多种菜、多养牲口，粮仓和畜栏都能添上一笔。', mul: 1.1 },
      { id: 'zhen', name: '震', sym: '☳', nature: '雷', element: '木', luck: 1, luckName: '凶', prefer: '雨',
        duan: '洊雷震动，君子以恐惧修省。雷气躁动，事多突变，宜守不宜攻。',
        advice: '屋顶、木料先加固，果子能抢收就抢收；夜里留人守一守。', mul: 0.9 },
      { id: 'xun', name: '巽', sym: '☴', nature: '风', element: '木', luck: 2, luckName: '平', prefer: '风',
        duan: '随风巽入，君子以申命行事。风气流通，宜走动、宜通商、宜传话。',
        advice: '果子能卖就卖，高秆的庄稼小心倒伏；路上生意好做。', mul: 1.0 },
      { id: 'kan', name: '坎', sym: '☵', nature: '水', element: '水', luck: 1, luckName: '凶', prefer: '雨',
        duan: '水洊至，习坎。君子以常德行，习教事。水气过旺，低洼处要防。',
        advice: '水田、鱼塘正当时；旱地作物要开沟排水，粮仓垫高。', mul: 0.95 },
      { id: 'li', name: '离', sym: '☲', nature: '火', element: '火', luck: 4, luckName: '大吉', prefer: '晴',
        duan: '明两作，离。大人以继明照于四方。火气盛，宜晾晒、宜集市、宜扬名。',
        advice: '瓜果晒货一齐上，叶菜要遮阴浇水；集市人气旺，适合开张。', mul: 1.2 },
      { id: 'gen', name: '艮', sym: '☶', nature: '山', element: '土', luck: 2, luckName: '平', prefer: '晴',
        duan: '兼山艮，君子以思不出其位。山气凝滞，宜守成、宜采药、宜修整。',
        advice: '药材、山货行情好；不宜大动土木，先把旧屋修一修。', mul: 1.0 },
      { id: 'dui', name: '兑', sym: '☱', nature: '泽', element: '金', luck: 3, luckName: '吉', prefer: '雨',
        duan: '丽泽兑，君子以朋友讲习。泽气润物，宜待客、宜结伴、宜喜庆。',
        advice: '待客、开张都合时；菜地趁润长得好，鱼塘也能多起几网。', mul: 1.05 }
    ];
    function guaToday() {
      const g = state.gua;
      return (g && g.day === state.day && BAGUA8.some(x => x.id === g.id)) ? g : null;
    }
    function drawGua(quiet) {
      const has = guaToday();
      if (has) { if (!quiet) showGuaCard(has); return has; }
      const def = BAGUA8[Math.floor(Math.random() * BAGUA8.length)];
      const rec = { id: def.id, day: state.day, hour: state.hour, mul: def.mul };
      state.gua = rec;
      if (!Array.isArray(state.guaHist)) state.guaHist = [];
      state.guaHist.unshift({ id: rec.id, day: rec.day, hour: rec.hour });
      state.guaHist = state.guaHist.slice(0, 12);
      if (def.prefer && WEATHER_NAME[state.season]) {
        const wn = WEATHER_NAME[state.season];
        for (const k in wn) if (wn[k] === def.prefer) { state.weather = Number(k); break; }
      }
      if (!quiet) showGuaCard(rec);
      syncHUD();
      return rec;
    }
    function guaCardHTML(rec) {
      const def = BAGUA8.find(x => x.id === rec.id) || BAGUA8[0];
      return '<h2 style="font-size:26px;letter-spacing:4px">' + def.sym + ' ' + def.name + '卦</h2>'
        + '<div class="en">' + def.nature + ' · ' + def.element + ' · ' + def.luckName + '</div>'
        + '<p>第 ' + rec.day + ' 天 ' + String(rec.hour).padStart(2, '0') + ':00 得卦：' + def.sym + ' ' + def.name + '（'
        + def.nature + '·' + def.element + '）' + def.luckName + '</p>'
        + '<p style="color:#6b4a2f">' + def.duan + '</p>'
        + '<p><b>今日宜：</b>' + def.advice + '</p>'
        + '<p style="font-size:11px;color:#8a7350">今日收成 ×' + def.mul.toFixed(2) + '，天一黑就换新卦。</p>';
    }
    function showGuaCard(rec) {
      const box = dlgOpen(guaCardHTML(rec) + '<div class="dbtns"><button data-dlg="close">知道了</button></div>');
      /* 5 秒后自己收起，别一直挡着地图；手动关掉就不再管 */
      const tip = document.createElement('div');
      tip.id = 'guaAutoTip';
      tip.style.cssText = 'font-size:11px;color:#8a7350;margin-top:6px;text-align:center';
      let left = 5;
      tip.textContent = left + ' 秒后自动收起';
      box.appendChild(tip);
      const iv = setInterval(() => {
        if (!tip.isConnected || document.getElementById('guaAutoTip') !== tip) { clearInterval(iv); return; }
        left--;
        if (left <= 0) { clearInterval(iv); dlgClose(); return; }
        tip.textContent = left + ' 秒后自动收起';
      }, 1000);
    }
    window.__GUA = { draw: drawGua, today: guaToday, html: guaCardHTML };
    updateQuestUI(); refreshAIFab();
    setTimeout(() => { try { if (!state.introDone) showIntro(0); else drawGua(true); } catch (e) { console.error(e); } }, 420);

    window.__API = { pickLamp: (t,p) => pickLampAt(t,p), edgeList: () => buildings.filter(b => b.edge).map(b => b.type + '@' + b.x + ',' + b.y + '/side' + b.side), place: placeBuilding, advance, buildings, state, renderPanel, startPlacing, stopPlacing, gateRot: applyGateRot, rotatePlacing, cam: () => cam, applyCam, peopleList: () => people, visits: () => people.filter(q => q.visit).map(q => ({ sick: !!(q.visit && q.visit.sick), b: q.visit && q.visit.b ? q.visit.b.type : null, mode: q.mode })), flakes: () => flakes, screenToTile, isFree: (t, x, y) => freeTiles(t, x, y), save: buildSaveJSON, select: selectBuilding, upgrade: doUpgrade, demolish: doDemolish, selected: () => ((state.selId !== undefined && state.selId !== null) ? state.selId : selId), clickTile: (x, y) => onTileClick(typeof x === 'object' && x ? x : { x, y }), map: () => map, expandTown, growTownSouth, people: () => ({
      total: people.length,
      inside: people.filter(p => p.inside).length,
      work: people.filter(p => p.mode === 'work' && !p.inside).length,
      home: people.filter(p => p.mode === 'home' && !p.inside).length,
      stroll: people.filter(p => p.mode === 'stroll').length,
      road: people.filter(p => !p.inside).length,
      visits: people.filter(p => p.visit).length,
      convos: convos.length,
      commuters: commuters,
      chatLog: () => (window.__CHAT_LOG || []).slice(-12),
      visitSpots: () => visitFacilities().map(v => v.b.type),
      convoLines: () => convos.map(c => ({ idx: c.idx, len: c.script.length })),
      farm: people.filter(p => p.mode === 'farm').length,
      watch: people.filter(p => p.mode === 'watch').length,
      sample: people.slice(0, 8).map(p => ({ mode: p.mode, tx: p.tx, ty: p.ty, hold: +(p.hold || 0).toFixed(1) })),
      noWork: people.filter(p => !p.work).length,
      noHome: people.filter(p => !p.home).length,
      visible: people.filter(p => p.s.visible).length
    }), shop: renderShopPanel, bag: renderBagPanel, orders: renderOrdersPanel, quest: renderQuestPanel, exchange: exchangeTrade, deliver: deliverOrder, sellGood, recruit, genOrders, tab: (t) => { curTab = t; } };

    /* ---- 存档：载入原版 JSON / 导出对照 / 新开 ---- */
    const btnLoad = document.getElementById('btnLoad');
    const btnSave = document.getElementById('btnSave');
    const btnNew = document.getElementById('btnNew');
    if (btnLoad) btnLoad.onclick = () => openLoadDialog();
    async function loadOrigRaw(raw) {
      try {
        const json = await unpackOrigSave(raw);
        adoptSavePreview(json);
        await IDB.set('active', json);
        await IDB.del('pending');
        location.reload();
      } catch (e) { alert('这份记录读不了：' + e.message); }
    }
    /* 读取：本机存档（保存下来的）/ 原版自动存档与档位 / 本地 JSON 文件 */
    function openLoadDialog() {
      const meta = origMeta();
      const autoRaw = localStorage.getItem(ORIG_AUTO_KEY);
      const slots = origSlots();
      const mine = slotMetaAll();
      const card = (title, desc, act, badge, label) =>
        '<div class="card bcard" style="margin:0 0 6px"><div class="binfo">'
        + '<div class="n">' + esc(title) + (badge ? ' <span class="size">' + esc(badge) + '</span>' : '') + '</div>'
        + '<div class="desc">' + esc(desc) + '</div></div>'
        + '<div style="align-self:center"><button class="mini" data-dlg="' + act + '">' + (label || '读取') + '</button></div></div>';
      let mineRows = '';
      for (let i = 1; i <= SLOT_N; i++) {
        const m = mine['slot' + i];
        if (!m) continue;
        mineRows += card('存档位 ' + i, '第 ' + (m.day || '?') + ' 天 · 人口 ' + (m.pop || '?') + ' · ' + (m.buildings || 0) + ' 座建筑 · ' + fmtSaveAt(m.ts), 'mine:slot' + i, i === 1 ? '最近保存' : '');
      }
      if (mine.auto) {
        const m = mine.auto;
        mineRows += card('自动存档', '第 ' + (m.day || '?') + ' 天 · 人口 ' + (m.pop || '?') + ' · ' + (m.buildings || 0) + ' 座建筑 · ' + fmtSaveAt(m.ts), 'mine:auto', '每步自动');
      }
      if (!mineRows) mineRows = '<div class="hintbox" style="margin:0 0 8px">本机还没有存档。点底栏「保存」可以存在这台设备里，刷新不会丢进度。</div>';
      let rows = '';
      if (autoRaw) {
        const when = fmtWhen(meta.savedAt);
        rows += card('原版 · 自动存档',
          '第 ' + (meta.day || '?') + ' 天 · 人口 ' + (meta.pop || '?') + ' · 民心 ' + (meta.happiness != null ? meta.happiness : '?') + (when ? ' · ' + when : ''),
          'auto', '最近');
      }
      slots.forEach((s, i) => {
        const d = s.day || s.meta && s.meta.day || '';
        const when = fmtWhen(s.savedAt || s.time || 0);
        rows += card('原版档位 · ' + (s.name || ('存档 ' + (i + 1))), '第 ' + (d || '?') + ' 天' + (when ? ' · ' + when : ''), 'slot:' + i, '');
      });
      if (!rows) rows = '<div class="hintbox" style="margin:0 0 8px">这台设备的浏览器里没找到原版记录（原版的自动存档和档位都存在同一个域名下，先在原版存一次档就能在这里读到）。</div>';
      dlgOpen(
        '<h2 style="font-size:26px;letter-spacing:4px">读取记录</h2>'
          + '<div class="en">本机存档 / 原版存档 / JSON 文件都能读</div>'
          + '<div style="font-size:12px;color:#7a5a28;margin:2px 0 4px">本机存档</div>'
          + mineRows
          + '<div style="font-size:12px;color:#7a5a28;margin:8px 0 4px">原版存档</div>'
          + rows
          + '<div class="card bcard" style="margin:6px 0 0"><div class="binfo"><div class="n">本地 JSON 文件</div>'
          + '<div class="desc">原版「导出游戏数据」得到的 .json 也能直接读。</div></div>'
          + '<div style="align-self:center"><button class="mini" data-dlg="file">选文件</button></div></div>'
          + '<div class="card bcard" style="margin:6px 0 0"><div class="binfo"><div class="n">存档数据（高级）</div>'
          + '<div class="desc">逐条查看和改存档里的建筑、农田、小区门牌、村民，是调试用的数据面板；平时玩不用管。</div></div>'
          + '<div style="align-self:center"><button class="mini" data-dlg="adv">打开</button></div></div>'
          + '<div class="dbtns"><button data-dlg="export">导出 JSON</button><button data-dlg="close">关闭</button></div>',
        (act) => {
          if (act === 'close') { dlgClose(); return; }
          if (act === 'export') {
            const j = buildSaveJSON();
            downloadJSON(j, 'lovehome-laya-day' + state.day + '.json');
            toast('已导出存档 JSON，可以拿到线上原版载入对照');
            return;
          }
          if (act === 'adv') { dlgClose(); try { SC.open(); } catch (e) { } return; }
          if (act === 'file') { dlgClose(); btnLoadFile(); return; }
          if (act.indexOf('mine:') === 0) { dlgClose(); loadSlot(act.slice(5)); return; }
          if (act === 'auto') { dlgClose(); loadOrigRaw(localStorage.getItem(ORIG_AUTO_KEY)); return; }
          if (act.indexOf('slot:') === 0) {
            const s = origSlots()[parseInt(act.slice(5), 10)];
            dlgClose();
            if (s) loadOrigRaw(s.data);
            return;
          }
        }
      );
    }
    function btnLoadFile() {
      pickSaveFile(async json => {
        try {
          adoptSavePreview(json);
          await IDB.set('active', json);
          await IDB.del('pending');
          location.reload();
        } catch (e) { alert((langNow() === 'en' ? 'Cannot open this save: ' : '这份存档读不了：') + e.message); }
      });
    }
    if (btnSave) btnSave.onclick = () => openSaveDialog();
    if (btnNew) btnNew.onclick = async () => {
      await IDB.del('active'); await IDB.del('pending');
      for (let i = 1; i <= SLOT_N; i++) await IDB.del('save_slot' + i);
      await IDB.del('save_auto');
      try { localStorage.removeItem(SLOT_META_KEY); } catch (e) { }
      location.reload();
    };

    /* ---- 本机存档：5 个可管理的存档位 + 一份自动存档，都存在这台浏览器里 ---- */
    const SLOT_N = 5;
    const SLOT_META_KEY = 'lovehome_laya_slotmeta';
    const slotMetaAll = () => { try { return JSON.parse(localStorage.getItem(SLOT_META_KEY) || '{}') || {}; } catch (e) { return {}; } };
    const setSlotMeta = (key, info) => {
      try {
        const m = slotMetaAll();
        if (info) m[key] = info; else delete m[key];
        localStorage.setItem(SLOT_META_KEY, JSON.stringify(m));
      } catch (e) { }
    };
    const fmtSaveAt = (ts) => {
      const d = new Date(ts || 0), p = (n) => String(n).padStart(2, '0');
      return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
    };
    async function writeSlot(key, json) {
      /* 存成字符串：建筑上挂着 Laya 精灵，直接塞对象会触发结构化克隆失败 */
      const raw = typeof json === 'string' ? json : safeJSONStringify(json);
      await IDB.set('save_' + key, raw);
      setSlotMeta(key, { ts: Date.now(), day: state.day, pop: state.pop, coins: Math.round(state.coins || 0), buildings: buildings.length });
    }
    async function loadSlot(key) {
      const rec = await IDB.get('save_' + key);
      if (!rec) { toast(langNow() === 'en' ? 'This save is gone from this device' : '这份本机存档已经找不到了'); return; }
      const json = typeof rec === 'string' ? JSON.parse(rec) : rec;
      try {
        adoptSavePreview(json);
        await IDB.set('active', json);
        await IDB.del('pending');
        location.reload();
      } catch (e) { alert((langNow() === 'en' ? 'Cannot open this save: ' : '这份存档读不了：') + e.message); }
    }
    async function deleteSlot(i) {
      await IDB.del('save_slot' + i);
      setSlotMeta('slot' + i, null);
      toast(langNow() === 'en' ? ('Slot ' + i + ' deleted') : ('存档位 ' + i + ' 已删除'));
    }
    let pendingOverwrite = 0;
    function slotCardHTML(i) {
      const m = slotMetaAll(), s = m['slot' + i];
      const en = langNow() === 'en';
      const info = s
        ? (en
          ? ('Day ' + (s.day || '?') + ' · Pop ' + (s.pop || '?') + ' · ' + (s.buildings || 0) + ' buildings · ' + fmtSaveAt(s.ts))
          : ('第 ' + (s.day || '?') + ' 天 · 人口 ' + (s.pop || '?') + ' · ' + (s.buildings || 0) + ' 座建筑 · ' + fmtSaveAt(s.ts)))
        : (en ? 'Empty slot — tap “Save here” to store the town as it is now' : '空存档位，点「存入」把现在的小镇存在这里');
      let acts;
      if (!s) acts = '<button class="mini" data-dlg="save:' + i + '">' + (en ? 'Save here' : '存入') + '</button>';
      else if (pendingOverwrite === i) acts = '<button class="mini danger" data-dlg="over:' + i + '">' + (en ? 'Overwrite?' : '确认覆盖') + '</button><button class="mini" data-dlg="cancel">' + (en ? 'Cancel' : '取消') + '</button>';
      else acts = '<button class="mini" data-dlg="save:' + i + '">' + (en ? 'Overwrite' : '覆盖') + '</button>'
        + '<button class="mini" data-dlg="load:' + i + '">' + (en ? 'Load' : '读取') + '</button>'
        + '<button class="mini danger" data-dlg="del:' + i + '">' + (en ? 'Delete' : '删除') + '</button>';
      return '<div class="card bcard" style="margin:0 0 6px"><div class="binfo"><div class="n">' + (en ? 'Slot ' : '存档位 ') + i
        + (s ? ' <span class="size">' + (en ? 'used' : '已占用') + '</span>' : ' <span class="size">' + (en ? 'empty' : '空') + '</span>') + '</div>'
        + '<div class="desc">' + esc(info) + '</div></div>'
        + '<div style="align-self:center;display:flex;gap:6px">' + acts + '</div></div>';
    }
    function openSaveDialog(keepPending) {
      if (!keepPending) pendingOverwrite = 0;
      const enS = langNow() === 'en';
      const m = slotMetaAll();
      const used = Object.keys(m).length;
      let body = '';
      for (let i = 1; i <= SLOT_N; i++) body += slotCardHTML(i);
      dlgOpen(
        '<h2 style="font-size:26px;letter-spacing:4px">' + (enS ? 'Saves' : '存档') + '</h2>'
          + '<div class="en">' + (enS
            ? ('Stored on this device · ' + used + ' / ' + SLOT_N + ' slots used')
            : ('存在这台设备里 · 已用 ' + used + ' / ' + SLOT_N + ' 个存档位')) + '</div>'
          + body
          + '<div class="dbtns"><button data-dlg="export">' + (enS ? 'Export JSON' : '导出 JSON 文件') + '</button>'
          + '<button data-dlg="close">' + (enS ? 'Close' : '关闭') + '</button></div>',
        (act) => {
          if (act === 'close') { dlgClose(); return; }
          if (act === 'export') {
            downloadJSON(buildSaveJSON(), 'lovehome-laya-day' + state.day + '.json');
            toast(enS ? 'Save JSON exported — you can load it in the original build' : '已导出存档 JSON，可以拿到线上原版载入对照');
            return;
          }
          if (act === 'cancel') { reopenSave(); return; }
          const k = act.split(':')[0], i = parseInt(act.split(':')[1], 10);
          if (k === 'save') { saveToSlot(i, false); return; }
          if (k === 'over') { pendingOverwrite = 0; saveToSlot(i, true); return; }
          if (k === 'load') { dlgClose(); loadSlot('slot' + i); return; }
          if (k === 'del') { deleteSlot(i).then(reopenSave); return; }
        }
      );
    }
    function reopenSave() {
      dlgClose();
      const keep = pendingOverwrite > 0;
      setTimeout(() => { try { openSaveDialog(keep); } catch (e) { } }, 30);
    }
    async function saveToSlot(i, force) {
      const m = slotMetaAll();
      if (m['slot' + i] && !force) { pendingOverwrite = i; reopenSave(); return; }
      try {
        await writeSlot('slot' + i, buildSaveJSON());
        const enS = langNow() === 'en';
        toast(enS ? ('Saved to slot ' + i + ' · day ' + state.day) : ('已存到存档位 ' + i + ' · 第 ' + state.day + ' 天'));
        try { pushLog(enS ? ('Saved to slot ' + i) : ('存了一次档（存档位 ' + i + '）')); } catch (e) { }
        reopenSave();
      } catch (e) {
        try { downloadJSON(buildSaveJSON(), 'lovehome-laya-day' + state.day + '.json'); toast(langNow() === 'en' ? 'Slots are not writable — exported a JSON file instead' : '本机存档位写不进去，已导出 JSON 文件'); }
        catch (e2) { alert((langNow() === 'en' ? 'Save failed: ' : '保存失败：') + ((e && e.message) || e)); }
      }
    }
    let autoSaveTimer = 0;
    function autoSaveSoon() {
      clearTimeout(autoSaveTimer);
      autoSaveTimer = setTimeout(() => {
        try { writeSlot('auto', buildSaveJSON()); } catch (e) { }
      }, 3500);
    }
    window.__SAVE_SLOT = { save: (i) => writeSlot('slot' + (i || 1), buildSaveJSON()), load: loadSlot, meta: slotMetaAll, autosave: autoSaveSoon, del: deleteSlot };

    /* ================= 小镇记录：底栏「记录」看最近发生的事 ================= */
    let EVENT_LOG = null;
    function pushLog(txt) {
      if (!txt) return;
      if (!EVENT_LOG) EVENT_LOG = [];
      EVENT_LOG.push({ d: state.day, h: state.hour, s: txt });
      if (EVENT_LOG.length > 200) EVENT_LOG.shift();
    }
    function openLogDialog() {
      const rows = (EVENT_LOG || []).slice().reverse().slice(0, 120);
      const body = rows.length
        ? rows.map(e => '<div style="display:flex;gap:10px;padding:4px 0;border-bottom:1px dotted #d8c7a0">'
          + '<span style="flex:none;width:74px;color:#7a5a28;white-space:nowrap">第' + e.d + '天</span>'
          + '<span style="flex:none;width:46px;color:#7a5a28">' + String(Math.floor(e.h) % 24).padStart(2, '0') + ':00</span>'
          + '<span style="flex:1">' + esc(e.s) + '</span></div>').join('')
        : '<div class="hintbox">还没有记录。推进时间、建造、升级、收到订单、夜袭都会记在这里。</div>';
      dlgOpen(
        '<h2 style="font-size:26px;letter-spacing:4px">小镇记录</h2>'
          + '<div class="en">最近 ' + rows.length + ' 条 · 最新的在上面</div>'
          + '<div style="max-height:52vh;overflow:auto;margin:8px 0 4px">' + body + '</div>'
          + '<div class="dbtns"><button data-dlg="close">关闭</button></div>',
        (act) => { if (act === 'close') dlgClose(); }
      );
    }
    const btnLogEl = document.getElementById('btnLog');
    if (btnLogEl) btnLogEl.onclick = () => openLogDialog();

    /* 读之前先校验一遍字段，错了就别 reload */
    function adoptSavePreview(json) {
      const s = json && (json.state || json);
      if (!s || !Array.isArray(s.map)) throw new Error('缺少 state.map');
      if (!Array.isArray(s.buildings)) throw new Error('缺少 state.buildings');
    }

    /* ================= 存档中心：读取 / 管理 / 导出原始数据记录 ================= */
    (function scCss() {
      if (document.getElementById('scCss')) return;
      const st = document.createElement('style');
      st.id = 'scCss';
      st.textContent = [
        '#scOverlay{position:fixed;inset:0;background:rgba(12,10,6,.55);display:none;align-items:center;justify-content:center;z-index:130}',
        '#scOverlay.on{display:flex}',
        '#scBox{position:relative;width:min(1080px,94vw);height:min(720px,90vh);display:flex;flex-direction:column;background:#f4e9cf;border:3px solid #6b4a22;border-radius:10px;box-shadow:0 18px 44px rgba(0,0,0,.45);color:#4a3418;font-size:13px;overflow:hidden}',
        '#scHead{display:flex;align-items:center;gap:10px;padding:9px 14px;background:linear-gradient(#8a5a2b,#6b4a22);color:#ffeec2}',
        '#scHead b{font-size:16px;letter-spacing:1px}',
        '#scHead span{flex:1;opacity:.9}',
        '#scBar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:8px 14px;border-bottom:2px dashed #c9b183;background:#f8f0da}',
        '#scMsg{color:#7a5a28}',
        '#scMsg.dirty{color:#b8531a;font-weight:700}',
        '#scTabs{display:flex;gap:6px;padding:8px 14px 0}',
        '#scBody{flex:1;overflow:auto;padding:8px 14px 18px}',
        '.sc-btn{border:2px solid #6b4a22;background:linear-gradient(#fff8e6,#ecdab4);border-radius:6px;padding:3px 10px;cursor:pointer;color:#4a3418;font-size:12px;font-family:inherit}',
        '.sc-btn:hover{background:linear-gradient(#fffdf2,#f6e7c4)}',
        '.sc-btn.on{background:linear-gradient(#ffd97a,#f0b93c);border-color:#a8761f}',
        '.sc-btn.danger{border-color:#a33;color:#a22;background:linear-gradient(#fff2f0,#f7d9d4)}',
        '.sc-row{display:flex;align-items:center;gap:8px;padding:5px 6px;border-bottom:1px dotted #d8c7a0}',
        '.sc-row:nth-child(odd){background:rgba(255,255,255,.4)}',
        '.sc-row .t{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
        '.sc-row input,.sc-row select,.sc-card input,.sc-card select{border:1px solid #c0a878;border-radius:4px;padding:2px 4px;background:#fffdf4;color:#4a3418;font-size:12px;font-family:inherit}',
        '.sc-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}',
        '.sc-cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:10px;margin:6px 0 12px}',
        '.sc-card{border:2px solid #c9b183;border-radius:8px;background:#fffdf4;padding:8px 10px;margin-bottom:8px}',
        '.sc-card b{display:block;font-size:13px;margin-bottom:4px;color:#5b3f1c}',
        '.sc-card .sub,.sc-row .sub{color:#7a5a28;font-size:12px;line-height:1.6}',
        '.sc-h{font-weight:700;margin:12px 0 6px;color:#6b4a22;border-bottom:1px solid #d8c7a0;padding-bottom:3px}',
        '.sc-pager{display:flex;gap:8px;align-items:center;justify-content:center;padding:10px 0;color:#7a5a28}',
        '#scDrop{position:absolute;inset:0;display:none;align-items:center;justify-content:center;background:rgba(255,240,200,.92);border:4px dashed #a8761f;border-radius:10px;font-size:18px;color:#6b4a22;z-index:6}',
        '#scDrop.on{display:flex}'
      ].join('');
      document.head.appendChild(st);
    })();

    const SC = (() => {
      let draft = null, dirty = false, tab = 'overview', q = '', pb = 0, pv = 0;
      const PAGE = 12;
      const TABS = [['overview', '概览'], ['build', '建筑'], ['farm', '农田'], ['estate', '小区·门牌'], ['vill', '村民']];
      const S = () => (draft.state || draft);
      const clone = (o) => JSON.parse(JSON.stringify(o));
      const esc = (v) => String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
      const named = (b) => {
        const d = (window.FullArt && FullArt.BUILD[b.type]) || null;
        return b.customName || (d && d.name) || b.type;
      };

      /* 把导入的 JSON 规整成可用的存档结构 */
      function wrap(json) {
        if (!json || typeof json !== 'object') throw new Error('不是 JSON 对象');
        const s = json.state || json;
        if (!Array.isArray(s.map) || !s.map.length) throw new Error('缺少 state.map');
        if (!Array.isArray(s.buildings)) s.buildings = [];
        if (!Array.isArray(s.villagers)) s.villagers = [];
        if (!Array.isArray(s.districts)) s.districts = Array.isArray(s.estates) ? s.estates : (s.districts = []);
        if (!json.state) return { format: 'lovehome-save', appVersion: 'save-center', exportedAt: new Date().toISOString(), state: s };
        return json;
      }

      /* 建筑增删改后重算地图占用与 tile→建筑索引 */
      function remap() {
        const st = S();
        const bs = st.buildings || [];
        st.map = (st.map || []).map(row => (row || []).map(tl => {
          const t = tl ? Object.assign({}, tl) : { t: 'grass', b: null };
          if (t.b != null) { t.b = null; if (t.t === 'built') t.t = 'grass'; }
          return t;
        }));
        bs.forEach((b, i) => {
          /* 照原版 addBuilding：路灯/指示牌/红绿灯这类路边设施不占格，路和灯共存 */
          if (b.edge || isEdgeType(b.type)) return;
          const w = Math.max(1, b.w | 0), h = Math.max(1, b.h | 0);
          for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) {
            const row = st.map[(b.y | 0) + dy];
            const tile = row && row[(b.x | 0) + dx];
            if (tile) { tile.t = b.type === 'road' ? 'road' : 'built'; tile.b = i; }
          }
        });
      }

      function build() {
        if (document.getElementById('scOverlay')) return;
        const ov = document.createElement('div');
        ov.id = 'scOverlay';
        ov.innerHTML = '<div id="scBox">'
          + '<div id="scDrop">松手，把存档 JSON 放进来</div>'
          + '<div id="scHead"><b>存档中心</b><span id="scSum"></span><button class="sc-btn" id="scClose">关闭</button></div>'
          + '<div id="scBar"><button class="sc-btn" id="scImport">导入存档 JSON</button>'
          + '<button class="sc-btn" id="scExport">导出这份存档</button>'
          + '<button class="sc-btn" id="scApply">应用并重载</button>'
          + '<button class="sc-btn" id="scReload">从当前进度重读</button>'
          + '<span id="scMsg"></span></div>'
          + '<div id="scTabs"></div><div id="scBody"></div></div>';
        document.body.appendChild(ov);
        const drop = document.getElementById('scDrop');
        ov.addEventListener('click', (e) => { if (e.target === ov) close(); });
        document.getElementById('scClose').onclick = close;
        document.getElementById('scImport').onclick = importFile;
        document.getElementById('scExport').onclick = () => {
          const st = S();
          downloadJSON(draft, 'lovehome-data-day' + (st.day | 0) + '-' + new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-') + '.json');
          toast('已导出存档 JSON（与线上原版同结构）');
        };
        document.getElementById('scApply').onclick = apply;
        document.getElementById('scReload').onclick = () => { loadLive(); toast('已从当前进度重读'); };
        const body = document.getElementById('scBody');
        body.addEventListener('click', onClick);
        body.addEventListener('change', onChange);
        body.addEventListener('input', (e) => {
          const el = e.target;
          if (el && el.id === 'scQ') {
            q = el.value;
            paint();
            const n2 = document.getElementById('scQ');
            if (n2) { n2.focus(); n2.setSelectionRange(q.length, q.length); }
          }
        });
        ['dragenter', 'dragover'].forEach(t => ov.addEventListener(t, (e) => { e.preventDefault(); drop.classList.add('on'); }));
        ov.addEventListener('dragleave', (e) => { if (e.target === ov) drop.classList.remove('on'); });
        ov.addEventListener('drop', (e) => {
          e.preventDefault(); drop.classList.remove('on');
          const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
          if (f) readFile(f);
        });
      }

      function open() {
        build();
        if (!draft) loadLive();
        document.getElementById('scOverlay').classList.add('on');
        paint();
      }
      function close() { const ov = document.getElementById('scOverlay'); if (ov) ov.classList.remove('on'); }
      function loadLive() { draft = clone(buildSaveJSON()); dirty = false; pb = 0; pv = 0; q = ''; paint(); }
      function mark() { dirty = true; paintBar(); }

      function readFile(f) {
        const fr = new FileReader();
        fr.onload = () => {
          try {
            draft = wrap(JSON.parse(String(fr.result)));
            dirty = true; tab = 'overview'; pb = 0; pv = 0; q = '';
            paint();
            toast('已导入 ' + f.name + '（还没写进游戏，点「应用并重载」生效）');
          } catch (e) { alert('导入失败：' + e.message); }
        };
        fr.readAsText(f);
      }
      function importFile() {
        const inp = document.createElement('input');
        inp.type = 'file'; inp.accept = '.json,application/json';
        inp.onchange = () => { const f = inp.files && inp.files[0]; if (f) readFile(f); };
        inp.click();
      }
      function apply() {
        if (!draft) return;
        remap();
        const payload = clone(draft);
        IDB.set('pending', payload).then(() => IDB.set('active', clone(payload))).then(() => location.reload());
      }

      function paintBar() {
        const m = document.getElementById('scMsg');
        if (!m) return;
        m.className = dirty ? 'dirty' : '';
        m.textContent = dirty ? '有未应用的修改（改完点「应用并重载」）' : '数据来自当前进度，未改动';
      }

      function pager(len, page, key) {
        const max = Math.max(0, Math.ceil(len / PAGE) - 1);
        return '<div class="sc-pager"><button class="sc-btn" data-act="page" data-k="' + key + '" data-v="-1"' + (page <= 0 ? ' disabled' : '') + '>上一页</button>'
          + '<span>' + (page + 1) + ' / ' + (max + 1) + '</span>'
          + '<button class="sc-btn" data-act="page" data-k="' + key + '" data-v="1"' + (page >= max ? ' disabled' : '') + '>下一页</button></div>';
      }

      function ovHTML() {
        const st = S();
        const NUMF = [
          ['day', '天数'], ['hour', '小时'], ['season', '季节'], ['weather', '天气'],
          ['coins', '金币'], ['wood', '木'], ['stone', '石'], ['coal', '煤'], ['food', '粮'],
          ['happiness', '幸福'], ['prosperity', '繁荣'],
          ['estateCards', '小区改造卡'], ['doorCards', '门牌号卡'], ['renameCards', '建筑改名卡'], ['townExpand', '扩地次数']
        ];
        let h = '<div class="sc-h">时间与资源</div><div class="sc-grid">';
        for (const [k, n] of NUMF) h += '<label class="sc-card"><b>' + n + '</b><input data-num="' + k + '" value="' + (st[k] == null ? 0 : st[k]) + '" style="width:100%"></label>';
        h += '</div>';
        const fa = st.farmAdmin || {};
        h += '<div class="sc-h">农业管理局排班</div><div class="sc-grid">'
          + '<label class="sc-card"><b>排班方式</b><select data-fa="auto" style="width:100%"><option value="1"' + (fa.auto ? ' selected' : '') + '>自动</option><option value="0"' + (!fa.auto ? ' selected' : '') + '>手动</option></select></label>'
          + '<label class="sc-card"><b>轮班人数</b><input data-fa="crew" value="' + (fa.crew | 0) + '" style="width:100%"></label>'
          + '<label class="sc-card"><b>夜间值守</b><input data-fa="night" value="' + (fa.night | 0) + '" style="width:100%"></label>'
          + '<label class="sc-card"><b>每轮下地</b><input data-fa="perShift" value="' + (fa.perShift | 0) + '" style="width:100%"></label></div>';
        h += '<div class="sc-h">批量整理</div><div class="sc-cards">'
          + '<div class="sc-card"><b>农田</b><span class="sub">共 ' + st.buildings.filter(b => b.type === 'farm').length + ' 块</span><br><button class="sc-btn" data-act="ripe">全部催熟</button></div>'
          + '<div class="sc-card"><b>门牌</b><span class="sub">已挂门牌 ' + st.buildings.filter(b => b.doorNo).length + ' 座</span><br><button class="sc-btn danger" data-act="cleardoor">清空全部门牌</button></div>'
          + '<div class="sc-card"><b>地图占用</b><span class="sub">' + ((st.map[0] || []).length) + ' × ' + st.map.length + ' 格</span><br><button class="sc-btn" data-act="remap">重算地图占用</button></div>'
          + '</div>';
        h += '<div class="sc-row" style="border:0"><span class="sub">人口按村民表统计（' + st.villagers.length + ' 位）、床位按住宅等级推算，读档时自动重算，所以这里不给输入框。</span></div>';
        h += '<div class="sc-h">文件信息</div><div class="sc-card"><span class="sub">format：' + esc(draft.format || '-') + '<br>appVersion：' + esc(draft.appVersion || '-') + '<br>exportedAt：' + esc(draft.exportedAt || '-') + '<br>保存自：' + (draft.state ? '带外层包装的存档' : '裸 state 对象') + '</span></div>';
        return h;
      }

      function bHTML() {
        const st = S();
        let list = st.buildings.map((b, i) => ({ b, i }));
        if (q) {
          const s = q.toLowerCase();
          list = list.filter(o => String(o.b.type).toLowerCase().indexOf(s) >= 0 || named(o.b).indexOf(q) >= 0 || String(o.b.doorNo || '').indexOf(q) >= 0);
        }
        const maxP = Math.max(0, Math.ceil(list.length / PAGE) - 1);
        if (pb > maxP) pb = maxP;
        const page = list.slice(pb * PAGE, pb * PAGE + PAGE);
        let h = '<div class="sc-row"><input id="scQ" placeholder="搜建筑名 / 类型 / 门牌号" value="' + esc(q) + '" style="flex:1"><span class="sub">共 ' + list.length + ' 条</span></div>';
        for (const o of page) {
          const b = o.b;
          h += '<div class="sc-row"><span class="t">#' + o.i + ' · ' + esc(named(b)) + ' <span class="sub">(' + esc(b.type) + ') · ' + (b.x | 0) + ',' + (b.y | 0) + ' · ' + (b.w | 0) + '×' + (b.h | 0)
            + (b.doorNo ? ' · ' + esc(b.doorNo) + ' 号' : '') + (b.district != null ? ' · 小区 ' + esc(b.district) : '')
            + (b.prodLevel ? ' · Lv.' + b.prodLevel : '') + (b.houseLevel ? ' · 住宅 Lv.' + b.houseLevel : '') + '</span></span>'
            + '<button class="sc-btn" data-act="edit-b" data-i="' + o.i + '">编辑</button>'
            + '<button class="sc-btn danger" data-act="del-b" data-i="' + o.i + '">删除</button></div>';
        }
        h += pager(list.length, pb, 'b');
        return h;
      }

      function fHTML() {
        const st = S();
        const farms = st.buildings.map((b, i) => ({ b, i })).filter(o => o.b.type === 'farm');
        if (!farms.length) return '<div class="sc-card">这份存档里没有农田。</div>';
        const ids = Object.keys(FullArt.CROPS);
        let h = '<div class="sc-row"><span class="t">共 ' + farms.length + ' 块农田</span><button class="sc-btn" data-act="ripe">全部催熟</button><button class="sc-btn danger" data-act="cleardoor">清空门牌</button></div>';
        farms.slice(0, 80).forEach((o) => {
          const b = o.b, i = o.i;
          h += '<div class="sc-row"><span class="t">#' + i + ' · ' + (b.x | 0) + ',' + (b.y | 0) + (b.doorNo ? ' · ' + esc(b.doorNo) + ' 号' : '') + '</span>'
            + '<select data-bfield="' + i + ':crop">' + ids.map(id => '<option value="' + id + '"' + (b.crop === id ? ' selected' : '') + '>' + esc(FullArt.CROPS[id].name || id) + '</option>').join('') + '</select>'
            + '<span class="sub">生长</span><input data-bnum="' + i + ':growth" value="' + (+b.growth || 0).toFixed(2) + '" style="width:56px">'
            + '<span class="sub">成熟</span><select data-bbool="' + i + ':harvestReady"><option value="1"' + (b.harvestReady ? ' selected' : '') + '>是</option><option value="0"' + (!b.harvestReady ? ' selected' : '') + '>否</option></select>'
            + '<span class="sub">产量</span><input data-bnum="' + i + ':harvestYield" value="' + (b.harvestYield || 0) + '" style="width:56px">'
            + '<span class="sub">产能</span><input data-bnum="' + i + ':prodLevel" value="' + (b.prodLevel || 1) + '" style="width:46px">'
            + '</div>';
        });
        if (farms.length > 80) h += '<div class="sc-card">只列前 80 块，剩下的去建造页看。</div>';
        return h;
      }

      function eHTML() {
        const st = S();
        let h = '';
        if (!st.districts.length) h += '<div class="sc-card">这份存档还没有小区。</div>';
        st.districts.forEach((d, di) => {
          const mem = st.buildings.filter(b => b.district != null && +b.district === +d.id);
          const nos = mem.map(b => b.doorNo).filter(Boolean)
            .sort((a, b) => String(a).localeCompare(String(b), 'zh', { numeric: true }));
          h += '<div class="sc-card"><b>' + esc(d.name || '小区') + ' <span class="sub">#' + esc(d.id) + '</span></b>'
            + '<span class="sub">' + (d.x | 0) + ',' + (d.y | 0) + ' · ' + (d.w | 0) + '×' + (d.h | 0) + ' · ' + mem.length + ' 座'
            + (nos.length ? ' · 门牌 ' + esc(nos[0]) + '–' + esc(nos[nos.length - 1]) + ' 号' : ' · 未编号') + '</span>'
            + '<div style="display:flex;gap:6px;margin-top:6px"><input data-df="' + di + ':name" value="' + esc(d.name) + '" style="flex:1">'
            + '<button class="sc-btn danger" data-act="del-d" data-i="' + di + '">解散</button></div></div>';
        });
        const withD = st.buildings.map((b, i) => ({ b, i })).filter(o => o.b.district != null);
        h += '<div class="sc-h">门牌号 · 带门牌建筑 ' + withD.length + ' 座</div>';
        h += '<div class="sc-row"><span class="t">按小区排列，改完直接生效</span><button class="sc-btn danger" data-act="cleardoor">清空全部门牌</button></div>';
        withD.slice(0, 60).forEach((o) => {
          h += '<div class="sc-row"><span class="t">#' + o.i + ' · ' + esc(named(o.b)) + ' <span class="sub">小区 ' + esc(o.b.district) + '</span></span>'
            + '<input data-bfield="' + o.i + ':doorNo" value="' + esc(o.b.doorNo) + '" style="width:84px" placeholder="门牌"></div>';
        });
        if (withD.length > 60) h += '<div class="sc-card">只列前 60 座，剩下的去建造页看。</div>';
        return h;
      }

      function vHTML() {
        const st = S();
        const vs = st.villagers || [];
        if (!vs.length) return '<div class="sc-card">这份存档没有村民明细（Laya 侧新开镇不导出 villagers，导入原版存档才有）。</div>';
        const maxP = Math.max(0, Math.ceil(vs.length / PAGE) - 1);
        if (pv > maxP) pv = maxP;
        let h = '<div class="sc-row"><span class="t">共 ' + vs.length + ' 位村民</span><span class="sub">名字 / 工种 / 住处 / 删除</span></div>';
        vs.slice(pv * PAGE, pv * PAGE + PAGE).forEach((v, k) => {
          const i = pv * PAGE + k;
          h += '<div class="sc-row"><span class="t">#' + i + ' · ' + esc(v.name) + '</span>'
            + '<input data-vf="' + i + ':name" value="' + esc(v.name) + '" style="width:110px">'
            + '<input data-vf="' + i + ':jobType" value="' + esc(v.jobType) + '" style="width:80px" placeholder="工种">'
            + '<span class="sub">住处</span><input data-vnum="' + i + ':sleepHome" value="' + (v.sleepHome == null ? '' : v.sleepHome) + '" style="width:60px">'
            + '<button class="sc-btn danger" data-act="del-v" data-i="' + i + '">删除</button></div>';
        });
        h += pager(vs.length, pv, 'v');
        return h;
      }

      function paint() {
        if (!draft) return;
        const st = S();
        document.getElementById('scSum').textContent = '第 ' + (st.day | 0) + ' 天 · ' + st.buildings.length + ' 座建筑 · ' + st.districts.length + ' 个小区 · ' + st.villagers.length + ' 位村民';
        document.getElementById('scTabs').innerHTML = TABS.map(t => '<button class="sc-btn' + (tab === t[0] ? ' on' : '') + '" data-act="tab" data-k="' + t[0] + '">' + t[1] + '</button>').join('');
        const body = document.getElementById('scBody');
        const keep = body.scrollTop;
        body.innerHTML = tab === 'overview' ? ovHTML() : tab === 'build' ? bHTML() : tab === 'farm' ? fHTML() : tab === 'estate' ? eHTML() : vHTML();
        body.scrollTop = keep;
        paintBar();
      }

      function editBuilding(i) {
        const st = S(), b = st.buildings[i];
        if (!b) return;
        const card = (k, n) => '<label class="sc-card"><b>' + n + '</b><input data-f="' + k + '" value="' + esc(b[k]) + '" style="width:100%"></label>';
        const h = '<h3 style="margin:0 0 8px">编辑建筑 #' + i + ' · ' + esc(named(b)) + '</h3><div class="sc-grid">'
          + card('customName', '自定义名') + card('x', 'x') + card('y', 'y') + card('w', '宽') + card('h', '高')
          + card('houseLevel', '住宅等级') + card('prodLevel', '产能等级') + card('doorNo', '门牌号') + card('district', '小区 ID')
          + '</div><div style="display:flex;gap:8px;margin-top:12px"><button class="sc-btn" data-dlg="ok">保存</button><button class="sc-btn" data-dlg="close">取消</button></div>';
        dlgOpen(h, (a, box) => {
          if (a !== 'ok') return;
          box.querySelectorAll('[data-f]').forEach((el) => {
            const k = el.getAttribute('data-f');
            let v = String(el.value).trim();
            if (k === 'x' || k === 'y' || k === 'w' || k === 'h' || k === 'houseLevel' || k === 'prodLevel') v = Math.max(0, parseInt(v, 10) || 0);
            else if (k === 'district') v = v === '' ? null : (parseInt(v, 10) || null);
            b[k] = v;
          });
          if (b.w < 1) b.w = 1;
          if (b.h < 1) b.h = 1;
          if (b.district == null) { b.doorNo = ''; }
          remap(); mark(); dlgClose(); paint();
        });
      }

      function onClick(e) {
        const el = e.target.closest ? e.target.closest('[data-act]') : null;
        if (!el) return;
        const act = el.getAttribute('data-act');
        const i = parseInt(el.getAttribute('data-i'), 10);
        const st = S();
        if (act === 'tab') { tab = el.getAttribute('data-k'); pb = 0; pv = 0; paint(); return; }
        if (act === 'page') {
          const k = el.getAttribute('data-k'), d = parseInt(el.getAttribute('data-v'), 10) || 0;
          if (k === 'b') pb = Math.max(0, pb + d); else pv = Math.max(0, pv + d);
          paint(); return;
        }
        if (act === 'edit-b') { editBuilding(i); return; }
        if (act === 'del-b') {
          const b = st.buildings[i];
          if (!b) return;
          st.buildings.splice(i, 1); remap(); mark(); paint();
          toast('已删除 ' + named(b) + '（地图占用已重算）');
          return;
        }
        if (act === 'del-d') {
          const d = st.districts[i];
          if (!d) return;
          st.buildings.forEach((b) => { if (+b.district === +d.id) { b.district = null; b.doorNo = ''; } });
          st.districts.splice(i, 1); mark(); paint();
          toast('已解散 ' + (d.name || '小区'));
          return;
        }
        if (act === 'del-v') { st.villagers.splice(i, 1); mark(); paint(); return; }
        if (act === 'ripe') {
          let n = 0;
          st.buildings.forEach((b) => {
            if (b.type === 'farm') { b.harvestReady = true; b.harvestYield = b.harvestYield || (FullArt.CROPS[b.crop] ? FullArt.CROPS[b.crop].yield : 10); n++; }
          });
          mark(); paint(); toast('已催熟 ' + n + ' 块农田');
          return;
        }
        if (act === 'cleardoor') {
          let n = 0;
          st.buildings.forEach((b) => { if (b.doorNo) { b.doorNo = ''; n++; } });
          mark(); paint(); toast('已清空 ' + n + ' 个门牌号');
          return;
        }
        if (act === 'remap') { remap(); mark(); paint(); toast('地图占用已按建筑重算'); return; }
      }

      function onChange(e) {
        const el = e.target;
        if (!el || !el.getAttribute) return;
        const st = S();
        const num = (v) => { const n = Number(v); return isFinite(n) ? n : 0; };
        const dNum = el.getAttribute('data-num');
        if (dNum) { st[dNum] = num(el.value); mark(); paint(); return; }
        const dFa = el.getAttribute('data-fa');
        if (dFa) {
          if (!st.farmAdmin) st.farmAdmin = { auto: true, crew: 0, night: 0, perShift: 0 };
          st.farmAdmin[dFa] = dFa === 'auto' ? el.value === '1' : Math.max(0, num(el.value) | 0);
          mark(); paint(); return;
        }
        const dBnum = el.getAttribute('data-bnum');
        if (dBnum) { const p = dBnum.split(':'), b = st.buildings[+p[0]]; if (b) { b[p[1]] = num(el.value); mark(); } return; }
        const dBfield = el.getAttribute('data-bfield');
        if (dBfield) { const p = dBfield.split(':'), b = st.buildings[+p[0]]; if (b) { b[p[1]] = String(el.value).trim().slice(0, 20); mark(); } return; }
        const dBbool = el.getAttribute('data-bbool');
        if (dBbool) { const p = dBbool.split(':'), b = st.buildings[+p[0]]; if (b) { b[p[1]] = el.value === '1'; mark(); } return; }
        const dDf = el.getAttribute('data-df');
        if (dDf) { const p = dDf.split(':'), d = st.districts[+p[0]]; if (d) { d[p[1]] = String(el.value).trim().slice(0, 8); mark(); paint(); } return; }
        const dVf = el.getAttribute('data-vf');
        if (dVf) { const p = dVf.split(':'), v = st.villagers[+p[0]]; if (v) { v[p[1]] = String(el.value).trim(); mark(); } return; }
        const dVnum = el.getAttribute('data-vnum');
        if (dVnum) { const p = dVnum.split(':'), v = st.villagers[+p[0]]; if (v) { v[p[1]] = el.value === '' ? null : num(el.value); mark(); } return; }
      }

      return {
        open, close, loadLive, apply,
        info: () => {
          const st = S();
          return { day: st.day, buildings: st.buildings.length, districts: st.districts.length, villagers: st.villagers.length, dirty, tab, doors: st.buildings.filter(b => b.doorNo).length };
        },
        tab: (t) => { tab = t; paint(); },
        importJSON: (obj) => { draft = wrap(obj); dirty = true; tab = 'overview'; paint(); },
        del: (i) => { const st = S(); st.buildings.splice(i, 1); remap(); mark(); paint(); },
        draft: () => draft
      };
    })();
    window.__SAVE = SC;

    /* 存档中心不占底栏：它是调试用的数据面板，入口放在「读取」弹窗里的「存档数据（高级）」 */
    /* 顶部提示当前是存档模式 */
    if (SAVE) {
      const dt = document.getElementById('dayChip');
      const enS = (window.LH_I18N && window.LH_I18N.getLang() === 'en');
      if (dt) dt.textContent = enS ? ('Day ' + state.day + ' (saved)') : ('第 ' + state.day + ' 天（存档）');
      toast(enS ? ('Loaded save: day ' + state.day + ' · ' + (SAVE.buildings || []).length + ' buildings')
        : ('已载入存档：第 ' + state.day + ' 天 · ' + (SAVE.buildings || []).length + ' 座建筑'));
    }

    /* ================= NPC 表演层：有目的的消费 / 旅游 / 闲聊 / 货郎 =================
       原则：本层只画画面，绝不改 state 的金币 / 粮 / 木 / 石 / 人口 / 繁荣 / 幸福。
       资源结算在 advance()/endDay() 里按 4 小时推进算法严格计算，这里只把结算结果「演」出来。 */
    const PERF_ON = new URLSearchParams(location.search).get('perf') !== '0';
    const perfLayer = new Laya.Sprite();
    perfLayer.zOrder = 8100;   /* 建筑之上、名牌之下 */
    world.addChild(perfLayer);
    const bubbleLayer = new Laya.Sprite();
    bubbleLayer.zOrder = 9000;  /* 气泡最上层 */
    world.addChild(bubbleLayer);

    /* 气泡贴图缓存：同一句话只烘一次 */
    const bubbleTex = new Map();
    async function bubbleFor(text) {
      if (bubbleTex.has(text)) return bubbleTex.get(text);
      const b = await bakeBubble(text);
      bubbleTex.set(text, b);
      return b;
    }
    /* 演出中的气泡：{ el, wx, wy, life } —— 照原版走 DOM 层：.talkbub.tiny 米底框 + 深棕 13px 粗字，任何缩放下都清晰 */
    const liveBubbles = [];
    const MAX_BUBBLES = 1;   /* 同屏只留一个气泡：不会同时冒出好几组对话 */
    let lastBubbleAt = 0;    /* 两条气泡之间至少空这么久，街面不刷屏 */
    const talkLayerDom = (() => {
      if (typeof document === 'undefined') return null;
      let el = document.getElementById('talkLayerFixed');
      if (!el) {
        el = document.createElement('div');
        el.id = 'talkLayerFixed';
        /* z-index 必须落在「画布之上、弹窗之下」：原来是 9997，气泡会飘到存档页/卦象弹窗/
           设置面板这些弹出框上面。这里取 90（画布与地图层都在 80 以下，各种弹窗从 120 起） */
        el.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:90;overflow:hidden;';
        document.body.appendChild(el);
      }
      return el;
    })();
    let talkRect = null, talkRectT = 0;
    /* 气泡层跟着画布走（照原版 #talkLayer 盖在 mapwrap 上、overflow:hidden，气泡不会溢出到右侧面板） */
    function syncTalkLayer() {
      if (!talkLayerDom) return;
      const now = (typeof performance !== 'undefined' ? performance.now() : Date.now());
      if (talkRect && now - talkRectT < 180) return;
      talkRectT = now;
      const r = canvas.getBoundingClientRect();
      talkRect = { left: r.left, top: r.top };
      talkLayerDom.style.left = Math.round(r.left) + 'px';
      talkLayerDom.style.top = Math.round(r.top) + 'px';
      talkLayerDom.style.width = Math.round(r.width) + 'px';
      talkLayerDom.style.height = Math.round(r.height) + 'px';
    }
    function placeBubble(b) {
      if (!b || !b.el) return;
      syncTalkLayer();
      const p = worldToScreen(b.wx, b.wy);
      b.el.style.left = Math.round(p.x - (talkRect ? talkRect.left : 0)) + 'px';
      b.el.style.top = Math.round(p.y - (talkRect ? talkRect.top : 0) - 14) + 'px';
      /* 快消失时淡出（原版同款收尾） */
      b.el.style.opacity = b.life < 0.35 ? String(Math.max(0, b.life / 0.35)) : '1';
    }
    /* 台词本地化：整句查语言包 talk.<中文原文>；「名字：台词」形式的只翻台词那半句 */
    function TALK(text) {
      if (!text) return text;
      const L = window.LH_LOCALE;
      if (!L || L.getLang() === 'zh') return text;
      const s = String(text);
      const whole = L.lex(s);
      if (whole) return whole;
      const k = s.indexOf('：');
      if (k > 0) {
        const head = s.slice(0, k), body = s.slice(k + 1);
        const lb = L.lex(body);
        if (lb) return NPCN(head) + ': ' + lb;
      }
      return s;
    }
    window.__TALK = TALK;
    function popBubble(text, px, py, life, force) {
      if (!PERF_ON || !text || !talkLayerDom) return;
      text = TALK(text);
      /* 有人正在对聊时，别的表演（上班、跑腿、游客）不插话，免得一组变好几组 */
      try { if (!force && typeof convos !== 'undefined' && convos && convos.length) return; } catch (e) { }
      if (!force) {
        /* 上一条还在、或者刚说完：先让街面静一静 */
        const nowMs = (typeof performance !== 'undefined' ? performance.now() : Date.now());
        if (liveBubbles.length || nowMs - lastBubbleAt < 3400) return;
      }
      lastBubbleAt = (typeof performance !== 'undefined' ? performance.now() : Date.now());
      const el = document.createElement('div');
      el.className = 'talkbub tiny';
      el.style.transform = 'translate(-50%,-100%)';
      el.textContent = text;
      talkLayerDom.appendChild(el);
      /* 超量时先撤掉最老的一个 */
      if (liveBubbles.length >= MAX_BUBBLES) {
        const old = liveBubbles.shift();
        if (old && old.el) old.el.remove();
      }
      const rec = { el: el, wx: px, wy: py, life: life || 2.8 };
      liveBubbles.push(rec);
      placeBubble(rec);
    }

    /* 游客 / 货郎：独立于 people 的表演精灵，不进结算、不进人口统计 */
    const performers = [];
    const PERF_CAP = 96;   /* 同屏表演人数上限（jsMs 实测 ~1ms，人再多也扛得住；屏幕外的只跑逻辑不画） */
    /* 每个小区院子里至少要有几个人，按小区面积给名额，够大就多给 */
    function districtQuota(d) {
      const area = Math.max(1, (d.w || 1) * (d.h || 1));
      return Math.max(4, Math.min(8, Math.ceil(area / 30)));
    }
    function yardHasRoom(d) {
      /* 小区里得真有能站的空地（纯楼堆满的老小区放开到外圈便道） */
      for (const box of [d, yardBoxPad(d, 2)]) {
        const free = yardFreeFn(box);
        let n = 0;
        for (let y = box.y; y < box.y + box.h && n < 6; y++)
          for (let x = box.x; x < box.x + box.w && n < 6; x++) if (free(x, y)) n++;
        if (n >= 3) return true;
      }
      return false;
    }
    /* 楼与楼挨得太密的老小区：允许人站到小区外一圈的便道上（还是本小区的人） */
    function yardBoxPad(d, pad) {
      pad = pad == null ? 2 : pad;
      return { x: d.x - pad, y: d.y - pad, w: d.w + pad * 2, h: d.h + pad * 2, name: d.name, id: d.id, pad: pad };
    }
    /* （isResidence 定义在文件顶部，读档时就要用） */
    function venueList() {
      const out = [];
      for (const b of buildings) {
        if (!VENUE_TYPES[b.type]) continue;
        const d = doorOf(b);
        if (d) out.push({ b, door: d });
      }
      return out;
    }
    function makePerformer(kind, wantYard, wantHouse, wantSite) {
      if (!PERF_ON || performers.length >= PERF_CAP) return null;
      const s = new Laya.Sprite();
      const lookIdx = ri(0, LOOKS.length - 1);
      s.texture = vTex[lookIdx * FRAMES_PER_LOOK];
      s.width = VW; s.height = VH;
      /* 香客在庙附近的街上出现（不然从地图另一头走过来要走好几分钟，看着像瞎逛） */
      let t0 = null;
      if (kind === 'pilgrim') t0 = roadTileNearTemple(5);
      if (kind === 'fairgoer') t0 = roadTileNearTemple(7);
      let yard = null, port = null, course = null, site = null, house = null;
      if (kind === 'logger' || kind === 'stoneman' || kind === 'miner') {
        /* 伐木 / 采石 / 挖煤：指定的场子优先，否则挑人最少的那一处 */
        const sites = wantSite ? [wantSite] : siteOfKind(kind).slice();
        const busy = new Map();
        for (const q of performers) if (q.site) busy.set(q.site, (busy.get(q.site) || 0) + 1);
        sites.sort((a, b2) => (busy.get(a) || 0) - (busy.get(b2) || 0));
        for (const b2 of sites) {
          const sps = siteWorkSpots(b2);
          if (!sps.length) continue;
          const q = sps[ri(0, sps.length - 1)];
          site = b2;
          /* 直接站到干活位上开工：一线排开的场子（采石场在 y=0 那排）从别处绕过来容易被楼挡住、看着像没人 */
          t0 = { x: q.x, y: q.y };
          break;
        }
      }
      if (kind === 'homer') {
        /* 居民楼 / 别墅 / 城堡：从自家楼门口出来（楼前没有路就从楼门口那块空地出来） */
        const hb = wantHouse || pickHomerHouse();
        if (hb) {
          const dd = entrySpot(hb);
          if (dd) { house = hb; t0 = dd; }
        }
      }
      if (kind === 'fisher') {
        /* 渔港岸边：挨个渔港试，挑一个临水的岸格站定 */
        const ports = buildings.filter(b => b.type === 'fishingPort').slice();
        for (let i = ports.length - 1; i > 0; i--) { const j = ri(0, i); const t = ports[i]; ports[i] = ports[j]; ports[j] = t; }
        for (const pb of ports) {
          const sp = shoreSpots(pb);
          if (sp.length) { const q = sp[ri(0, sp.length - 1)]; t0 = { x: q.x, y: q.y }; port = pb; break; }
        }
      }
      if (kind === 'golfer' || kind === 'greenkeeper') {
        const cs = buildings.filter(b => b.type === 'golf').slice();
        for (let i = cs.length - 1; i > 0; i--) { const j = ri(0, i); const t = cs[i]; cs[i] = cs[j]; cs[j] = t; }
        for (const cb of cs) {
          const sp = courseSpots(cb);
          if (sp.length) { const q = sp[ri(0, sp.length - 1)]; t0 = { x: q.x, y: q.y }; course = cb; break; }
        }
      }
      if (kind === 'neighbor') {
        /* 小区居民：直接在自己小区院子里冒出来（楼与楼之间的空地）；
           指定了小区就只在该小区里找站处，没指定就挨个小区试 */
        const ds = wantYard ? [wantYard] : (state.districts || []).filter(d => d.w && d.h);
        const order = ds.slice();
        for (let i = order.length - 1; i > 0; i--) { const j = ri(0, i); const tmp = order[i]; order[i] = order[j]; order[j] = tmp; }
        for (const d of order) {
          /* 先在小区别墅里的空地找，找不到就放开到小区外一圈便道 */
          for (const box of [d, yardBoxPad(d, 2)]) {
            const free = yardFreeFn(box);
            for (let i = 0; i < 80 && !t0; i++) {
              const x = box.x + ri(0, box.w - 1), y = box.y + ri(0, box.h - 1);
              if (free(x, y)) t0 = { x, y };
            }
            if (t0) { yard = d; break; }
          }
          if (t0) break;
        }
      }
      if (!t0) t0 = pickRoadTileSparse();
      const px = t0.x * T + T / 2, py = t0.y * T + T / 2;
      s.pos(px - V_OX, py - V_OY);
      s.zOrder = py + 12;
      perfLayer.addChild(s);
      const p = {
        s, kind, lookIdx, tx: t0.x, ty: t0.y, px, py, anim: rnd() * 3,
        spd: 20 + rnd() * 18, goal: null, path: null, hold: 0, mode: 'seek', visits: 0, callIdx: 0,
        /* 游客钱包：只影响「演出来花多少」，真正的钱在推进结算里已经算过，这里绝不加钱 */
        budget: kind === 'tourist' ? (12 + Math.round(rnd() * 20)) : 0,
        venueUses: {}, spent: 0, yard, port, course, site, house,
        life: (kind === 'fisher' || kind === 'golfer' || kind === 'greenkeeper' || kind === 'homer')
          ? (kind === 'fisher' ? (70 + rnd() * 70) : kind === 'golfer' ? (80 + rnd() * 50)
            : kind === 'greenkeeper' ? (90 + rnd() * 60) : (80 + rnd() * 70)) : 0
      };
      performers.push(p);
      if (kind === 'golfer') golfClub(p);
      return p;
    }
    /* 游玩型场馆：照原版 TOURIST_FUN_TYPES，游客优先来这里玩 */
    const FUN_VENUE_TYPES = { park: 1, chessRoom: 1, mahjong: 1, golf: 1, amusement: 1, racecourse: 1, temple: 1 };
    /* 各场馆「玩」的时候的自言自语（表演台词） */
    const VENUE_LINES = {
      golf: ['挥一杆！', '这球打得漂亮', '沙坑有点深…', '十八洞，慢慢来'],
      amusement: ['摩天轮太好玩了', '排队排了半小时', '过山车再来一次！'],
      racecourse: ['押三号！', '这马跑得真快', '又输了…'],
      park: ['晒晒太阳', '这长椅真舒服'],
      chessRoom: ['这步棋走错了', '将军！'],
      mahjong: ['自摸！', '等等，我碰'],
      temple: ['求个平安', '香火真旺'],
      restaurant: ['这家的面真香', '再来一碗'],
      bakery: ['刚出炉的面包', '闻着就香'],
      market: ['这菜新鲜', '再来两斤']
    };
    /* 香客：上香时的台词与香炉的烟 */
    const PILGRIM_LINES = ['上了三炷香。', '求个风调雨顺。', '香火可别断了。', '磕个头，心里踏实。', '替家里人都求一遍。', '这庙的香灰满了。'];
    /* 小区院子里的居民：站在楼下说两句家常 */
    const YARD_LINES = ['这院子晒得着太阳。', '谁家又在晒被子。', '门口这棵树又高了。', '晚上有点凉，得加件衣裳。', '楼上孩子又开始练琴了。', '这楼道灯又坏了。', '菜市场今天有新鲜的。'];
    const smokes = [];
    function smokePuff(x, y, color) {
      if (smokes.length > 90) return;
      const s = new Laya.Sprite();
      s.graphics.drawCircle(0, 0, 2 + rnd() * 2, color || '#e9e7e1');
      s.alpha = 0.8;
      world.addChild(s);
      s.pos(Math.round(x), Math.round(y));
      s.zOrder = Math.round(y) + 70;
      smokes.push({ s, x, y, vx: -5 + rnd() * 10, vy: -16 - rnd() * 12, life: 1.7 });
    }
    function smokeTick(dt) {
      for (let i = smokes.length - 1; i >= 0; i--) {
        const f = smokes[i];
        f.life -= dt;
        if (f.life <= 0) { f.s.removeSelf(); smokes.splice(i, 1); continue; }
        f.x += f.vx * dt; f.y += f.vy * dt;
        f.s.pos(Math.round(f.x), Math.round(f.y));
        f.s.alpha = Math.min(0.8, f.life / 1.2);
      }
    }
    /* 有人上香：庙里香炉那撮烟（从庙身上冒，不是从门口马路上冒） */
    function templeIncense(b) {
      if (!b) return;
      const x = (b.x + b.w / 2) * T;
      const y = (b.y + b.h - 0.55) * T;
      for (let i = 0; i < 2; i++) smokePuff(x + rnd() * 8 - 4, y - 4 - i * 3);
    }
    /* ================= 庙会摊位：糖人摊 / 面人摊 / 戏台 =================
       原版庙会就是庙门口摆摊唱戏、村里人围着买。这里只做画面：摊位是贴在
       路格上的道具精灵（不占格、不挡路、不进结算），逛会的村民走过去念一句
       就换下一个摊子，钱由推进结算统一算。 */
    const fairStalls = [];          /* [{key,name,lines,x,y,s}] 已摆出的摊子 */
    let stallTickT = 0;
    const FAIR_STALL_DEF = [
      {
        key: 'sugar', name: '糖人摊',
        lines: ['来个糖人，要老鼠的。', '师傅，捏个孙悟空。', '这糖人真甜。', '糖人五文一个？'],
        w: 34, h: 30, draw(c) {
          c.fillStyle = '#8a5a2b'; c.fillRect(3, 18, 28, 6);
          c.fillStyle = '#a9702f'; c.fillRect(3, 18, 28, 2);
          c.fillStyle = '#6b4520'; c.fillRect(5, 24, 3, 5); c.fillRect(26, 24, 3, 5);
          /* 稻草把：插糖人的那把草 */
          c.fillStyle = '#c9a24a'; c.fillRect(16, 6, 2, 12);
          c.fillStyle = '#e5c96a';
          c.fillRect(15, 8, 1, 9); c.fillRect(18, 8, 1, 9); c.fillRect(17, 7, 1, 10);
          /* 糖人：红黄蓝三个小糖块 */
          c.fillStyle = '#e0472f'; c.fillRect(11, 8, 3, 4); c.fillRect(12, 6, 1, 2);
          c.fillStyle = '#f0a32a'; c.fillRect(16, 5, 3, 4);
          c.fillStyle = '#3f7fd0'; c.fillRect(21, 9, 3, 4);
          c.fillStyle = '#f7e9c8'; c.fillRect(12, 12, 1, 6); c.fillRect(17, 10, 1, 8); c.fillRect(22, 13, 1, 5);
        }
      },
      {
        key: 'dough', name: '面人摊',
        lines: ['这面人捏得真像。', '给我捏个小老虎。', '面人好看，舍不得吃。', '师傅手真巧。'],
        w: 34, h: 30, draw(c) {
          /* 蓝白条纹布棚 */
          for (let i = 0; i < 6; i++) {
            c.fillStyle = i % 2 ? '#e8e2d2' : '#4e7fb8';
            c.fillRect(i * 6, 3, 6, 6);
          }
          c.fillStyle = '#2f4f72'; c.fillRect(0, 3, 34, 1); c.fillRect(0, 8, 34, 1);
          c.fillStyle = '#6b4520'; c.fillRect(2, 9, 2, 9); c.fillRect(30, 9, 2, 9);
          c.fillStyle = '#8a5a2b'; c.fillRect(3, 18, 28, 6);
          c.fillStyle = '#a9702f'; c.fillRect(3, 18, 28, 2);
          /* 面人：粉、绿、黄三个小面人 */
          c.fillStyle = '#e8789a'; c.fillRect(9, 13, 3, 4); c.fillRect(10, 11, 1, 2);
          c.fillStyle = '#59a561'; c.fillRect(16, 14, 3, 3);
          c.fillStyle = '#e8b62a'; c.fillRect(23, 12, 3, 5);
          c.fillStyle = '#f7e9c8'; c.fillRect(10, 17, 1, 2); c.fillRect(17, 17, 1, 2); c.fillRect(24, 17, 1, 2);
        }
      },
      {
        key: 'stage', name: '戏台',
        lines: ['戏台这出唱得好！', '好！再来一段！', '这嗓子真亮。', '锣鼓一响就热闹。'],
        w: 44, h: 46, draw(c) {
          /* 台顶飞檐 */
          c.fillStyle = '#2f1c12';
          c.fillRect(6, 0, 32, 2); c.fillRect(2, 2, 40, 2); c.fillRect(0, 4, 44, 2);
          c.fillStyle = '#4a2c1b'; c.fillRect(2, 4, 40, 1);
          /* 台口红幕 */
          c.fillStyle = '#8f2418'; c.fillRect(3, 6, 38, 14);
          c.fillStyle = '#b8351f'; c.fillRect(4, 7, 36, 12);
          c.fillStyle = '#7d1e12';
          for (let i = 0; i < 6; i++) c.fillRect(7 + i * 6, 8, 1, 10);
          /* 台口金匾 */
          c.fillStyle = '#e8b62a'; c.fillRect(15, 9, 14, 6);
          c.fillStyle = '#5a2a10'; c.fillRect(17, 11, 2, 2); c.fillRect(21, 11, 2, 2); c.fillRect(25, 11, 2, 2);
          /* 台沿 + 台面 */
          c.fillStyle = '#e8b62a'; c.fillRect(3, 20, 38, 2);
          c.fillStyle = '#8e5a2f'; c.fillRect(4, 22, 36, 12);
          c.fillStyle = '#b98247'; c.fillRect(5, 22, 34, 3);
          /* 台柱与台基 */
          c.fillStyle = '#5e3a1c'; c.fillRect(4, 34, 4, 10); c.fillRect(36, 34, 4, 10);
          c.fillStyle = '#3b2412'; c.fillRect(2, 44, 40, 2);
          /* 两盏小红灯笼 */
          c.fillStyle = '#d23a24'; c.fillRect(8, 24, 3, 4); c.fillRect(33, 24, 3, 4);
          c.fillStyle = '#ffd86a'; c.fillRect(9, 28, 1, 1); c.fillRect(34, 28, 1, 1);
        }
      }
    ];
    function stallStandTile(st) {
      /* 买东西的人站在摊子旁边那格，别踩在摊子上 */
      const side = [];
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, 1], [-1, 1], [1, 1], [0, -1]]) {
        if (isRoad(st.x + dx, st.y + dy)) side.push({ x: st.x + dx, y: st.y + dy });
      }
      return side.length ? side[ri(0, side.length - 1)] : { x: st.x, y: st.y };
    }
    function fairStallTiles(n) {
      const temples = buildings.filter(b => b.type === 'temple' && venueDoor(b));
      if (!temples.length) return [];
      const door = venueDoor(temples[0]);
      if (!door) return [];
      const tiles = roadTilesNear(door.x, door.y, 8).filter(t => Math.abs(t.x - door.x) + Math.abs(t.y - door.y) >= 2);
      tiles.sort((a, b) => (Math.abs(a.x - door.x) + Math.abs(a.y - door.y)) - (Math.abs(b.x - door.x) + Math.abs(b.y - door.y)));
      const out = [];
      for (const t of tiles) {
        if (out.some(o => o.x === t.x && o.y === t.y)) continue;
        if (out.some(o => Math.abs(o.x - t.x) < 2 && Math.abs(o.y - t.y) < 2)) continue;   /* 摊子别挤成一团 */
        out.push({ x: t.x, y: t.y });
        if (out.length >= n) break;
      }
      return out;
    }
    async function fairStallBuild(list) {
      for (let i = 0; i < list.length; i++) {
        const def = FAIR_STALL_DEF[i % FAIR_STALL_DEF.length];
        const tile = list[i];
        const cv = document.createElement('canvas');
        cv.width = def.w; cv.height = def.h;
        const c = cv.getContext('2d');
        c.imageSmoothingEnabled = false;
        def.draw(c);
        let tex = null;
        try { tex = await texOf(cv); } catch (e) { continue; }
        const s = new Laya.Sprite();
        s.texture = tex;
        s.width = def.w; s.height = def.h;
        const cx = tile.x * T + T / 2, cy = tile.y * T + T / 2;
        s.pos(Math.round(cx - def.w / 2), Math.round(cy + T / 2 - def.h));
        s.zOrder = Math.round(cy + T / 2) + 1;
        world.addChild(s);
        fairStalls.push({ key: def.key, name: def.name, lines: def.lines, x: tile.x, y: tile.y, s });
      }
    }
    function fairStallsClear() {
      for (const st of fairStalls) { try { st.s.removeSelf(); } catch (e) { } }
      fairStalls.length = 0;
    }
    /* 庙会日 6:00–21:00 摆摊，散会就收摊 */
    function fairStallTick(dt) {
      stallTickT -= dt;
      if (stallTickT > 0) return;
      stallTickT = 1;
      const open = isTempleFair() && state.hour >= 6 && state.hour < 21;
      if (open && !fairStalls.length) {
        const tiles = fairStallTiles(3);
        if (tiles.length) fairStallBuild(tiles);
      } else if (!open && fairStalls.length) {
        fairStallsClear();
        /* 收摊了，逛会的人也就散了（不然他们还会在街上找摊子） */
        for (let i = performers.length - 1; i >= 0; i--) {
          if (performers[i].kind !== 'fairgoer') continue;
          try { performers[i].s.removeSelf(); } catch (e) { }
          performers.splice(i, 1);
        }
      }
    }
    /* ================= 走出路面：露天场地 =================
       原版里人不是只在马路上挪——打球的真站到球道上、逛公园的走到长椅边、
       喂牛的进牲口圈。移植版寻路只认路面，所以给露天场地加一段「门口的最后一跳」：
       沿路走到门口后，再一格一格迈进场地里，动作在那里做。 */
    function outdoorVenue(b) {
      if (!b) return false;
      const t = b.type;
      return t === 'golf' || t === 'park' || t === 'racecourse' || t === 'amusement' || t === 'ranch';
    }
    /* 场地里挑一个站得住的格：优先靠场地中间那一圈，避开水面 */
    function siteSpot(b) {
      if (!b) return null;
      const cands = [];
      for (let y = b.y + 1; y < b.y + b.h; y++) {
        for (let x = b.x + 1; x < b.x + b.w; x++) {
          const t = map[y] && map[y][x];
          if (!t || t.t === 'water' || t.t === 'river' || t.t === 'pond' || t.t === 'lake' || t.t === 'sea') continue;
          cands.push({ x, y });
        }
      }
      if (!cands.length) return { x: b.x + Math.floor(b.w / 2), y: b.y + Math.floor(b.h / 2) };
      const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
      cands.sort((a, c) => (Math.abs(a.x + .5 - cx) + Math.abs(a.y + .5 - cy)) - (Math.abs(c.x + .5 - cx) + Math.abs(c.y + .5 - cy)));
      const near = cands.slice(0, Math.min(4, cands.length));
      return near[ri(0, near.length - 1)];
    }
    /* 门口那格 → 场地内那格：直接按行列差一格一格走进场，故意不走路面 BFS */
    function stepTiles(from, to) {
      const out = [];
      if (!from || !to) return out;
      const sx = from.x, sy = from.y, gx = to.x, gy = to.y;
      if (sx === gx && sy === gy) return out;
      /* 先按「能站的格子」做一次广度优先：别让路线横穿建筑/水面（采石场这种一线排开的场地，
         直线走法会从楼顶穿过去，人就永远卡在原地）。找不到可走的路再退回原来的直线走法 */
      const key = (x, y) => x + ',' + y;
      const prev = new Map();
      prev.set(key(sx, sy), null);
      const q = [{ x: sx, y: sy }];
      let head = 0, found = false;
      while (head < q.length && head < 2600) {
        const cur = q[head++];
        if (cur.x === gx && cur.y === gy) { found = true; break; }
        for (let i = 0; i < 4; i++) {
          const nx = cur.x + (i === 0 ? 1 : i === 1 ? -1 : 0);
          const ny = cur.y + (i === 2 ? 1 : i === 3 ? -1 : 0);
          if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
          const k = key(nx, ny);
          if (prev.has(k)) continue;
          if (!(nx === gx && ny === gy) && !canStand(nx, ny)) continue;
          prev.set(k, cur);
          q.push({ x: nx, y: ny });
        }
      }
      if (found) {
        const rev = [];
        let cur = { x: gx, y: gy };
        while (cur && !(cur.x === sx && cur.y === sy)) {
          rev.push({ x: cur.x, y: cur.y });
          cur = prev.get(key(cur.x, cur.y));
        }
        return rev.reverse();
      }
      let x = sx, y = sy, guard = 0;
      while ((x !== gx || y !== gy) && guard++ < 60) {
        if (x !== gx) x += gx > x ? 1 : -1;
        else if (y !== gy) y += gy > y ? 1 : -1;
        out.push({ x, y });
      }
      return out;
    }
    /* 给「去某座露天场地」算一条带最后一跳的路线：路面到门口 + 门口进球场 */
    function venueApproach(sx, sy, b) {
      if (!outdoorVenue(b)) return null;
      const spot = siteSpot(b);
      if (!spot) return null;
      const door = nearestRoad(spot.x, spot.y);
      if (!door) return null;
      const toDoor = (door.x === sx && door.y === sy) ? [] : roadPath(sx, sy, door.x, door.y);
      if (toDoor === null) return null;      /* 门口这段走不通就别硬拐 */
      const path = toDoor.concat(stepTiles(door, spot));
      return { spot, path };
    }
    /* ===== 渔港 / 寺庙 / 市政府 / 高尔夫：站到该站的格子上做该做的事 ===== */
    const WATER_T = { water: 1, river: 1, pond: 1, lake: 1, sea: 1 };
    function isWaterAt(x, y) { const t = map[y] && map[y][x]; return !!(t && WATER_T[t.t]); }
    function canStand(x, y) {
      const t = map[y] && map[y][x];
      if (!t || WATER_T[t.t]) return false;
      return !t.b;
    }
    /* 办事类公共建筑：市政府 / 镇公所 / 规划楼 / 税务局 / 财政大楼 / 电视台 / 科技大厦 / 燃气 / 电力 / 农业局 */
    const HALL_TYPES = {
      cityHall: 1, townhall: 1, townPlanning: 1, taxOffice: 1, financeTower: 1,
      tvStation: 1, techTower: 1, powerCo: 1, gasCo: 1, agriBureau: 1
    };
    function isHallType(t) { return !!HALL_TYPES[t]; }
    /* 办事的人各自办什么事：站到台阶上先报一句，再去推门 */
    const HALL_WHAT = {
      cityHall: ['来问宅基地登记的事。', '办建房许可，还差一个章。', '迁户口，跑第二趟了。'],
      townhall: ['开个证明，村里要。', '来问问今年的补贴。', '把这表交上去。'],
      townPlanning: ['申报扩建用地。', '问问规划红线到哪。', '来核一下地界。'],
      taxOffice: ['报税，账本带来了。', '补交去年的税。', '问问税率怎么算。'],
      financeTower: ['核对一下财政报表。', '来问拨款进度。'],
      tvStation: ['来投个广告。', '录段话，给家乡做宣传。'],
      techTower: ['网络报装。', '问问宽带什么时候进村。'],
      powerCo: ['电表过户。', '申请拉条线到田头。'],
      gasCo: ['燃气报装，管道啥时候到。', '来交燃气费。'],
      agriBureau: ['领农田补贴。', '申请农机补助。', '问问轮班怎么排。']
    };
    function hallWhat(t) {
      const a = HALL_WHAT[t];
      return a ? a[ri(0, a.length - 1)] : '来办点事。';
    }
    /* 建筑正门外那格（门口台阶），站得住才算 */
    function frontSpot(b) {
      if (!b) return null;
      const cx = b.x + Math.floor(b.w / 2);
      const cands = [];
      for (let k = 0; k < b.w; k++) {
        const x = b.x + k;
        const y = b.y + b.h;
        if (isWaterAt(x, y)) continue;
        const t = map[y] && map[y][x];
        if (t && t.b) continue;
        cands.push({ x, y, d: Math.abs(x - cx) });
      }
      if (!cands.length) return null;
      cands.sort((a, c) => a.d - c.d);
      return { x: cands[0].x, y: cands[0].y };
    }
    /* 渔港的钓位：港口周围一圈临水的岸（能站人），离水一格 */
    function shoreSpots(b) {
      const out = [];
      const x0 = Math.max(0, b.x - 5), x1 = Math.min(COLS - 1, b.x + b.w + 5);
      const y0 = Math.max(0, b.y - 5), y1 = Math.min(ROWS - 1, b.y + b.h + 5);
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        if (!canStand(x, y)) continue;
        let w = false;
        for (const o of ROAD_NB) if (isWaterAt(x + o[0], y + o[1])) { w = true; break; }
        if (w) out.push({ x, y });
      }
      return out;
    }
    /* 渔港外的水面格（放船） */
    function portWaterTiles(b, r) {
      const out = [];
      const x0 = Math.max(0, b.x - r), x1 = Math.min(COLS - 1, b.x + b.w + r);
      const y0 = Math.max(0, b.y - r), y1 = Math.min(ROWS - 1, b.y + b.h + r);
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        if (!isWaterAt(x, y)) continue;
        /* 船要能在水里动：四周至少 2 格也是水 */
        let n = 0;
        for (const o of ROAD_NB) if (isWaterAt(x + o[0], y + o[1])) n++;
        if (n >= 2) out.push({ x, y });
      }
      return out;
    }
    /* 高尔夫球道：球场里能站的草地格（球道、果岭） */
    function courseSpots(b) {
      const out = [];
      for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) {
        if (isWaterAt(x, y)) continue;
        out.push({ x, y });
      }
      return out;
    }
    /* ===== 渔港：小船沿港口附近的水面来回进出（照原版 drawPortBoats 一整段搬过来） ===== */
    /* 港口附近可走船的水面线段：同一行/列连续的水格（原版 portWaterSegments） */
    function portWaterSegments(b) {
      const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
      const near = (x, y) => Math.hypot(x + 0.5 - cx, y + 0.5 - cy) <= 7.5;
      const segs = [];
      for (let y = 0; y < ROWS; y++) {
        let start = null;
        for (let x = 0; x <= COLS; x++) {
          const ok = x < COLS && isWaterAt(x, y) && near(x, y);
          if (ok && start === null) start = x;
          if ((!ok || x === COLS) && start !== null) {
            if (x - start >= 2) segs.push({ a1: start, a2: x - 1, fixed: y, horiz: true });
            start = null;
          }
        }
      }
      for (let x = 0; x < COLS; x++) {
        let start = null;
        for (let y = 0; y <= ROWS; y++) {
          const ok = y < ROWS && isWaterAt(x, y) && near(x, y);
          if (ok && start === null) start = y;
          if ((!ok || y === ROWS) && start !== null) {
            if (y - start >= 2) segs.push({ a1: start, a2: y - 1, fixed: x, horiz: false });
            start = null;
          }
        }
      }
      return segs;
    }
    /* 船画成贴图（原版 drawBoatAt：横向 / 纵向 × 大小 × 篷布颜色） */
    const BOAT_ACCENTS = ['#f4ecd6', '#e8dcbb', '#dfe6e8'];
    const boatTexMap = {};
    let boatTexReady = false, boatTexLoading = false;
    function boatCanvasFor(vertical, big, accent) {
      const cv = document.createElement('canvas');
      cv.width = 24; cv.height = 24;
      const g = cv.getContext('2d');
      const px = 12, py = 12;
      const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h))); };
      if (vertical) {
        const h = big ? 15 : 11, w = big ? 7 : 6;
        R(px - w / 2, py - h / 2, w, h, '#8a5a34'); R(px - w / 2 + 1, py - h / 2 + 1, w - 2, h - 2, '#c99462');
        R(px - w / 2, py - 1, w, 2, '#6b4a2f');
        R(px + 1, py - h / 2 - 2, 1, h - 2, '#6b4a2f'); R(px + 2, py - h / 2 - 2, big ? 7 : 5, 5, accent);
      } else {
        const w = big ? 16 : 12, h = big ? 5 : 4;
        R(px - w / 2, py - h / 2, w, h, '#8a5a34'); R(px - w / 2 + 1, py - h / 2 + 1, w - 2, h - 2, '#c99462');
        R(px - w / 2, py - h / 2 - 1, w, 1, '#6b4a2f');
        R(px - 1, py - h / 2 - 6, 2, 6, '#6b4a2f'); R(px + 1, py - h / 2 - 6, big ? 7 : 5, 4, accent);
        R(px + w / 2 - 1, py - h / 2 - 6, 3, 3, '#c0503f');
      }
      g.fillStyle = 'rgba(255,255,255,.45)'; g.fillRect(px - 5, py + 3, 3, 1);
      g.fillStyle = 'rgba(255,255,255,.32)'; g.fillRect(px + 3, py + 4, 4, 1);
      return cv;
    }
    const boats = [];            /* 每艘船只建一次，之后每帧按时间算位置（不重建 = 不闪） */
    let boatPortCount = -1;
    function boatClearAll() {
      for (const b of boats) b.s.removeSelf();
      boats.length = 0;
    }
    function boatBuild() {
      const ports = buildings.filter(b => b.type === 'fishingPort');
      if (ports.length === boatPortCount && boats.length) return;
      boatPortCount = ports.length;
      boatClearAll();
      if (!boatTexReady) return;
      for (let pi = 0; pi < ports.length; pi++) {
        const pb = ports[pi];
        const segs = portWaterSegments(pb);
        if (!segs.length) continue;
        for (let i = 0; i < 5; i++) {
          const seg = segs[(pi * 3 + i * 2) % segs.length];
          const big = i % 3 === 0, vertical = !seg.horiz;
          const key = (vertical ? 'v' : 'h') + (big ? '1' : '0') + BOAT_ACCENTS[i % BOAT_ACCENTS.length];
          const s = new Laya.Sprite();
          if (boatTexMap[key]) s.texture = boatTexMap[key];
          s.width = 24; s.height = 24;
          s.zOrder = 500;                    /* 压在格子之上、人物之下，固定值不用每帧改 */
          world.addChild(s);
          boats.push({
            s, seg, vertical, big,
            speed: 0.035 + ((i + pi) % 3) * 0.014,
            flip: ((i + pi) % 2 === 0) ? 1 : -1,
            ph0: i * 0.31 + pi * 0.13
          });
        }
      }
    }
    const boatT0 = performance.now();
    function boatTick() {
      const time = (performance.now() - boatT0) / 1000;
      for (const b of boats) {
        const seg = b.seg, span = seg.a2 - seg.a1;
        const ph = (((time * b.speed * b.flip + b.ph0) % 1) + 1) % 1;
        const u = 1 - Math.abs(ph * 2 - 1);       /* 来回：中间快、两头掉头 */
        const along = seg.a1 + span * u;
        const gx = seg.horiz ? along : seg.fixed;
        const gy = seg.horiz ? seg.fixed : along;
        b.s.pos(gx * T + T / 2 - 12, gy * T + T / 2 + Math.sin(time * 2 + b.ph0 * 6.4) * 1.2 - 12);
      }
    }
    function boatSyncTick(dt) {
      if (!boatTexReady && !boatTexLoading) {
        boatTexLoading = true;
        const jobs = [];
        for (const v of [false, true]) for (const big of [false, true]) for (const a of BOAT_ACCENTS) {
          const key = (v ? 'v' : 'h') + (big ? '1' : '0') + a;
          jobs.push(texOf(boatCanvasFor(v, big, a)).then(t => { boatTexMap[key] = t; }).catch(() => { }));
        }
        Promise.all(jobs).then(() => { boatTexReady = true; boatTexLoading = false; boatPortCount = -1; boatBuild(); });
      }
      boatBuild();
      if (boatTexReady) boatTick();
    }
    /* 钓鱼：架竿（一根杆 + 一条鱼线 + 浮标），浮标偶尔沉一下 */
    const FISH_LINES = ['今天水色不错。', '再等会儿就上钩了。', '这季节鱼肥。', '风向不对，鱼不吃。'];
    const BAIT_LINES = ['上钩了！', '这条不小！', '又是一条！', '好家伙，挣扎得厉害！'];
    function fisherRig(p) {
      if (p.rod || !p.tx && p.tx !== 0) return;
      let wt = null;
      for (const o of ROAD_NB) if (isWaterAt(p.tx + o[0], p.ty + o[1])) { wt = { x: p.tx + o[0], y: p.ty + o[1] }; break; }
      if (!wt) return;
      const bx = wt.x * T + T / 2, by = wt.y * T + T / 2;
      const s = new Laya.Sprite();
      /* 精灵原点是人物贴图左上角，所以杆/线的坐标要加上「脚下」那一点 (V_OX,V_OY)，
         否则整根竿会飘到人头顶上方去 */
      s.pos(Math.round(p.px) - V_OX, Math.round(p.py) - V_OY);
      const fx = V_OX, fy = V_OY;
      const gx = bx - p.px, gy = by - p.py;
      const L = Math.hypot(gx, gy) || 1;
      const dx = gx / L, dy = gy / L;
      const hx = fx + dx * 3, hy = fy - 13;          /* 手 */
      const tx0 = fx + dx * 21, ty0 = hy - 13;       /* 杆尖 */
      /* 杆：从手上往水面方向挑出去 */
      s.graphics.drawLine(hx, hy, tx0, ty0, '#6b4527', 2);
      /* 鱼线：从杆尖垂到水面浮标 */
      s.graphics.drawLine(tx0, ty0, fx + gx, fy + gy - 2, '#efefef', 1);
      world.addChild(s);
      s.zOrder = Math.round(p.py) + 26;
      const bob = new Laya.Sprite();
      bob.graphics.drawCircle(0, 0, 1.8, '#f2f2f2');
      world.addChild(bob);
      bob.pos(Math.round(bx), Math.round(by));
      bob.zOrder = Math.round(by) + 8;
      p.rod = s; p.bob = bob; p.bobX = bx; p.bobY = by; p.castT = 3 + rnd() * 4;
    }
    function fisherRigClear(p) {
      if (p.rod) { p.rod.removeSelf(); p.rod = null; }
      if (p.bob) { p.bob.removeSelf(); p.bob = null; }
    }
    function fisherTick(p, dt) {
      if (!p.rod) { fisherRig(p); if (!p.rod) return; }
      p.castT -= dt;
      const dip = Math.sin(performance.now() / 220) * 0.6;
      if (p.bob) p.bob.pos(Math.round(p.bobX), Math.round(p.bobY + dip));
      if (p.castT <= 0) {
        p.castT = 4 + rnd() * 6;
        if (rnd() < 0.45) {
          popBubble(BAIT_LINES[ri(0, BAIT_LINES.length - 1)], p.px, p.py - 34, 2.2);
          /* 浮标往下沉一下 + 水花 */
          if (p.bob) { p.bob.pos(Math.round(p.bobX), Math.round(p.bobY + 2)); }
          try { smokePuff(p.bobX, p.bobY); } catch (e) { }
        } else if (rnd() < 0.35) {
          popBubble(FISH_LINES[ri(0, FISH_LINES.length - 1)], p.px, p.py - 34, 2.4);
        }
      }
    }
    /* ===== 高尔夫：挥杆的人 + 飞出去的白球；球场养护工 ===== */
    /* 球杆：挂在人物精灵身上（父子关系，人一走杆跟着走、人删了杆自动没） */
    function golfClub(p) {
      if (p.club) return;
      const s = new Laya.Sprite();
      s.graphics.drawLine(0, 0, 1, -13, '#3b2a1c', 3);      /* 杆身外描边 */
      s.graphics.drawLine(0, 0, 1, -13, '#cfd6dd', 2);      /* 银色杆身 */
      s.graphics.drawRect(-2, -4, 4, 4, '#7a4a2b');         /* 握把 */
      s.graphics.drawRect(-2, -16, 6, 4, '#6f7a86');        /* 杆头 */
      s.graphics.drawRect(-1, -16, 4, 2, '#dfe6ee');
      s.pos(V_OX + 7, V_OY - 8);                            /* 杆从手上长出来 */
      s.zOrder = 5;
      p.s.addChild(s);
      p.club = s;
    }
    function golfPose(p, dt) {
      if (!p.club) return;
      if (p.ballWait > 0) {
        p.ballWait -= dt;
        if (p.ballWait <= 0) golfLaunch(p);
      }
      const dur = p.swingDur || 0.72;
      if (p.swingT > 0) {
        p.swingT -= dt;
        const t = Math.max(0, Math.min(1, 1 - p.swingT / dur));
        let r;
        if (t < 0.45) r = -18 - 96 * (t / 0.45);                      /* 上杆：慢慢举到身后 */
        else if (t < 0.66) r = -114 + 190 * ((t - 0.45) / 0.21);      /* 下杆：一杆抽下去 */
        else r = 76 - 96 * ((t - 0.66) / 0.34);                       /* 收杆：扛回肩上 */
        p.club.rotation = r;
      } else {
        p.club.rotation = -18;                                       /* 站着时搭在肩上 */
      }
    }
    /* 杆打出去：杆头带起草屑，白球飞一两格就落地（球场里打球，不用打得满场都是） */
    function golfLaunch(p) {
      const a = p.aim || { x: 1, y: -1 };
      const pw = 0.42 + rnd() * 0.28;
      golfBall(p.px + a.x * 5, p.py - 3, a.x, a.y, pw);
      for (let i = 0; i < 3; i++) smokePuff(p.px + rnd() * 10 - 5, p.py - 1, '#e8f2c9');
      if (rnd() < 0.5) popBubble(GOLF_LINES[ri(0, GOLF_LINES.length - 1)], p.px, p.py - 34, 2.2);
    }
    /* 往球场中间方向打，球不至于飞出球场 */
    function golfAim(p) {
      const cb = p.course;
      if (!cb) return { x: 1, y: -1 };
      const dx = (cb.x + cb.w / 2) - p.tx, dy = (cb.y + cb.h / 2) - p.ty;
      const ax = Math.abs(dx), ay = Math.abs(dy);
      if (ax < 0.6 && ay < 0.6) return { x: 0, y: -1 };
      if (ax > ay * 1.6) return { x: dx > 0 ? 1 : -1, y: 0 };
      if (ay > ax * 1.6) return { x: 0, y: dy > 0 ? 1 : -1 };
      return { x: dx > 0 ? 1 : -1, y: dy > 0 ? 1 : -1 };
    }
    const balls = [];
    function golfBall(x, y, dirX, dirY, power) {
      const pw = power || 1;
      const s = new Laya.Sprite();
      s.graphics.drawCircle(0, 0, 6, 'rgba(0,0,0,.16)');        /* 地上影子 */
      s.graphics.drawCircle(-2, -3, 2.4, '#ffffff');
      s.graphics.drawCircle(0, 0, 3.6, 'rgba(255,255,255,.24)');
      world.addChild(s);
      s.pos(Math.round(x), Math.round(y));
      s.zOrder = Math.round(y) + 40;
      balls.push({
        s, x, y, dirX, dirY, pw,
        vx: dirX * (46 + rnd() * 30) * pw, vy: dirY * (34 + rnd() * 22) * pw,
        t: 0, life: 1.1 + pw * 0.6
      });
    }
    function ballTick(dt) {
      for (let i = balls.length - 1; i >= 0; i--) {
        const b = balls[i];
        b.t += dt;
        if (b.t >= b.life) { b.s.removeSelf(); balls.splice(i, 1); continue; }
        const k = b.t / b.life;
        const x = b.x + b.vx * b.t, y = b.y + b.vy * b.t;
        const h = Math.sin(k * Math.PI) * (18 + 14 * b.pw);      /* 抛物线：起、飞、落 */
        b.s.pos(Math.round(x), Math.round(y - h));
        b.s.zOrder = Math.round(y - h) + 40;
        if (k > 0.82) b.s.alpha = Math.max(0, 1 - (k - 0.82) / 0.18);  /* 落地淡出 */
      }
    }
    const GOLF_LINES = ['这一杆打远了。', '风向有点偏。', '果岭就在前面。', '又进沙坑了…', '这球打得漂亮！'];
    const GREENKEEPER_LINES = ['把这排草剪平。', '洒点水，草才绿。', '球道上又有脚印。'];
    /* ===== 伐木场 / 采石场 / 煤矿：真有人到场里干活（挥斧、砸石、刨煤） ===== */
    const SITE_KIND = { lumber: 'logger', quarry: 'stoneman', coalMine: 'miner' };
    const SITE_DUST = { logger: '#d8b271', stoneman: '#c9c3b6', miner: '#5f5f5f' };
    const SITE_LINES = {
      logger: ['这一片成材了。', '再锯两棵就收工。', '木头得码整齐。', '斧头该磨了。'],
      stoneman: ['这块石头该开了。', '再砸两锤。', '石料码到那边去。', '石头没脾气，我有。'],
      miner: ['这层煤还不错。', '把车推过来。', '矿道得撑一下。', '煤面子糊一脸。']
    };
    function siteOfKind(kind) {
      const t = kind === 'logger' ? 'lumber' : kind === 'stoneman' ? 'quarry' : 'coalMine';
      return buildings.filter(b => b.type === t);
    }
    /* 干活的位置：只在建筑本体里（照原版「工人必须在建筑内干活」）——路上只走路、不抡家伙，
       所以门口那圈路不再当干活位；占地小的场子就站在最下面那排（像刚进门站在门里） */
    function siteWorkSpots(b) {
      const out = [];
      for (let x = b.x; x < b.x + b.w; x++) out.push({ x: x, y: b.y + b.h - 1 });
      for (let y = b.y; y < b.y + b.h - 1; y++)
        for (let x = b.x; x < b.x + b.w; x++) out.push({ x: x, y: y });
      if (!out.length) out.push({ x: b.x, y: b.y });
      return out;
    }
    /* 手里的家伙：伐木工拿斧头，采石 / 挖煤的拿镐 */
    function siteTool(p) {
      if (p.tool) return;
      const s = new Laya.Sprite();
      s.graphics.drawLine(0, 0, 2, -13, '#6b4a2f', 2);
      if (p.kind === 'logger') {
        s.graphics.drawRect(-3, -18, 9, 6, '#b9c0c6');
        s.graphics.drawRect(-3, -18, 9, 2, '#e6ecf0');
      } else {
        s.graphics.drawLine(1, -14, -6, -17, '#9aa2a8', 2);
        s.graphics.drawLine(3, -14, 10, -17, '#9aa2a8', 2);
      }
      s.pos(V_OX + 9, V_OY - 13);
      s.zOrder = 5;
      p.s.addChild(s);
      p.tool = s;
    }
    function sitePose(p, dt) {
      if (!p.tool) return;
      if (p.swingT > 0) {
        p.swingT -= dt;
        const k = Math.max(0, Math.min(1, 1 - p.swingT / 0.6));
        p.tool.rotation = (-64 + 118 * k);
      } else p.tool.rotation = -24;
    }
    /* ===== 居民楼 / 别墅 / 城堡：有人推门出来、在楼前晃两步、再回去 ===== */
    const HOMER_LINES = ['倒个垃圾就回。', '出来透口气。', '去路口看看有人没。', '买点菜就回。', '这楼道灯又坏了。', '晒会儿太阳。'];
    function pickHomerHouse() {
      const hs = buildings.filter(b => isResidence(b) && entrySpot(b));
      if (!hs.length) return null;
      /* 先挑现在没人的楼：居民楼那片就不会永远冷清，人也散得开 */
      const busy = new Map();
      for (const q of performers) if (q.house && q.kind === 'homer') busy.set(q.house, (busy.get(q.house) || 0) + 1);
      const free = hs.filter(b => !busy.get(b));
      if (free.length && rnd() < 0.85) return free[ri(0, free.length - 1)];
      /* 大房子（别墅 / 豪华别墅 / 城堡）其次，那边看着最该有人进出 */
      const big = hs.filter(b => bLvOf(b) >= 4);
      const pool = (big.length && rnd() < 0.35) ? big : hs;
      return pool[ri(0, pool.length - 1)];
    }
    /* 楼门口那块能站人的地：先找贴着的路，没有路就用楼前一格空地（居民楼常建在草坪上） */
    function entrySpot(b) {
      /* 住宅的门朝下（楼是往上画的）：先取楼底那一排，再退到最近的楼门路格 */
      return frontSpot(b) || doorOf(b) || null;
    }
    /* ===== 寺庙：香炉前的跪拜位置 ===== */
    function praySpot(b) {
      if (!b) return null;
      /* 站在庙门前那一排地上（建筑外面），人不能被画在庙顶上去 */
      const fs = frontSpot(b);
      if (fs) return fs;
      const cx = b.x + Math.floor(b.w / 2);
      return { x: cx, y: b.y + b.h - 1 };
    }
    function perfGoal(p) {
      if (p.kind === 'peddler') {
        /* 货郎：沿街换一个路格叫卖（挑人少的路段，别总在同一个路口转） */
        const q = pickRoadTileSparse();
        const path = roadPath(p.tx, p.ty, q.x, q.y);
        if (path && path.length) { p.goal = q; p.path = path; }
        return;
      }
      if (p.kind === 'fisher') {
        /* 钓鱼的就钉在岸边这一格：架好竿，慢慢等（不挪地方） */
        p.goal = { x: p.tx, y: p.ty };
        p.path = [];
        p.hold = 40 + rnd() * 40;
        return;
      }
      if (p.kind === 'golfer') {
        /* 站在这个击球位没打完就接着打；打完了再走到球道另一头换位子 */
        if (p.swingLeft > 0) { p.goal = { x: p.tx, y: p.ty }; p.path = []; return; }
        const cb = p.course;
        if (!cb) { p.life = 0; return; }
        const sp = courseSpots(cb);
        if (!sp.length) { p.life = 0; return; }
        let best = null, bestD = -1;
        for (let i = 0; i < 20; i++) {
          const q = sp[ri(0, sp.length - 1)];
          const dd = Math.abs(q.x - p.tx) + Math.abs(q.y - p.ty);
          if (dd > bestD) { bestD = dd; best = q; }
        }
        p.goal = best;
        p.path = stepTiles({ x: p.tx, y: p.ty }, best);
        p.strokes = 0;
        p.swingLeft = 3 + ri(0, 2);      /* 到点连挥 3~4 杆 */
        return;
      }
      if (p.kind === 'greenkeeper') {
        /* 养护工：沿着球道一排一排走 */
        const cb = p.course;
        if (!cb) { p.life = 0; return; }
        const sp = courseSpots(cb);
        if (!sp.length) { p.life = 0; return; }
        const q = sp[ri(0, sp.length - 1)];
        p.goal = q;
        p.path = stepTiles({ x: p.tx, y: p.ty }, q);
        return;
      }
      if (p.kind === 'neighbor') {
        /* 小区居民：在自家院子里换个地方站/走，站在楼下、两三个人凑一块说家常 */
        const d = p.yard;
        if (!d) { p.life = 0; return; }
        const box = yardBoxPad(d, 2);
        const free = yardFreeFn(box);
        /* 一半概率往「别的邻居」身边凑，让楼下看起来像在聊天，不是一个人瞎转 */
        let anchor = null;
        if (rnd() < 0.55) {
          const mates = performers.filter(q => q.kind === 'neighbor' && q !== p && q.yard === d);
          if (mates.length) anchor = mates[ri(0, mates.length - 1)];
        }
        let best = null, bestD = 1e9;
        if (anchor) {
          for (let i = 0; i < 26; i++) {
            const x = Math.round(anchor.tx) + ri(-2, 2), y = Math.round(anchor.ty) + ri(-2, 2);
            if (!free(x, y)) continue;
            if (x === p.tx && y === p.ty) continue;
            const s = Math.abs(x - p.tx) + Math.abs(y - p.ty) + rnd() * 2;
            if (s < bestD) { bestD = s; best = { x, y }; }
          }
        }
        if (!best) {
          for (let i = 0; i < 26; i++) {
            const x = box.x + ri(0, box.w - 1), y = box.y + ri(0, box.h - 1);
            if (!free(x, y)) continue;
            const dd = Math.abs(x - p.tx) + Math.abs(y - p.ty);
            if (dd < 1) continue;
            const s = dd + rnd() * 1.5;
            if (s < bestD) { bestD = s; best = { x, y }; }
          }
        }
        if (!best) { p.life = 0; return; }
        p.goal = best;
        const path = yardPath(p.tx, p.ty, best.x, best.y, box);
        if (path && path.length) { p.path = path; return; }
        /* 院子被楼道挡住算不出路，就走身边一格，别瞬移 */
        let step = null;
        for (const [ox, oy] of ROAD_NB) { if (free(p.tx + ox, p.ty + oy)) { step = { x: p.tx + ox, y: p.ty + oy }; break; } }
        p.goal = step || { x: p.tx, y: p.ty };
        p.path = step ? [step] : [];
        return;
      }
      if (p.kind === 'logger' || p.kind === 'stoneman' || p.kind === 'miner') {
        /* 场里的人：换一个干活位，别钉在一格上 */
        const b = p.site;
        if (!b || buildings.indexOf(b) < 0) { p.life = 0; return; }
        const sps = siteWorkSpots(b);
        if (!sps.length) { p.life = 0; return; }
        /* 别跟同场的另一个人站一格上（不然两个人叠在一起） */
        const taken = {};
        for (const q of performers) if (q !== p && q.site === b) taken[q.tx + ',' + q.ty] = 1;
        const freeSp = sps.filter(q => !taken[q.x + ',' + q.y]);
        const poolS = freeSp.length ? freeSp : sps;
        let best = poolS[ri(0, poolS.length - 1)];
        for (let i = 0; i < 10; i++) {
          const q = poolS[ri(0, poolS.length - 1)];
          if (Math.abs(q.x - p.tx) + Math.abs(q.y - p.ty) >= 1) { best = q; break; }
        }
        p.goal = best;
        p.path = stepTiles({ x: p.tx, y: p.ty }, best);
        p.strokes = 0;
        siteTool(p);
        return;
      }
      if (p.kind === 'homer') {
        /* 楼里的居民：出门在楼前晃一小圈，然后回门口推门进屋 */
        const hb = p.house;
        const door = hb ? entrySpot(hb) : null;
        if (!door) { p.life = 0; return; }
        const home = { x: door.x, y: door.y };
        if (p.goHome || rnd() < 0.45) {
          p.goHome = false;
          p.enterNext = true;
          p.goal = home;
          const rp = roadPath(p.tx, p.ty, home.x, home.y);
          p.path = (rp && rp.length) ? rp : stepTiles({ x: p.tx, y: p.ty }, home);
          return;
        }
        let best = null;
        for (let i = 0; i < 30; i++) {
          /* 只往楼门口下面那一带走：楼是往上画的，人站到楼上方就被楼体挡住了 */
          const q = { x: door.x + ri(-3, 3), y: door.y + ri(0, 2) };
          if (!canStand(q.x, q.y)) continue;
          const dd = Math.abs(q.x - door.x) + Math.abs(q.y - door.y);
          if (dd < 1) continue;
          best = q; break;
        }
        if (!best) { p.goHome = true; perfGoal(p); return; }
        const rp2 = roadPath(p.tx, p.ty, best.x, best.y);
        p.goal = best;
        p.path = (rp2 && rp2.length) ? rp2 : stepTiles({ x: p.tx, y: p.ty }, best);
        return;
      }
      const occ = occupancyMap();
      if (p.kind === 'fairgoer') {
        /* 逛庙会的：往最近的一个摊子走（不走回头路，摊子收了就四处逛） */
        const pool = fairStalls.filter(st => p.stallKey !== st.key);
        const use = pool.length ? pool : fairStalls;
        if (!use.length) { const q = pickRoadTileSparse(); p.goal = q; p.path = roadPath(p.tx, p.ty, q.x, q.y) || []; return; }
        const st = use[ri(0, use.length - 1)];
        const stand = stallStandTile(st);
        const path = roadPath(p.tx, p.ty, stand.x, stand.y);
        p.stallKey = st.key;
        p.goal = { x: stand.x, y: stand.y };
        p.path = (path && path.length) ? path : [{ x: stand.x, y: stand.y }];
        return;
      }
      if (p.kind === 'pilgrim') {
        /* 香客：上庙里烧香去（多座庙就挑人少的那个） */
        const temples = buildings.filter(b => b.type === 'temple' && venueDoor(b));
        if (temples.length) {
          const t = pickSparse(temples, b => venueDoor(b) || { x: b.x, y: b.y }, occ);
          const door = t ? venueDoor(t) : null;
          if (door) {
            p.target = t;
            const path = roadPath(p.tx, p.ty, door.x, door.y);
            if (path && path.length) { p.goal = door; p.path = path; return; }
          }
        }
        /* 没有庙：当普通香客四处走走 */
        const q = pickRoadTileSparse();
        p.target = null;
        p.goal = q; p.path = roadPath(p.tx, p.ty, q.x, q.y) || [];
        return;
      }
      /* 游客：挑一个玩的地方，走到门口（同一类最多去 2 次，照原版 TOURIST_VENUE_LIMIT） */
      const vs = venueList().filter(v => ((p.venueUses || {})[v.b.type] || 0) < 2);
      const pool = vs.length ? vs : venueList();
      if (!pool.length) { const q = pickRoadTileSparse(); p.goal = q; p.path = roadPath(p.tx, p.ty, q.x, q.y) || []; return; }
      const fun = pool.filter(v => FUN_VENUE_TYPES[v.b.type]);
      /* 玩的地方也按人少的挑：原来纯随机，游客全挤在最热门的那几处 */
      const posOf = v => v.door;
      let pick;
      if (fun.length && (fun.length === pool.length || rnd() < 0.72)) pick = pickSparse(fun, posOf, occ, 6);
      else pick = pickSparse(pool, posOf, occ, 8);
      if (pool.length > 1 && p.lastVenue) {
        let guard = 0;
        while (pick === p.lastVenue && guard++ < 6) pick = pickSparse(pool, posOf, occ, 6);
      }
      p.lastVenue = pick;
      p.target = pick.b;
      /* 露天场地（高尔夫/公园/赛马场/游乐场/牧场）：走进场地里玩，不是站在门口 */
      const app = venueApproach(p.tx, p.ty, pick.b);
      if (app && app.path && app.path.length) { p.goal = app.spot; p.path = app.path; return; }
      const path = roadPath(p.tx, p.ty, pick.door.x, pick.door.y);
      if (path && path.length) { p.goal = pick.door; p.path = path; }
      else { p.target = null; const q = pickRoadTileSparse(); p.goal = q; p.path = roadPath(p.tx, p.ty, q.x, q.y) || []; }
    }
    /* 到店消费的表演：冒「＋N 金」，金币飞向 HUD（钱不会真的进账，结算时早已算过） */
    function perfSpend(p) {
      const b = p.target;
      if (!b) return;
      const pros = Math.max(0, Number(state.pros) || 0);
      const want = Math.max(1, Math.min(12, 2 + Math.floor(pros / 25)));
      const pay = Math.max(0, Math.min(want, p.budget | 0));
      if (pay > 0) {
        p.budget -= pay; p.spent = (p.spent || 0) + pay;
        popBubble('＋' + pay + ' 金', p.px, p.py - 44, 1.5);
        try { flyResource('coins', pay, b.x, b.y); } catch (e) { }
      }
      const lines = VENUE_LINES[b.type];
      if (lines) popBubble(lines[ri(0, lines.length - 1)], p.px, p.py - 24, 2.2);
      else popBubble('♪', p.px, p.py - 24, 1.4);
      p.venueUses = p.venueUses || {};
      p.venueUses[b.type] = (p.venueUses[b.type] || 0) + 1;
    }
    /* 由推进触发：结算完补几位游客上街表演（人数只是画面，不代表收入） */
    function spawnPerfWave(n) {
      if (!PERF_ON) return;
      const venues = venueList().length;
      if (!venues) return;
      const want = Math.min(n || 2, Math.max(0, PERF_CAP - performers.length));
      for (let i = 0; i < want; i++) {
        const p = makePerformer('tourist');
        if (p) perfGoal(p);
      }
    }
    /* 游客消费：只在推进/结天的结算里按算法算钱，表演层在对方到门口时冒一句，绝不加钱 */
    let perfWavePending = 0;
    function queuePerfWave(n) { perfWavePending += n; }

    /* 货郎：常驻 1 位（有路才放） */
    let peddlerClock = 3;
    let touristClock = 2;
    let pilgrimClock = 3;
    let fairgoerClock = 3;
    let neighborClock = 4;
    let fisherClock = 5;
    let golfClock = 6;
    let siteClock = 1.5;
    let homerClock = 2;
    /* 关键角色（工人 / 球手 / 住户）要占名额：满了就先请走一位游客，别让游客把同屏人数吃干 */
    function makeRoom() {
      if (performers.length < PERF_CAP) return true;
      const order = ['tourist', 'fairgoer', 'neighbor', 'pilgrim'];
      for (const k of order) {
        const idx = performers.findIndex(q => q.kind === k && !q.hidden);
        if (idx < 0) continue;
        const q = performers[idx];
        if (q.club) q.club.removeSelf();
        if (q.tool) q.tool.removeSelf();
        q.s.removeSelf();
        performers.splice(idx, 1);
        return true;
      }
      return false;
    }
    function ensurePeddler() {
      if (!PERF_ON) return;
      if (!performers.some(p => p.kind === 'peddler')) {
        const p = makePerformer('peddler');
        if (p) perfGoal(p);
      }
    }

    /* 表演层帧驱动 */
    function perfTick(dt) {
      if (!PERF_ON) return;
      /* 消费波次（由结算排入）落地为游客 */
      if (perfWavePending > 0) {
        const n = Math.min(perfWavePending, 3);
        spawnPerfWave(n);
        perfWavePending -= n;
      }
      peddlerClock -= dt;
      if (peddlerClock <= 0) { peddlerClock = 5; ensurePeddler(); }
      /* 白天按时间补游客：让「经常有人跑去玩设施」这件事在画面上一直发生（纯表演，不进账） */
      touristClock -= dt;
      if (touristClock <= 0) {
        touristClock = 5 + rnd() * 4;
        const dayNow = (state.hour >= 6 && state.hour < 20);
        const vsN = venueList().length;
        if (dayNow && vsN) {
          const pros = Math.max(0, Number(state.pros) || 0);
          /* 给香客/钓客/球手/小区居民留出名额，别让游客把同屏人数全吃光 */
          const want = Math.min(Math.floor(PERF_CAP * 0.45), 6 + Math.floor(pros / 60) + Math.min(10, vsN));
          const have = performers.filter(q => q.kind === 'tourist').length;
          if (have < want) { const np = makePerformer('tourist'); if (np) perfGoal(np); }
        }
      }
      /* 香客：有庙就一直有人上香（庙越多香客越多，最多 3 位） */
      pilgrimClock -= dt;
      if (pilgrimClock <= 0) {
        const fair = isTempleFair();
        pilgrimClock = fair ? (1.6 + rnd() * 1.6) : (4 + rnd() * 4);
        const dayNow = (state.hour >= 6 && state.hour < 19);
        const temples = buildings.filter(b => b.type === 'temple').length;
        if (dayNow && temples) {
          /* 庙会日香客翻好几倍，平日就三两个 */
          const want = fair ? Math.min(10, temples * 4 + 4) : Math.min(3, temples + 1);
          const have = performers.filter(q => q.kind === 'pilgrim').length;
          if (have < want) { const np = makePerformer('pilgrim'); if (np) perfGoal(np); }
        }
      }
      /* 小区院子里的人气：按每个小区的面积给名额（3~6 人），谁缺人就给谁补，
         不再全靠随机抽小区，避免有的楼区挤一堆、有的楼区一个人都没有 */
      neighborClock -= dt;
      if (neighborClock <= 0) {
        neighborClock = 1.3 + rnd() * 1.2;
        const ds = (state.districts || []).filter(d => d.w && d.h && yardHasRoom(d));
        if (ds.length && state.hour >= 6 && state.hour < 23) {
          /* 每个小区目前有几个人 */
          const cnt = new Map();
          for (const q of performers) if (q.kind === 'neighbor' && q.yard) cnt.set(q.yard, (cnt.get(q.yard) || 0) + 1);
          /* 找「缺口最大」的小区补人 */
          let pick = null, bestGap = 0;
          for (const d of ds) {
            const gap = districtQuota(d) - (cnt.get(d) || 0);
            if (gap > bestGap) { bestGap = gap; pick = d; }
          }
          if (pick && performers.length < PERF_CAP) {
            const np = makePerformer('neighbor', pick);
            if (np) perfGoal(np);
          }
        }
      }
      /* 渔港外漂着的船 + 岸边钓鱼的人 */
      boatSyncTick(dt);
      /* 渔港：每座 1–2 位钓客 */
      fisherClock -= dt;
      if (fisherClock <= 0) {
        fisherClock = 4 + rnd() * 3;
        const ports = buildings.filter(b => b.type === 'fishingPort');
        if (ports.length && state.hour >= 6 && state.hour < 21) {
          const want = Math.min(3, ports.length);
          const have = performers.filter(q => q.kind === 'fisher').length;
          if (have < want) { const np = makePerformer('fisher'); if (np) perfGoal(np); }
        } else if (!ports.length) {
          /* 没有渔港就把残留的钓客收掉 */
          for (let i = performers.length - 1; i >= 0; i--) {
            const q = performers[i];
            if (q.kind !== 'fisher') continue;
            fisherRigClear(q); q.s.removeSelf(); performers.splice(i, 1);
          }
        }
      }
      /* 高尔夫：球道上挥杆的 + 一两位养护工。一片球场就摆一批人，别只剩管理员 */
      golfClock -= dt;
      if (golfClock <= 0) {
        golfClock = 1.6 + rnd() * 1.4;
        const cs = buildings.filter(b => b.type === 'golf');
        if (cs.length && state.hour >= 7 && state.hour < 19) {
          const wantG = Math.min(10, cs.length + 1);
          const wantK = Math.min(3, cs.length + 1);
          const haveG = performers.filter(q => q.kind === 'golfer').length;
          const haveK = performers.filter(q => q.kind === 'greenkeeper').length;
          if (haveG < wantG) { makeRoom(); const np = makePerformer('golfer'); if (np) perfGoal(np); }
          else if (haveK < wantK) { makeRoom(); const np = makePerformer('greenkeeper'); if (np) perfGoal(np); }
        } else if (!cs.length) {
          /* 球场没了就把球手、养护工收掉 */
          for (let i = performers.length - 1; i >= 0; i--) {
            const q = performers[i];
            if (q.kind !== 'golfer' && q.kind !== 'greenkeeper') continue;
            if (q.club) q.club.removeSelf();
            q.s.removeSelf(); performers.splice(i, 1);
          }
        }
      }
      /* 伐木场 / 采石场 / 煤矿：每座有岗位的场子都要有工人到场里干活（没岗位的场子留一个闲手看着） */
      siteClock -= dt;
      if (siteClock <= 0) {
        siteClock = 1.2 + rnd() * 1;
        const dayNow = (state.hour >= 6 && state.hour < 19);
        for (const kind of ['logger', 'stoneman', 'miner']) {
          const sites = siteOfKind(kind);
          if (!sites.length) continue;
          if (!dayNow) {
            for (let i = performers.length - 1; i >= 0; i--) {
              const q = performers[i];
              if (q.kind !== kind) continue;
              if (q.tool) q.tool.removeSelf();
              q.s.removeSelf(); performers.splice(i, 1);
            }
            continue;
          }
          const isStaffed = b => (Array.isArray(b.workers) ? b.workers.length : (b.workers | 0)) > 0;
          const staffed = sites.filter(isStaffed);
          /* 有岗位的场子逐个派人；一座场子都没有岗位时，留一个闲手站在那儿 */
          const need = staffed.length ? staffed : sites.slice(0, 1);
          for (const b of need) {
            if (performers.some(q => q.site === b)) continue;
            makeRoom();
            if (performers.length >= PERF_CAP) break;
            const np = makePerformer(kind, null, null, b);
            if (np) perfGoal(np);
          }
        }
      }
      /* 居民楼 / 别墅 / 城堡：有人推门出来在楼前走动，再回去（房子越多越热闹） */
      homerClock -= dt;
      if (homerClock <= 0) {
        const dayNow = (state.hour >= 6 && state.hour < 23);
        /* 居民楼常建在草坪上、没有贴路的门牌，门口判定要退到 entrySpot（门 / 楼前空地） */
        const houses = buildings.filter(b => isResidence(b) && entrySpot(b));
        if (dayNow && houses.length) {
          const have = performers.filter(q => q.kind === 'homer').length;
          /* 每栋住宅都要有人在楼前走动（居民楼 / 错层楼 / 叠加楼一座都不落下） */
          const want = Math.min(houses.length, 56);
          if (have < Math.min(want, houses.length) && performers.length < PERF_CAP - 8) {
            makeRoom(); const np = makePerformer('homer', null, pickHomerHouse()); if (np) perfGoal(np);
            homerClock = 0.12 + rnd() * 0.16;
          } else {
            homerClock = 0.7 + rnd() * 0.8;
          }
        } else if (!dayNow) {
          for (let i = performers.length - 1; i >= 0; i--) {
            const q = performers[i];
            if (q.kind !== 'homer') continue;
            q.s.removeSelf(); performers.splice(i, 1);
          }
        }
      }
      ballTick(dt);
      /* 带薪寿命到期的表演者已在上面的循环里清掉 */
      /* 庙会摊位：庙会日摆出来，散会收摊 */
      fairStallTick(dt);
      /* 逛庙会的人：围在摊子前买糖人、听戏 */
      fairgoerClock -= dt;
      if (fairgoerClock <= 0) {
        fairgoerClock = 2.4 + rnd() * 2.2;
        if (isTempleFair() && fairStalls.length && state.hour >= 6 && state.hour < 21) {
          const want = Math.min(4, fairStalls.length * 2);
          const have = performers.filter(q => q.kind === 'fairgoer').length;
          if (have < want) { const np = makePerformer('fairgoer'); if (np) perfGoal(np); }
        }
      }
      /* 有香客正站在庙门口：香炉的烟一直飘 */      for (const pf of performers) {
        if (pf.kind !== 'pilgrim' || !pf.target || pf.target.type !== 'temple' || !(pf.hold > 0)) continue;
        pf.smokeT = (pf.smokeT || 0) + dt;
        if (pf.smokeT > 1.1) { pf.smokeT = 0; templeIncense(pf.target); }
      }
      smokeTick(dt);
      /* 气泡寿命（DOM：每帧跟住锚点，到点删元素） */
      for (let i = liveBubbles.length - 1; i >= 0; i--) {
        const b = liveBubbles[i];
        b.life -= dt;
        if (b.life <= 0) {
          if (b.el) b.el.remove();
          else if (b.s) b.s.removeSelf();
          liveBubbles.splice(i, 1);
          continue;
        }
        placeBubble(b);
      }
      /* 游客 / 货郎移动 */
      for (let i = 0; i < performers.length; i++) {
        const p = performers[i];
        /* 钓鱼的、打球的、养护工都是有寿命的：时间到了就收工走人（后面会补新的） */
        if (p.life > 0) {
          p.life -= dt;
          if (p.life <= 0) { fisherRigClear(p); p.s.removeSelf(); performers.splice(i, 1); i--; continue; }
        }
        if (p.hold > 0) {
          p.hold -= dt; p.moving = false;
          if (p.kind === 'fisher') fisherTick(p, dt);
          /* 站着也要动：球手挥杆、工人抡家伙的动画不能停在原地 */
          if (p.kind === 'golfer') golfPose(p, dt);
          if (p.tool) sitePose(p, dt);
          if (p.hold <= 0) {
            /* 从店里出来：在门口重新显形再挑下一处 */
            if (p.hidden) { p.hidden = false; p.s.visible = true; }
            if (p.kind === 'tourist') {
              p.visits = (p.visits || 0) + 1;
              /* 钱包花完了、或者逛够了 4 处，就离开小镇 */
              if ((p.budget | 0) <= 0 || p.visits >= 4) { p.s.removeSelf(); performers.splice(i, 1); i--; continue; }
            } else if (p.kind === 'pilgrim') {
              p.visits = (p.visits || 0) + 1;
              /* 香客上完香、磕完头就走（一位香客通常拜两处就走人） */
              if (p.visits >= 2) { p.s.removeSelf(); performers.splice(i, 1); i--; continue; }
            } else if (p.kind === 'fairgoer') {
              /* 逛够三个摊子就回家 */
              if ((p.visits || 0) >= 3 || !fairStalls.length) { p.s.removeSelf(); performers.splice(i, 1); i--; continue; }
            } else if (p.kind === 'neighbor') {
              /* 在院子里转够了就回屋（换一拨人，院子里一直有人） */
              if ((p.visits || 0) >= 16) { p.s.removeSelf(); performers.splice(i, 1); i--; continue; }
            } else if (p.kind === 'fisher') {
              /* 继续钓，不换地方 */
              fisherTick(p, 0);
            }
            perfGoal(p);
          }
          continue;
        }
        const g = p.goal;
        const tx = p.tx * T + T / 2, ty = p.ty * T + T / 2;
        const dx = tx - p.px, dy = ty - p.py, d = Math.hypot(dx, dy);
        if (d < 2) {
          p.px = tx; p.py = ty;
          const more = !!(p.path && p.path.length);
          if (p.kind === 'peddler') {
            /* 货郎到点：吆喝一声 */
            if (p.callIdx === 0 || rnd() > 0.4) popBubble(PEDDLER_CALLS[ri(0, PEDDLER_CALLS.length - 1)], p.px, p.py - 34, 3);
            p.callIdx++;
            p.hold = 3.5 + rnd() * 2;
          } else if (p.kind === 'pilgrim' && !more && p.target) {
            /* 到庙门口上香：香炉冒烟，念一句，站久一点 */
            templeIncense(p.target);
            const d0 = venueDoor(p.target) || { x: p.tx, y: p.ty };
            const fairNow = isTempleFair();
            const fairLines = fairNow ? TEMPLE_FAIR_AT : PILGRIM_LINES;
            popBubble(fairLines[ri(0, fairLines.length - 1)], d0.x * T + T / 2, d0.y * T + T / 2 - 34, 3.0);
            p.hold = (fairNow ? 14 : 9) + rnd() * 5;
            continue;
          } else if (p.kind === 'fairgoer' && !more) {
            const st = fairStalls.find(s2 => s2.key === p.stallKey) || fairStalls[0];
            if (st) popBubble(st.lines[ri(0, st.lines.length - 1)], st.x * T + T / 2, st.y * T + T / 2 - 30, 2.6);
            p.visits = (p.visits || 0) + 1;
            p.hold = 3.5 + rnd() * 2.5;
            continue;
          } else if (p.kind === 'golfer' && !more) {
            /* 站位摆好，抡杆——杆头抽下去那一刻白球才飞出去 */
            golfClub(p);
            p.aim = golfAim(p);
            p.swingDur = 0.9;
            p.swingT = p.swingDur;
            p.ballWait = 0.48;
            p.strokes = (p.strokes || 0) + 1;
            p.swingLeft = Math.max(0, (p.swingLeft | 0) - 1);
            /* 站的时间 ＝ 一杆的时间 + 一点点喘息，看起来一直在打，而不是站着发呆 */
            p.hold = p.swingDur + 0.22 + rnd() * 0.26;
            continue;
          } else if (p.kind === 'greenkeeper' && !more) {
            if (rnd() < 0.4) popBubble(GREENKEEPER_LINES[ri(0, GREENKEEPER_LINES.length - 1)], p.px, p.py - 32, 2.4);
            p.hold = 1.4 + rnd() * 1.6;
            continue;
          } else if (p.kind === 'neighbor' && !more) {
            /* 小区居民在院子里站一下，偶尔跟人搭一句（站得久一点，别一直走来走去） */
            p.visits = (p.visits || 0) + 1;
            if (rnd() < 0.55) popBubble(YARD_LINES[ri(0, YARD_LINES.length - 1)], p.px, p.py - 32, 2.8);
            p.hold = 4 + rnd() * 5;
            continue;
          } else if (p.kind === 'logger' || p.kind === 'stoneman' || p.kind === 'miner') {
            /* 到场里开工：家伙抡下去，地上起木屑 / 石粉 / 煤灰 */
            siteTool(p);
            p.swingT = 0.6;
            const dc = SITE_DUST[p.kind];
            for (let i = 0; i < 2; i++) smokePuff(p.px + rnd() * 12 - 6, p.py - 2 - rnd() * 5, dc);
            if (rnd() < 0.4) popBubble(SITE_LINES[p.kind][ri(0, SITE_LINES[p.kind].length - 1)], p.px, p.py - 32, 2.6);
            p.hold = 1.8 + rnd() * 1.4;
            /* 还有下一格就接着走（不然人一到干活位就钉死，永远换不了干活位置） */
            if (more) { const nx = p.path.shift(); p.tx = nx.x; p.ty = nx.y; }
            continue;
          } else if (p.kind === 'homer' && !more) {
            if (p.enterNext) {
              /* 走到楼门口：推门进屋（藏起来一会儿，再出来） */
              p.enterNext = false;
              p.hidden = true; p.s.visible = false;
              p.hold = 3.0 + rnd() * 3.5;
              continue;
            }
            p.visits = (p.visits || 0) + 1;
            if (rnd() < 0.5) popBubble(HOMER_LINES[ri(0, HOMER_LINES.length - 1)], p.px, p.py - 32, 2.6);
            p.hold = 3.0 + rnd() * 3.0;
            p.goHome = rnd() < 0.6;
            continue;
          } else if (!more && p.target) {
            /* 走到场馆门口：玩一会儿、爆金币（钱在推进结算里已算过，这里只演） */
            perfSpend(p);
            p.hold = 4 + rnd() * 3.5;
            /* 室内型的店（饭馆、超市、KTV、旅店…）：游客推门进去，屋里待一会儿再出来 */
            if (!outdoorVenue(p.target) && p.target.type !== 'temple' && !p.target.edge) {
              p.hidden = true;
              p.s.visible = false;
            }
            continue;
          } else {
            p.hold = 3 + rnd() * 3;
          }
          if (more) { const nx = p.path.shift(); p.tx = nx.x; p.ty = nx.y; }
          else perfGoal(p);
        } else {
          p.px += dx / d * p.spd * dt;
          p.py += dy / d * p.spd * dt;
        }
        const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 3 : 2) : (dy > 0 ? 0 : 1);
        p.anim += dt * (d > 2 ? 6 : 1.5);
        const step = d > 2 ? (Math.floor(p.anim) % 4) : 0;
        p.s.texture = vTex[p.lookIdx * FRAMES_PER_LOOK + dir * 4 + step];
        if (p.kind === 'golfer') golfPose(p, dt);
        if (p.tool) sitePose(p, dt);
        /* 干活的工人是站在建筑本体里的：往下压一点，看着像站在门里干活，而不是骑在房顶上 */
        const inY = (p.kind === 'logger' || p.kind === 'stoneman' || p.kind === 'miner') ? 8 : 0;
        p.s.pos(Math.round(p.px) - V_OX, Math.round(p.py) - V_OY + inY);
        p.s.zOrder = Math.round(p.py) + 12;
      }
    }
    /* 初始放一位货郎 */
    setTimeout(() => { ensurePeddler(); spawnPerfWave(2); }, 1200);
    /* 暴露表演层调试接口 */
    window.__PERF = {
      on: PERF_ON,
      count: () => performers.length,
      bubbles: () => liveBubbles.length,
      venues: () => venueList().length,
      stalls: () => fairStalls.map(st => ({ key: st.key, x: st.x, y: st.y })),
      wave: (n) => spawnPerfWave(n || 2),
      list: () => performers.map(p => ({ kind: p.kind, target: p.target ? p.target.type : null, uses: p.venueUses, spent: p.spent | 0, budget: p.budget | 0, visits: p.visits | 0, px: Math.round(p.px), py: Math.round(p.py), tx: p.tx, ty: p.ty })),
      chat: () => doChat(),
      balls: () => balls.length,
      swing: () => performers.filter(p => p.kind === 'golfer').map(p => ({ t: p.goal && (p.goal.x + ',' + p.goal.y), r: p.club ? Math.round(p.club.rotation) : null, left: p.swingLeft | 0, hold: Math.round(p.hold * 10) / 10 })),
      dbg: () => performers.map(p => ({ k: p.kind, tx: p.tx, ty: p.ty, sx: Math.round(p.s.x), sy: Math.round(p.s.y), vis: p.s.visible, tex: !!p.s.texture, z: p.s.zOrder, live: p.s.parent != null }))
    };

    /* ================= 隐藏调试模式（↑↑↓↓←→←→ 解锁） ================= */
    /* 调试层：画格网 / 坐标高亮，压在建筑之上 */
    const debugGrid = new Laya.Sprite();
    debugGrid.zOrder = 7900;
    world.addChild(debugGrid);
    let debugMode = false, editMode = false, fpsWanted = true;
    const DEBUG_CODE = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight'];
    let debugBuffer = [];
    const fpsBadge = document.getElementById('fpsBadge');
    const dbgPanel = document.getElementById('debugPanel');
    const dbgEditInfo = document.getElementById('dbgEditInfo');
    const dbgEditChk = document.getElementById('dbgEditMode');
    const dbgFpsChk = document.getElementById('dbgFps');
    const dbgCoinsNum = document.getElementById('dbgCoinsNum');
    const dbgDayNum = document.getElementById('dbgDayNum');
    const dbgClose = document.getElementById('dbgClose');
    const dbgAddCoins = document.getElementById('dbgAddCoins');
    const dbgAddRes = document.getElementById('dbgAddRes');
    /* 调试模式默认关闭、刷新后也不自动打开；要临时用时按 ↑↑↓↓←→←→ 或加 ?debug=1 */
    try { debugMode = /[?&]debug=1/.test(location.search); } catch (e) { }
    try { localStorage.removeItem('lovehome_laya_debug'); } catch (e) { }

    function drawDebugGrid() {
      debugGrid.graphics.clear();
      if (!editMode) { debugGrid.visible = false; return; }
      /* 每格细网格线 */
      for (let x = 0; x <= COLS; x++) debugGrid.graphics.drawLine(x * T, 0, x * T, H, '#ffffff', 1);
      for (let y = 0; y <= ROWS; y++) debugGrid.graphics.drawLine(0, y * T, W, y * T, '#ffffff', 1);
      /* 悬停格高亮 + 坐标 */
      const hv = state.hoverTile;
      if (hv && hv.x >= 0 && hv.y >= 0 && hv.x < COLS && hv.y < ROWS) {
        debugGrid.graphics.drawRect(hv.x * T, hv.y * T, T, T, null, '#ffd23f', 2);
      }
      debugGrid.visible = true;
    }
    function updateDbgInfo() {
      if (!dbgEditInfo) return;
      if (!editMode) { dbgEditInfo.textContent = '编辑模式未开启。'; return; }
      const hv = state.hoverTile;
      if (!hv) { dbgEditInfo.textContent = '编辑模式 · 移动鼠标或点一个格子看坐标'; return; }
      const t = tileOf(hv.x, hv.y) || {};
      const b = t.b != null ? buildings.find(x => x.id === t.b) : null;
      const bname = b ? (defOf(b.type).name || b.type) : '空地';
      dbgEditInfo.textContent = '格 (' + hv.x + ', ' + hv.y + ') · 地形 ' + (t.t || '?')
        + ' · ' + bname + (b ? ' #' + b.id : '');
    }
    function refreshDebugPanel() {
      if (dbgPanel) dbgPanel.classList.toggle('hidden', !debugMode);
      if (dbgEditChk) dbgEditChk.checked = editMode;
      if (dbgFpsChk) dbgFpsChk.checked = fpsWanted;
      if (dbgCoinsNum) dbgCoinsNum.textContent = Math.floor(state.coins || 0).toLocaleString();
      if (dbgDayNum) dbgDayNum.textContent = state.day;
      if (fpsBadge) fpsBadge.classList.toggle('hidden', !(debugMode && fpsWanted));
      if (fpsEl) fpsEl.style.display = (debugMode && fpsWanted) ? 'block' : 'none';
      drawDebugGrid(); updateDbgInfo();
    }
    function openDebugMode() {
      debugMode = true;
      /* 只在本次会话有效，刷新后回到正常模式 */
      debugBuffer = [];
      refreshDebugPanel();
      toast('调试模式已开启。');
    }
    window.addEventListener('keydown', (e) => {
      const tag = (e.target && e.target.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (DEBUG_CODE.indexOf(e.key) >= 0) {
        debugBuffer.push(e.key);
        while (debugBuffer.length > DEBUG_CODE.length) debugBuffer.shift();
        if (debugBuffer.join('|') === DEBUG_CODE.join('|')) { openDebugMode(); debugBuffer = []; }
      } else debugBuffer = [];
      if ((e.key === 'p' || e.key === 'P') && debugMode) {
        fpsWanted = !fpsWanted; refreshDebugPanel();
      }
      if (e.key === 'Escape' && editMode) { editMode = false; refreshDebugPanel(); }
    });
    if (dbgClose) dbgClose.addEventListener('click', () => { if (dbgPanel) dbgPanel.classList.add('hidden'); });
    if (dbgAddCoins) dbgAddCoins.addEventListener('click', () => {
      if (!debugMode) return;
      state.coins = Math.floor((state.coins || 0) + 100000);
      syncHUD(); refreshDebugPanel(); toast('金币 +100000');
    });
    if (dbgAddRes) dbgAddRes.addEventListener('click', () => {
      if (!debugMode) return;
      state.wood += 500; state.stone += 500; state.coal += 500; state.food += 500;
      syncHUD(); refreshDebugPanel(); toast('木 / 石 / 煤 / 粮 各 +500');
    });
    if (dbgFpsChk) dbgFpsChk.addEventListener('change', (e) => { fpsWanted = !!e.target.checked; refreshDebugPanel(); });
    if (dbgEditChk) dbgEditChk.addEventListener('change', (e) => {
      if (!debugMode) return;
      editMode = !!e.target.checked;
      if (editMode) { state.placing = null; state.renov = null; state.moveSel = null; state.selected = null; renderPanel(); }
      refreshDebugPanel();
      toast(editMode ? '编辑模式已开启，地图显示格坐标。' : '编辑模式已关闭。');
    });
    refreshDebugPanel();

    /* 帧循环 */
    let last = performance.now(), acc = 0, n = 0, fpsShow = '--';
    const __PORT = { fps: '--', people: people.length, buildings: buildings.length, day: state.day, hour: state.hour, coins: state.coins, draws: 0 };
    window.__PORT = __PORT;

    /* ---- 作息驱动 ---- */
    const ROAD_NB = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    /* ---- 农业管理局：农田轮班（原版 farmAdmin） ---- */
    const farmsNow = () => buildings.filter(b => b.type === 'farm');
    let farmCrewClock = 0;
    const bureauNow = () => buildings.find(b => b.type === 'agriBureau') || null;
    /* 原版 farmAdminDefaults：按农田数量推一套班 —— 全镇约三分之一的田配一位照料村民 */
    function farmPlan() {
      const fa = state.farmAdmin || (state.farmAdmin = { auto: true, crew: 0, night: 0, perShift: 0 });
      const nf = farmsNow().length;
      const dCrew = nf ? Math.max(1, Math.ceil(nf / 3)) : 0;
      const dNight = nf ? Math.min(dCrew, Math.max(0, Math.ceil(nf / 12))) : 0;
      if (fa.auto) { fa.crew = dCrew; fa.night = dNight; fa.perShift = dCrew; }
      const maxCrew = Math.max(0, Math.min(nf * 2, people.length));
      fa.crew = Math.max(0, Math.min(maxCrew, fa.crew | 0));
      fa.night = Math.max(0, Math.min(fa.crew, fa.night | 0));
      fa.perShift = Math.max(fa.crew > 0 ? 1 : 0, Math.min(Math.max(1, fa.crew), fa.perShift | 0));
      return fa;
    }
    /* 照料村民的人头：照原版 farmCrew()，是一批被点名下地的人，不是按 id 取模碰运气 */
    const farmCrewPeople = () => people.filter(p2 => p2.farmCrew);
    /* 谁是下地的 */
    const isFarmWorker = (p2) => !!p2.farmCrew;
    /* 点人下地：优先没班上的闲人，按 id 排队，人少了先撤后进来的（原版 syncFarmCrew） */
    function syncFarmCrewPort() {
      const farms = farmsNow();
      const target = farms.length ? farmPlan().crew : 0;
      const farmIds = new Set(farms.map(b => b.id));
      const idleOk = (p2) => !p2.training && (!p2.work || p2.work.type === 'farm' || farmIds.has(p2.work.id));
      let crew = people.filter(p2 => p2.farmCrew);
      for (const p2 of crew) {
        if (target <= 0 || !idleOk(p2)) {
          p2.farmCrew = false; p2.farmTarget = null; p2.farmSpot = null;
          p2.farmWork = 0; p2.farmRest = 0; p2.hold = 0;
          p2.mode = null; p2.path = null; p2.goal = null;
        }
      }
      crew = people.filter(p2 => p2.farmCrew);
      if (crew.length > target) {
        /* 多出来的先撤掉 id 最大的那几个 */
        crew.slice().sort((a, b) => b.idx - a.idx).slice(0, crew.length - target).forEach(p2 => {
          p2.farmCrew = false; p2.farmTarget = null; p2.farmSpot = null;
          p2.farmWork = 0; p2.farmRest = 0; p2.hold = 0;
          p2.mode = null; p2.path = null; p2.goal = null;
        });
      }
      if (farmCrewPeople().length < target) {
        const pool = people.filter(p2 => !p2.farmCrew && idleOk(p2)).sort((a, b) => a.idx - b.idx);
        for (const p2 of pool) {
          if (farmCrewPeople().length >= target) break;
          p2.farmCrew = true;
          if (p2.work && (p2.work.type === 'farm' || farmIds.has(p2.work.id))) p2.work = null;
          p2.farmWork = 0; p2.farmRest = 0; p2.farmTarget = null; p2.farmLast = null;
          p2.farmSpot = null; p2.farmSpotT = 0; p2.farmShift = 10 + rnd() * 6;
          p2.mode = null; p2.path = null; p2.goal = null;
        }
      }
    }
    /* 离 (x,y) 最近的路格（农田常常离路好几格，必须找得到） */
    function nearestRoad(x, y) {
      if (isRoad(x, y)) return { x, y };
      let best = null, bestD = 1e9;
      for (let r = 1; r <= 14 && !best; r++) {
        for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
          if (!isRoad(nx, ny)) continue;
          const d = Math.abs(dx) + Math.abs(dy);
          if (d < bestD) { bestD = d; best = { x: nx, y: ny }; }
        }
      }
      return best;
    }
    function farmDoor(p2) {
      const farms = farmsNow();
      if (!farms.length) return null;
      /* 随机换一块田，不恋战同一块 */
      let pick = farms[ri(0, farms.length - 1)];
      if (farms.length > 1 && p2.lastFarm) {
        let guard = 0;
        while (pick === p2.lastFarm && guard++ < 8) pick = farms[ri(0, farms.length - 1)];
      }
      p2.lastFarm = pick;
      return doorOf(pick) || nearestRoad(pick.x, pick.y) || { x: pick.x, y: pick.y };
    }
    /* ===== 巡田（照原版 chooseFarmJob / farmWalkSpot / 17013-17042 搬） =====
       照料村民是一块一块地管的：在离自己最近的三块田里挑一块，进场后一格一格地挪，
       每格站 2.8–5.4 秒翻几下土，把这块看得差不多了就换下一块，中间只停半拍。 */
    function chooseFarmJobPort(p2) {
      const farms = farmsNow();
      if (!farms.length) { p2.farmTarget = null; return; }
      const key = (b) => Math.hypot((b.x + b.w / 2) * T - p2.px, (b.y + b.h / 2) * T - p2.py);
      /* 已经有人在管的田先跳过：一个人一块，各管各的（实在不够分再重合） */
      const busy = new Set(people.filter(q => q !== p2 && q.farmCrew && q.farmTarget).map(q => q.farmTarget));
      let pool = farms.filter(b => b.id !== p2.farmLast && !busy.has(b.id));
      if (!pool.length) pool = farms.filter(b => b.id !== p2.farmLast);
      const list = (pool.length ? pool : farms).slice().sort((a, b) => key(a) - key(b));
      const near = list.slice(0, Math.min(3, list.length));
      const b = near[ri(0, near.length - 1)];
      p2.farmTarget = b.id;
      p2.farmLast = b.id;
      p2.farmWork = 0; p2.farmRest = 0;
      p2.farmSpot = null; p2.farmSpotT = 0;
      p2.farmShift = 10 + rnd() * 6;
      p2.path = null; p2.goal = null; p2.hold = 0;
    }
    /* 田格（可站人）+ 外圈田埂 */
    function farmSpotPoolPort(b) {
      const rows = [], ring = [];
      if (!b) return { rows, ring };
      for (let x = b.x; x < b.x + b.w; x++) {
        for (let y = b.y; y < b.y + b.h; y++) {
          const t = map[y] && map[y][x];
          if (!t || t.t === 'water') continue;
          rows.push({ x, y });
        }
      }
      for (let x = b.x - 1; x <= b.x + b.w; x++) {
        for (let y = b.y - 1; y <= b.y + b.h; y++) {
          if (x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h) continue;
          if (x < 0 || y < 0 || x >= COLS || y >= ROWS) continue;
          const t = map[y][x];
          if (!t || t.t === 'water' || t.t === 'bridge') continue;
          if (t.b && t.b !== b.id) continue;
          ring.push({ x, y });
        }
      }
      return { rows, ring };
    }
    /* 多数时候站自家田格上干活，偶尔站田埂换个角度；不跟上一格重复 */
    function farmWalkSpotPort(b, p2) {
      const { rows, ring } = farmSpotPoolPort(b);
      const all = (rows.length && (rnd() < 0.75 || !ring.length)) ? rows.concat(ring) : ring.concat(rows);
      if (!all.length) return null;
      const cur = p2 && p2.farmSpot ? p2.farmSpot : null;
      const pool = all.filter(t => !cur || t.x !== cur.x || t.y !== cur.y);
      const list = pool.length ? pool : all;
      return list[ri(0, list.length - 1)];
    }
    /* 翻地的土星子（原版 17019-17025 那串 fx） */
    const dusts = [];
    function farmDust(p2, dt) {
      /* 每个人自己的翻土节奏（原版 v.fxT）：十几个下地的一块冒土星子才像在干活 */
      p2.farmFxT = (p2.farmFxT || 0) + dt;
      if (p2.farmFxT < 0.42) return;
      p2.farmFxT = 0;
      if (dusts.length > 60) return;
      const s = new Laya.Sprite();
      s.graphics.drawRect(0, 0, 2, 2, ['#6b4326', '#8a5a34', '#bfe08a'][ri(0, 2)]);
      world.addChild(s);
      const x = p2.px + (p2.idx % 2 ? 6 : -6), y = p2.py - 2;
      s.pos(Math.round(x), Math.round(y));
      s.zOrder = Math.round(p2.py) + 40;
      dusts.push({ s, x, y, vx: -8 + rnd() * 16, vy: -8 - rnd() * 8, life: 0.5 });
    }
    function dustTick(dt) {
      for (let i = dusts.length - 1; i >= 0; i--) {
        const d = dusts[i];
        d.life -= dt;
        if (d.life <= 0) { d.s.removeSelf(); dusts.splice(i, 1); continue; }
        d.x += d.vx * dt; d.y += d.vy * dt;
        d.s.pos(Math.round(d.x), Math.round(d.y));
        d.s.alpha = Math.min(1, d.life / 0.35);
      }
    }
    /* 只在镜头里画画（和主循环同一套贴图/朝向规则） */
    function paintPersonPort(p2, dt, dx, dy) {
      const vw = viewW() / cam.zoom, vh = viewH() / cam.zoom;
      const on = p2._show === 1 && p2.px > cam.x && p2.px < cam.x + vw && p2.py > cam.y && p2.py < cam.y + vh;
      if (!on) { if (p2.s.visible) p2.s.visible = false; return; }
      if (!p2.s.visible) p2.s.visible = true;
      let dir;
      if (p2.moving) dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 3 : 2) : (dy > 0 ? 0 : 1);
      else dir = p2.faceDir != null ? p2.faceDir : 0;
      p2.anim += dt * (p2.moving ? 6 : 1.5);
      const step = p2.moving ? (Math.floor(p2.anim) % 4) : 0;
      const tk = p2.lookIdx * FRAMES_PER_LOOK + dir * 4 + step;
      if (p2._tk !== tk) { p2.s.texture = vTex[tk]; p2._tk = tk; }
      const ox = Math.round(p2.px) - V_OX, oy = Math.round(p2.py) - V_OY;
      if (p2._ox !== ox || p2._oy !== oy) { p2.s.pos(ox, oy); p2._ox = ox; p2._oy = oy; }
      const zo = Math.round(p2.py);
      if (p2._zo !== zo) { p2.s.zOrder = zo; p2._zo = zo; }
    }
    /* 下地一帧：进场 → 空格挪步 → 站住翻土 → 这块看完换下一块 */
    function farmTick(p2, dt) {
      if (!farmsNow().length) { p2.farmCrew = false; p2.mode = null; return; }
      if (p2.farmRest > 0) {
        p2.farmRest -= dt; p2.moving = false;
        paintPersonPort(p2, dt, 0, 0);
        return;
      }
      let b = p2.farmTarget ? buildings.find(x => x.id === p2.farmTarget) : null;
      if (!b || b.type !== 'farm') {
        chooseFarmJobPort(p2);
        b = p2.farmTarget ? buildings.find(x => x.id === p2.farmTarget) : null;
        if (!b) return;
      }
      if (!p2.farmSpot) { p2.farmSpot = farmWalkSpotPort(b, p2); p2.farmSpotT = 2.8 + rnd() * 2.6; }
      const spot = p2.farmSpot || { x: b.x, y: b.y };
      const tx = spot.x * T + T / 2, ty = spot.y * T + T / 2;
      const dx = tx - p2.px, dy = ty - p2.py, d = Math.hypot(dx, dy);
      if (d > 2) {
        const mv = Math.min(d, p2.spd * dt);
        p2.px += dx / d * mv; p2.py += dy / d * mv;
        p2.moving = true;
        p2.farmDustClock = 0;
        paintPersonPort(p2, dt, dx, dy);
        return;
      }
      /* 站定了：面朝田里翻土 */
      p2.px = tx; p2.py = ty; p2.moving = false;
      p2.faceDir = 0;
      paintPersonPort(p2, dt, 0, 0);
      p2.farmWork = (p2.farmWork || 0) + dt;
      p2.farmSpotT = (p2.farmSpotT || 2.8) - dt;
      farmDust(p2, dt);
      if (p2.farmSpotT <= 0) { p2.farmSpot = null; p2.farmSpotT = 0; }
      if (p2.farmWork >= (p2.farmShift || 12)) {
        p2.farmWork = 0;
        p2.farmRest = 0.2 + rnd() * 0.5;
        p2.farmSpot = null; p2.farmSpotT = 0;
        chooseFarmJobPort(p2);
      }
    }
    /* ===================== 村民跑腿 / 逛设施 / 街口闲聊（照原版 5735-5960、13475-13715 搬） ===================== */
    /* 原版那 20 类「可以进去玩」的场所与台词 */
    const RESIDENT_VISIT_TYPES = ['park','temple','chessRoom','mahjong','ktv','arcade','restaurant','hotpot','bakery','drinks','flowerShop','sportsGear','sportsWear','footMassage','hairSalon','fruitStore','snacks','golf','amusement','racecourse',
      /* 政务 / 公共 / 大型商贸：办事、参观、买东西的都往里走 */
      'school','vocational','police','securities','haoyaMarket','market','logistics','travelAgency','petHospital','ticketBooth','herbShop','hotel','inn','bank','tvStation','techTower','cityHall'];
const VISIT_TEXT = {
  park:{go:'去公园散散步', at:'公园里真凉快', enGo:'Stroll in the park', enAt:'Nice breeze in the park'},
  temple:{go:'去寺庙上炷香', at:'上了炷香，求个平安', enGo:'Pray at the temple', enAt:'Said a prayer'},
  chessRoom:{go:'去棋牌室下盘棋', at:'杀了一盘，痛快', enGo:'Play chess', enAt:'Good game'},
  mahjong:{go:'去打两圈麻将', at:'手气不错', enGo:'Play mahjong', enAt:'Lucky hand'},
  ktv:{go:'去K歌', at:'唱了两嗓子', enGo:'Go sing karaoke', enAt:'Sang a few songs'},
  arcade:{go:'去游戏厅玩两把', at:'玩得挺过瘾', enGo:'Play arcade games', enAt:'Fun games'},
  restaurant:{go:'下馆子', at:'吃得很饱', enGo:'Eat out', enAt:'A full meal'},
  hotpot:{go:'去涮火锅', at:'辣得过瘾', enGo:'Eat hotpot', enAt:'Spicy and good'},
  bakery:{go:'买个面包', at:'面包还热乎', enGo:'Buy bread', enAt:'Warm bread'},
  drinks:{go:'喝杯奶茶', at:'甜度刚好', enGo:'Grab a drink', enAt:'Just right'},
  flowerShop:{go:'去花店看看花', at:'挑了一束花', enGo:'Look at flowers', enAt:'Picked a bouquet'},
  sportsGear:{go:'去挑运动装备', at:'试了双跑鞋', enGo:'Browse sports gear', enAt:'Tried on shoes'},
  sportsWear:{go:'逛逛运动服', at:'挑到件合身的', enGo:'Browse sportswear', enAt:'Found a good fit'},
  footMassage:{go:'去按个脚', at:'一身轻松', enGo:'Foot massage', enAt:'So relaxed'},
  hairSalon:{go:'去理个发', at:'头发清爽多了', enGo:'Get a haircut', enAt:'Fresh haircut'},
  fruitStore:{go:'买点水果', at:'水果挺新鲜', enGo:'Buy fruit', enAt:'Fresh fruit'},
  snacks:{go:'买点零食', at:'嘴馋解决了', enGo:'Buy snacks', enAt:'Snack run done'},
  golf:{go:'去打高尔夫', at:'挥了几杆', enGo:'Play golf', enAt:'A few swings'},
  amusement:{go:'去游乐园玩', at:'玩得像个孩子', enGo:'Visit the amusement park', enAt:'Felt like a kid'},
  racecourse:{go:'去看赛马', at:'看得热血沸腾', enGo:'Watch the races', enAt:'Thrilling race'},
  school:{go:'去学堂接孩子', at:'孩子又认了几个字', enGo:'Pick up the kid at school', enAt:'The kid learned new words'},
  vocational:{go:'去技校听堂课', at:'学了两手机修', enGo:'Attend a class at the trade school', enAt:'Learned some repair skills'},
  police:{go:'去公安局办个证明', at:'跑了一趟总算办成', enGo:'Go to the police station', enAt:'Paperwork done'},
  securities:{go:'去证券公司看行情', at:'红绿一片，心跳', enGo:'Check the market', enAt:'All red and green'},
  haoyaMarket:{go:'去好鸭超市买菜', at:'拎了两袋子回来', enGo:'Shop at Haoya Market', enAt:'Two bags full'},
  market:{go:'去集市上转转', at:'顺手买了点东西', enGo:'Visit the market', enAt:'Bought a few things'},
  logistics:{go:'去物流公司取个包裹', at:'包裹拿到了', enGo:'Pick up a parcel', enAt:'Got the parcel'},
  travelAgency:{go:'去旅行社问问行程', at:'定下了去外地的票', enGo:'Ask about a trip', enAt:'Booked a trip'},
  petHospital:{go:'带猫去打疫苗', at:'猫有点不乐意', enGo:'Take the cat to the vet', enAt:'The cat was not amused'},
  ticketBooth:{go:'去买张门票', at:'票买到了', enGo:'Buy a ticket', enAt:'Got the ticket'},
  herbShop:{go:'去药铺抓副药', at:'药师叮嘱了半天', enGo:'Get herbs at the shop', enAt:'Got some herbs'},
  hotel:{go:'去大酒店订间房', at:'房间挺气派', enGo:'Book a room at the hotel', enAt:'A fancy room'},
  inn:{go:'去酒店住一晚', at:'床挺软', enGo:'Stay at the inn', enAt:'Soft bed'},
  bank:{go:'去银行取点钱', at:'队伍排得挺长', enGo:'Go to the bank', enAt:'Long queue'},
  tvStation:{go:'去电视台录个节目', at:'演播室灯真亮', enGo:'Record a show', enAt:'Bright studio lights'},
  techTower:{go:'去科技大厦谈个合作', at:'这楼的电梯真快', enGo:'Visit the tech tower', enAt:'Fast elevator'},
  cityHall:{go:'去市政府办个手续', at:'窗口办得挺顺', enGo:'Go to city hall', enAt:'Smooth paperwork'}
};
    function visitText(type, at) {
      const t = VISIT_TEXT[type] || { go: '出去转转', at: '逛了逛' };
      return at ? t.at : t.go;
    }
    /* 场馆的「门口」：先按常规 5 格找路，找不到再往外扩到 10 格（公园这类大块头四周全是草地） */
    function venueDoor(b) {
      if (b._vdoor !== undefined) return b._vdoor;
      let best = doorOf(b);
      if (!best) {
        let bestD = 1e9;
        for (let r = 6; r <= 10 && !best; r++) {
          for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
            const x = b.x + dx, y = b.y + dy;
            if (!isRoad(x, y)) continue;
            const d = Math.abs(dx) + Math.abs(dy);
            if (d < bestD) { bestD = d; best = { x: x, y: y }; }
          }
        }
      }
      b._vdoor = best;
      return best;
    }
    function visitFacilities() {
      const out = [];
      for (const b of buildings) {
        if (RESIDENT_VISIT_TYPES.indexOf(b.type) < 0) continue;
        const d = venueDoor(b);
        if (d) out.push({ b: b, door: d });
      }
      return out;
    }
    /* ---- 出门办事：走到设施门口 → 站一会儿说句话 → 回家进屋（原版 errand 三段） ---- */
    /* 香客导演：给庙里派日常香客（烧香、磕头、添香火），跟逛店的排班分开 */
    let templeClock = 2, templeNext = 4;
    function templeCrowdTick() {
      if (state.hour < 6 || state.hour >= 19) return;
      const temples = buildings.filter(b => b.type === 'temple' && venueDoor(b));
      if (!temples.length) return;
      const fair = isTempleFair();
      const here = people.filter(q => q.visit && q.visit.b && q.visit.b.type === 'temple').length;
      if (here >= (fair ? 7 : 2)) return;   /* 平日庙里安静，庙会日才挤 */
      const cands = people.filter(q => !q.visit && !q.talk && q.mode !== 'farm' && q.mode !== 'watch' && q.mode !== 'visit' && q.home);
      if (!cands.length) return;
      const t = pickSparse(temples, b => venueDoor(b), null, 4);
      const door = t ? venueDoor(t) : null;
      if (!door) return;
      /* 只在庙附近住民里挑人：不然从地图另一头走过来要一两分钟，路上看着像瞎逛（庙会日放宽到 22 格，远处的人也会赶来） */
      const nearR = fair ? 22 : 12;
      const near = cands.filter(q => {
        const hd = doorOf(q.home);
        if (!hd) return false;
        return Math.abs(hd.x - door.x) + Math.abs(hd.y - door.y) <= nearR;
      });
      const pool = near.length ? near : cands
        .map(q => { const hd = doorOf(q.home); return { q, d: hd ? Math.abs(hd.x - door.x) + Math.abs(hd.y - door.y) : 99 }; })
        .sort((a, b) => a.d - b.d).slice(0, 8).map(o => o.q);
      const who = pool[ri(0, pool.length - 1)];
      const goLines = fair ? TEMPLE_FAIR_GO : TEMPLE_GO, atLines = fair ? TEMPLE_FAIR_AT : TEMPLE_AT;
      startVisit(who, t, goLines[ri(0, goLines.length - 1)], atLines[ri(0, atLines.length - 1)], (fair ? 14 : 9) + rnd() * 5);
      /* 一半的香客带着家里人一块去，庙门口才有几个人一块拜；庙会日一律成双成对 */
      if (cands.length >= 2 && (fair || rnd() < 0.5)) {
        let mate = who, guard = 0;
        while (mate === who && guard++ < 8) mate = pool[ri(0, pool.length - 1)];
        if (mate && mate !== who) startVisit(mate, t, fair ? '庙会一块去。' : '一块去庙里上香。', atLines[ri(0, atLines.length - 1)], (fair ? 14 : 9) + rnd() * 5);
      }
      /* 庙会日再带一位（一家三口） */
      if (fair && cands.length >= 3 && rnd() < 0.45) {
        const kid = pool[ri(0, pool.length - 1)];
        if (kid && kid !== who) startVisit(kid, t, '庙会上有糖人，我也去。', atLines[ri(0, atLines.length - 1)], 12 + rnd() * 6);
      }
    }
    /* 庙会：每 10 天一开（第 10、20、30… 天），庙门口挤满香客与逛庙会的人 */
    const isTempleFair = () => (state.day | 0) % 10 === 0;
    /* 上香的台词（香客口吻） */
    const TEMPLE_GO = ['去庙里上炷香。', '去拜拜，求个平安。', '庙里该添香火了。', '心里有事，去庙里坐坐。'];
    const TEMPLE_AT = ['上了三炷香。', '香灰满炉了。', '磕了个头，心里踏实。', '求个风调雨顺。', '香火钱放进了功德箱。', '替孙儿求了个平安符。'];
    /* 庙会日（每 10 天一次）的台词：香客、逛会的人都换了说法 */
    const TEMPLE_FAIR_GO = ['今儿庙会，去凑个热闹。', '庙会有戏台，去听听。', '头一炷香得赶早点。', '庙会上有糖人和面人。', '去庙会给孩子求个平安符。'];
    const TEMPLE_FAIR_AT = ['庙会真热闹！', '今年头一炷香我上了。', '这香火，比平时旺。', '庙会上的糖人好吃。', '戏台那出唱得好。', '又磕了三个头。', '人挤人，全是来上香的。'];
    /* 买来的牛羊 / 领养的小动物：跟在村民身后一起走（纯画面，数值在到家时才入账） */
    const carryTexCache = {};
    function carryCanvas(kind) {
      const cv = document.createElement('canvas');
      cv.width = 26; cv.height = 22;
      const c = cv.getContext('2d');
      c.imageSmoothingEnabled = false;
      A.setCtx(c);
      try {
        if (kind === 'cow' || kind === 'chicken') A.drawRanchGlyph(kind, 13, 17, 0, 0);
        else A.drawPetGlyph(kind, 13, 17, 0);
      } catch (e) { }
      return cv;
    }
    async function carryTex(kind) {
      if (!carryTexCache[kind]) carryTexCache[kind] = await texOf(carryCanvas(kind));
      return carryTexCache[kind];
    }
    /* 每帧把「牵着的东西」摆到村民脚边（身后半步） */
    function carryTick() {
      if (!PERF_ON) return;
      for (const p2 of people) {
        const kind = p2.carry || p2.pet;
        const show = !!kind && !p2.inside && p2.s.visible;
        if (!show) { if (p2.carryS && p2.carryS.visible) p2.carryS.visible = false; continue; }
        if (!p2.carryS || p2.carryS._kind !== kind) {
          if (!p2.carryS) { p2.carryS = new Laya.Sprite(); p2.carryS.width = 26; p2.carryS.height = 22; p2.carryS.mouseEnabled = false; (p2.s.parent || perfLayer).addChild(p2.carryS); }
          p2.carryS._kind = kind;
          carryTex(kind).then(t => { if (p2.carryS && p2.carryS._kind === kind) p2.carryS.texture = t; }).catch(() => { });
        }
        p2.carryS.visible = true;
        const dir = p2.dirX === undefined ? 1 : (p2.dirX >= 0 ? 1 : -1);
        p2.carryS.pos(Math.round(p2.s.x - dir * 18), Math.round(p2.s.y + 8));
        p2.carryS.zOrder = p2.s.zOrder - 1;
      }
    }
    /* 村民跑腿结账（照原版 applyVillagerErrand）：买牛买鸡 / 领养流浪动物 */
    function applyVillagerErrand(p2, e, b) {
      if (!e) return;
      if (e.kind === 'adopt') {
        const kind = shelterAdoptOne();
        if (!kind) return;
        p2.pet = kind;
        state.happy = Math.min(100, state.happy + 1);
        if (PERF_ON && typeof popBubble === 'function') popBubble('领养了一只' + (SHELTER_SPECIES_NAME[kind] || '小家伙') + '。', p2.px, p2.py - 58, 2.6);
      } else if (e.kind === 'buy') {
        p2.carry = e.animal === 'cow' ? 'cow' : 'chicken';
        if (PERF_ON && typeof popBubble === 'function') popBubble(e.animal === 'cow' ? '买到一头牛。' : '买到一只鸡。', p2.px, p2.py - 58, 2.6);
      }
    }
    function startVisit(p2, b, go, at, dur, sick, errand) {
      const hd = p2.home && doorOf(p2.home);
      if (hd) {
        p2.tx = hd.x; p2.ty = hd.y;
        p2.px = hd.x * T + T / 2 + rnd() * 28 - 14;
        p2.py = hd.y * T + T / 2 + rnd() * 16 - 9;
      }
      p2.inside = false;
      p2.s.visible = true;
      p2.visit = { b: b, go: go, at: at, dur: dur, sick: !!sick, errand: errand || null, done: false };
      /* 调试用：最近一次出门去了哪类设施（判断香客/逛店有没有排上，不影响玩法） */
      try { window.__LASTVISIT = b ? b.type : null; (window.__VISITLOG = window.__VISITLOG || []).push(b ? b.type : null); if (window.__VISITLOG.length > 200) window.__VISITLOG.shift(); } catch (e) { }
      p2.mode = 'visit';
      p2.hold = 0;
      p2.talk = null;
      p2.path = null;
      p2._ox = null; p2._oy = null; p2._tk = -1;
      planGoal(p2);
      if (PERF_ON && typeof popBubble === 'function' && go) popBubble(go, p2.px, p2.py - 34, 2.6);
    }
    /* 从一堆点里挑一个"离镜头近"的：先看视野内，再看 260px 内，最后随便 */
    function pickNear(list, posOf) {
      if (!list.length) return null;
      const cx = cam.x + viewW() / cam.zoom / 2, cy = cam.y + viewH() / cam.zoom / 2;
      const r = Math.max(viewW(), viewH()) / cam.zoom * 0.6;
      let near = [], mid = [];
      for (const it of list) {
        const p = posOf(it);
        const d = Math.hypot(p.x - cx, p.y - cy);
        if (d < r) near.push(it);
        else if (d < r + 420) mid.push(it);
      }
      const pool = near.length ? near : (mid.length ? mid : list);
      return pool[ri(0, pool.length - 1)];
    }
    /* ===== 楼下活动：住户从楼门里出来，在楼前走动、站一会儿，再回楼里 =====
       居民楼 / 错层楼 / 叠加楼 这些高层楼门口必须看得见人进出（原版楼门口总有人） */
    const YARD_CAP = 26;
    let resYardClock = 0, resYardNext = 2;
    /* 楼外贴着的一圈空地：不是建筑、不是水面，能站人 */
    function yardSpot(b) {
      if (!b) return null;
      const cands = [];
      /* 楼是往上画的：只在楼底那一排和下面一格走动，站到楼上方会被楼体挡住 */
      for (let y = b.y + b.h; y <= b.y + b.h + 1; y++) {
        for (let x = b.x - 2; x < b.x + b.w + 2; x++) {
          if (x < 0 || y < 0 || x >= COLS || y >= ROWS) continue;
          const t = map[y] && map[y][x];
          if (!t || t.b) continue;
          if (t.t === 'water' || t.t === 'river' || t.t === 'pond' || t.t === 'lake' || t.t === 'sea') continue;
          cands.push({ x, y });
        }
      }
      if (!cands.length) return null;
      return cands[ri(0, cands.length - 1)];
    }
    /* 从当前位置走到楼外某个点（先走路网，再迈几步进去） */
    function goYardSpot(p2, spot) {
      if (!spot) return false;
      if (spot.x === p2.tx && spot.y === p2.ty) { p2.goal = spot; p2.path = []; p2.stuck = 0; return true; }
      const dr = nearestRoad(spot.x, spot.y);
      if (!dr) return false;
      let td = [];
      if (!(dr.x === p2.tx && dr.y === p2.ty)) {
        td = roadPath(p2.tx, p2.ty, dr.x, dr.y);
        if (!td) return false;
      }
      p2.goal = spot;
      p2.path = td.concat(stepTiles(dr, spot));
      p2.stuck = 0;
      return true;
    }
    function yardDirector() {
      if (!PERF_ON) return;
      const hh = ((state.hour % 24) + 24) % 24;
      if (hh < 6 || hh >= 22) return;
      let yardN = 0;
      for (const q of people) if (q.mode === 'yard') yardN++;
      if (yardN >= YARD_CAP) return;
      const cands = people.filter(q => q.inside && q.home && isResidence(q.home) &&
        q.mode !== 'yard' && q.mode !== 'farm' && q.mode !== 'visit' && q.mode !== 'watch' && q.mode !== 'work');
      if (!cands.length) return;
      /* 尽量挑现在没人在楼下的楼，让每座楼的门口轮流有人 */
      const busy = new Map();
      for (const q of people) if (q.mode === 'yard' && q.home) busy.set(q.home, (busy.get(q.home) || 0) + 1);
      let pick = null;
      for (let i = 0; i < 30; i++) {
        const q = cands[ri(0, cands.length - 1)];
        if (!busy.get(q.home) || rnd() < 0.22) { pick = q; break; }
      }
      if (!pick) pick = cands[ri(0, cands.length - 1)];
      const b = pick.home;
      const d = doorOf(b);
      if (!d) return;
      pick.tx = d.x; pick.ty = d.y;
      pick.px = d.x * T + T / 2; pick.py = d.y * T + T / 2;
      pick.inside = false; pick.s.visible = true;
      pick.mode = 'yard'; pick.yardExit = false;
      pick.hold = 0; pick.path = null; pick.goal = null;
      pick.talk = null; pick.fromVisit = false;
      pick.workHold = 0; pick.doorWait = 0; pick.porchDone = false;
      pick.moving = false; pick.stuck = 0;
      if (!goYardSpot(pick, yardSpot(b))) { pick.inside = true; pick.s.visible = false; pick.mode = 'indoor'; return; }
      busy.set(b, (busy.get(b) || 0) + 1);
    }
    let visitClock = 0, visitNext = 3;
    function visitDirector() {
      if (!PERF_ON) return;
      if (state.hour < 7 || state.hour >= 19) return;   /* 天黑了各回各家，没人还去逛店（原版夜间不派活） */
      /* 同时最多 4 个人在外面办事：街上有活气，但不成片 */
      /* 同时在外面办事的最多 6 个人（香客不算：庙里的人数由 templeCrowdTick 单独管，
         否则庙会日香客一挤，市政府 / 渔港 / 场馆就永远派不出人） */
      if (people.filter(q => q.visit && !(q.visit.b && q.visit.b.type === 'temple')).length >= 36) return;
      const cands = people.filter(q => !q.visit && !q.talk && q.mode !== 'farm' && q.mode !== 'watch' && q.mode !== 'visit');
      if (!cands.length) return;
      const visits = visitFacilities();
      const clinics = buildings.filter(b => b.type === 'clinic' || b.type === 'hospital');
      const temples = buildings.filter(b => b.type === 'temple' && venueDoor(b));
      const shelters = buildings.filter(b => b.type === 'petShelter');
      const halls = buildings.filter(b => isHallType(b.type));
      const ports = buildings.filter(b => b.type === 'fishingPort' && shoreSpots(b).length);
      const shops = buildings.filter(b => b.type === 'petShop');
      const sickLeft = (state.patients | 0) - people.filter(q => q.visit && q.visit.sick).length;
      const ranches = buildings.filter(b => b.type === 'ranch');
      const shelterHasAnimals = shelters.some(b => shelterAnimalsOf(b).length > 0);
      /* 派活：先按权重抽一个「类别」，再在该类里挑地方。
         以前是一条加权 if/else 链，庙和养殖场一抽就走，市政府 / 电视台 / 科技大厦 / 渔港常年没人 */
      /* 先看现在各处在场的人：哪一类一个人都没有，就把它抽中的权重放大，
         保证市政府、渔港、场馆这些地方轮流有人，不会某一处一整天没人去 */
      const here = {};
      for (const q of people) {
        const bt = q.visit && q.visit.b && q.visit.b.type;
        if (bt) here[bt] = (here[bt] || 0) + 1;
      }
      let hallN = 0, venueN = 0, portN = here.fishingPort || 0;
      for (const k in here) {
        if (isHallType(k)) hallN += here[k];
        else if (VENUE_TYPES[k]) venueN += here[k];
      }
      const bag = [];
      const boost = (n) => (n > 0 ? 1 : 6);
      if (sickLeft > 0 && clinics.length) bag.push({ k: 'clinic', w: 3 });
      if (ranches.length) bag.push({ k: 'ranch', w: 1.4 });
      if (shelters.length && shelterHasAnimals) bag.push({ k: 'adopt', w: 1.2 });
      if (halls.length) bag.push({ k: 'hall', w: 3.4 * boost(hallN) });
      if (temples.length) bag.push({ k: 'temple', w: 0.5 });
      if (ports.length) bag.push({ k: 'port', w: 2.4 * boost(portN) });
      if (visits.length) bag.push({ k: 'venue', w: 2.6 * boost(venueN) });
      if (shelters.length || shops.length) bag.push({ k: 'look', w: 0.8 });
      let cat = null, bagTot = 0;
      for (const it of bag) bagTot += it.w;
      let bagRoll = rnd() * bagTot;
      for (const it of bag) { bagRoll -= it.w; if (bagRoll <= 0) { cat = it.k; break; } }
      if (!cat && bag.length) cat = bag[bag.length - 1].k;
      if (!cat) return;
      if (window.__VDBG) { window.__VDBG[cat] = (window.__VDBG[cat] || 0) + 1; window.__VBAG = bag.map(x => x.k + ':' + x.w).join(','); }
      let pick = null, go = '', at = '', sick = false, dur = 0, errand = null;
      if (cat === 'clinic') {
        pick = pickNear(clinics, function (b) { return { x: b.x * T + b.w * T / 2, y: b.y * T + b.h * T / 2 }; });
        go = ['有点不舒服，去卫生院看看。', '这几天咳得厉害。', '去拿点药，回来还得下地。'][ri(0, 2)];
        at = ['大夫说没大毛病。', '开了药，按时吃。', '打了针，人清爽多了。'][ri(0, 2)];
        sick = true; dur = 6 + rnd() * 4;
      } else if (cat === 'ranch') {
        /* 居民去养殖场买牛买鸡回家（照原版 errand：chicken / cow 轮流） */
        const animal = state.nextBuyAnimal === 'cow' ? 'cow' : 'chicken';
        pick = pickNear(ranches, function (b) { return { x: b.x * T + b.w * T / 2, y: b.y * T + b.h * T / 2 }; });
        go = animal === 'cow' ? '去买一头牛。' : '去买一只鸡。';
        at = animal === 'cow' ? '这头牛,骨架壮实。' : '鸡装在笼里了。';
        dur = 6 + rnd() * 4;
        errand = { kind: 'buy', animal: animal };
      } else if (cat === 'adopt') {
        /* 领养流浪动物（照原版 errand：adopt） */
        pick = pickNear(shelters, function (b) { return { x: b.x * T + b.w * T / 2, y: b.y * T + b.h * T / 2 }; });
        go = '去领养只小动物。';
        at = '就它了，跟我回家。';
        dur = 6 + rnd() * 4;
        errand = { kind: 'adopt' };
      } else if (cat === 'temple') {
        /* 香客：乡亲上庙里烧香，挑一座人少的庙 */
        pick = pickSparse(temples, function (b) { return { x: b.x * T + b.w * T / 2, y: b.y * T + b.h * T / 2 }; });
        go = TEMPLE_GO[ri(0, TEMPLE_GO.length - 1)];
        at = TEMPLE_AT[ri(0, TEMPLE_AT.length - 1)];
        dur = 9 + rnd() * 5;
      } else if (cat === 'hall') {
        /* 市政府 / 镇公所 / 电视台 / 科技大厦…：居民去办事，站在门口台阶上排队 */
        pick = pickSparse(halls, function (b) { const f = frontSpot(b); return f ? { x: f.x, y: f.y } : { x: b.x, y: b.y }; });
        const hallLines = {
          tvStation: [['去电视台录个节目。', '去台里交个片子。', '去看看今天谁上镜。'], ['演播室灯真亮。', '摄像机对着我，紧张。', '导演说我上镜。']],
          techTower: [['去科技大厦问问新设备。', '去坐一趟那高速电梯。', '去谈个技术合作。'], ['楼顶风好大。', '这机房嗡嗡响。', '人家这系统真先进。']],
          powerCo: [['去电力公司交电费。', '去问问线路的事。'], ['这月的电费不便宜。', '总算把线接上了。']],
          gasCo: [['去燃气公司办开户。', '去问问管道装到哪了。'], ['手续比想的快。', '灶上终于有气了。']],
          agriBureau: [['去农业局问问补贴。', '去报一下今年的收成。'], ['今年的粮价还行。', '补贴单子批下来了。']]
        };
        const hl = hallLines[pick.type] || [['去办个证。', '去交个材料。', '去盖个章。', '去问问补贴的事。', '去登记一下门牌。'],
          ['排了半个钟头，总算到我了。', '这章盖得还挺快。', '窗口那姑娘态度不错。', '材料又少一份…', '下回得早点来。']];
        go = hl[0][ri(0, hl[0].length - 1)];
        at = hl[1][ri(0, hl[1].length - 1)];
        dur = 9 + rnd() * 5;
      } else if (cat === 'port') {
        /* 渔港：去看船、买刚上岸的鱼 */
        pick = pickSparse(ports, function (b) { return frontSpot(b) || { x: b.x, y: b.y }; });
        go = ['去渔港看看有没有新到的鱼。', '去港口买条鱼。', '去看看船回来了没。'][ri(0, 2)];
        at = ['这鱼还活蹦乱跳。', '船刚靠岸，腥气足。', '今天的货不错。'][ri(0, 2)];
        dur = 7 + rnd() * 5;
      } else if (cat === 'venue') {
        /* 场馆也按人少的挑：原来优先镜头附近，结果都挤在同一片街区 */
        const v = pickSparse(visits, function (x) { return { x: x.door.x * T + T / 2, y: x.door.y * T + T / 2 }; });
        pick = v.b; go = visitText(v.b.type, false); at = visitText(v.b.type, true);
        dur = 7 + rnd() * 6;
      } else if (cat === 'look') {
        if (shelters.length) { pick = pickNear(shelters, function (b) { return { x: b.x * T + b.w * T / 2, y: b.y * T + b.h * T / 2 }; }); go = '去收容站看看小动物。'; at = '这只小黄猫挺亲人。'; dur = 6 + rnd() * 4; }
        else if (shops.length) { pick = pickNear(shops, function (b) { return { x: b.x * T + b.w * T / 2, y: b.y * T + b.h * T / 2 }; }); go = '去宠物店添点东西。'; at = '买了袋猫粮。'; dur = 5 + rnd() * 4; }
      }
      if (!pick) return;

      /* 挑人：去庙、去办事、去渔港的都优先挑住得近的，不然一路走半小时，庙门口永远是空的 */
      let pool = cands;
      if (pick.type === 'temple' || pick.type === 'fishingPort' || isHallType(pick.type)) {
        const near = cands.filter(q => Math.abs(q.tx - pick.x) + Math.abs(q.ty - pick.y) <= 16);
        if (near.length) pool = near;
      }
      const who = pool[ri(0, pool.length - 1)];
      startVisit(who, pick, go, at, dur, sick, errand);
      /* 一半机会拉个伴：结伴去逛，到了地方两人站并排，才聊得起来 */
      if (cands.length >= 2 && rnd() < 0.55) {
        let mate = who, guard = 0;
        while (mate === who && guard++ < 8) mate = cands[ri(0, cands.length - 1)];
        if (mate && mate !== who) {
          startVisit(mate, pick, go, at, dur + rnd() * 2, sick, null);
          const d = venueDoor(pick);
          if (d) {
            const alt = ROAD_NB.map(function (o) { return { x: d.x + o[0], y: d.y + o[1] }; })
              .filter(function (q) { return isRoad(q.x, q.y); });
            if (alt.length) {
              const q = alt[ri(0, alt.length - 1)];
              mate.goal = { x: q.x, y: q.y };
              const pp = roadPath(mate.tx, mate.ty, q.x, q.y);
              if (pp) mate.path = pp;
            }
          }
        }
      }
    }

    /* ===================== 街口闲聊（原版：两人对聊 4-6 句，全镇不重样） ===================== */
    const NPC_CHAT_ZH = [
  ['东头老李家那口井，今早打上来一条草鱼。', '井里有鱼？', '他家井挨着河，我猜是自己游进去的。', '那这鱼算谁家的？', '算投错胎的。'],
  ['我决定从今天开始减肥。', '你昨天也这么说。', '昨天是预热，今天才是正式。', '那你手里那块红烧肉？', '最后一次告别，得郑重。'],
  ['这雨说下一个礼拜了，一滴没落。', '云在上头开会呢。', '开这么久，议题大概是「下不下」。', '镇长上台都没这么磨。', '所以云比较民主。'],
  ['听说街角要开新饭馆了。', '第三家了。', '镇上就一条街，饭碗倒是越来越多。', '人是越来越会吃了。', '这话听着像夸又像骂。'],
  ['你看见没，老王今天换了双新鞋。', '他媳妇给买的。', '你怎么知道？', '全镇都知道了，就他自己以为我们不知道。', '那他走路挺得意的。', '是啊，踩得跟阅兵一样。'],
  ['我家孩子说长大要当联防队员。', '有志气。', '他说那样可以天天站在街口。', '……就为了站街口？', '他说街口风大，凉快。'],
  ['昨晚广场舞跳到快子时了。', '我梦里全是鼓点。', '你梦里干啥了？', '跟着跳。', '你这梦挺累的。'],
  ['我家那单货说三天到，结果一天半就到了。', '现在骑车那伙计快得很。', '快到我还没想好买啥。', '那就再买一单。', '你这话说得很有道理。'],
  ['去过庙里没有？听说挺灵。', '求什么了？', '求别下雨。', '灵吗？', '灵，第二天就下了。', '……这算灵还是不算。'],
  ['今年这稻子长得比我还高。', '你上回量不是才到腰？', '所以我说它长得快。', '你上回站着，这回蹲着吧。', '别拆穿。'],
  ['隔壁那家早上五点起来劈柴。', '作息好。', '他家是作息好，我家是被作息。', '那你今天怎么还这么精神？', '我习惯了，人形闹钟。'],
  ['路口装了红绿灯，我站那儿看了半天，一辆车没有。', '那它红给谁看？', '红给我看，我老老实实等了一分钟。', '等它变绿？', '等我脑子转过弯。'],
  ['指示牌原来写着「东街菜市」，不知被谁改了。', '改成啥了？', '改成「此处有野猫，请绕行」。', '那你绕吗？', '绕了。那猫确实不客气。'],
  ['水产公司开业那天，鱼是一箱一箱抬进去的。', '活的？', '活的，箱子里还在翻。', '门口围了多少人？', '半条街，跟过年一样。'],
  ['肉类公司门口队伍排到路口了。', '买啥？', '说是新到的货新鲜。', '新鲜到要排一个时辰？', '新不新鲜不知道，反正队排得挺新鲜。'],
  ['科技大厦那面玻璃，下午晃得人睁不开眼。', '我骑车差点撞树上。', '树没事吧？', '树没事，我有事。'],
  ['咱镇是不是该把网弄快点了？', '现在开个页面要转半天。', '转半天还算给面子。', '上回我等到睡着了。', '后来呢？', '我醒了它又不行了。'],
  ['西头那条路挖了又填，填了又挖。', '第三回了吧。', '说是水管一遍、电线一遍、煤气一遍。', '就不能一起挖？', '一起挖显得不够忙。'],
  ['那只黄猫又蹲水产公司门口了。', '等鱼头呢。', '不扔给它？', '扔了，它嫌不新鲜。', '这猫比人还挑。'],
  ['早点摊的豆浆今天稀得能照见人。', '照见谁了？', '照见我自己，一脸不想上班。', '那你还喝完了？', '花钱买的，不能浪费。'],
  ['庙里最近冷清得很，香炉都凉了。', '没人去进香？', '路太绕，人懒得拐进去。', '那把庙门口的路修修？', '这话你得去跟管规划的讲。'],
  ['送快递那小子拐弯都不减速。', '赶时间呗。', '赶时间也得看红绿灯。', '他看吗？', '看，看一眼就过去了。'],
  ['技校又招了一批人。', '学啥的？', '学盖房、学修机器。', '有学做饭的没有？', '有，学完回家还是他妈做。'],
  ['河边钓鱼的老周，一上午一条没钓着。', '他钓的是心情。', '那这心情今天不太好。', '你咋看出来的？', '他把鱼竿折了。'],
  ['花店门口那盆花，标价换了三回。', '涨了还是降了？', '涨一回，降两回。', '那现在是原价？', '现在是个老板自己也不记得的价。'],
  ['晚上街口的灯亮起来，比白天好看。', '红绿灯也在那儿一闪一闪。', '半夜没人它照样换色。', '敬业得很。', '比我有精神。'],
  ['我今天称了一下，比上个月重了。', '秤坏了？', '换了个秤，还是重。', '那可能是衣裳厚了。', '夏天我也这么说的。'],
  ['东街十二号那家，门牌号挂反了。', '这事谁管？', '没人管，看着看着就习惯了。', '那送快递的找得着吗？', '找不到就打电话，反正也听不清。'],
  ['预报说今天有雨。', '现在太阳这么大。', '它说的是酉时。', '酉时我早回家了。', '所以预报从来没错过。'],
  ['隔壁那家嗓门不用扩音器都能传三条街。', '嗓门是天生的。', '天生的也不能天天用。', '你去说过吗？', '说了，他听不见。'],
  ['听说西边要盖新楼，租金要涨。', '涨多少？', '涨到一个我不好意思问的数。', '那你还问？', '我问了，他说你自己想。'],
  /* 吃瓜名场面：街口瓜摊，买瓜的问「这瓜保熟吗」，一句一句往下接 */
  ['哥们，这瓜保熟吗？', '我开水果摊的，能卖给你生瓜蛋子？', '我问你，这瓜保熟吗？', '你是故意找茬是不是？', '那这瓜要是不熟呢？', '不熟你自己吞进去，啊？', '那我先劈一个看看。', '……得，保熟，保熟。', '熟是熟，可你这秤不保准。', '秤我给你抹个零。', '那这瓜我拎走了——萨日朗～'],
];
    function chatSaidList(kind) {
      if (!state.chatSaid) state.chatSaid = { pair: [], solo: [] };
      let g = state.chatSaid[kind];
      if (!Array.isArray(g)) g = state.chatSaid[kind] = [];
      return g;
    }
    function npcChatScriptFor() {
      const pool = NPC_CHAT_ZH;
      const said = chatSaidList('pair');
      if (said.length > pool.length) said.length = 0;
      const cand = [];
      for (let i = 0; i < pool.length; i++) if (said.indexOf(i) < 0) cand.push(i);
      if (!cand.length) return null;   /* 全镇话题说完了：宁可冷场，也不重复 */
      const idx = cand[ri(0, cand.length - 1)];
      said.push(idx);
      return pool[idx];
    }
    const NPC_SOLO_ZH = ['今天天气不错', '钥匙放哪儿了', '菜价又涨了', '咱镇子越来越好', '再干一天就歇',
      '膝盖又不听话了', '那猫又来了', '出门该先吃饭的', '预报说晚上有雨', '谁又把大门敞着了', '还有两天赶集'];
    function npcChatFree(p2) {
      if (!p2 || p2.inside || p2.talk || p2._chatCd > 0) return false;
      if (p2.mode === 'watch') return false;
      /* 在店门口逛着的可以聊；正走在路上办事的不拦 */
      if (p2.visit && !(p2.hold > 0)) return false;
      return true;
    }
    const convos = [];
    function npcChatFace(a, b) {
      const dx = b.px - a.px, dy = b.py - a.py;
      const d = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 2 : 3) : (dy < 0 ? 1 : 0);
      a.faceDir = d;
      a.s.texture = vTex[a.lookIdx * FRAMES_PER_LOOK + d * 4];
      a._tk = -1;
    }
    function npcSay(p2, text, dur) {
      if (PERF_ON && typeof popBubble === 'function') popBubble(text, p2.px, p2.py - 34, dur, true);
      /* 调试留痕：最近说过的闲话（不写进存档） */
      if (!window.__CHAT_LOG) window.__CHAT_LOG = [];
      window.__CHAT_LOG.push(text);
      if (window.__CHAT_LOG.length > 40) window.__CHAT_LOG.shift();
    }
    function npcChatDone(a, b) {
      a.talk = null; b.talk = null;
      a.faceDir = null; b.faceDir = null;
      a._tk = -1; b._tk = -1;
      /* 照原版：聊完这一组，两人各自安静 16~30 秒，街面上不会一组接一组 */
      a._chatCd = 16 + rnd() * 14; b._chatCd = 16 + rnd() * 14;
    }
    function updateChats(dt) {
      for (const p2 of people) if (p2._chatCd > 0) p2._chatCd -= dt;
      if (!convos.length) return;
      const day = state.hour >= 8 && state.hour < 18;
      for (let i = convos.length - 1; i >= 0; i--) {
        const c = convos[i], a = c.a, b = c.b;
        const dead = !day || a.inside || b.inside || a._show !== 1 || b._show !== 1
          || Math.hypot(a.px - b.px, a.py - b.py) > 150;
        if (dead) { npcChatDone(a, b); convos.splice(i, 1); continue; }
        npcChatFace(a, b); npcChatFace(b, a);
        c.t -= dt;
        if (c.t > 0) continue;
        c.idx++;
        if (c.idx >= c.script.length) { npcChatDone(a, b); convos.splice(i, 1); continue; }
        const speaker = (c.idx % 2 === 0) ? a : b;
        const line = String(c.script[c.idx] || '');
        /* 一句一句说完再看下一句：字多的多留一会儿，字少的也不催 */
        const dur = Math.min(7.2, 2.6 + line.length * 0.16);
        npcSay(speaker, line, dur + 1.0);
        /* 说话期间两个人都站着把话说完 */
        a.talk = { t: dur + 1.6 }; b.talk = { t: dur + 1.6 };
        c.t = dur + 0.9 + rnd() * 0.7;
      }
    }
    function ambientChat() {
      if (!PERF_ON) return;
      if (state.hour < 7 || state.hour >= 19) return;   /* 夜里街上没人，也就没人搭话 */
      if (convos.length) return;                        /* 一次只演一组对话 */
      const vx0 = cam.x - 60, vy0 = cam.y - 80;
      const vx1 = cam.x + viewW() / cam.zoom + 60, vy1 = cam.y + viewH() / cam.zoom + 80;
      const pool = [];
      window.__CHATDBG = { why: '', pool: 0, best: -1, convos: convos.length };
      for (const p2 of people) {
        if (!npcChatFree(p2) || p2._show !== 1) continue;
        if (p2.px < vx0 || p2.px > vx1 || p2.py < vy0 || p2.py > vy1) continue;
        pool.push(p2);
        if (pool.length > 90) break;   /* 只看眼前这些，省 CPU */
      }
      window.__CHATDBG.pool = pool.length;
      if (pool.length >= 2) {
        let best = null, bestScore = 1e9;
        for (let i = 0; i < pool.length; i++) {
          for (let j = i + 1; j < pool.length; j++) {
            const a = pool[i], b = pool[j];
            const d = Math.hypot(a.px - b.px, a.py - b.py);
            if (d > 96) continue;
            if (a._mates && a._mates[b.idx] > 0) continue;
            const score = d + (a.moving ? 10 : 0) + (b.moving ? 10 : 0) + rnd() * 12;
            if (score < bestScore) { bestScore = score; best = [a, b]; }
          }
        }
        if (best) {
          const script = npcChatScriptFor();
          if (!script) return;
          const a = best[0], b = best[1];
          a._mates = a._mates || {}; b._mates = b._mates || {};
          a._mates[b.idx] = 50 + rnd() * 40; b._mates[a.idx] = 50 + rnd() * 40;
          a.talk = { t: 1.4 }; b.talk = { t: 1.4 };
          convos.push({ a: a, b: b, script: script, idx: -1, t: 0.3 });
          return;
        }
      }
      /* 周围没人搭话：自己嘀咕一句（全镇不重样，说完就闭嘴） */
      const seen = chatSaidList('solo');
      const cand = [];
      for (let i = 0; i < NPC_SOLO_ZH.length; i++) if (seen.indexOf(i) < 0) cand.push(i);
      if (!cand.length || !pool.length) return;
      const si = cand[ri(0, cand.length - 1)];
      seen.push(si);
      const v = pool[ri(0, pool.length - 1)];
      npcSay(v, NPC_SOLO_ZH[si], 3.6);
      v._chatCd = 9 + rnd() * 7;
    }

    function desiredMode(p2) {
      if (p2.visit) return 'visit';
      const h = (((state.hour + p2.hj) % 24) + 24) % 24;
      const fa = farmPlan();
      if (isFarmWorker(p2)) {
        /* 下地看全镇时辰，不按个人作息偏移：一早该下地的就都在田里 */
        const hh = ((state.hour % 24) + 24) % 24;
        if (hh >= 6 && hh < 20) return 'farm';
        /* 夜里留几个值守：去农业管理局门口站岗 */
        if (p2.wslot % Math.max(1, fa.crew + 1) < fa.night && bureauNow()) return 'watch';
        return 'indoor';
      }
      /* 有班上就去上班、天黑就回家；剩下的都待在楼里，不放到街上溜达 */
      if (h >= 8 && h < 18) {
        if (p2.work && doorOf(p2.work)) return 'work';
        return p2.strollOk ? 'stroll' : 'indoor';   /* 只在街上留几位乡亲，不当满街浪人 */
      }
      return (p2.home && doorOf(p2.home)) ? 'home' : 'indoor';
    }
    /* 小区里的空地（楼与楼之间的院子、楼门口）：非水面、没被建筑占住的格 */
    function districtFreeTile(d) {
      if (!d) return null;
      const cands = [];
      for (let y = d.y; y < d.y + d.h; y++) {
        for (let x = d.x; x < d.x + d.w; x++) {
          const t = map[y] && map[y][x];
          if (!t || t.b) continue;
          if (t.t === 'water' || t.t === 'river' || t.t === 'pond' || t.t === 'lake' || t.t === 'sea') continue;
          cands.push({ x, y });
        }
      }
      if (!cands.length) return null;
      const occ = occupancyMap();
      let best = null, bestS = 1e9;
      for (let i = 0; i < 20; i++) {
        const t = cands[ri(0, cands.length - 1)];
        const s = occAt(occ, t.x, t.y) * 2 + rnd();
        if (s < bestS) { bestS = s; best = t; }
      }
      return best;
    }
    /* 小区里的院子：楼与楼之间的空地，能站人能穿行（进楼格要绕开） */
    function yardFreeFn(d) {
      const inD = (x, y) => x >= d.x && x < d.x + d.w && y >= d.y && y < d.y + d.h;
      return (x, y) => {
        if (!inD(x, y)) return false;
        const t = map[y] && map[y][x];
        if (!t || t.b) return false;
        return !(t.t === 'water' || t.t === 'river' || t.t === 'pond' || t.t === 'lake' || t.t === 'sea');
      };
    }
    /* 直接给「院子里从 A 走到 B」算一条避开楼格的路线 */
    function yardPath(sx, sy, gx, gy, d) {
      if (!d) return null;
      if (sx === gx && sy === gy) return [];
      const free = yardFreeFn(d);
      if (!free(sx, sy) || !free(gx, gy)) return null;
      const key = (x, y) => y * COLS + x;
      const prev = new Map(), seen = new Set([key(sx, sy)]);
      const q = [{ x: sx, y: sy }];
      let head = 0, found = false;
      while (head < q.length && q.length < 600) {
        const c = q[head++];
        if (c.x === gx && c.y === gy) { found = true; break; }
        for (const [ox, oy] of ROAD_NB) {
          const nx = c.x + ox, ny = c.y + oy, k = key(nx, ny);
          if (seen.has(k) || !free(nx, ny)) continue;
          seen.add(k); prev.set(k, key(c.x, c.y));
          q.push({ x: nx, y: ny });
        }
      }
      if (!found) return null;
      const out = [];
      let cur = key(gx, gy);
      const start = key(sx, sy);
      while (cur !== start) {
        const cx2 = cur % COLS, cy2 = (cur - cx2) / COLS;
        out.push({ x: cx2, y: cy2 });
        cur = prev.get(cur);
        if (cur === undefined) return null;
      }
      return out.reverse();
    }
    function goalFor(p2) {
      if (p2.mode === 'visit' && p2.visit) { const d = venueDoor(p2.visit.b) || doorOf(p2.visit.b); if (d) return d; }
      if (p2.mode === 'work') { const d = doorOf(p2.work); if (d) return d; }
      if (p2.mode === 'home') { const d = doorOf(p2.home); if (d) return d; }
      if (p2.mode === 'farm') {
        const fb = p2.farmTarget ? buildings.find(x => x.id === p2.farmTarget && x.type === 'farm') : null;
        if (fb) {
          const d = nearestRoad(fb.x, fb.y) || doorOf(fb);
          if (d) return { x: d.x, y: d.y };
        }
        const d = farmDoor(p2);
        if (d) return d;
      }
      if (p2.mode === 'watch') { const b = bureauNow(); const d = b && doorOf(b); if (d) return d; }
      if (p2.mode === 'stroll') {
        /* 住小区的居民大部分就在自己小区里转：院子里、楼门口都有人，不用全涌到街上 */
        if (p2.home && p2.home.district && rnd() < 0.8) {
          const d = districtById(p2.home.district);
          const t = districtFreeTile(d);
          if (t) return t;
        }
        /* 没小区的独栋住宅：也在自家楼下、门口一带转，别都跑到主干道去 */
        if (p2.home && rnd() < 0.5) {
          const hd = doorOf(p2.home);
          if (hd) {
            for (let i = 0; i < 16; i++) {
              const x = p2.home.x + ri(-3, p2.home.w + 2), y = p2.home.y + ri(-3, p2.home.h + 2);
              const t = map[y] && map[y][x];
              if (!t || t.b) continue;
              if (t.t === 'water' || t.t === 'river' || t.t === 'pond' || t.t === 'lake' || t.t === 'sea') continue;
              return { x, y };
            }
          }
        }
        const q = pickRoadNearHome(p2); return { x: q.x, y: q.y };
      }
      const q = pickRoadTile();
      return { x: q.x, y: q.y };
    }
    /* 闲逛只在镜头附近挑落脚点：别让人走到看不见的犄角旮旯去 */
    function pickRoadNearCam() {
      const cx = cam.x + viewW() / cam.zoom / 2, cy = cam.y + viewH() / cam.zoom / 2;
      let best = null, bestD = 1e9;
      for (let i = 0; i < 36; i++) {
        const t = pickRoadTile();
        const d = Math.hypot(t.x * T + T / 2 - cx, t.y * T + T / 2 - cy);
        if (d < bestD) { bestD = d; best = t; }
      }
      return best || pickRoadTile();
    }
    /* 闲逛落脚点：在自己家附近挑、而且挑人少的格 —— 人流跟着民居铺开，不会半边街空半边街挤 */
    function pickRoadNearHome(p2) {
      const home = p2.home ? doorOf(p2.home) : null;
      const occ = occupancyMap();
      let best = null, bestS = 1e9;
      for (let i = 0; i < 24; i++) {
        const t = pickRoadTile();
        if (home) {
          const dd = Math.abs(t.x - home.x) + Math.abs(t.y - home.y);
          if (dd > 16) continue;
        }
        const s = occAt(occ, t.x, t.y) * 1.6 + rnd() * 1.2 + (home ? (Math.abs(t.x - home.x) + Math.abs(t.y - home.y)) * 0.04 : 0);
        if (s < bestS) { bestS = s; best = t; }
      }
      return best || pickRoadNearCam();
    }
    /* 沿路 BFS 找一条真路径（避免在死胡同里来回打转 / 卡住）
       —— 复用 typed array（不再每次 new + fill），并按起终点缓存结果：
       几百号人往同一扇门走时，绝大多数寻路直接命中缓存 */
    let _pathPrev = new Int32Array(1024), _pathSeen = new Int32Array(1024), _pathStamp = 1;
    const pathCache = new Map();
    let pathCacheKey = '';
    function roadPathRaw(sx, sy, gx, gy) {
      const total = COLS * ROWS;
      if (_pathPrev.length < total) { _pathPrev = new Int32Array(total); _pathSeen = new Int32Array(total); _pathStamp = 1; }
      const prev = _pathPrev, seen = _pathSeen;
      const stamp = ++_pathStamp;
      const keyOf = (x, y) => y * COLS + x;
      const start = keyOf(sx, sy), goal = keyOf(gx, gy);
      const sxq = [start]; seen[start] = stamp;
      let head = 0, found = -1;
      while (head < sxq.length) {
        const cur = sxq[head++];
        if (cur === goal) { found = cur; break; }
        const cx = cur % COLS, cy = (cur - cx) / COLS;
        for (let i = 0; i < 4; i++) {
          const nx = cx + ROAD_NB[i][0], ny = cy + ROAD_NB[i][1];
          if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
          const k = keyOf(nx, ny);
          if (seen[k] === stamp || !isRoad(nx, ny)) continue;
          seen[k] = stamp; prev[k] = cur; sxq.push(k);
        }
      }
      if (found < 0) return null;
      const path = [];
      let c = found;
      while (c !== start) { const cx = c % COLS, cy = (c - cx) / COLS; path.push({ x: cx, y: cy }); c = prev[c]; if (c < 0) return null; }
      path.reverse();
      return path;
    }
    function roadPath(sx, sy, gx, gy) {
      if (!isRoad(sx, sy) || !isRoad(gx, gy)) return null;
      const ck = buildings.length + ':' + state.day;
      if (ck !== pathCacheKey) { pathCacheKey = ck; pathCache.clear(); }
      const k = sx + ',' + sy + '>' + gx + ',' + gy;
      const hit = pathCache.get(k);
      if (hit !== undefined) return hit ? hit.slice() : null;
      const out = roadPathRaw(sx, sy, gx, gy);
      if (pathCache.size > 1200) pathCache.clear();
      pathCache.set(k, out);
      return out ? out.slice() : null;
    }
    function planGoal(p2) {
      /* 人可能正站在田格 / 楼里（不在路上）：先把起点挪到最近的路格，否则寻路永远失败、原地卡死 */
      if (!isRoad(p2.tx, p2.ty)) {
        const s = nearestRoad(p2.tx, p2.ty);
        if (s) { p2.tx = s.x; p2.ty = s.y; }
      }
      let g = goalFor(p2);
      /* 去露天场地（高尔夫/公园/赛马场/游乐场/牧场）办事的：走到门口再迈几步进场，动作在场地里做 */
      const vb = p2.visit && p2.visit.b;
      if (vb && outdoorVenue(vb)) {
        const app = venueApproach(p2.tx, p2.ty, vb);
        if (app && app.path && app.path.length) { p2.goal = app.spot; p2.path = app.path; p2.stuck = 0; return; }
      }
      /* 寺庙：走到庙门口的香炉前，在那儿上香 */
      if (vb && vb.type === 'temple') {
        const sp = praySpot(vb);
        if (sp && !(sp.x === p2.tx && sp.y === p2.ty)) {
          const dr = nearestRoad(sp.x, sp.y);
          if (dr) {
            const td = (dr.x === p2.tx && dr.y === p2.ty) ? [] : roadPath(p2.tx, p2.ty, dr.x, dr.y);
            if (td) { p2.goal = sp; p2.path = td.concat(stepTiles(dr, sp)); p2.stuck = 0; return; }
          }
        }
      }
      /* 市政府 / 镇公所 / 税务局：到门口台阶排队办事 */
      if (vb && isHallType(vb.type)) {
        const sp = frontSpot(vb);
        if (sp && !(sp.x === p2.tx && sp.y === p2.ty)) {
          const dr = nearestRoad(sp.x, sp.y);
          if (dr) {
            const td = (dr.x === p2.tx && dr.y === p2.ty) ? [] : roadPath(p2.tx, p2.ty, dr.x, dr.y);
            if (td) { p2.goal = sp; p2.path = td.concat(stepTiles(dr, sp)); p2.stuck = 0; return; }
          }
        }
      }
      /* 渔港：到岸边看船、买鱼 */
      if (vb && vb.type === 'fishingPort') {
        const sp = shoreSpots(vb);
        if (sp.length) {
          const q = sp[ri(0, sp.length - 1)];
          const dr = nearestRoad(q.x, q.y);
          if (dr) {
            const td = (dr.x === p2.tx && dr.y === p2.ty) ? [] : roadPath(p2.tx, p2.ty, dr.x, dr.y);
            if (td) { p2.goal = q; p2.path = td.concat(stepTiles(dr, q)); p2.stuck = 0; return; }
          }
        }
      }
      /* 其它离路的目标（小区院子里的空地、楼门口、场地边）：沿路走到最近的路口，再迈几步进去 */
      if (g && !isRoad(g.x, g.y)) {
        const dr = nearestRoad(g.x, g.y);
        if (dr) {
          const toDoor = (dr.x === p2.tx && dr.y === p2.ty) ? [] : roadPath(p2.tx, p2.ty, dr.x, dr.y);
          if (toDoor) { p2.goal = g; p2.path = toDoor.concat(stepTiles(dr, g)); p2.stuck = 0; return; }
          g = { x: dr.x, y: dr.y };
        }
      }
      let path = g ? roadPath(p2.tx, p2.ty, g.x, g.y) : null;
      if (path && path.length) { p2.goal = g; p2.path = path; p2.stuck = 0; return; }
      /* 目标这条路走不通：随手挑个路格 */
      const q = pickRoadTile();
      p2.goal = q;
      path = roadPath(p2.tx, p2.ty, q.x, q.y);
      if (path && path.length) { p2.path = path; p2.stuck = 0; return; }
      /* 起点是孤立的格（比如断桥头上）：在附近找一条真能走得通的路，人贴过去再走 */
      let best = null, bestD = 1e9;
      for (let r = 1; r <= 8 && !best; r++) {
        for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          const nx = p2.tx + dx, ny = p2.ty + dy;
          if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
          if (!isRoad(nx, ny)) continue;
          const pp = roadPath(nx, ny, q.x, q.y);
          if (pp && pp.length) {
            const d = Math.abs(dx) + Math.abs(dy);
            if (d < bestD) { bestD = d; best = { x: nx, y: ny, pp }; }
          }
        }
      }
      if (best) { p2.tx = best.x; p2.ty = best.y; p2.path = best.pp; }
      else p2.path = [];
      p2.stuck = 0;
    }
    function leaveBuilding(p2) {
      const d = doorOf(p2.mode === 'home' ? p2.home : p2.work) || { x: p2.tx, y: p2.ty };
      p2.inside = false;
      p2.s.visible = true;
      p2.tx = d.x; p2.ty = d.y;
      p2.px = d.x * T + T / 2; p2.py = d.y * T + T / 2;
      planGoal(p2);
    }
    function pickNextTile(p2) {
      const g = p2.goal;
      const nbrs = ROAD_NB.map(([ox, oy]) => ({ x: p2.tx + ox, y: p2.ty + oy })).filter(p => isRoad(p.x, p.y));
      if (!nbrs.length) { const q = pickRoadTile(); return q; }
      if (!g) return nbrs[ri(0, nbrs.length - 1)];
      /* 贪心：朝门口方向走；同距离时随机，避免所有人挤一条线 */
      let best = null, bestD = 1e9;
      for (const c of nbrs) {
        const d = Math.abs(c.x - g.x) + Math.abs(c.y - g.y) + rnd() * 0.6;
        if (d < bestD) { bestD = d; best = c; }
      }
      return best;
    }
    let crowdHour = -1;
    /* 通勤上限：原版人多时会一大片人同时上下班，这条街上看着像赶集；限流后只留十来个走路的 */
    const MAX_COMMUTERS = 40;
    let commuters = 0;
    let roadWalkers = 0;
    /* 一屏最多画多少人：超出预算的乡亲照常走动、只是不画，性能优先 */
    let MAX_SHOW_PEOPLE = 320;
    window.__SETBUDGET = (n) => { MAX_SHOW_PEOPLE = n; showClock = 1; };
    let showClock = 1;
    function pickShown(x0, y0, x1, y1) {
      const cx = cam.x + (x1 - x0) / 2, cy = cam.y + (y1 - y0) / 2;
      const cand = [];
      for (const p2 of people) {
        if (p2.inside) { p2._show = 0; continue; }
        if (p2.px <= x0 || p2.px >= x1 || p2.py <= y0 || p2.py >= y1) { p2._show = 0; continue; }
        cand.push(p2);
      }
      roadWalkers = cand.length;
      if (cand.length > MAX_SHOW_PEOPLE) {
        cand.sort((a, b) => ((a.px - cx) * (a.px - cx) + (a.py - cy) * (a.py - cy)) - ((b.px - cx) * (b.px - cx) + (b.py - cy) * (b.py - cy)));
        for (let i = MAX_SHOW_PEOPLE; i < cand.length; i++) cand[i]._show = 0;
        cand.length = MAX_SHOW_PEOPLE;
      }
      for (const p2 of cand) p2._show = 1;
      /* 真从显示列表里摘掉 / 挂回：Laya 每帧要遍历并排序子节点，留 600 个空壳一样吃帧 */
      for (const p2 of people) {
        const want = p2._show === 1 && !p2.inside;
        if (want && !p2.s.parent) world.addChild(p2.s);
        else if (!want && p2.s.parent) p2.s.removeSelf();
      }
    }
    let jsAvg = 0, tuneClock = 0;
    let chatClock = 0, chatNext = 3;
    let bootedFrame = 0;
    Laya.timer.frameLoop(1, null, () => {
      /* 首帧真画出来了才收加载层：前面几帧留着挡黑屏 */
      if (bootedFrame < 6) {
        bootedFrame++;
        if (bootedFrame === 2 && window.__LOAD) window.__LOAD.step(88);
        if (bootedFrame === 6 && window.__LOAD) window.__LOAD.done();
      }
      const jsT0 = performance.now();
      const now = jsT0;
      /* 夜里：灯位/建筑变了才重烘夜幕（签名一致时直接跳过） */
      if (nightNow()) refreshNightLayer();
      const dt = Math.min(0.05, (now - last) / 1000) || 0.016;
      last = now;
      const hourChanged = state.hour !== crowdHour;
      if (hourChanged) {
        crowdHour = state.hour;
        housesList = buildings.filter(isResidence);
        worksList = buildings.filter(b => ((FullArt.BUILD[b.type] || {}).jobs || 0) > 0);
      }
      /* 视野剔除 + 渲染预算：屏幕外/超量的人只跑逻辑不画，人再多帧率也不塌 */
      const vw0 = viewW() / cam.zoom, vh0 = viewH() / cam.zoom;
      const vx0 = cam.x - 60, vy0 = cam.y - 80, vx1 = cam.x + vw0 + 60, vy1 = cam.y + vh0 + 80;
      /* 表演导演：病号去卫生院、客人去宠物店 / 收容站（纯表演，不碰数值） */
      /* 楼下活动导演：住户不断从楼门里出来、在楼前站一会儿、再回楼里 */
      resYardClock += dt;
      if (resYardClock > resYardNext) {
        resYardClock = 0;
        resYardNext = 1.0 + rnd() * 1.2;
        try { yardDirector(); } catch (e) { }
      }
      visitClock += dt;
      if (visitClock > visitNext) {
        visitClock = 0;
        visitNext = 0.8 + rnd() * 1.2;   /* 原版 errandT = 4~8 秒派一个，这里再勤一点，街上才有人气 */
        try { visitDirector(); } catch (e) { /* 表演层出错不影响主循环 */ }
      }
      /* 香客导演：庙里有庙会一样的日常 —— 隔一会儿就有人去上香（跟逛店分开排，庙才不会空着） */
      templeClock += dt;
      if (templeClock > templeNext) {
        templeClock = 0;
        templeNext = isTempleFair() ? (2.4 + rnd() * 2) : (7 + rnd() * 6);
        try { templeCrowdTick(); } catch (e) { }
      }
      chatClock += dt;
      try { updateChats(dt); } catch (e) { /* 闲聊出错也不影响主循环 */ }
      if (chatClock > chatNext) {
        chatClock = 0;
        /* 聊天的节奏放慢：一组说完歇够了，才可能有下一组 */
        chatNext = 5.5 + rnd() * 4.5;
        try { ambientChat(); } catch (e) { }
      }
      edgeTickAt += dt;
      if (edgeTickAt > 0.25) { edgeTickAt = 0; edgeAnimTick(); }
      showClock += dt;
      if (showClock > 0.45) { showClock = 0; pickShown(vx0, vy0, vx1, vy1); }
      for (const p2 of people) {
        if (hourChanged || p2.mode == null) {
          /* 房子/工厂被拆了，重新挂一个 */
          if (p2.home && buildings.indexOf(p2.home) < 0) p2.home = housesList[0] || null;
          if (p2.work && buildings.indexOf(p2.work) < 0) p2.work = null;
          if (!p2.work && !p2.farmCrew && worksList.length) p2.work = worksList[p2.wslot % worksList.length];
          if (!p2.home && housesList.length) p2.home = housesList[p2.wslot % housesList.length];
          const want = desiredMode(p2);
          if (want !== p2.mode) {
            p2.mode = want;
            p2.workHold = 0; p2.workEntered = false;
            p2.doorWait = 0; p2.porchDone = false;
            if (p2.commuting) { p2.commuting = false; commuters = Math.max(0, commuters - 1); }
            if (want === 'indoor') {
              /* 没班上、也不出门办事：待在楼里，街上不留闲人 */
              p2.inside = true; p2.s.visible = false; p2.path = null; p2.goal = null; p2.moving = false;
            } else if (want === 'work' || want === 'home') {
              const dest = want === 'work' ? p2.work : p2.home;
              const d = dest && doorOf(dest);
              if (!d) {
                p2.inside = true; p2.s.visible = false; p2.path = null; p2.goal = null; p2.moving = false;
              } else if (p2.inside && commuters < MAX_COMMUTERS) {
                commuters++;
                p2.commuting = true;
                leaveBuilding(p2);
              } else if (p2.inside) {
                /* 路上已经够多人：当他已经到了，直接进屋（屋里看不到，街上不添人） */
                p2.inside = true; p2.s.visible = false; p2.path = null; p2.goal = null; p2.moving = false;
              } else {
                planGoal(p2);
              }
            } else if (p2.inside) { leaveBuilding(p2); }
            else { planGoal(p2); }
          }
        }
        if (p2.inside) continue;
        /* 正在跟人聊天：站着把话说完，不乱走 */
        if (p2.talk) {
          p2.talk.t -= dt;
          p2.moving = false;
          if (p2.talk.t <= 0) { p2.talk = null; p2.faceDir = null; p2._tk = -1; }
          continue;
        }
        /* 上班到门口办事：驻留一会儿再进屋（纯表演） */
        if (p2.mode === 'work' && p2.workHold > 0) {
          p2.workHold -= dt; p2.moving = false;
          if (p2.workHold <= 0) {
            p2.workHold = 0; p2.workEntered = true; p2.inside = true; p2.s.visible = false;
            if (p2.commuting) { p2.commuting = false; commuters = Math.max(0, commuters - 1); }
          }
          continue;
        }
        /* 在自家楼门口站着透口气：站够了再进屋 */
        if (p2.doorWait > 0) {
          p2.doorWait -= dt; p2.moving = false;
          if (p2.doorWait <= 0) { p2.doorWait = 0; p2.path = null; }
          continue;
        }
        /* 专门去一处：站够时间就回去，mode 置空会重算作息 */
        if (p2.mode === 'visit' && p2.hold > 0) {
          p2.hold -= dt; p2.moving = false;
          /* 办事的推门进出：台阶上站一会儿 → 闪进屋里（看不见）→ 办完再出来说一句 */
          if (p2.ioGo) {
            p2.ioT = (p2.ioT || 0) + dt;
            if (p2.ioPhase === 0 && p2.ioT > 1.6) {
              p2.ioPhase = 1;
              p2.s.visible = false;
            } else if (p2.ioPhase === 1 && p2.ioT > 4.4) {
              p2.ioPhase = 2;
              p2.s.visible = true;
              if (PERF_ON && typeof popBubble === 'function' && p2.visit && p2.visit.at && rnd() < 0.75) {
                popBubble(p2.visit.at, p2.px, p2.py - 34, 2.6);
              }
            }
            /* 兜底：办完的人绝不许一直隐身 */
            if (p2.ioPhase === 2 && !p2.s.visible) p2.s.visible = true;
          }
          /* 上香中的：香炉一直冒烟 */
          if (p2.praying) {
            p2.praySmoke = (p2.praySmoke || 0) + dt;
            if (p2.praySmoke > 1.2 && p2.visit && p2.visit.b) { p2.praySmoke = 0; templeIncense(p2.visit.b); }
          }
          if (p2.hold <= 0) {
            p2.hold = 0; p2.visit = null;
            p2.praying = false;
            p2.ioGo = false; p2.ioT = 0; p2.ioPhase = 0;
            /* 办完事一定显形再走：进门那一下可能还藏着 */
            p2.s.visible = true;
            /* 从屋里出来：先回到门口显形，再上路回家 */
            if (p2.inside) { p2.inside = false; p2.s.visible = true; }
            /* 逛完回家（原版 errand 的回程）：到家门口再进屋 */
            p2.fromVisit = true;
            p2.mode = (p2.home && doorOf(p2.home)) ? 'home' : 'indoor';
            if (p2.mode === 'indoor') { p2.inside = true; p2.s.visible = false; p2.fromVisit = false; }
            else planGoal(p2);
          }
          continue;
        }
        /* 楼下活动：站一会儿 → 要么换个地方继续逛，要么走回楼门进屋 */
        if (p2.mode === 'yard' && p2.hold > 0) {
          p2.hold -= dt; p2.moving = false;
          if (p2.hold <= 0) {
            p2.hold = 0;
            const dd = p2.home && doorOf(p2.home);
            const goAnother = !p2.yardExit && rnd() < 0.55;
            const sp = goAnother ? yardSpot(p2.home) : null;
            if (sp && goYardSpot(p2, sp)) {
              /* 换个位置接着逛 */
            } else if (dd && goYardSpot(p2, dd)) {
              p2.yardExit = true;      /* 走回楼门口，到了就进屋 */
            } else {
              p2.inside = true; p2.s.visible = false; p2.mode = 'indoor';
              p2.path = null; p2.goal = null; p2.yardExit = false; p2.moving = false;
            }
          }
          continue;
        }
        /* 闲逛到场所驻留：逛一会儿再去下一处 */
        if (p2.mode === 'stroll' && p2.hold > 0) {
          p2.hold -= dt; p2.moving = false;
          if (p2.hold <= 0) { p2.hold = 0; planGoal(p2); }
          continue;
        }
        /* 下地：先沿路走到这块田附近，再由 farmTick 一格一格地管过去 */
        if (p2.mode === 'farm') {
          let fb = p2.farmTarget ? buildings.find(x => x.id === p2.farmTarget && x.type === 'farm') : null;
          if (!fb) {
            chooseFarmJobPort(p2);
            fb = p2.farmTarget ? buildings.find(x => x.id === p2.farmTarget && x.type === 'farm') : null;
          }
          if (fb && Math.hypot((fb.x + fb.w / 2) * T - p2.px, (fb.y + fb.h / 2) * T - p2.py) < 120) {
            farmTick(p2, dt);
            continue;
          }
          /* 还远：goal 指向这块田最近的路格，沿路走过去 */
          if (fb && p2.farmGoalFor !== fb.id) { p2.farmGoalFor = fb.id; planGoal(p2); }
        }
        /* 夜里值守：在管理局门口站一会儿 */
        if (p2.mode === 'watch' && p2.hold > 0) {
          p2.hold -= dt;
          p2.moving = false;
          if (p2.hold <= 0) { p2.hold = 0; planGoal(p2); }
          continue;
        }
        const g = p2.goal;
        const tx = p2.tx * T + T / 2, ty = p2.ty * T + T / 2;
        const dx = tx - p2.px, dy = ty - p2.py;
        const d = Math.hypot(dx, dy);
        if (d < 2) {
          p2.px = tx; p2.py = ty;
          /* 楼下活动：到点站一会儿（楼门口靠着门框、跟邻居搭两句话），逛够了回屋 */
          if (g && p2.tx === g.x && p2.ty === g.y && p2.mode === 'yard') {
            if (p2.yardExit) {
              p2.inside = true; p2.s.visible = false; p2.mode = 'indoor';
              p2.moving = false; p2.path = null; p2.goal = null; p2.yardExit = false;
            } else {
              p2.hold = 4 + rnd() * 7;
              p2.moving = false; p2.path = null;
              if (PERF_ON && typeof popBubble === 'function' && rnd() < 0.4) {
                popBubble(YARD_LINES[ri(0, YARD_LINES.length - 1)], p2.px, p2.py - 34, 2.4);
              }
            }
            continue;
          }

          if (g && p2.tx === g.x && p2.ty === g.y && p2.mode === 'work' && !p2.workHold && !p2.workEntered) {
            p2.workHold = 3 + rnd() * 4;
            p2.moving = false;
            /* 在岗台词：让「这座建筑里有对应工种在做事」看得见（纯表演，不碰数值） */
            if (PERF_ON && typeof popBubble === 'function') {
              const wtype = p2.work ? p2.work.type : 'default';
              const pool = WORK_CHATTER[wtype] || WORK_CHATTER.default;
              popBubble(pool[ri(0, pool.length - 1)], p2.px, p2.py - 34, 2.4);
            }
            continue;
          }
          if (g && p2.tx === g.x && p2.ty === g.y && (p2.mode === 'work' || p2.mode === 'home')) {
            /* 回家的人先在楼门口站一会儿（一部分人），楼道口有人靠着门框、跟邻居搭句话 */
            if (p2.mode === 'home' && p2.porchOk && !p2.porchDone) {
              p2.porchDone = true;
              p2.doorWait = 2.5 + rnd() * 4.5;
              p2.moving = false; p2.path = null;
              p2.faceWork = true;
              if (PERF_ON && typeof popBubble === 'function' && rnd() < 0.45) {
                popBubble(YARD_LINES[ri(0, YARD_LINES.length - 1)], p2.px, p2.py - 34, 2.2);
              }
              continue;
            }
            p2.inside = true;
            p2.workEntered = true;
            p2.s.visible = false;
            p2.moving = false;
            p2.path = null;
            if (p2.commuting) { p2.commuting = false; commuters = Math.max(0, commuters - 1); }
            /* 逛完回家的：进门时招呼一声（买了牛羊的，到家才进圈） */
            if (p2.mode === 'home' && p2.fromVisit) {
              p2.fromVisit = false;
              let say = '回来了。';
              if (p2.carry) {
                const animal = p2.carry === 'cow' ? 'cow' : 'chicken';
                state.livestock = state.livestock || { chicken: 0, cow: 0 };
                state.livestock[animal] = (Number(state.livestock[animal]) || 0) + 1;
                state.nextBuyAnimal = animal === 'chicken' ? 'cow' : 'chicken';
                p2.carry = null;
                say = animal === 'cow' ? '牛牵进圈了。' : '鸡放进笼了。';
              } else if (p2.pet) {
                say = '小' + (SHELTER_SPECIES_NAME[p2.pet] || '家伙') + '到家啦。';
                p2.pet = null;
              }
              if (PERF_ON && typeof popBubble === 'function') popBubble(say, p2.px, p2.py - 34, 2.0);
            }
            continue;
          }
          /* 专门去一处（看病 / 买东西 / 上学）：进屋办事，屋里的人只留一句话飘在门脸上 */
          if (g && p2.tx === g.x && p2.ty === g.y && p2.mode === 'visit' && !(p2.hold > 0)) {
            p2.hold = (p2.visit && p2.visit.dur) || 6;
            p2.moving = false; p2.path = null; p2.faceWork = true;
            /* 办事的：先说出自己来办什么事，再推门进去、办完再出来（门口来回进出一次） */
            const vb0 = p2.visit && p2.visit.b;
            p2.ioGo = false; p2.ioT = 0; p2.ioPhase = 0;
            if (vb0 && isHallType(vb0.type)) {
              p2.ioGo = true;
              p2.hold += 4;
              const what = hallWhat(vb0.type);
              if (PERF_ON && typeof popBubble === 'function') {
                if (what && rnd() < 0.7) popBubble(what, p2.px, p2.py - 34, 2.8);
                else if (p2.visit.at) popBubble(p2.visit.at, p2.px, p2.py - 34, 2.8);
              }
            } else if (PERF_ON && typeof popBubble === 'function' && p2.visit && p2.visit.at) {
              popBubble(p2.visit.at, p2.px, p2.py - 34, 2.8);
            }
        /* 到庙里上香的：门口香炉冒烟，人跪下磕头 */
        if (p2.visit && p2.visit.b && p2.visit.b.type === 'temple') {
          templeIncense(p2.visit.b);
          p2.praying = true;
          p2.praySmoke = 0;
          p2.faceWork = false;
          p2.faceDir = 1;   /* 面朝庙（朝北） */
        }
            /* 室内型的（店铺、卫生院、学堂、收容站…）：人真的进门里去，别戳在门口。
               办事类公共建筑（市政府/电视台/科技大厦…）留在门口台阶上排队，看得见人进出 */
            const vb3 = p2.visit && p2.visit.b;
            if (vb3 && isHallType(vb3.type)) {
              p2.faceDir = 1;               /* 面朝大门（朝北） */
              p2.faceWork = true;
            }
            if (vb3 && !outdoorVenue(vb3) && vb3.type !== 'temple' && !vb3.edge && !isHallType(vb3.type)) {
              p2.inside = true;
              p2.s.visible = false;
            }
            /* 到了才结账（照原版 applyVillagerErrand：买牛买鸡 / 领养流浪动物） */
            if (p2.visit && p2.visit.errand && !p2.visit.done) {
              p2.visit.done = true;
              applyVillagerErrand(p2, p2.visit.errand, p2.visit.b);
            }
            continue;
          }
          /* 管理局门口：站定值守一会儿 */
          if (g && p2.tx === g.x && p2.ty === g.y && p2.mode === 'watch') {
            p2.hold = 10 + rnd() * 6;
            p2.moving = false;
            p2.path = null;
            p2.faceWork = true;
            continue;
          }
          if (p2.path && p2.path.length) {
            const nxt = p2.path.shift();
            p2.tx = nxt.x; p2.ty = nxt.y; p2.moving = true;
          } else {
            /* 到了消费 / 旅游场所门口：驻留「逛一会儿」再换地方，减少无目的来回走 */
            if (p2.mode === 'stroll') {
              p2.hold = 3 + rnd() * 5;
              p2.moving = false;
              p2.venue = null;
            } else {
              /* 路线走完但没到门口（或闲逛到点）：重新规划 */
              planGoal(p2);
            }
          }
          p2.stuck++;
          if (p2.stuck > 30) planGoal(p2);
        } else {
          p2.px += dx / d * p2.spd * dt;
          p2.py += dy / d * p2.spd * dt;
          p2.moving = true;
        }
        /* 出屏 / 超预算的人只跑逻辑，不动贴图 */
        const onScreen = p2._show === 1 && p2.px > vx0 && p2.px < vx1 && p2.py > vy0 && p2.py < vy1;
        if (!onScreen) {
          if (p2.s.visible) p2.s.visible = false;
          continue;
        }
        if (!p2.s.visible) p2.s.visible = true;
        const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 3 : 2) : (dy > 0 ? 0 : 1);
        p2.anim += dt * (p2.moving ? 6 : 1.5);
        const step = p2.moving ? (Math.floor(p2.anim) % 4) : 0;
        const tk = p2.lookIdx * FRAMES_PER_LOOK + dir * 4 + step;
        if (p2._tk !== tk) { p2.s.texture = vTex[tk]; p2._tk = tk; }
        const ox = Math.round(p2.px) - V_OX;
        /* 上香磕头：在庙门口前轻微起伏 */
        let bob = 0;
        if (p2.praying) bob = Math.abs(Math.sin(performance.now() / 260)) * 2.2;
        const oy = Math.round(p2.py + bob) - V_OY;
        if (p2._ox !== ox || p2._oy !== oy) { p2.s.pos(ox, oy); p2._ox = ox; p2._oy = oy; }
        const zo = Math.round(p2.py);
        if (p2._zo !== zo) { p2.s.zOrder = zo; p2._zo = zo; }
      }
      /* 圣诞老人巡游 + 巡鹿跟随 + 偶尔喊一嗓子 */
      if (santaActors.length && santaPath) {
        santaT += dt * 26;
        let lead = { x: 0, y: 0 };
        for (let i = 0; i < santaActors.length; i++) {
          const a = santaActors[i];
          const dist = santaT - a.lag;
          const p = santaPath.posAt(dist);
          const nx = santaPath.posAt(dist + 3);
          const dx2 = nx.x - p.x, dy2 = nx.y - p.y;
          a.dir = Math.abs(dx2) > Math.abs(dy2) ? (dx2 > 0 ? 3 : 2) : (dy2 > 0 ? 0 : 1);
          a.anim += dt * 5;
          a.s.texture = (a.kind === 'santa' ? santaTex : deerTex)[a.dir * 2 + (Math.floor(a.anim) % 2)];
          a.x = p.x; a.y = p.y;
          if (i === 0) lead = p;
          if (a.kind === 'santa') a.s.pos(Math.round(p.x) - 17, Math.round(p.y) - 39);
          else a.s.pos(Math.round(p.x) - 17, Math.round(p.y) - 26);
          a.s.zOrder = Math.round(p.y) + (a.kind === 'santa' ? 3 : 1);
        }
        /* 边走边送礼物：每隔一小会儿往街边放一份，偶尔放到某家门口 */
        santaGiftClock -= dt;
        if (santaGiftClock <= 0) {
          santaGiftClock = 2.1 + Math.random() * 1.6;
          let giftX = lead.x + (Math.random() * 26 - 13);
          let giftY = lead.y + 6 + (Math.random() * 10 - 5);
          const toDoor = santaGiftDoors.length && Math.random() < 0.35;
          if (toDoor) {
            /* 挑一处门口，礼物落在台阶前；门口轮着换，全镇都能收到 */
            const d0 = santaGiftDoors[(santaGiftIdx * 7 + 3) % santaGiftDoors.length];
            giftX = d0.x * T + T / 2; giftY = d0.y * T + T - 4;
            dropSantaGift(giftX, giftY, true);
          } else {
            dropSantaGift(giftX, giftY, false);
          }
          /* 附近的人收到了：道个谢（就近一位，别一窝蜂） */
          if (PERF_ON && Math.random() < 0.45) {
            let near = null, bd = 1e9;
            for (const q of performers) {
              const dd = Math.hypot(q.px - giftX, q.py - giftY);
              if (dd < bd) { bd = dd; near = q; }
            }
            if (near && bd < 56 && typeof popBubble === 'function') {
              popBubble(GIFT_THANKS[ri(0, GIFT_THANKS.length - 1)], near.px, near.py - 34, 2.2);
            }
          }
        }
        if (santaMsg) {
          santaMsgT -= dt;
          if (santaMsgT <= 0) { santaMsg.removeSelf(); santaMsg = null; }
          else {
            santaMsg.pos(Math.round(lead.x) - Math.round(santaMsg.width / 2), Math.round(lead.y) - 62);
            santaMsg.zOrder = 5002;
          }
        } else {
          santaMsgClock -= dt;
          if (santaMsgClock <= 0) {
            santaMsgClock = 9 + Math.random() * 4;
            if (santaBubbles.length) {
              const bub = santaBubbles[santaBubbleIdx++ % santaBubbles.length];
              santaMsg = new Laya.Sprite();
              santaMsg.texture = bub.tex;
              santaMsg.width = bub.w; santaMsg.height = bub.h;
              world.addChild(santaMsg);
              santaMsgT = 2.6;
              window.__SANTA_MSG = bub.txt;
            }
          }
        }
      }
      /* 礼物的落地爆闪、彩屑、暖光（统一在 giftFx 一个节点里画） */
      if (santaGiftFx || santaGifts.length) { giftFxNode(); drawSantaGifts(dt); }
      /* 水面波纹：按整段水面画连续起伏的细波，随时间横向推移、明暗起伏 */
      if (waterRuns.length) {
        const g2 = waterLayer.graphics;
        g2.clear();
        const tsec = performance.now() / 1000;
        const wx0 = cam.x - T, wy0 = cam.y - T;
        const wx1 = cam.x + viewW() / cam.zoom + T, wy1 = cam.y + viewH() / cam.zoom + T;
        for (const r of waterRuns) {
          const rx0 = r.x0 * T, rx1 = (r.x1 + 1) * T, ry0 = r.y * T;
          if (rx1 < wx0 || rx0 > wx1 || ry0 + T < wy0 || ry0 > wy1) continue;
          const len = rx1 - rx0;
          for (let k = 0; k < r.lines; k++) {
            const baseRel = (r.lines === 1 ? 17 : (k ? 26 : 10)) + Math.sin(tsec * 0.5 + r.ph + k * 2) * 1.2;
            const amp = 1.6, waveLen = 42 + k * 13;
            const drift = tsec * (12 + r.sp * 20) + r.ph * 26 + k * 17;
            const a = 0.09 + 0.06 * (0.5 + 0.5 * Math.sin(tsec * (0.5 + r.sp) + r.ph + k * 1.6));
            for (let sx = 0; sx < len; sx += 6) {
              const wx = rx0 + sx;
              if (wx > wx1 || wx + 6 < wx0) continue;
              const yy = Math.round(baseRel + Math.sin((sx + drift) / waveLen * 6.283) * amp);
              g2.drawRect(Math.round(wx), Math.round(ry0 + yy), 6, 1, 'rgba(236,250,255,' + a.toFixed(3) + ')');
            }
          }
        }
      }
      acc += dt; n++;
      districtsTick(dt);
      /* 农田排班名单（人数按田数算）+ 翻地土星子 */
      farmCrewClock += dt;
      if (farmCrewClock > 3) { farmCrewClock = 0; try { syncFarmCrewPort(); } catch (e) { } }
      dustTick(dt);
      nightFadeTick(dt);
      perfTick(dt);
      yardTick(dt);
      carryTick();
      if (snowG && flakes.length) {
        const g = snowG.graphics;
        g.clear();
        /* 只画镜头里那一片（视口外的不画，手机上省一大半） */
        const vx0 = cam.x - 40, vy0 = cam.y - 40;
        const vx1 = cam.x + viewW() / cam.zoom + 40, vy1 = cam.y + viewH() / cam.zoom + 40;
        for (const f of flakes) {
          f.y += f.vy * dt;
          f.sway += dt * 1.6;
          const fx = f.x + Math.sin(f.sway) * f.amp;
          /* 落到地图外就从顶上重新飘下来（雪属于地图，镜头拖动时跟着世界走） */
          if (f.y > H + 30) { f.y = -20; f.x = Math.random() * W; }
          if (fx < vx0 || fx > vx1 || f.y < vy0 || f.y > vy1) continue;
          g.drawCircle(Math.round(fx), Math.round(f.y), f.r, f.c);
        }
        snowG.zOrder = 8800;
      }
      if (n % 10 === 0) {
        fpsShow = String(Math.round(1 / dt));
        const fpsTxt = 'FPS ' + fpsShow + ' · ' + (n / acc).toFixed(0) + 'avg';
        if (fpsEl && debugMode && fpsWanted) fpsEl.textContent = fpsTxt;
        if (debugMode && fpsWanted && fpsBadge) fpsBadge.textContent = fpsTxt;
      }
      /* 编辑模式：鼠标移动时刷新网格高亮与坐标信息 */
      if (editMode && n % 3 === 0) { drawDebugGrid(); updateDbgInfo(); }
      jsAvg = jsAvg * 0.9 + (performance.now() - jsT0) * 0.1;
      /* 自适应画质：掉帧就少画点人，跑到 56fps 以上再慢慢加回来 */
      tuneClock += dt;
      if (tuneClock > 2.5) {
        const avgFps = n / Math.max(0.001, acc);
        tuneClock = 0; acc = 0; n = 0;
        if (avgFps < 42 && MAX_SHOW_PEOPLE > 120) MAX_SHOW_PEOPLE = Math.max(120, MAX_SHOW_PEOPLE - 60);
        else if (avgFps > 56 && MAX_SHOW_PEOPLE < 420) MAX_SHOW_PEOPLE = Math.min(420, MAX_SHOW_PEOPLE + 25);
        showClock = 1;
      }
      /* 调试快照每 30 帧更新一次，别每帧新建对象（GC 会拖慢帧率） */
      if (n % 30 === 0) {
        __PORT.fps = fpsShow;
        __PORT.people = people.length;
        __PORT.buildings = buildings.length;
        __PORT.day = state.day;
        __PORT.hour = state.hour;
        __PORT.coins = state.coins;
        __PORT.draws = (Laya.Stat && Laya.Stat.drawCall) || 0;
        __PORT.jsMs = +jsAvg.toFixed(2);
        __PORT.budget = MAX_SHOW_PEOPLE;
      }
    });
  }

  if (document.readyState === 'loading') window.addEventListener('DOMContentLoaded', boot);
  else setTimeout(boot, 0);
})();






