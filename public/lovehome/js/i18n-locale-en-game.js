/* 多语言语言包 · 英文（界面 / 任务 / 商店 / 改造，手工维护，与生成包互补）
 * 这些是「按标签管理」的词条：键 = 中文原文，值 = 译文；缺的自动回退中文。
 * 新增语言：复制本文件为 i18n-locale-xx-game.js，只改值。
 */
(function () {
  var P = window.LH_LOCALE_PACKS = window.LH_LOCALE_PACKS || {};
  var en = P.en = P.en || {};
  /* 建筑补漏：词条表里没有的类型直接用 bld 标签覆盖 */
  en.bld = en.bld || {};
  en.bld.agriBureau = {
    name: 'Agri Bureau',
    out: 'Runs farm shifts · Pros +18',
    desc: 'A small green-roofed office with seed sacks drying in the yard. Once built it manages every farm in town: how many tend in shifts, how many stay on at night, how many go out each round — automatically or by your hand.'
  };
  Object.assign(en.lex, {
    '农业管理局': 'Agri Bureau',
    '统管农田排班 · 繁荣 +18': 'Runs farm shifts · Pros +18',
    /* ---- 主线章节 ---- */
    '回到家乡': 'Back Home',
    '让田里长出东西': 'Make the Fields Grow',
    '让镇子转起来': 'Get the Town Running',
    '让离开的人想回来': 'Bring the Wanderers Back',

    /* ---- 主线任务 ---- */
    '建一块农田': 'Build a farm plot',
    '右侧「建造」→ 农田，点一块草地放下': 'Build → Farm, then tap a patch of grass',
    '清掉 3 处树或石头': 'Clear 3 trees or rocks',
    '直接点地图上的树，换木材石料': 'Tap trees and rocks on the map for wood and stone',
    '再盖一座农舍': 'Build another cottage',
    '「建造」→ 农舍，人口上限 +2': 'Build → Cottage raises the pop cap by 2',
    '招募 1 位村民': 'Recruit 1 villager',
    '「村民」页 → 招募村民，要空房和 60 金 8 粮': 'People → Recruit: needs a free bed, 60 G and 8 F',
    '完成 1 张订单': 'Fill 1 order',
    '「订单」页，凑齐资源后点交付': 'Orders tab: gather the goods, then tap Deliver',
    '建一座伐木场': 'Build a lumber camp',
    '「建造」→ 生产 → 伐木场，木材会自己长出来': 'Build → Production → Lumber Camp; wood grows on its own',
    '建一座采石场': 'Build a quarry',
    '「建造」→ 生产 → 采石场，石料别再靠手捡': 'Build → Production → Quarry; stop picking stone by hand',
    '建一座面包坊': 'Build a bakery',
    '「建造」→ 生产 → 面包坊，把粮换成金币': 'Build → Production → Bakery turns food into gold',
    '建一座仓库': 'Build a warehouse',
    '「建造」→ 商贸 → 仓库，把物资存起来': 'Build → Trade → Warehouse to store your goods',
    '建一座集市': 'Build a market',
    '「建造」→ 商贸 → 集市，粮、木、石都能换': 'Build → Trade → Market: food, wood and stone all trade here',
    '人口达到 6 人': 'Reach 6 people',
    '多盖农舍，再去「村民」页招募新乡亲': 'More cottages, then recruit from the People tab',
    '建一座学堂': 'Build a school',
    '人口满 6 后，「建造」→ 民生 → 学堂': 'Once you have 6 people: Build → Civic → School',
    '建一座卫生院': 'Build a clinic',
    '「建造」→ 民生 → 卫生院，受伤的人才有地方治': 'Build → Civic → Clinic so the wounded have somewhere to go',
    '点亮一盏路灯': 'Light a street lamp',
    '「建造」→ 民生 → 路灯，路边不占草地': 'Build → Civic → Lamp; it sits on the road edge, no lawn used',
    '建一座防御塔': 'Build a watchtower',
    '「建造」→ 防御 → 防御塔，夜里替你守镇口': 'Build → Defense → Watchtower to guard the gate at night',
    '建一座小公园': 'Build a park',
    '「建造」→ 民生 → 小公园，让乡亲们歇歇脚': 'Build → Civic → Park, a place for people to rest',
    '重新点起一炷香': 'Light the incense again',
    '「建造」→ 民生 → 寺庙，让镇上重新有香火': 'Build → Civic → Temple and bring incense back to town',
    '开一家宠物店': 'Open a pet shop',
    '「建造」→ 民生 → 宠物店，猫狗也算镇上的乡亲': 'Build → Civic → Pet Shop; cats and dogs count as townsfolk too',
    '开一家旅馆': 'Open a hotel',
    '「建造」→ 商贸 → 大酒店，来往客商都住这儿': 'Build → Trade → Grand Hotel for traveling merchants',
    '建一座水产商贸公司': 'Build a seafood trader',
    '「建造」→ 商贸 → 水产商贸公司，海货进镇': 'Build → Trade → Seafood Trading Co. brings in the catch',
    '建一座科技大厦': 'Build a tech tower',
    '「建造」→ 民生 → 科技大厦，全镇产出跟着涨': 'Build → Civic → Tech Tower: every workshop speeds up',
    '繁荣度达到 120': 'Reach 120 prosperity',
    '让镇子出名的最后一程：多盖楼、多办事、把人气攒起来': 'The last stretch: more buildings, more foot traffic, more buzz',
    '主线剧情': 'Main story',
    '支线任务': 'Side quests',
    '主线走完了，接下来自由经营吧。': 'Main story complete. Run the town your way.',
    '完成当前一条会自动发放金币，并解锁下一条。': 'Finish the current step to earn gold and unlock the next.',
    '支线随时能做，不分先后，完成即发奖（每条只发一次）。': 'Side quests can be done anytime, in any order; each pays once.',

    /* ---- 支线任务 ---- */
    '给路口写一句话': 'Put a line on the signpost',
    '「建造」→ 民生 → 指示牌，牌面自己写字': 'Build → Civic → Signpost, write your own line on it',
    '路口装上红绿灯': 'Put up a traffic light',
    '「建造」→ 民生 → 红绿灯，贴路边放': 'Build → Civic → Traffic Light, placed on the road edge',
    '收满 100 份庄稼': 'Harvest 100 crops',
    '农田成熟后点田收成，慢慢攒': 'Tap ripe fields to harvest; it adds up',
    '铺 3 格石板路': 'Pave 3 road tiles',
    '「改造」页 → 铺路，在草地上点 3 下（每格 1 张改造券）': 'Terraform → Pave, tap 3 lawn tiles (1 card each)',
    '开一间棋牌室': 'Open a chess room',
    '「建造」→ 民生 → 棋牌室，镇上的老人有地方去了': 'Build → Civic → Chess Room for the town elders',
    '修一座渔港': 'Build a fishing port',
    '「建造」→ 生产 → 渔港，靠水的地段就能放': 'Build → Production → Fishing Port on a waterside tile',

    /* ---- 杂货铺 / 改造卡 ---- */
    '杂货铺 · 小区用品': 'General store · Block supplies',
    '小区改造卡': 'Block remodel card',
    '持有 0 张。用一张进入某个小区的编辑状态：可以把附近建筑归进来，也能把里面的建筑移出去；改造时小区范围会亮起来。': 'Holding 0. Use one to enter a block’s edit mode: add nearby buildings, move ones out; the block lights up while you work.',
    '持有 1 张。用一张进入某个小区的编辑状态：可以把附近建筑归进来，也能把里面的建筑移出去；改造时小区范围会亮起来。': 'Holding 1. Use it to enter a block’s edit mode: add nearby buildings, move ones out; the block lights up while you work.',
    '门牌号卡': 'House-number card',
    '持有 1 张。用一张给小区里的建筑改门牌号；同小区内不能重复。改造期间改门牌不花卡。': 'Holding 1. Use it to renumber a building in a block; numbers can’t repeat. Renumbering while in remodel mode is free.',
    '建筑改名卡': 'Rename card',
    '持有 3 张。用一张给任意建筑换个名字（最多 8 个字），门牌、订单、改造面板里都会显示新名字。': 'Holding 3. Use one to rename any building (8 characters max); the new name shows on the door plate, orders and panels.',
    '使用': 'Use',

    /* ---- 改造页 ---- */
    '小区规划': 'Block planning',
    '规划新小区': 'Plan a new block',
    '在地图上框一块地、起个名字，范围内建筑自动编门牌号；附近的建筑以后还能用改造卡归进来。': 'Draw an area on the map and name it; buildings inside get house numbers, and neighbours can join later with a card.',
    '定位': 'Locate',
    '解散': 'Disband',

    /* ---- 订单 ---- */
    '物流订单': 'Delivery orders'
  });
})();
