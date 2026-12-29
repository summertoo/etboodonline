/* ===================================================================
 * 多语言管理系统（标签 / key 驱动）  window.LH_LOCALE
 *
 * 设计：源语言中文写在数据和 HTML 里，其它语言全部放「语言包」。
 *   · 一个语言包 = 一个 js 文件：window.LH_LOCALE_PACKS.<code> = {...}
 *   · 新增一门语言：复制 js/i18n-locale-en.js → i18n-locale-ja.js，
 *     改 _meta，逐条改值，键名完全不改动；再去 bin/index.html 加一行 <script>。
 *   · 任何键缺失都自动回退到源语言（中文），永远不会出现空白。
 *
 * 标签命名规范
 *   bld.<建筑类型>.name / .out / .desc     例：bld.farm.name → Farm
 *   npc.first[] / npc.last[] / npc.alias{}  NPC 人名池 / 指定人物的固定译名
 *   unit.<资源键>                          例：unit.coins → G
 *   lex.<中文原文>                          通用词条（界面、说明、台词），一个中文串一条
 *   ui.<点分名>                             结构化界面标签（可覆盖 lex）
 * =================================================================== */
window.LH_LOCALE = (function () {
  const SOURCE = 'zh';          /* 源语言 */
  const PACKS = {};             /* code -> pack */
  let cur = 'zh';

  function normCode(id) {
    const s = String(id || '').toLowerCase();
    return s === 'zh' || s === 'cn' || s === 'zh-cn' ? 'zh' : (s === 'en' ? 'en' : s);
  }

  /* 注册语言包 */
  function addPack(id, pack, opts) {
    const code = normCode(id);
    if (!code || code === SOURCE) return false;
    PACKS[code] = Object.assign({}, pack || {});
    if (opts && opts.keepLang !== true) { /* 不自动切换 */ }
    return true;
  }
  /* 从 window.LH_LOCALE_PACKS 自动注册全部已加载的语言包 */
  (function boot() {
    const all = window.LH_LOCALE_PACKS || {};
    Object.keys(all).forEach(k => { if (normCode(k) !== SOURCE) PACKS[normCode(k)] = all[k] || {}; });
  })();

  /* 读初值：localStorage */
  try {
    const saved = localStorage.getItem('lovehome_lang');
    if (saved && normCode(saved) !== SOURCE && PACKS[normCode(saved)]) cur = normCode(saved);
    else if (saved) cur = normCode(saved);
  } catch (e) { }

  function langs() {
    return [SOURCE].concat(Object.keys(PACKS).sort((a, b) => (a === 'en' ? -1 : b === 'en' ? 1 : a.localeCompare(b))));
  }
  function langLabel(code) {
    if (code === SOURCE) return '中文';
    const p = PACKS[code] || {};
    return (p._meta && (p._meta.labelZh || p._meta.label)) || code.toUpperCase();
  }
  const getLang = () => cur;
  function setLang(id) {
    const code = normCode(id);
    if (code !== SOURCE && !PACKS[code]) return cur;
    cur = code;
    try { localStorage.setItem('lovehome_lang', code); } catch (e) { }
    return cur;
  }

  /* 点分路径取值 */
  function pick(pack, key) {
    if (!pack || !key) return undefined;
    const parts = String(key).split('.');
    let o = pack;
    for (let i = 0; i < parts.length; i++) {
      if (o == null) return undefined;
      o = o[parts[i]];
    }
    return o;
  }
  function fill(s, vars) {
    if (!vars) return s;
    return String(s).replace(/\{(\w+)\}/g, (m, k) => (vars[k] == null ? m : String(vars[k])));
  }

  /* ---------- 通用标签查询 ---------- */
  function t(key, vars) {
    let v = pick(PACKS[cur], key);
    if (v === undefined || v === null || v === '') v = pick(PACKS[SOURCE], key);
    if (v === undefined || v === null) return null;
    return fill(v, vars);
  }
  function has(key) { const v = pick(PACKS[cur], key); return v !== undefined && v !== null && v !== ''; }

  /* ---------- 词条：中文原文 → 当前语言（没有就返回 null） ---------- */
  function lex(zh) {
    if (cur === SOURCE) return null;
    const s = String(zh == null ? '' : zh);
    if (!s) return null;
    const p = PACKS[cur] || {};
    const hit = (p.lex && p.lex[s]);
    if (hit != null) return hit;
    const u = (p.ui && p.ui[s]);
    if (u != null) return u;
    const t = (p.talk && p.talk[s]);
    if (t != null) return t;
    return null;
  }

  /* ---------- 建筑：bld.<type>.name / .out / .desc ---------- */
  function bld(type, field, zhFallback) {
    const v = pick(PACKS[cur], 'bld.' + type + '.' + field);
    if (v !== undefined && v !== null && v !== '') return v;
    return zhFallback;
  }

  /* ---------- 资源单位 ---------- */
  function unit(res, zhFallback) {
    const v = pick(PACKS[cur], 'unit.' + res);
    if (v !== undefined && v !== null && v !== '') return v;
    return zhFallback;
  }

  /* ---------- NPC 人名 ----------
   * 存档里存的是中文字符串（阿禾、周龙志…）。显示时按「名字」稳定散列挑英文名，
   * 同一个人在任何界面、任何一次打开都拿到同一个英文名，且来回切语言外观不变。 */
  const hash = (s, seed) => {
    let h = seed >>> 0;
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return h;
  };
  const used = {};              /* code -> { name: zhKey } 防重名 */
  const nameCache = {};         /* zhName -> enName */
  var rngIdx = (h, len) => len ? (h % len) : 0;
  function npc(zhName) {
    const z = String(zhName == null ? '' : zhName).trim();
    if (!z) return z;
    if (cur === SOURCE) return z;
    const p = PACKS[cur] || {};
    const alias = p.npc && p.npc.alias;
    if (alias && alias[z]) return alias[z];
    /* 本来就是拉丁字母的名字（玩家改名 / 英文存档）原样返回 */
    if (!/[\u4e00-\u9fa5]/.test(z)) return z;
    if (nameCache[cur + '|' + z]) return nameCache[cur + '|' + z];
    const F = (p.npc && p.npc.first) || [];
    const L = (p.npc && p.npc.last) || [];
    if (!F.length || !L.length) return z;
    const h1 = hash(z, 131), h2 = hash(z, 7919);
    const taken = used[cur] || (used[cur] = {});
    for (let k = 0; k < F.length * 2; k++) {
      const f = F[(rngIdx(h1, F.length) + k) % F.length];
      const l = L[(rngIdx(h2, L.length) + Math.floor(k / F.length)) % L.length];
      const full = f + ' ' + l;
      if (!taken[full] || taken[full] === z) { taken[full] = z; nameCache[cur + '|' + z] = full; return full; }
    }
    return F[rngIdx(h1, F.length)] + ' ' + L[rngIdx(h2, L.length)];
  }

  /* ---------- 语言包自检：返回当前语言缺失的标签 ---------- */
  function audit(zhKeys) {
    const miss = [];
    (zhKeys || []).forEach(k => { if (!has(k)) miss.push(k); });
    return miss;
  }

  return {
    SOURCE, langs, langLabel, getLang, setLang, addPack,
    t, has, lex, bld, unit, npc, audit,
    packs: () => PACKS,
  };
})();
