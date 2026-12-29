import type { SupportedLanguage } from "@/data/projects";

type Faq = { question: string; answer: string };
type Feature = { title: string; description: string };

export type GameSeoContent = {
  metaTitle?: Record<SupportedLanguage, string>;
  genre?: Record<SupportedLanguage, string>;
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
  metaTitle: {
    zh: "我爱家乡 - 小镇建设经营网页游戏｜免下载在线试玩",
    en: "Love My Hometown - Free Browser Town Building Game",
  },
  genre: { zh: "模拟经营", en: "Simulation" },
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
      "《我爱家乡》是一款打开浏览器就能玩的中式小镇建设经营游戏。你从一间老屋、两位乡亲与一片空地开始，通过种地、伐木、采石、盖房，一步步把家乡经营成繁荣热闹的小镇。游戏无需下载安装，支持中英文一键切换与昼夜循环。",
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

const cricketDuel: GameSeoContent = {
  metaTitle: {
    zh: "斗蛐蛐 - 国风蟋蟀养成对战网页游戏｜免下载在线试玩",
    en: "Cricket Duel - Free Browser Cricket Raising & Fighting Game",
  },
  genre: { zh: "养成对战", en: "Raising & Combat" },
  keywords: {
    zh: [
      "斗蛐蛐",
      "斗蛐蛐游戏",
      "斗蛐蛐网页版",
      "斗蛐蛐攻略",
      "蟋蟀养成",
      "蛐蛐对战",
      "瓦罐对决",
      "国风游戏",
      "回合制对战",
      "擂台对决",
      "网页游戏",
      "免下载游戏",
      "浏览器游戏",
    ],
    en: [
      "Cricket Duel",
      "Cricket Duel game",
      "cricket fighting game",
      "cricket raising game",
      "Chinese cricket duel",
      "turn-based duel game",
      "arena battle game",
      "browser game",
      "no download game",
      "pet raising game",
      "indie web game",
      "Dou Qu Qu",
    ],
  },
  intro: {
    zh: [
      "《斗蛐蛐》是一款打开浏览器就能玩的国风蟋蟀养成对战游戏。从青甲小将起步，在虫舍里喂食、练力、练韧、休息，积攒铜钱与经验，逐步解锁并培养 10 种特性各异的蛐蛐，把最爱的一只养到等级蜕变、称霸黑瓦罐。",
      "游戏提供两种对决方式：瓦罐战斗是 100 关回合制博弈，猛扑叠连击、蓄力后重击、格挡反击，AI 还会记住你的出招习惯并猜招；擂台对决则是实时走位战，用摇杆或 WASD 移动，配合撕咬、前冲、后撤闪避与震地大招击败游走试探的对手。",
      "完成每日任务、领取赛季宝箱、在虫具商店购买粟米粮与提神草，养成节奏张弛有度。游戏支持中文、English、日本語一键切换，进度自动保存在浏览器本地，无需下载安装。",
    ],
    en: [
      "Cricket Duel (斗蛐蛐) is a Chinese-inspired cricket raising and fighting game you can play right in your browser. Starting with the Green Armor, you feed, train, rest and level up your cricket in the cricket room, earn coins and XP, and unlock 10 species with distinct traits — each raised independently, with a visual molt at levels 10, 20, 30 and 40.",
      "Two battle modes keep the fight fresh: Clay-Jar Battle is a 100-stage turn-based duel where pounces build combos, charged heavy strikes hit harder, and guards counterattack while the AI learns your habits. Arena Duel is a real-time brawl with joystick or WASD movement, bite attacks, dash knockdowns, retreat dodges and a ground-slam ultimate against opponents that circle, feint and flee.",
      "Daily quests, season chests and a shop for millet and vital herbs round out the progression. The game supports one-tap Chinese, English and Japanese switching, saves progress locally in your browser, and requires no download.",
    ],
  },
  features: {
    zh: [
      { title: "虫舍养成", description: "喂食补体力与经验，练力提升攻击、练韧增加减伤与生命，休息免费恢复；每日任务和赛季宝箱提供稳定奖励。" },
      { title: "10 种蛐蛐图鉴", description: "青甲小将、赤翅霸王、黑罐虫王等 10 种蛐蛐各有力量、韧性、暴击、连击、格挡、反击等特性，独立保存等级与名号。" },
      { title: "黑瓦罐回合制", description: "100 关闯关挑战，猛扑、破甲重击、格挡反击与蓄力自由搭配，AI 会记忆并针对你的习惯出招。" },
      { title: "实时擂台对决", description: "左下摇杆或 WASD 控制走位，撕咬近身、前冲撞开、后撤闪避、震地大招范围伤害，考验操作与时机。" },
      { title: "等级蜕变与商肆", description: "每 10 级更换更威猛的外形与配色；用铜钱购买粟米粮、提神草并解锁新蛐蛐，铜钱与战绩持续累积。" },
      { title: "三语界面、免下载", description: "支持中文、English、日本語一键切换，可在 360° 预览中拖动观赏蛐蛐，浏览器本地自动存档。" },
    ],
    en: [
      { title: "Cricket room", description: "Feed for stamina and XP, train power for attack, train grit for defense and max HP, or rest for free recovery. Daily quests and season chests keep rewards flowing." },
      { title: "10 collectible species", description: "From Green Armor to Black Jar King, each cricket has its own power, grit, crit, combo, guard and counter traits, with independent levels, stats and names." },
      { title: "100-stage clay-jar duels", description: "Turn-based battles with pounces, charged heavy strikes, guard counters and charge-ups, against an AI that tracks and predicts your habits." },
      { title: "Real-time arena", description: "Move with the on-screen joystick or WASD, then bite at close range, dash to knock back, retreat to dodge and unleash a ground-slam ultimate." },
      { title: "Molting & shop", description: "Every 10 levels your cricket molts into a fiercer look. Spend coins on millet, vital herbs and new species while building your coin balance and win streak." },
      { title: "Trilingual & browser-only", description: "Switch between Chinese, English and Japanese anytime, drag to inspect your cricket in 360° preview, and keep progress saved locally — no download needed." },
    ],
  },
  faqs: {
    zh: [
      {
        question: "《斗蛐蛐》是什么游戏？",
        answer: "《斗蛐蛐》是一款国风蟋蟀养成与对战网页游戏。玩家在虫舍里喂养、训练、休息，培养 10 种不同特性的蛐蛐，并参加黑瓦罐回合制闯关和实时擂台对决，无需下载，打开浏览器即可游玩。",
      },
      {
        question: "虫舍里喂食、练力、练韧和休息分别有什么用？",
        answer: "喂食消耗 1 份粟米粮，恢复 18 点体力并获得 4 点经验；练力消耗 10 点体力，力量 +1、经验 +8，提高攻击伤害；练韧消耗 10 点体力，韧性 +1、经验 +8，降低受伤并提高最大生命；休息不消耗粮食，恢复 30 点体力。",
      },
      {
        question: "瓦罐战斗和擂台对决有什么区别？",
        answer: "瓦罐战斗是 100 关回合制玩法，选择猛扑攻击、破甲重击、格挡反击或蓄力，AI 会记住你的习惯并猜招；擂台对决是实时动作战，用摇杆或 WASD 移动，J 撕咬、K 前冲、I 后撤、L 大招，更看重走位与技能时机。",
      },
      {
        question: "切换蛐蛐会清空培养进度吗？",
        answer: "不会。图鉴中的 10 种蛐蛐各自独立保存等级、经验、力量、韧性、体力和名号，切换出战不会清空任何一只的培养进度。",
      },
      {
        question: "游戏支持哪些语言？进度保存在哪里？",
        answer: "游戏内可一键切换中文、English、日本語；进度与战绩保存在当前浏览器的本地存储中，刷新或下次打开可继续游玩。也能在首页或项目页选择中文/英文站点语言，进入游戏时会自动匹配。",
      },
    ],
    en: [
      {
        question: "What is Cricket Duel?",
        answer: "Cricket Duel (斗蛐蛐) is a Chinese-inspired cricket raising and fighting browser game. Feed, train and rest your crickets, collect 10 species with different traits, and compete in turn-based clay-jar duels and real-time arena battles. No download is required.",
      },
      {
        question: "What do feeding, power training, grit training and resting do?",
        answer: "Feeding uses 1 millet to restore 18 stamina and grant 4 XP. Power training costs 10 stamina for +1 power, +8 XP and higher attack damage. Grit training costs 10 stamina for +1 grit, +8 XP, damage reduction and higher max HP. Resting is free and restores 30 stamina.",
      },
      {
        question: "How is Clay-Jar Battle different from Arena Duel?",
        answer: "Clay-Jar Battle is a 100-stage turn-based contest of pounces, charged heavy strikes, guard counters and charge-ups, with an AI that learns your habits. Arena Duel is a real-time action fight: move with the joystick or WASD, and use J to bite, K to dash, I to retreat and L for the ultimate.",
      },
      {
        question: "Do I lose progress when switching crickets?",
        answer: "No. All 10 crickets in the collection store their own level, XP, power, grit, stamina and name independently, so switching your active fighter never resets any cricket's progress.",
      },
      {
        question: "Which languages are supported, and where is progress saved?",
        answer: "The game supports one-tap switching between Chinese, English and Japanese. Progress and records are saved in your browser's local storage, so you can pick up where you left off. Launching from the English or Chinese site page also preselects the matching game language.",
      },
    ],
  },
};

const gameSeoContent: Record<string, GameSeoContent> = {
  "web-cricket-duel": cricketDuel,
  "web-love-my-hometown": loveMyHometown,
};

export function getGameSeo(projectId: string): GameSeoContent | undefined {
  return gameSeoContent[projectId];
}
