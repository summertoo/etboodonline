import type { SupportedLanguage } from "@/data/projects";

type Faq = { question: string; answer: string };
type Feature = { title: string; description: string };

export type GameSeoContent = {
  keywords: Record<SupportedLanguage, string[]>;
  intro: Record<SupportedLanguage, string[]>;
  features: Record<SupportedLanguage, Feature[]>;
  faqs: Record<SupportedLanguage, Faq[]>;
};

/**
 * Game-specific SEO copy. Kept separate from the game build so that refreshing
 * public/lovehome/index.html never overwrites the search metadata and rich
 * content served on the canonical project page.
 */
const loveMyHometown: GameSeoContent = {
  keywords: {
    zh: [
      "我爱家乡",
      "我爱家乡游戏",
      "我爱家乡网页版",
      "我爱家乡攻略",
      "小镇建设经营游戏",
      "模拟经营游戏",
      "种田游戏",
      "中式小镇游戏",
      "像素经营游戏",
      "网页游戏",
      "免下载游戏",
      "浏览器游戏",
      "经营模拟",
      "村庄经营",
      "国风经营游戏",
    ],
    en: [
      "Love My Hometown",
      "Love My Hometown game",
      "Love My Hometown walkthrough",
      "town building game",
      "farming simulation game",
      "cozy town sim",
      "Chinese town builder",
      "pixel farming game",
      "browser game",
      "no download game",
      "village management game",
      "indie simulation game",
      "hometown building game",
    ],
  },
  intro: {
    zh: [
      "《我爱家乡》是一款打开浏览器就能玩的中式小镇建设经营游戏。你从一间老屋、两位乡亲 and 一片空地开始，通过种地、伐木、采石、盖房，一步步把家乡经营成繁荣热闹的小镇。游戏无需下载安装，支持中英文一键切换与昼夜循环。",
      "除了基础的农田、伐木场和采石场，你还可以招募并分配村民、完成新手任务与商店订单、规划小区和门牌、经营物流与医院，并留意卦象时运和夜里的盗匪。小镇的粮食、民心、幸福与繁荣都需要你亲自打理，还可以去邻镇参观样板寻找灵感。",
      "建议 PC 用户使用全屏模式游玩：游戏界面信息较多，小窗口下可能无法完整显示所有 UI。进度保存在本地浏览器中，可以随时继续经营。",
    ],
    en: [
      "Love My Hometown is a Chinese town-building and management game you can play right in your browser. Starting from a single old house, two villagers and an empty plot of land, you farm, chop wood, quarry stone and build your way to a lively, prosperous hometown. No download is required, and the game supports one-tap Chinese/English switching plus a day-night cycle.",
      "Beyond basic farms, lumber camps and quarries, you can recruit and assign villagers, finish starter quests and shop orders, plan neighborhoods and street numbers, run a delivery service and clinics, and keep an eye on fortune tiles and nighttime raiders. Food, morale, happiness and prosperity all need your attention, and a model neighboring town is available for inspiration.",
      "PC players are encouraged to use fullscreen mode: the interface is information-dense and some UI may be cut off in a small window. Progress is saved locally in your browser, so you can pick up where you left off.",
    ],
  },
  features: {
    zh: [
      { title: "开局与基础生产", description: "从老屋和空地起步，先建农田、伐木场、采石场，让粮食、木材和石料稳定产出。" },
      { title: "村民与订单", description: "招募乡亲、安排上工，完成新手任务与商店订单，赚取金币并提升幸福感。" },
      { title: "小镇规划与经营", description: "盖房、改造地形、规划小区与门牌，经营物流、商店和医院，让小镇日益繁荣。" },
      { title: "卦象与昼夜", description: "起卦看时运、应对夜战与随机事件，昼夜循环和每周周报让经营更有节奏。" },
      { title: "镇长助理", description: "小镇繁荣度达到 100 后，镇长助理小禾上任，可以陪你聊镇务、帮你处理日常事务。" },
      { title: "纯网页、双语", description: "无需下载安装，中英文界面一键切换，PC 全屏体验更佳，进度保存在本地。" },
    ],
    en: [
      { title: "Start & core production", description: "Begin with an old house and empty land, then build farms, lumber camps and quarries for a steady supply of food, wood and stone." },
      { title: "Villagers & orders", description: "Recruit villagers, assign them to jobs, finish starter quests and shop orders, earn coins and raise happiness." },
      { title: "Planning & management", description: "Build houses, terraform land, plan neighborhoods and street numbers, and run delivery, shops and clinics." },
      { title: "Fortune & day-night", description: "Draw fortune tiles, handle night raids and random events, with a day-night cycle and weekly town reports." },
      { title: "Mayor's aide", description: "Once prosperity reaches 100, the mayor's aide Xiaohe joins you to discuss town affairs and handle daily tasks." },
      { title: "Browser-only & bilingual", description: "No download needed, one-tap Chinese/English switching, best played fullscreen on PC, with local save progress." },
    ],
  },
  faqs: {
    zh: [
      {
        question: "《我爱家乡》是什么游戏？",
        answer: "《我爱家乡》是一款中式小镇建设经营类网页游戏。玩家从一间老屋和两位乡亲开始，种地、伐木、采石、盖房、招募村民、完成订单，逐步把家乡建设成繁荣小镇，还要应对卦象时运、昼夜变化和夜间盗匪。游戏无需下载，浏览器打开即可玩。",
      },
      {
        question: "《我爱家乡》怎么开始玩？新手该先做什么？",
        answer: "打开游戏后跟着新手引导走：先在右侧「建造」面板建一块农田，然后依次建造伐木场和采石场，保证粮食、木材和石料产出。农田会由村民自动轮班照料，不用手动派工；之后可以招募村民、完成新手任务和商店订单，慢慢扩张小镇。",
      },
      {
        question: "《我爱家乡》的镇长助理怎么解锁？",
        answer: "镇长助理小禾需要小镇繁荣度达到 100 才会上任。解锁后，点击左下角的助理头像即可和她聊镇务、让她帮忙处理收作物、盖房、招人、买卖等日常事务。",
      },
      {
        question: "农田、伐木场、采石场分别产出什么？",
        answer: "农田用于种植土豆、小麦、玉米、南瓜等作物，成熟后可收进粮仓，并由村民自动轮班照料；伐木场每天稳定产出木材；采石场产出石料。三者是盖房和升级建筑最基础的物资来源。",
      },
      {
        question: "《我爱家乡》需要下载吗？手机上能玩吗？",
        answer: "不需要下载或安装，直接在本页点击开始即可游玩。游戏支持手机操作辅助，但由于界面信息较多，强烈建议 PC 用户使用全屏模式，小窗口下可能无法看全所有 UI。",
      },
      {
        question: "游戏进度保存在哪里？为什么提示存档空间不足？",
        answer: "进度保存在你当前浏览器的本地存储中。新版存档会先压缩再写入，十档全满也能放下；如果仍提示空间不足，删除一个旧档位再试即可。旧版本的明文档案依然可以读取。",
      },
    ],
    en: [
      {
        question: "What is Love My Hometown?",
        answer: "Love My Hometown is a Chinese town-building simulation game you play in the browser. Starting from an old house and two villagers, you farm, chop wood, quarry stone, build houses, recruit villagers and fulfill orders to grow a prosperous town — while watching fortune tiles, the day-night cycle and nighttime raiders. No download is required.",
      },
      {
        question: "How do I start playing Love My Hometown?",
        answer: "Follow the beginner quests: open the Build panel on the right and place a farm first, then a lumber camp and a quarry to secure food, wood and stone. Farms are tended by villagers on rotation, so no manual assignment is needed. After that, recruit villagers, complete starter quests and shop orders, and expand your town step by step.",
      },
      {
        question: "How do I unlock the mayor's aide in Love My Hometown?",
        answer: "The mayor's aide, Xiaohe, reports for duty once your town reaches 100 prosperity. After unlocking, tap the aide avatar in the lower-left corner to discuss town affairs and ask for help with harvesting, building, recruiting, trading and other daily tasks.",
      },
      {
        question: "What do farms, lumber camps and quarries produce?",
        answer: "Farms grow potatoes, wheat, corn and pumpkins that go to the granary when ripe, tended automatically by rotating villagers. Lumber camps produce wood each day and quarries produce stone. Together they supply the basic materials for building and upgrades.",
      },
      {
        question: "Do I need to download Love My Hometown? Can I play on mobile?",
        answer: "No download or installation is needed — just press play on this page. The game includes mobile control aids, but the interface is information-dense, so PC players are strongly encouraged to use fullscreen mode; a small window may not show the full UI.",
      },
      {
        question: "Where is my progress saved, and why do I get a storage-full warning?",
        answer: "Progress is saved in your browser's local storage. Newer builds compress saves before writing, so all ten slots fit comfortably; if you still see a storage warning, delete an older slot and try again. Older plain-text saves remain readable.",
      },
    ],
  },
};

const gameSeoContent: Record<string, GameSeoContent> = {
  "web-love-my-hometown": loveMyHometown,
};

export function getGameSeo(projectId: string): GameSeoContent | undefined {
  return gameSeoContent[projectId];
}
