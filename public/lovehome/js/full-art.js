(function(){
/* 全量建筑美术：原版 drawBuilding 及其全部绘制分支（10920–13068 行原样搬）
   数据表 BUILD / SMALL_SHOPS 也是原版的，所以每种建筑的尺寸、造价、外观都和线上一致。
   依赖 town-art.js 的 p() / ctx / hash() / clamp() / T / shadow() / drawHouseBuilding() / drawResTower()。 */

const BUILD = {
  farm:      {name:'农田',   w:1,h:1, cost:{coins:12, wood:8},              jobs:0, out:'村民轮班管理 · 成熟收获', pros:1,  desc:'翻一块菜地，种什么由你定。全镇约三分之一的农田配一位村民轮班照料。'},
  lumber:    {name:'伐木场', w:1,h:1, cost:{coins:18, wood:12},             jobs:1, out:'木 +4/天',          pros:1,  desc:'后山的林子，够用很久。'},
  quarry:    {name:'采石场', w:1,h:1, cost:{coins:28, wood:18, stone:8},    jobs:1, out:'石 +3/天',          pros:1,  desc:'盖房修路，都离不开石头。'},
  coalMine:  {name:'煤矿',   w:1,h:1, cost:{coins:32, wood:20, stone:10},   jobs:1, out:'煤 +2/天',          pros:1,  desc:'挖开山脚的煤层，给镇里添一份燃料。'},
  house:     {name:'农舍',   w:1,h:1, cost:{coins:35, wood:22, stone:12},   jobs:0, out:'人口上限 +2',       pros:1,  desc:'给新来的乡亲一个家。可升级为平房、楼房、别墅、豪华别墅、城堡。'},
  bakery:    {name:'面包坊', w:1,h:1, cost:{coins:45, wood:20, stone:10},   jobs:1, out:'粮-2 → 金+12',      pros:2,  desc:'麦香能飘过半条街。'},
  market:    {name:'集市',   w:2,h:1, cost:{coins:60, wood:30, stone:18},   jobs:1, out:'金 +2/人/天',       pros:4,  desc:'人越多，买卖越红火。'},
  restaurant:{name:'小饭馆', w:2,h:1, cost:{coins:80, wood:35, stone:20},   jobs:1, out:'粮-3 → 金+20',      pros:3,  desc:'乡亲们聚在一起的地方。'},
  warehouse: {name:'仓库',   w:2,h:2, cost:{coins:180,wood:40,stone:18},  jobs:1, out:'保护仓储 +1000',     pros:4,  desc:'粮、木、石、煤存这里。总镇资源不设上限，仓库负责保护每种 1000；配一位保安，夜里有贼来就少损失。'},
  park:      {name:'小公园', w:2,h:2, cost:{coins:15, wood:12},             jobs:0, out:'幸福 +5',           pros:3,  desc:'晒太阳、下棋、遛弯。'},
  school:    {name:'学堂',   w:2,h:1, cost:{coins:90, wood:40, stone:25},   jobs:1, out:'幸福 +4 · 繁荣 +6', pros:6,  unlock:{pop:6},          desc:'孩子读书，大人安心。'},
  clinic:    {name:'卫生院', w:2,h:1, cost:{coins:110, wood:45, stone:30},  jobs:1, out:'幸福 +6 · 繁荣 +8', pros:8,  unlock:{pop:10},         desc:'看病不用再跑县城。可升级为社区医院、综合医院。'},
  townhall:  {name:'镇公所', w:2,h:2, cost:{coins:220, wood:80, stone:60},  jobs:1, out:'繁荣 +15',          pros:15, unlock:{pop:8, pros:40}, desc:'小镇的心脏，家乡的门面。'},
  townPlanning:{name:'市政规划楼', w:2,h:2, cost:{coins:620, wood:220, stone:180}, jobs:0, out:'可升级 · 每次向南扩 3 行', pros:12, unlock:{pop:10, pros:60}, desc:'规划科在这儿画图纸。升级一次，小镇向南拓出三行新地，路、树、河岸都自动接上。'},
  financeTower:{name:'财政大楼', w:3,h:2, cost:{coins:1500, wood:420, stone:320}, jobs:0, out:'财政报表 · 收支与赤字', pros:20, unlock:{pop:16, pros:100}, desc:'镇上的账房都在这儿。每天的收入、市政开支、结余和累计赤字，一目了然。'},
  lamp:      {name:'路灯',   w:1,h:1, cost:{coins:6, wood:4},               jobs:0, out:'幸福 +1',           pros:0,  desc:'贴着路边站，不占格子，灯头还能转向。'},
  trafficLight:{name:'红绿灯', w:1,h:1, cost:{coins:14, wood:3, stone:6},     jobs:0, out:'幸福 +2',           pros:0,  desc:'立在路口边沿，不占格子，红黄绿自己轮着换。'},
  signpost:  {name:'指示牌', w:1,h:1, cost:{coins:9,  wood:8},                jobs:0, out:'幸福 +1',           pros:0,  desc:'路边一块木牌，牌面文字自己写。'},
  tower:     {name:'防御塔', w:1,h:1, cost:{coins:60, wood:30, stone:40},   jobs:0, out:'夜间自动射击',     pros:2,  desc:'石砌的瞭望塔，夜里有它守镇口。'},
  weapon:    {name:'武器工厂', w:1,h:1, cost:{coins:70, wood:45, stone:35}, jobs:2, out:'造武器 · 自动补联防队',   pros:2,  desc:'打铁造矛。武器存进联防武器库，库存没满就持续打造，满了自动停工。'},
  vocational:{name:'技校',   w:2,h:1, cost:{coins:120, wood:50, stone:35}, jobs:0, out:'培养工程师与各类技师', pros:4, trainSlots:2, unlock:{pop:4}, desc:'请老匠人带徒，村民能在这里学成工程师、农艺师、匠师、会计师、厨师、教师、渔夫、矿工。'},
  chessRoom: {name:'棋牌室', w:2,h:1, cost:{coins:85, wood:35, stone:10},  jobs:0, out:'幸福 +6',           pros:4,  desc:'街坊邻里喝茶、下棋、打牌的地方。'},
  mahjong:   {name:'麻将馆', w:2,h:1, cost:{coins:130, wood:50, stone:20}, jobs:0, out:'幸福 +8',           pros:6,  desc:'四方城里摸牌聊天，镇上最热闹的消遣。'},
  flower:    {name:'花坛',   w:1,h:1, cost:{coins:5, wood:3},               jobs:0, out:'幸福 +1',           pros:0,  desc:'让街角好看一点。'},
  golf:      {name:'高尔夫球场', w:2,h:4, cost:{coins:260, wood:120, stone:60}, jobs:1, out:'游客消费 · 幸福 +16', pros:18, unlock:{pros:60}, desc:'草坪、沙坑和果岭，镇上的新门面。'},
  amusement: {name:'游乐场', w:2,h:3, cost:{coins:200, wood:80, stone:50}, jobs:1, out:'游客消费 · 幸福 +12', pros:12, unlock:{pop:12}, desc:'摩天轮一转，孩子们就不肯回家了。'},
  ranch:     {name:'养殖场', w:2,h:3, cost:{coins:160, wood:70, stone:30}, jobs:1, out:'粮 +5/天',           pros:8,  unlock:{pop:10}, desc:'养牛养鸡，给镇里添肉蛋和奶。'},
  racecourse:{name:'跑马场', w:2,h:3, cost:{coins:220, wood:100, stone:70},jobs:1, out:'游客消费 · 繁荣 +14', pros:14, unlock:{pros:70}, desc:'马蹄声一响，全镇都来看热闹。'},
  flowerShop:{name:'花店',   w:1,h:2, cost:{coins:70, wood:25, stone:10},  jobs:1, out:'金 +8/天 · 幸福 +3', pros:3, desc:'门口一排花桶，香气能飘过街。'},
  herbShop:  {name:'草药铺', w:1,h:2, cost:{coins:95, wood:30, stone:15},  jobs:1, out:'金 +9/天 · 收售草药与农产品', pros:4, unlock:{pop:6}, desc:'柜台上一排药柜，晒干的草药成串挂着。村民的药材、瓜果粮食都往这儿送，也来这儿抓药。'},
  herbTrade: {name:'药材商贸公司', w:2,h:2, cost:{coins:280, wood:95, stone:60}, jobs:3, out:'业务员 · 采购 / 推广 / 销售', pros:9, unlock:{pop:14}, desc:'三层小楼，门口挂着药字招牌。业务员分头跑：有人下乡收药材，有人跑外地铺路子，有人守着柜台发货。'},
  vegTrade:  {name:'蔬菜商贸公司', w:2,h:2, cost:{coins:240, wood:85, stone:50}, jobs:3, out:'业务员 · 采购 / 推广 / 销售', pros:8, unlock:{pop:12}, desc:'门口停着两辆三轮车，天不亮就往各村收菜。业务员管采购、推广和销售三摊事。'},
  fruitTrade:{name:'水果商贸公司', w:2,h:2, cost:{coins:260, wood:90, stone:55}, jobs:3, out:'业务员 · 采购 / 推广 / 销售', pros:8, unlock:{pop:13}, desc:'冷柜、果筐和一辆小货车。业务员跑果园、跑批发市场，也跑外地客商。'},
  grainTrade:{name:'粮食商贸公司', w:2,h:2, cost:{coins:250, wood:90, stone:55}, jobs:3, out:'业务员 · 采购 / 推广 / 销售', pros:8, unlock:{pop:12}, desc:'仓门口立着粮斗和磅秤。业务员按季节收粮、找销路，行情好时一天能走好几车。'},
  fishTrade: {name:'水产商贸公司', w:2,h:2, cost:{coins:270, wood:90, stone:55}, jobs:3, out:'业务员 · 采购 / 推广 / 销售', pros:9, unlock:{pop:13}, desc:'门口摆着几只蓝色鱼箱，冰柜嗡嗡响。业务员跑渔港收鱼、跑外地谈行市，也守着柜台发货。'},
  meatTrade: {name:'肉类商贸公司', w:2,h:2, cost:{coins:290, wood:95, stone:60}, jobs:3, out:'业务员 · 采购 / 推广 / 销售', pros:9, unlock:{pop:14}, desc:'冷库门一开就是白雾，门口挂着肉钩和案板。业务员下养殖场收猪收牛，也跑外地找销路。'},
  taxOffice: {name:'工商局', w:2,h:2, cost:{coins:340, wood:110, stone:75}, jobs:2, out:'工商税收 · 税率可调', pros:10, unlock:{pop:16}, desc:'挂着红招牌的办公楼，管全镇商户的登记与收税。两位办事员坐班，税率分优惠、标准、加强三档，收得越狠，民心越受影响。'},
  police:    {name:'公安局', w:2,h:2, cost:{coins:300, wood:100, stone:80}, jobs:2, out:'联防上限 +2 · 幸福 +5', pros:12, unlock:{pop:18}, desc:'蓝白墙面的派出所，门口停着巡逻车。有警员坐班时，全镇联防队上限每座多 2 人，夜里也更有底气。'},
  cityHall:  {name:'市政府大楼', w:3,h:3, cost:{coins:900, wood:300, stone:240}, jobs:3, out:'市政开支 -12% · 繁荣 +30', pros:30, unlock:{pop:24, pros:150}, desc:'镇上最有气派的一栋楼，台阶、立柱和旗杆都有。政务理顺之后，全镇市政开支每座减免 12%，最多减免 30%。'},
  powerCo:   {name:'电力公司', w:2,h:2, cost:{coins:380, wood:130, stone:90}, jobs:2, out:'全镇产出 +6% · 冬季省煤', pros:12, unlock:{pop:15}, desc:'灰墙厂房加一座输电塔。通电以后，各家作坊机器转得更快，冬天取暖也少烧煤。'},
  gasCo:     {name:'燃气公司', w:2,h:2, cost:{coins:460, wood:150, stone:110}, jobs:2, out:'幸福 +5 · 冬季省煤', pros:12, unlock:{pop:18}, desc:'两只白色储气罐加一间办公楼，橙色管道把燃气送进各家灶台。有工人值班时，冬天取暖少烧一截煤。'},
  arcade:    {name:'游戏厅', w:2,h:2, cost:{coins:420, wood:120, stone:70}, jobs:2, out:'金 +12/天 · 幸福 +6', pros:8, unlock:{pop:12}, desc:'一排街机加两台跳舞机，霓虹招牌一亮，放学的孩子就往里钻。需 2 位店员看场。'},
  billboard: {name:'大电视广告牌', w:2,h:1, cost:{coins:300, wood:70, stone:40}, jobs:0, out:'广告位金 +6/天 · 商户 +4%', pros:6, unlock:{pop:8}, desc:'立在路口的大屏，循环播放镇上的铺子。每座让全镇小店多赚 4%，最多 12%。'},
  tvStation: {name:'电视台', w:3,h:3, cost:{coins:1600, wood:420, stone:320}, jobs:4, out:'广告收入 金 +45/天 · 商户 +6%', pros:26, unlock:{pop:26, pros:180}, desc:'演播厅加发射塔，镇上有了自己的节目。四人在岗时广告收入满额，并给全镇小店加 6% 营业额。'},
  techTower: {name:'科技大厦', w:3,h:3, cost:{coins:1200, wood:300, stone:260}, jobs:3, out:'全镇产出 +5%/座 · 最高 +20%', pros:24, unlock:{pop:20, pros:120}, desc:'玻璃幕墙的写字楼，楼下一排共享单车。楼里有工程师和设计师上班，在岗的人越多，全镇作坊机器转得越快。'},
  agriBureau: {name:'农业管理局', w:2,h:2, cost:{coins:760, wood:200, stone:160}, jobs:2, out:'统管农田排班 · 繁荣 +18', pros:18, unlock:{pop:14, pros:90}, desc:'绿顶小楼，院里晒着谷种。建好之后就能统管全镇农田：派多少人轮班、夜里留几个人值守、每轮下地几个人，自动排或自己调都行。'},
  temple:      {name:'寺庙', w:4,h:3, cost:{coins:520, wood:170, stone:230}, jobs:1, out:'幸福 +10 · 香火钱 +6/天', pros:14, unlock:{pop:18}, desc:'青瓦飞檐的大殿，门口一对石狮子，香炉常年不灭。有庙祝值守时每天能收上香火钱，全镇也更有心气。'},
  travelAgency:{name:'旅行社', w:2,h:2, cost:{coins:400, wood:120, stone:80}, jobs:2, out:'游客 +40% · 金 +8/天', pros:9, unlock:{pop:15}, desc:'橱窗里贴满各地风景画，柜台前排着报名的队伍。有人的旅行社能让来镇上逛的游客多出四成，游客也乐意多花点。'},
  petShop:   {name:'宠物店', w:1,h:2, cost:{coins:80, wood:30, stone:10},  jobs:1, out:'金 +8/天 · 幸福 +3', pros:3, desc:'猫粮、狗窝和小鸟笼，样样都有。'},
  petHospital:{name:'宠物医院', w:2,h:2, cost:{coins:150, wood:50, stone:40}, jobs:1, out:'幸福 +6 · 繁荣 +6', pros:6, unlock:{pop:14}, desc:'给猫狗看病，也给镇里添一份安心。'},
  petShelter:{name:'宠物收容站', w:2,h:2, cost:{coins:180, wood:60, stone:40}, jobs:1, out:'收容动物 · 幸福 +6', pros:8, unlock:{pop:16}, desc:'收容走丢的猫狗和小动物，给它们一个临时的家。'},
  fishingPort:{name:'渔港',  w:1,h:1, cost:{coins:60, wood:30, stone:20},  jobs:1, out:'粮 +4/天 · 小船进出', pros:5, coast:true, unlock:{pop:8}, desc:'挨着水边建，小船会顺着水路进出港。'},
  sportsGear: {name:'运动器材商场', w:2,h:1, cost:{coins:130, wood:55, stone:30}, jobs:1, out:'金 +10/天 · 卖运动器材', pros:6, unlock:{pop:8}, desc:'球拍、跳绳、哑铃、篮球、帐篷都卖。可升级，升级后货架上能摆更多种类的器材。'},
  sportsWear: {name:'运动服装商场', w:2,h:1, cost:{coins:120, wood:50, stone:25}, jobs:1, out:'金 +9/天 · 卖运动服装', pros:5, unlock:{pop:8}, desc:'运动T恤、跑步鞋、球衣都有。可升级，升级后能上更多新款。'},
  ticketBooth:{name:'售票口',  w:1,h:1, cost:{coins:45, wood:20, stone:8},   jobs:1, out:'金 +4/天 · 卖门票', pros:2, unlock:{pop:6}, desc:'给高尔夫球场、游乐场、跑马场卖门票，镇上场馆越多，票越好卖。'},
  logistics:  {name:'物流公司', w:1,h:1, cost:{coins:200, wood:70, stone:40}, jobs:1, out:'送货订单 · 住家下单', pros:5, unlock:{pop:12}, desc:'雇一位经理，再招快递员。住家会下单要货，经理派单，快递员骑摩托去取货、送上门。最高 5 级，每级多 1 个快递员。'},
  haoyaMarket:{name:'好鸭超市', w:2,h:2, cost:{coins:150, wood:60, stone:35}, jobs:1, out:'金 +14/天 · 多品类', pros:7, unlock:{pop:9}, desc:'米面粮油、青菜水果、日用百货一应俱全。可升级为好鸭生活广场、好鸭购物中心，货架越摆越满。'},
  hotel:      {name:'大酒店', w:2,h:2, cost:{coins:180, wood:80, stone:60}, jobs:2, out:'金 +16/天 · 客房 8', pros:9, unlock:{pop:12}, desc:'镇上最体面的落脚处，来往客商都住这儿。可升级到四星、五星，客房更多、进账更旺。'},
  inn:        {name:'酒店', w:2,h:1, cost:{coins:105, wood:42, stone:26}, jobs:2, out:'金 +11/天 · 客房 6', pros:5, unlock:{pop:8}, desc:'两层小楼挂一盏红灯笼，前台、客房、热水都齐。游客和过路客商都乐意在这儿歇一晚。'},
  /* —— 居住：高层住宅 —— */
  apartment:  {name:'居民楼', w:1,h:4, cost:{coins:160, wood:70, stone:55}, jobs:0, out:'人口上限 +4 · 最高 15 层', pros:3, unlock:{pop:10}, desc:'窄高的居民楼，一层层往上盖，最高 15 层（就是 15 层楼）。用工程师逐层加盖。'},
  splitLevel: {name:'错层楼', w:1,h:4, cost:{coins:190, wood:85, stone:65}, jobs:0, out:'人口上限 +3 · 最高 20 层', pros:4, unlock:{pop:14}, desc:'每层错开半间的楼，采光好、晒衣方便，最高能盖到 20 层。'},
  stacked:    {name:'叠加楼', w:1,h:2, cost:{coins:130, wood:55, stone:40}, jobs:0, out:'人口上限 +4 · 最高 6 层', pros:2, unlock:{pop:6}, desc:'两层高的叠加小楼，一层压一层往上叠，最高 6 层。'},
  /* —— 商贸 —— */
  bank:       {name:'银行', w:1,h:1, cost:{coins:120, wood:45, stone:40}, jobs:1, out:'金 +14/天 · 存贷生意', pros:7, unlock:{pop:12}, desc:'石柱门脸的小银行，镇上存钱贷款都在这儿，钱庄生意最稳。'},
  securities: {name:'证券公司', w:1,h:1, cost:{coins:130, wood:40, stone:45}, jobs:27, out:'金 +16/天 · 08:00–16:00 开市', pros:6, unlock:{pop:14}, desc:'门口滚动红绿行情牌，8 点到 16 点开市，游客和股民都挤在大厅里下单。'},
  /* —— 娱乐：小店面 —— */
  ktv:        {name:'KTV', w:1,h:1, cost:{coins:95, wood:35, stone:20}, jobs:1, out:'金 +10/天 · 幸福 +4', pros:5, unlock:{pop:8}, desc:'霓虹灯一闪一闪，包间里唱到半夜。'},
  bbq:        {name:'烧烤店', w:1,h:1, cost:{coins:70, wood:25, stone:12}, jobs:1, out:'金 +8/天 · 幸福 +3', pros:4, desc:'炭火一旺，半条街都是孜然味。'},
  deli:       {name:'熟食店', w:1,h:1, cost:{coins:60, wood:20, stone:10}, jobs:1, out:'金 +7/天 · 幸福 +2', pros:3, desc:'卤味、酱肉、凉菜，切好装盒带走。'},
  friedChicken:{name:'炸鸡店', w:1,h:1, cost:{coins:72, wood:22, stone:12}, jobs:1, out:'金 +8/天 · 幸福 +3', pros:3, desc:'油锅咕嘟响，孩子们放学都往这儿挤。'},
  snacks:     {name:'零食店', w:1,h:1, cost:{coins:55, wood:18, stone:10}, jobs:1, out:'金 +6/天 · 幸福 +2', pros:2, desc:'辣条、话梅、糖果，一整面墙的零嘴。'},
  grilledFish:{name:'烤鱼店', w:1,h:1, cost:{coins:78, wood:28, stone:14}, jobs:1, out:'金 +9/天 · 幸福 +3', pros:4, desc:'铁盘烤鱼端上桌，配菜堆得冒尖。'},
  fruitStore: {name:'水果店', w:1,h:1, cost:{coins:58, wood:20, stone:10}, jobs:1, out:'金 +7/天 · 幸福 +2', pros:2, desc:'门口一排果筐，西瓜切开卖。'},
  footMassage:{name:'捏脚店', w:1,h:1, cost:{coins:80, wood:25, stone:18}, jobs:1, out:'金 +9/天 · 幸福 +4', pros:4, desc:'泡脚、修脚、按一按，走累的人都来歇脚。'},
  hairSalon:  {name:'美若美发店', w:1,h:1, cost:{coins:76, wood:24, stone:14}, jobs:1, out:'金 +8/天 · 幸福 +3', pros:3, desc:'转灯一转，剪发、烫头、洗吹一条龙。'},
  hotpot:     {name:'火锅店', w:1,h:1, cost:{coins:105, wood:35, stone:20}, jobs:1, out:'金 +12/天 · 幸福 +4', pros:5, unlock:{pop:10}, desc:'红汤翻滚，一桌人从傍晚吃到夜深。'},
  koreanBbq:  {name:'韩式烤肉店', w:1,h:1, cost:{coins:100, wood:34, stone:20}, jobs:1, out:'金 +11/天 · 幸福 +4', pros:5, unlock:{pop:10}, desc:'烤盘上滋滋作响，生菜包肉配小菜。'},
  wonton:     {name:'馄饨店', w:1,h:1, cost:{coins:52, wood:16, stone:10}, jobs:1, out:'金 +6/天 · 幸福 +2', pros:2, desc:'清汤小馄饨，撒一把葱花和虾皮。'},
  skewers:    {name:'串串香店', w:1,h:1, cost:{coins:72, wood:24, stone:12}, jobs:1, out:'金 +8/天 · 幸福 +3', pros:3, desc:'一把竹签自己挑，煮好按签子算钱。'},
  ramen:      {name:'拉面店', w:1,h:1, cost:{coins:65, wood:20, stone:12}, jobs:1, out:'金 +7/天 · 幸福 +2', pros:3, desc:'师傅当面拉面，汤头熬了一整夜。'},
  dumpling:   {name:'饺子馆', w:1,h:1, cost:{coins:62, wood:20, stone:10}, jobs:1, out:'金 +7/天 · 幸福 +2', pros:2, desc:'现包现煮，韭菜鸡蛋和猪肉白菜都有。'},
  drinks:     {name:'饮料店', w:1,h:1, cost:{coins:50, wood:16, stone:8}, jobs:1, out:'金 +5/天 · 幸福 +2', pros:2, desc:'奶茶、果茶、汽水，加冰不加冰都行。'},
  gate:       {name:'小区大门', w:2,h:1, cost:{coins:60, wood:18, stone:12}, jobs:0, out:'幸福 +2 · 小区门面', pros:2, desc:'小区门口的门头，两格宽，建造时可以选横着放还是竖着放。三种风格可换：钢筋、木质、拱桥。'},
  gateSide:   {name:'小区侧门', w:1,h:1, cost:{coins:30, wood:8, stone:10}, jobs:0, out:'幸福 +1 · 小区侧门', pros:1, desc:'小区侧面开的一扇小门，可以朝上、下、左、右四个方向，建好之后也能转。'}
};

/* 每座建筑里干活的人有个正经称呼：伐木场是伐木工，采石场是采石工… */
const JOB_TITLES = {
  lumber:['伐木工','Logger'], quarry:['采石工','Quarrier'], coalMine:['煤矿工','Coal miner'],
  bakery:['面包师','Baker'], market:['摊主','Stall keeper'], restaurant:['厨师','Cook'],
  warehouse:['仓管','Storekeeper'], school:['老师','Teacher'], clinic:['医生','Doctor'],
  townhall:['干事','Clerk'], weapon:['铁匠','Smith'], golf:['球童','Caddie'],
  amusement:['管理员','Attendant'], ranch:['饲养员','Rancher'], racecourse:['骑师','Jockey'],
  flowerShop:['花艺师','Florist'], herbShop:['药师','Herbalist'],
  herbTrade:['业务员','Sales rep'], vegTrade:['业务员','Sales rep'], fruitTrade:['业务员','Sales rep'],
  grainTrade:['业务员','Sales rep'], fishTrade:['业务员','Sales rep'], meatTrade:['业务员','Sales rep'],
  taxOffice:['税官','Tax officer'], agriBureau:['农管员','Farm officer'], police:['民警','Officer'], cityHall:['公务员','Official'],
  powerCo:['电工','Electrician'], gasCo:['燃气工','Gas worker'], arcade:['店员','Attendant'],
  tvStation:['编导','TV editor'], techTower:['工程师','Engineer'], temple:['僧人','Monk'],
  travelAgency:['导游','Guide'], petShop:['店员','Clerk'], petHospital:['兽医','Vet'],
  petShelter:['饲养员','Keeper'], fishingPort:['渔民','Fisher'],
  sportsGear:['店员','Clerk'], sportsWear:['店员','Clerk'], ticketBooth:['售票员','Ticket seller'],
  logistics:['调度员','Dispatcher'], haoyaMarket:['店员','Clerk'], hotel:['服务员','Hotel staff'],
  inn:['服务员','Hotel staff'], bank:['柜员','Teller'], securities:['分析师','Analyst'],
  ktv:['服务员','Attendant'], bbq:['烧烤师','Griller'], deli:['店员','Clerk'],
  friedChicken:['店员','Clerk'], snacks:['店员','Clerk'], grilledFish:['厨师','Cook'],
  fruitStore:['店员','Clerk'], footMassage:['技师','Masseur'], hairSalon:['理发师','Hairdresser'],
  hotpot:['服务员','Waiter'], koreanBbq:['服务员','Waiter'], wonton:['厨师','Cook'],
  skewers:['服务员','Waiter'], ramen:['拉面师傅','Noodle chef'], dumpling:['面点师','Dumpling chef'],
  drinks:['店员','Clerk']
};
/* 建筑的工人称呼：传建筑对象或类型都行 */
function jobTitle(b, forceEn){
  const type = (b && typeof b === 'object') ? b.type : b;
  const jt = JOB_TITLES[type];
  const en = forceEn === undefined ? (LANG === 'en') : !!forceEn;
  if(!jt) return en ? 'Worker' : '工人';
  return en ? jt[1] : jt[0];
}

/* 高层住宅：每型一套等级表（层数 = 等级），人口上限随层数增加 */
const RES_TOWERS = {
  apartment:  {name:'居民楼', en:'Apartment Block', max:15, cap:n => 3*n + 1, base:{coins:55, wood:24, stone:18},
               desc:'一层层往上盖的居民楼。', enDesc:'A narrow block that grows one floor at a time.'},
  splitLevel: {name:'错层楼', en:'Split-level Tower', max:20, cap:n => 3*n, base:{coins:60, wood:26, stone:20},
               desc:'每层错开半间的塔楼。', enDesc:'A tower whose floors are offset by half a bay.'},
  stacked:    {name:'叠加楼', en:'Stacked Flats', max:6, cap:n => 4*n, base:{coins:70, wood:30, stone:22},
               desc:'一层压一层的小楼。', enDesc:'Small flats stacked one on top of another.'}
};
const RES_TOWER_KEYS = Object.keys(RES_TOWERS);
/* 让 town-art 的 drawResTower 也拿到这份等级表：否则居民楼/错层楼/叠加楼画不出来（整栋空白） */
if (typeof window !== 'undefined' && window.TownArt && typeof window.TownArt.setResTowers === 'function') window.TownArt.setResTowers(RES_TOWERS);
const RES_LEVEL_CACHE = {};
function resUpgradeCost(type, lv){
  const t = RES_TOWERS[type];
  const k = Math.pow(lv, 1.32);
  return {
    coins: Math.round(t.base.coins * k),
    wood:  Math.round(t.base.wood * k),
    stone: Math.round(t.base.stone * k)
  };
}
function resLevels(type){
  if(RES_LEVEL_CACHE[type]) return RES_LEVEL_CACHE[type];
  const t = RES_TOWERS[type];
  if(!t) return HOUSE_LEVELS;
  const arr = [];
  for(let lv = 1; lv <= t.max; lv++){
    arr.push({
      floors: lv,
      name: lv === 1 ? t.name : t.name + ' · ' + lv + ' 层',
      en: lv === 1 ? t.en : t.en + ' · ' + lv + 'F',
      cap: t.cap(lv),
      cost: lv === 1 ? null : resUpgradeCost(type, lv),
      desc: t.desc,
      enDesc: t.enDesc
    });
  }
  RES_LEVEL_CACHE[type] = arr;
  return arr;
}
function isResidential(b){ return !!b && (b.type === 'house' || !!RES_TOWERS[b.type]); }

/* 1×1 小店面：统一走通用门脸渲染 + 每天固定进账 */;
const SMALL_SHOPS = {
  bank:        {income:14, pros:7, glyph:'¥', wall:'#eef0e4', awning:'#2f6a4a', sign:'#1f4f36', goods:['存钱贷款','汇款转账']},
  securities:  {income:16, pros:6, glyph:'↗', wall:'#e8eef6', awning:'#2f5a96', sign:'#1f3f6a', goods:['股票开户','基金代销']},
  ktv:         {income:10, pros:5, glyph:'♪', wall:'#efe6f2', awning:'#7a4a9a', sign:'#5a2f7a', goods:['包间唱歌','果盘饮料']},
  bbq:         {income:8,  pros:4, glyph:'串', wall:'#f2e6d2', awning:'#b5562f', sign:'#8a3f22', goods:['烤肉串','烤茄子']},
  deli:        {income:7,  pros:3, glyph:'卤', wall:'#f4ecd6', awning:'#a86a2f', sign:'#7a4a1f', goods:['卤牛肉','酱鸭']},
  friedChicken:{income:8,  pros:3, glyph:'鸡', wall:'#f7ecd2', awning:'#c08a2a', sign:'#8a5f1f', goods:['炸鸡腿','鸡米花']},
  snacks:      {income:6,  pros:2, glyph:'糖', wall:'#f6ecdc', awning:'#c0503f', sign:'#8a3a2f', goods:['辣条','话梅']},
  grilledFish: {income:9,  pros:4, glyph:'鱼', wall:'#f0e8d8', awning:'#b5562f', sign:'#7a3a22', goods:['铁盘烤鱼','烤鱼配菜']},
  fruitStore:  {income:7,  pros:2, glyph:'果', wall:'#f2f0dc', awning:'#4f8f3f', sign:'#3f6f2f', goods:['时令水果','果切']},
  footMassage: {income:9,  pros:4, glyph:'足', wall:'#f2ead8', awning:'#8a6a3a', sign:'#5f4a26', goods:['泡脚','修脚']},
  hairSalon:   {income:8,  pros:3, glyph:'发', wall:'#f4ecf2', awning:'#b04a7a', sign:'#7a2f52', goods:['剪发','烫染']},
  hotpot:      {income:12, pros:5, glyph:'锅', wall:'#f6e6d6', awning:'#b53f2f', sign:'#8a2a1f', goods:['红汤火锅','鸳鸯锅']},
  koreanBbq:   {income:11, pros:5, glyph:'烤', wall:'#f4e8d8', awning:'#8a5a2f', sign:'#5f3f1f', goods:['五花肉','生菜包肉']},
  wonton:      {income:6,  pros:2, glyph:'馄', wall:'#f4f0e2', awning:'#6a8a4a', sign:'#4a6a2f', goods:['清汤馄饨','虾皮馄饨']},
  skewers:     {income:8,  pros:3, glyph:'签', wall:'#f6ecdc', awning:'#c0702f', sign:'#8a4a1f', goods:['串串','麻辣锅底']},
  ramen:       {income:7,  pros:3, glyph:'面', wall:'#f4ecda', awning:'#a85a2f', sign:'#7a3a1f', goods:['豚骨拉面','味噌拉面']},
  dumpling:    {income:7,  pros:2, glyph:'饺', wall:'#f4f0e0', awning:'#7a8a3a', sign:'#4f5f26', goods:['猪肉白菜饺','韭菜鸡蛋饺']},
  drinks:      {income:5,  pros:2, glyph:'茶', wall:'#f0f4e8', awning:'#3f8a6a', sign:'#2f6a4f', goods:['奶茶','果茶']},
  inn:         {income:11, pros:5, glyph:'宿', wall:'#f6efdd', awning:'#8a3f2f', sign:'#5f2f22', goods:['标准间','热水淋浴']}
};;
const BUILD_CAT_OF = {
  house:'housing', apartment:'housing', splitLevel:'housing', stacked:'housing',
  farm:'production', lumber:'production', quarry:'production', coalMine:'production', bakery:'production', ranch:'production', fishingPort:'production', powerCo:'production', gasCo:'production',
  market:'commerce', restaurant:'commerce', warehouse:'commerce', flowerShop:'commerce', herbShop:'commerce', herbTrade:'commerce', vegTrade:'commerce', fruitTrade:'commerce', grainTrade:'commerce', fishTrade:'commerce', meatTrade:'commerce', petShop:'commerce',
  sportsGear:'commerce', sportsWear:'commerce', ticketBooth:'commerce', logistics:'commerce',
  haoyaMarket:'commerce', hotel:'commerce', inn:'commerce', bank:'commerce', securities:'commerce',
  chessRoom:'fun', mahjong:'fun', golf:'fun', amusement:'fun', racecourse:'fun',
  arcade:'fun', billboard:'life', tvStation:'life', temple:'life', travelAgency:'commerce',
  ktv:'fun', bbq:'fun', deli:'fun', friedChicken:'fun', snacks:'fun', grilledFish:'fun',
  fruitStore:'fun', footMassage:'fun', hairSalon:'fun', hotpot:'fun', koreanBbq:'fun',
  wonton:'fun', skewers:'fun', ramen:'fun', dumpling:'fun', drinks:'fun',
  tower:'defense', weapon:'defense', police:'defense',
  park:'life', school:'life', clinic:'life', townhall:'life', lamp:'life', trafficLight:'life', signpost:'life', flower:'life', vocational:'life', petHospital:'life', petShelter:'life', gate:'life', gateSide:'life', townPlanning:'life', financeTower:'life', taxOffice:'life', cityHall:'life', techTower:'life', agriBureau:'life'
};
function smallShopDef(type){ return SMALL_SHOPS[type] || null; }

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
};
const DEFAULT_CROP = 'wheat';
const CLINIC_LEVELS = [
  {name:'卫生院', en:'Clinic', happy:6, pros:8, cost:null,
   desc:'看个头疼脑热，乡亲们不用再跑县城。', enDesc:'A small clinic for everyday ailments.'},
  {name:'社区医院', en:'Community Hospital', happy:11, pros:14, cost:{coins:240, wood:100, stone:70},
   desc:'添了病房和药房，常见病都能在镇上治。', enDesc:'More beds and a pharmacy for common illnesses.'},
  {name:'综合医院', en:'General Hospital', happy:18, pros:22, cost:{coins:480, wood:200, stone:140},
   desc:'三层门诊楼、急诊和救护车，全镇的健康都有了着落。', enDesc:'A modern hospital with emergency care and an ambulance.'}
];
const CLINIC_MAX_LEVEL = CLINIC_LEVELS.length;
/* 原版绘制里会读 state.phase / state.map 等，这里给一份可写的假 state，由场景同步 */
const state = { phase: 'day', hour: 12, season: 0, map: null, selected: null, upgradeFlash: null, buildings: [] };
const PROD_MAX_LEVEL = 10;
let Tt = 0;
function setArtTime2(t){ Tt = t; }
function prodLevel(b){ return clamp(parseInt(b && b.prodLevel, 10) || 1, 1, PROD_MAX_LEVEL); }
function clinicLevel(b){ return clamp(parseInt(b && b.clinicLevel, 10) || 1, 1, CLINIC_MAX_LEVEL); }
function houseLevelSafe(b){ return clamp(parseInt(b && b.houseLevel, 10) || 1, 1, 6); }

/* ---- 依赖的常量 ---- */
const TOWNHALL_MAX_LEVEL = 5;
const PLANNING_MAX_LEVEL = 10;
const HOTEL_MAX_LEVEL = 3;
const SHOP_MAX_LEVEL = 3;
const LOG_MAX_LEVEL = 5;
const SEC_OPEN_HOUR = 8, SEC_CLOSE_HOUR = 16;
const WEAPON_KEYS = ['spear','bow','gun'];
const TRADE_DEFS = {
  herbTrade:  {cat:'herb',      label:'药材商贸公司', color:'#4f7f4a', sign:'药'},
  vegTrade:   {cat:'vegetable', label:'蔬菜商贸公司', color:'#5f9e4a', sign:'菜'},
  fruitTrade: {cat:'fruit',     label:'水果商贸公司', color:'#c0603f', sign:'果'},
  grainTrade: {cat:'grain',     label:'粮食商贸公司', color:'#b08a3a', sign:'粮'},
  fishTrade:  {cat:'fish',      label:'水产商贸公司', color:'#2f6f8a', sign:'渔'},
  meatTrade:  {cat:'meat',      label:'肉类商贸公司', color:'#a04a3a', sign:'肉'}
};
const LAMP_DIRS = [
  {dx:0, dy:-1, angle:-Math.PI/2, name:'上', en:'Up'},
  {dx:1, dy:0,  angle:0,           name:'右', en:'Right'},
  {dx:0, dy:1,  angle:Math.PI/2,   name:'下', en:'Down'},
  {dx:-1,dy:0,  angle:Math.PI,     name:'左', en:'Left'}
];
/* ---- 原版里散落在别处的小工具 ---- */
function adjacentWaterDir(type, x, y){
  const def = BUILD[type];
  if(!def) return null;
  const dirs = [
    {id:'up', dx:0, dy:-1}, {id:'down', dx:0, dy:1},
    {id:'left', dx:-1, dy:0}, {id:'right', dx:1, dy:0}
  ];
  for(const d of dirs){
    let hit = false;
    if(d.dy){
      const yy = d.dy < 0 ? y - 1 : y + def.h;
      for(let xx=x; xx<x+def.w; xx++){
        const t = state.map[yy] && state.map[yy][xx];
        if(t && t.t === 'water'){ hit = true; break; }
      }
    } else {
      const xx = d.dx < 0 ? x - 1 : x + def.w;
      for(let yy=y; yy<y+def.h; yy++){
        const t = state.map[yy] && state.map[yy][xx];
        if(t && t.t === 'water'){ hit = true; break; }
      }
    }
    if(hit) return d.id;
  }
  return null;
}

function gateStyleOf(b){ return (b && b.gateStyle) || 'steel'; }

const EDGE_TYPES = { lamp:1, trafficLight:1, signpost:1 };
function isEdgeType(t){ return !!EDGE_TYPES[t]; }
function isEdgeBuilding(b){ return !!(b && b.edge && isEdgeType(b.type)); }

function lampAnchor(b){
  const side = clamp(b.side !== undefined ? b.side : 0, 0, 3);
  const d = LAMP_DIRS[side];
  return {x:b.x*T + T/2 + d.dx*(T/2 - 2), y:b.y*T + T/2 + d.dy*(T/2 - 2), side};
}

function shopLevel(b){
  const lv = parseInt(b && b.shopLevel, 10) || 1;
  return clamp(lv, 1, SHOP_MAX_LEVEL);
}

function hotelLevel(b){
  const lv = parseInt(b && b.hotelLevel, 10) || 1;
  return clamp(lv, 1, HOTEL_MAX_LEVEL);
}

function townhallLevel(b){
  return clamp(parseInt(b && b.level, 10) || 1, 1, TOWNHALL_MAX_LEVEL);
}

function planningLevel(b){
  return clamp(parseInt(b && b.level, 10) || 1, 1, PLANNING_MAX_LEVEL);
}

function logiLevel(b){
  return clamp(parseInt(b && b.level, 10) || 1, 1, LOG_MAX_LEVEL);
}

function securitiesOpen(){
  if(!state) return false;
  if(state.phase === 'night') return false;
  const h = Number.isFinite(Number(state.hour)) ? Number(state.hour) : SEC_OPEN_HOUR;
  return h >= SEC_OPEN_HOUR && h < SEC_CLOSE_HOUR;
}

function drawAgriBureauArt(b, x, y){
  const w = b.w*T, h = b.h*T;
  const base = y + h - 6;
  const top = base - 40;
  // 院坝
  p(x+3, base+3, w-6, 4, '#b9ab8a');
  p(x+3, base+3, w-6, 1, '#d6cab0');
  // 主楼：两层小楼，米白墙面
  p(x+7, top, w-14, base-top, '#f4efdd');
  p(x+7, top, w-14, 1, '#fffaf0');
  p(x+w-8, top+1, 1, base-top-1, '#ddd2b8');
  p(x+7, base-2, w-14, 2, '#d3c8ad');
  // 绿琉璃檐口 + 屋顶
  p(x+4, top-5, w-8, 6, '#6f8f5a');
  p(x+4, top-5, w-8, 2, '#8fb070');
  p(x+4, top+1, w-8, 1, '#587446');
  p(x+18, top-10, w-36, 5, '#5f8049');
  p(x+18, top-10, w-36, 1, '#7fa163');
  // 两层窗
  for(let i=0;i<3;i++){
    const wx = x + 13 + i*15;
    p(wx, top+7, 9, 7, '#5f7c8f');
    p(wx, top+7, 9, 1, '#a2c4d6');
    p(wx, top+22, 9, 7, '#5f7c8f');
    p(wx, top+22, 9, 1, '#a2c4d6');
  }
  // 大门与台阶
  const gx2 = x + Math.round(w/2);
  p(gx2-6, base-14, 12, 14, '#7c6a4f');
  p(gx2-6, base-14, 12, 1, '#a08a68');
  p(gx2-1, base-14, 1, 14, '#5d4d38');
  p(gx2-9, base-1, 18, 2, '#cfc3a6');
  // 招牌：门楣一块小匾
  p(gx2-11, base-20, 22, 5, '#4f6b3a');
  p(gx2-10, base-19, 20, 3, '#6f8f5a');
  // 门口两垛谷种
  p(x+9, base-9, 8, 9, '#c9a24a');
  p(x+9, base-9, 8, 2, '#e0c070');
  p(x+9, base-4, 8, 1, '#a8832f');
  p(x+w-17, base-9, 8, 9, '#c9a24a');
  p(x+w-17, base-9, 8, 2, '#e0c070');
  p(x+w-17, base-4, 8, 1, '#a8832f');
  // 旗杆与绿旗
  p(gx2+16, top-18, 1, 12, '#9aa2a2');
  p(gx2+17, top-18, 8, 5, '#5f8f4a');
  p(gx2+17, top-18, 8, 1, '#7faf66');
}


/* ---- 收成筐 ---- */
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

/* ================= 原版 drawSmallShop 起到 drawBuilding 结束 ================= */
function drawSmallShop(b, x, y){
  const s = SMALL_SHOPS[b.type];
  if(!s) return;
  const W = b.w * T;
  // 地面与墙
  p(x+1, y+11, W-2, 21, s.wall);
  p(x+2, y+30, W-4, 4, '#cbb68c');
  // 雨棚条纹
  p(x, y+7, W, 5, s.awning);
  for(let i=0;i<9;i++) p(x+1+i*4, y+7, 2, 5, i%2 ? '#f7efd9' : s.awning);
  p(x, y+11, W, 1, 'rgba(0,0,0,.12)');
  // 招牌
  p(x+5, y+1, W-10, 7, s.sign);
  p(x+6, y+2, W-12, 1, 'rgba(255,255,255,.22)');
  ctx.save();
  ctx.fillStyle = '#ffe9b0';
  ctx.font = 'bold 7px "Microsoft YaHei",sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(s.glyph, x + W/2, y + 4.6);
  ctx.restore();
  // 橱窗与门
  p(x+4, y+15, 8, 7, '#cfe4ee'); p(x+5, y+16, 6, 1, '#ffffff');
  p(x+W-12, y+15, 8, 7, '#cfe4ee'); p(x+W-11, y+16, 6, 1, '#ffffff');
  p(x+13, y+17, 10, 15, s.door || '#6d472a');
  p(x+15, y+19, 6, 11, '#bfe0e8');
  p(x+18, y+19, 1, 11, '#6d472a');
  p(x+13, y+30, 10, 2, '#b89f78');
  // 夜间灯光/营业灯
  if(state.phase === 'night'){
    p(x+4, y+15, 8, 7, '#ffdf9a');
    p(x+W-12, y+15, 8, 7, '#ffdf9a');
  }
  // 各自的点缀
  if(b.type === 'bank'){
    p(x+2, y+11, 3, 20, '#e8e4d4'); p(x+W-5, y+11, 3, 20, '#e8e4d4');
    p(x+4, y+8, W-8, 3, '#3f6a4a');
    p(x+6, y+6, W-12, 2, '#6a9a72');
  } else if(b.type === 'securities'){
    const open = securitiesOpen();
    p(x+3, y+9, W-6, 3, open ? '#1f2a3a' : '#5b6168');
    for(let i=0;i<6;i++) p(x+5+i*5, y+10, 2, 1, open ? (i%2 ? '#5fbf7a' : '#e06050') : '#8b9298');
    p(x+W-8, y+13, 5, 2, open ? '#e06050' : '#8b9298');
  } else if(b.type === 'fruitStore'){
    for(let i=0;i<3;i++){ p(x+3+i*4, y+26, 3, 4, '#a9764a'); p(x+3+i*4, y+25, 3, 1, ['#e06050','#7fae4a','#f0c050'][i]); }
  } else if(b.type === 'snacks' || b.type === 'drinks'){
    p(x+3, y+26, 4, 4, '#c9a86a'); p(x+W-8, y+26, 4, 4, '#c9a86a');
  } else if(b.type === 'bbq' || b.type === 'grilledFish' || b.type === 'skewers'){
    p(x+2, y+26, 5, 3, '#5a5a5a'); p(x+4, y+24, 1, 3, '#8a8a8a');
    p(x+2, y+25, 1, 1, '#ff9a4a');
  } else if(b.type === 'ktv'){
    for(let i=0;i<4;i++) p(x+3+i*8, y+13, 2, 2, ['#ffd76a','#e06050','#7fa8e0','#e08ad0'][i]);
  }
  /* 产能等级外观：升级要看得出变化（2 级挂灯笼加门楣，3 级镀金招牌加立柱灯串） */
  const lvl = clamp(parseInt(b && b.prodLevel, 10) || 1, 1, 3);
  if(lvl >= 2){
    p(x, y+11, W, 2, '#8a6a32');
    p(x+1, y+11, W-2, 1, '#f0d38a');
    /* 门口两只红灯笼 */
    for(let i=0;i<2;i++){
      const lx = i ? x+W-9 : x+3;
      p(lx, y+13, 5, 1, '#5a4a2a');
      p(lx, y+14, 5, 5, '#d8443a');
      p(lx+1, y+14, 3, 1, '#f07a62');
      p(lx+1, y+19, 3, 2, '#ffd76a');
    }
    p(x+3, y+31, 7, 2, '#8a6a45'); p(x+4, y+29, 5, 2, '#5f9e4a');
    p(x+W-10, y+31, 7, 2, '#8a6a45'); p(x+W-9, y+29, 5, 2, '#e06a5a');
  }
  if(lvl >= 3){
    /* 镀金招牌框 + 两侧立柱 + 灯串 */
    p(x+1, y, W-2, 2, '#b98d34');
    p(x+3, y+1, W-8, 1, '#ffe9a8');
    p(x+1, y+9, 2, 23, '#cfa152');
    p(x+W-3, y+9, 2, 23, '#cfa152');
    p(x+1, y+28, W-2, 2, '#e9c86a');
    for(let i=0;i<4;i++) p(x+6+i*6, y+13, 2, 2, '#fff2b0');
    p(x+12, y+16, W-24, 1, 'rgba(255,255,255,.30)');
  }
}

/* 小区大门：钢筋 / 木质 / 拱桥 三种门头（2×1 门头，老存档 1×1 也能画） */
function drawGate(b, x, y){
  // 竖放（1×2）时把整套门头旋转 90°，横着画再转过来
  if((b.h || 1) > (b.w || 1)){
    const bw = (b.w || 1) * T, bh = (b.h || 1) * T;
    ctx.save();
    ctx.translate(x + bw / 2, y + bh / 2);
    ctx.rotate(Math.PI / 2);
    drawGateArt(b, -bh / 2, -bw / 2, bh);
    ctx.restore();
    return;
  }
  drawGateArt(b, x, y, Math.max(36, (b.w || 1) * T));
}
function drawGateArt(b, x, y, W){
  const st = gateStyleOf(b);
  const cx = x + W / 2;
  if(st === 'wood'){
    // 两根木柱 + 牌坊横梁
    p(x+4, y+34, W-8, 2, 'rgba(90,70,40,.22)');
    p(x+3, y+9, 5, 25, '#8a5a34'); p(x+4, y+10, 2, 23, '#a9764a');
    p(x+W-8, y+9, 5, 25, '#8a5a34'); p(x+W-7, y+10, 2, 23, '#a9764a');
    p(x+1, y+6, W-2, 4, '#7a4a2a'); p(x+2, y+7, W-4, 1, '#c79a63');
    p(x+2, y+4, W-4, 3, '#6b3f24'); p(x+3, y+4, W-6, 1, '#a9764a');
    // 斜撑
    p(x+8, y+14, 2, 7, '#a9764a'); p(x+10, y+18, 4, 2, '#a9764a');
    p(x+W-10, y+14, 2, 7, '#a9764a'); p(x+W-14, y+18, 4, 2, '#a9764a');
    if(W >= 66) { p(x+16, y+14, 2, 7, '#a9764a'); p(x+W-18, y+14, 2, 7, '#a9764a'); }
    // 木牌（居中）
    const sw = Math.min(18, W - 22);
    p(cx-sw/2-1, y+11, sw+2, 9, '#e9d9b4'); p(cx-sw/2, y+12, sw, 7, '#f6efdc');
    p(cx-4, y+14, 8, 1, '#8a5a34'); p(cx-4, y+16, 5, 1, '#8a5a34'); p(cx+2, y+16, 2, 1, '#8a5a34');
    // 门内小径
    p(cx-4, y+30, 8, 6, '#c8bb9e');
    return;
  }
  if(st === 'arch'){
    // 石头拱门：两侧门墩 + 半圆拱券 + 拱顶石
    p(x+4, y+34, W-8, 2, 'rgba(90,70,40,.22)');
    p(x+1, y+16, 9, 20, '#d8ccb2'); p(x+2, y+17, 7, 18, '#e6dcc4'); p(x+1, y+16, 9, 1, '#b9ad93');
    p(x+W-10, y+16, 9, 20, '#d8ccb2'); p(x+W-9, y+17, 7, 18, '#e6dcc4'); p(x+W-10, y+16, 9, 1, '#b9ad93');
    for(let i=0;i<5;i++){ p(x+2, y+21+i*4, 7, 1, '#bfb298'); p(x+W-9, y+21+i*4, 7, 1, '#bfb298'); }
    // 拱券：几段石条拼弧线，宽度随门头加宽
    const span = W >= 66 ? Math.min(50, W - 26) : 18;
    p(cx-span/2, y+15, span, 4, '#cfc1a4');
    p(cx-span/2-2, y+12, span+4, 4, '#d8ccb2');
    p(cx-span/2, y+10, Math.max(8, Math.round(span*0.92)), 3, '#cfc1a4');
    p(cx-Math.round(span*0.36), y+8, Math.max(6, Math.round(span*0.72)), 3, '#e6dcc4');
    p(cx-Math.round(span*0.22), y+6, Math.max(6, Math.round(span*0.44)), 3, '#f1e8d2');
    p(cx-3, y+4, 6, 3, '#b9ad93');
    p(cx-2, y+2, 4, 3, '#e6dcc4');
    p(cx-1, y+3, 2, 1, '#8f8266');
    // 拱下阴影与地面
    p(cx-span/2+2, y+18, span-4, 2, 'rgba(60,50,35,.18)');
    p(cx-5, y+31, 10, 5, '#c8bb9e');
    return;
  }
  // 钢筋：灰色钢架 + 桁架 + 门楣招牌 + 栏杆门扇
  p(x+4, y+34, W-8, 2, 'rgba(90,70,40,.22)');
  p(x+2, y+8, 5, 26, '#6d7880'); p(x+3, y+9, 2, 24, '#98a4ad');
  p(x+W-7, y+8, 5, 26, '#6d7880'); p(x+W-6, y+9, 2, 24, '#98a4ad');
  p(x+2, y+4, W-4, 4, '#5f6a72'); p(x+3, y+5, W-6, 1, '#a8b3bb');
  // 顶部桁架
  const bays = W >= 66 ? 7 : 4;
  for(let i=0;i<bays;i++){
    const tx = x + 6 + Math.round(i * (W - 14) / bays);
    p(tx, y+4, 2, 4, '#7d888f');
    p(tx+2, y+4, 1, 4, '#5f6a72');
  }
  // 螺栓
  for(const by of [12, 20, 28]){
    p(x+3, y+by, 3, 1, '#b9c2c2');
    p(x+W-6, y+by, 3, 1, '#b9c2c2');
  }
  // 门楣招牌（居中）
  const sw = Math.min(18, W - 24);
  p(cx-sw/2-1, y+9, sw+2, 7, '#2f4a5a'); p(cx-sw/2, y+10, sw, 5, '#3f6072');
  p(cx-5, y+12, 3, 1, '#cfe6f2'); p(cx-1, y+12, 3, 1, '#cfe6f2'); p(cx+3, y+12, 2, 1, '#cfe6f2');
  // 栏杆门扇（横跨两格）
  const railLeft = x + 8, railRight = x + W - 8;
  const posts = W >= 66 ? 6 : 4;
  for(let i=0;i<posts;i++){
    const rx = railLeft + Math.round(i * (railRight - railLeft) / (posts - 1));
    p(rx, y+20, 1, 14, '#8d98a0');
  }
  p(railLeft, y+26, railRight - railLeft, 1, '#8d98a0');
  p(cx-4, y+30, 8, 5, '#c8bb9e');
}
/* 小区侧门：1×1 小门，四个朝向（0 下 / 1 上 / 2 左 / 3 右） */
function drawSideGate(b, x, y){
  const dir = clamp(b.dir || 0, 0, 3);
  const s = T;   // 36
  const night = state.phase === 'night';
  ctx.save();
  ctx.translate(x + s / 2, y + s / 2);
  ctx.rotate([0, Math.PI, Math.PI / 2, -Math.PI / 2][dir]);
  // 局部坐标：门朝 +y（朝下），再整体旋转
  const L = -s / 2, U = -s / 2;
  // 地面阴影
  p(L+4, U+22, 28, 6, 'rgba(60,50,35,.16)');
  // 左右两段石围墙
  p(L+1, U+3, 11, 13, '#b9ad93');
  p(L+1, U+3, 11, 2, '#d6cbb2');
  p(L+1, U+15, 11, 1, 'rgba(90,80,60,.30)');
  p(L+24, U+3, 11, 13, '#b9ad93');
  p(L+24, U+3, 11, 2, '#d6cbb2');
  p(L+24, U+15, 11, 1, 'rgba(90,80,60,.30)');
  for(let i=0;i<2;i++){
    p(L+1, U+8+i*4, 11, 1, 'rgba(90,80,60,.22)');
    p(L+24, U+8+i*4, 11, 1, 'rgba(90,80,60,.22)');
  }
  // 门柱（比墙略高）
  p(L+10, U+1, 4, 16, '#9c8f76'); p(L+11, U+1, 2, 16, '#e2d8c0');
  p(L+22, U+1, 4, 16, '#9c8f76'); p(L+23, U+1, 2, 16, '#e2d8c0');
  // 门楣 + 铜牌
  p(L+9, U+1, 18, 4, '#a3957a');
  p(L+9, U+1, 18, 1, '#e2d8c0');
  p(L+15, U+2, 6, 2, '#8a6a3a');
  p(L+16, U+2, 4, 1, '#e0b968');
  // 门洞（暗）与双门扇
  p(L+14, U+5, 8, 12, '#4a4034');
  p(L+14, U+5, 8, 1, 'rgba(255,235,190,.22)');
  p(L+14, U+13, 4, 5, '#7a5a3a');
  p(L+18, U+13, 4, 5, '#7a5a3a');
  p(L+14, U+13, 4, 1, '#a8865c');
  p(L+18, U+13, 4, 1, '#a8865c');
  // 夜里门内透出的暖光
  if(night){
    p(L+14, U+6, 8, 5, 'rgba(255,206,132,.30)');
    p(L+15, U+11, 6, 2, 'rgba(255,206,132,.20)');
  }
  // 门槛与门前石阶（朝外，最能看出朝向）
  p(L+13, U+17, 10, 2, '#d6cbb2');
  p(L+12, U+19, 12, 3, '#c8bb9e');
  p(L+12, U+19, 12, 1, '#e7dfc9');
  p(L+13, U+22, 10, 3, '#b8ab90');
  // 门前的暖色指示箭头（指向门外）
  const aw = night ? .9 : .62;
  p(L+16, U+26, 4, 3, 'rgba(255,214,120,' + aw + ')');
  p(L+17, U+29, 2, 2, 'rgba(255,214,120,' + (aw * .8) + ')');
  ctx.restore();
}
/* 市政规划楼：规划科办公楼，楼层随等级长高 */
function drawPlanningBuilding(b, x, y){
  const w = b.w*T, h = b.h*T;
  const lvl = planningLevel(b);
  const base = y + h - 7;
  // 台基 + 台阶
  p(x+2, base, w-4, 7, '#c4bba5');
  p(x+2, base, w-4, 2, '#ddd4be');
  p(x+w/2-10, base+3, 20, 4, '#b0a690');
  // 楼层
  const floors = lvl === 1 ? 2 : lvl === 2 ? 3 : 4;
  const fh = 11;
  const bodyTop = base - floors * fh - 3;
  // 主体与右侧阴影
  p(x+8, bodyTop, w-16, base-bodyTop, '#f2ebd8');
  p(x+w-15, bodyTop+3, 7, base-bodyTop-3, '#dbd2bb');
  // 每层窗带 + 楼层线
  for(let i=0;i<floors;i++){
    const fy = bodyTop + 4 + i*fh;
    p(x+11, fy, w-26, 5, '#4e7591');
    p(x+11, fy, w-26, 1, '#8fbdd4');
    for(let k=1;k<5;k++) p(x+11 + Math.round(k*(w-26)/5), fy, 1, 5, '#2f4f66');
    p(x+8, fy+fh-2, w-16, 1, '#ded4bc');
  }
  // 门厅（占下面两层）
  const doorTop = base - 22;
  p(x+w/2-12, doorTop, 24, 22, '#e7dfc9');
  p(x+w/2-8, doorTop+3, 16, 19, '#46617a');
  p(x+w/2-8, doorTop+3, 16, 1, '#8fbdd4');
  p(x+w/2-1, doorTop+8, 2, 14, '#cfe3ee');
  // 门廊雨棚与立柱
  p(x+w/2-14, doorTop-4, 28, 4, '#c9bda2');
  p(x+w/2-14, doorTop-4, 28, 1, '#eee5cd');
  p(x+w/2-14, doorTop, 3, 22, '#f8f2e0');
  p(x+w/2+11, doorTop, 3, 22, '#f8f2e0');
  // 檐口
  p(x+6, bodyTop-4, w-12, 4, '#c9bda2');
  p(x+6, bodyTop-4, w-12, 1, '#ece3cb');
  // 屋顶女儿墙
  p(x+9, bodyTop-9, w-18, 5, '#b3a992');
  p(x+9, bodyTop-9, w-18, 1, '#cfc6ad');
  for(let i=0;i<5;i++) p(x+11+i*11, bodyTop-12, 2, 4, '#a89e87');
  // 屋顶蓝图板
  p(x+w/2-16, bodyTop-24, 26, 13, '#7e5a34');
  p(x+w/2-15, bodyTop-23, 24, 11, '#ffffff');
  p(x+w/2-12, bodyTop-20, 18, 1, '#5b8dae');
  p(x+w/2-12, bodyTop-17, 12, 1, '#5b8dae');
  p(x+w/2-12, bodyTop-14, 15, 1, '#5b8dae');
  p(x+w/2-4, bodyTop-11, 2, 3, '#7e5a34');
  // 旗杆
  p(x+w-16, bodyTop-30, 2, 21, '#8f8675');
  p(x+w-15, bodyTop-30, 8, 5, '#c0503f');
  p(x+w-15, bodyTop-30, 8, 1, '#e0685a');
  // 二级：两侧副楼
  if(lvl >= 2){
    const ay = base - 24;
    p(x+1, ay, 9, base-ay, '#ece5d2');
    p(x+w-10, ay, 9, base-ay, '#ece5d2');
    p(x+1, ay, 9, 2, '#c9bda2');
    p(x+w-10, ay, 9, 2, '#c9bda2');
    p(x+3, ay+5, 5, 6, '#4e7591');
    p(x+w-8, ay+5, 5, 6, '#4e7591');
    p(x+3, ay+14, 5, 6, '#4e7591');
    p(x+w-8, ay+14, 5, 6, '#4e7591');
    p(x+1, base-3, w-2, 3, '#c4bba5');
  }
  // 三级：加天线与门前小树
  if(lvl >= 3){
    p(x+5, base-8, 4, 8, '#6f5a3a');
    p(x+2, base-14, 10, 7, '#5f9e4a');
    p(x+4, base-18, 6, 5, '#6fae56');
    p(x+w-9, base-8, 4, 8, '#6f5a3a');
    p(x+w-12, base-14, 10, 7, '#5f9e4a');
    p(x+w-10, base-18, 6, 5, '#6fae56');
    p(x+w/2+14, bodyTop-38, 1, 10, '#8f8675');
    p(x+w/2+12, bodyTop-39, 5, 2, '#e06050');
  }
}
/* 财政大楼：柱廊 + 山花 + 金币徽章的新古典账房 */
function drawPoliceStation(b, x, y){
  const w = b.w*T, h = b.h*T;
  const base = y + h - 6;
  p(x+3, base+3, w-6, 4, '#b9b099');
  p(x+3, base+3, w-6, 1, '#d6cdb7');
  const top = base - 30;
  p(x+6, top, w-12, base-top, '#e8eff5');
  p(x+w-13, top+1, 7, base-top-1, '#c8d6e2');
  p(x+6, top, w-12, 1, '#f8fcff');
  // 蓝窗
  for(let r=0;r<2;r++){
    for(let i=0;i<5;i++){
      const wx = x+10+i*12, wy = top+6+r*12;
      p(wx, wy, 8, 7, '#3f6f96');
      p(wx, wy, 8, 1, '#8fc4e6');
      p(wx+3, wy, 1, 7, '#2c5372');
    }
  }
  // 蓝色檐带
  p(x+3, top-5, w-6, 6, '#2f5f8f');
  p(x+3, top-5, w-6, 1, '#5b8fbd');
  // 白色盾牌 + 金点
  const gx = x + Math.round(w/2);
  p(gx-6, top-14, 12, 12, '#f6f9fc');
  p(gx-5, top-13, 10, 10, '#e2ebf4');
  p(gx-4, top-12, 8, 3, '#2f5f8f');
  p(gx-2, top-8, 4, 3, '#d8b34a');
  // 门与门廊
  p(gx-8, base-11, 16, 11, '#4a7ba6');
  p(gx-8, base-11, 16, 1, '#7aa8cc');
  p(gx-3, base-11, 1, 11, '#325b7f');
  p(gx+3, base-11, 1, 11, '#325b7f');
  p(gx-10, base-13, 20, 3, '#2f5f8f');
  // 门口蓝白路障
  p(x+8, base-4, 9, 3, '#e9eef3');
  p(x+8, base-4, 3, 3, '#2f5f8f');
  p(x+14, base-4, 3, 3, '#2f5f8f');
}
function drawCityHallArt(b, x, y){
  const w = b.w*T, h = b.h*T;
  const base = y + h - 5;
  // 台阶
  p(x+3, base+2, w-6, 4, '#c3bba6');
  p(x+3, base+2, w-6, 1, '#ded6bf');
  p(x+8, base-1, w-16, 4, '#d3cab4');
  p(x+8, base-1, w-16, 1, '#ece5d0');
  // 主体
  const top = base - 40;
  p(x+7, top, w-14, base-top, '#f1ecdb');
  p(x+w-15, top+2, 8, base-top-2, '#ddd6c1');
  // 三层窗
  for(let r=0;r<3;r++){
    for(let i=0;i<6;i++){
      const wx = x+12+i*13, wy = top+8+r*11;
      p(wx, wy, 8, 7, '#4f728c');
      p(wx, wy, 8, 1, '#96c3da');
      p(wx+3, wy, 1, 7, '#3a5568');
    }
  }
  // 立柱
  for(let i=0;i<7;i++){
    const cx = x+10+i*13;
    p(cx, top-2, 3, base-top-2, '#fdfaf0');
    p(cx+2, top-2, 1, base-top-2, '#ded7c3');
  }
  // 檐与山花
  p(x+4, top-8, w-8, 8, '#e8e1cc');
  p(x+4, top-8, w-8, 1, '#fbf7ea');
  p(x+4, top-2, w-8, 1, '#c6bda6');
  // 中央塔与旗杆
  const gx = x + Math.round(w/2);
  p(gx-6, top-22, 12, 16, '#f4efdf');
  p(gx-6, top-22, 12, 2, '#ffffff');
  p(gx-3, top-19, 6, 5, '#c9a24a');
  p(gx-1, top-19, 2, 4, '#f0d98a');
  p(gx-3, top-14, 6, 2, '#b23a2e');
  p(gx-1, top-34, 1, 12, '#9aa2a2');
  p(gx, top-34, 7, 4, '#b23a2e');
  // 大门
  p(gx-6, base-12, 12, 12, '#7c6a4f');
  p(gx-6, base-12, 12, 1, '#a08a68');
  p(gx-1, base-12, 1, 12, '#5d4d38');
}
function drawPowerPlant(b, x, y){
  const w = b.w*T, h = b.h*T;
  const base = y + h - 6;
  p(x+3, base+3, w-6, 4, '#aca89c');
  p(x+3, base+3, w-6, 1, '#c9c5b8');
  const top = base - 22;
  // 厂房
  p(x+6, top, w-26, base-top, '#b8bcc0');
  p(x+6, top, w-26, 1, '#d6dade');
  p(x+w-27, top+2, 5, base-top-2, '#9aa0a5');
  // 卷帘门与窗
  p(x+10, base-11, 13, 11, '#7d858c');
  for(let i=0;i<4;i++) p(x+10, base-10+i*3, 13, 1, '#9aa2a8');
  p(x+28, top+5, 9, 7, '#5f7c8f');
  p(x+28, top+5, 9, 1, '#a2c4d6');
  p(x+38, top+5, 9, 7, '#5f7c8f');
  p(x+38, top+5, 9, 1, '#a2c4d6');
  // 烟囱
  p(x+10, top-13, 7, 13, '#c9ced2');
  p(x+10, top-13, 7, 2, '#e6eaee');
  p(x+10, top-13, 7, 1, '#8f959a');
  p(x+20, top-9, 6, 9, '#c9ced2');
  p(x+20, top-9, 6, 1, '#8f959a');
  // 输电塔
  const tx = x + w - 12;
  p(tx, base-30, 2, 26, '#8b9293');
  p(tx-5, base-27, 12, 2, '#8b9293');
  p(tx-4, base-21, 10, 2, '#8b9293');
  p(tx+1, base-4, 1, 6, '#6f7677');
  p(tx-7, base-26, 2, 4, '#a5acad');
  p(tx+7, base-26, 2, 4, '#a5acad');
  p(tx-6, base-20, 2, 4, '#a5acad');
  p(tx+6, base-20, 2, 4, '#a5acad');
  // 闪电标
  p(x+9, top-24, 13, 10, '#2f4f6f');
  p(x+14, top-23, 3, 4, '#ffd451');
  p(x+13, top-20, 5, 4, '#ffd451');
  p(x+15, top-20, 3, 2, '#ffeaa0');
}
function drawGasPlant(b, x, y){
  const w = b.w*T, h = b.h*T;
  const base = y + h - 6;
  // 地面
  p(x+2, base+2, w-4, 5, '#a9a396');
  p(x+2, base+2, w-4, 1, '#cbc5b6');
  const ow = Math.max(22, Math.round(w * 0.48));
  const top = base - Math.round(h * 0.56);
  // 办公楼
  p(x+3, top-3, ow-2, 3, '#8a8072');
  p(x+3, top-3, ow-2, 1, '#a89c8a');
  p(x+4, top, ow-5, base-top, '#ded7c6');
  p(x+4, top, ow-5, 1, '#f4eeda');
  p(x+ow-3, top+2, 2, base-top-2, '#c0b8a4');
  // 门
  p(x+7, base-13, 11, 13, '#7a684f');
  p(x+7, base-13, 11, 1, '#9c876a');
  p(x+13, base-7, 2, 2, '#e8c96a');
  // 窗
  p(x+22, top+4, 9, 6, '#6f9aab');
  p(x+22, top+4, 9, 1, '#c2e4ef');
  p(x+22, top+13, 9, 6, '#6f9aab');
  p(x+22, top+13, 9, 1, '#c2e4ef');
  // 招牌：蓝底火苗
  p(x+5, top-15, 16, 12, '#1f5f8f');
  p(x+5, top-15, 16, 1, '#3f8fbf');
  p(x+11, top-12, 3, 2, '#ffd451');
  p(x+9, top-10, 7, 2, '#ff9a3c');
  p(x+11, top-8, 3, 3, '#ff9a3c');
  p(x+11, top-8, 3, 1, '#ffeaa0');
  // 储气罐
  const midY = top + Math.round((base-top) * 0.55);
  const cyl = (left, tw, th) => {
    const topY = base - th;
    p(left+1, base, tw, 2, 'rgba(60,48,32,.20)');
    p(left+tw-2, topY+3, 2, th-3, '#b0bcbe');
    p(left, topY+3, tw, th-3, '#dfe9eb');
    p(left, topY+3, 2, th-3, '#f8fdfe');
    p(left+1, topY+1, tw-2, 3, '#eef6f7');
    p(left+2, topY, Math.max(2, tw-4), 2, '#f8fdfe');
    p(left+1, topY-1, Math.max(1, tw-2), 1, '#c4cfd1');
    p(left, topY+Math.round(th*0.42), tw, 1, '#a7b2b4');
    p(left, topY+Math.round(th*0.66), tw, 2, '#e0902f');
    p(left+Math.round(tw/2)-1, topY-4, 2, 4, '#8b9698');
    p(left+Math.round(tw/2)-2, topY-5, 4, 1, '#a7b2b4');
  };
  const tw = Math.max(9, Math.round(w * 0.15));
  const t1 = x + ow + 2;
  const t2 = x + w - tw - 3;
  cyl(t1, tw, Math.round(h * 0.40));
  cyl(t2, tw, Math.round(h * 0.46));
  // 橙色管道：办公楼 → 两只罐
  p(x+ow-2, midY, t1 - (x+ow) + 3, 2, '#c98a3a');
  p(x+ow-2, midY, t1 - (x+ow) + 3, 1, '#e2a95a');
  p(t1 - 1, midY - 2, 2, 6, '#b8792c');
  p(t1 + tw, midY - 1, Math.max(2, t2 - (t1 + tw) + 1), 2, '#c98a3a');
}
function drawTemple(b, x, y){
  const w = b.w*T, h = b.h*T, base = y + h - 8;
  // 月台与台阶
  p(x+3, base, w-6, 7, '#cfc7b2');
  p(x+3, base, w-6, 1, '#eae4d3');
  p(x+6, base-2, w-12, 2, '#bfb6a0');
  p(x+w/2-16, base+2, 32, 5, '#dcd5c1');
  p(x+w/2-16, base+2, 32, 1, '#f4eee0');
  // 殿身
  const bw = Math.round(w*0.70);
  const bx = x + Math.round((w-bw)/2);
  const by = base - 48;
  p(bx, by, bw, 48, '#b3452f');
  p(bx, by, bw, 1, '#c95f45');
  p(bx, by, 3, 48, '#8c3223');
  p(bx+bw-4, by, 4, 48, '#8c3223');
  // 立柱
  [0.12, 0.32, 0.68, 0.88].forEach(f => {
    const cx = bx + Math.round(bw * f);
    p(cx, by+7, 4, 41, '#8c3223');
    p(cx, by+7, 1, 41, '#a8492f');
  });
  // 大门
  const dw = 26, dx = x + Math.round((w-dw)/2);
  p(dx, base-31, dw, 31, '#5a2a1e');
  p(dx+2, base-29, dw-4, 29, '#7d3d29');
  p(dx+2, base-29, dw-4, 1, '#a5583d');
  p(dx+Math.round(dw/2)-1, base-31, 2, 31, '#472015');
  p(dx+Math.round(dw/2)+3, base-16, 2, 3, '#e0b954');
  p(dx+Math.round(dw/2)-5, base-16, 2, 3, '#e0b954');
  // 侧窗
  const winY = by + 17;
  [bx+Math.round(bw*0.15), bx+Math.round(bw*0.70)].forEach(wx => {
    p(wx, winY, 15, 14, '#f2dda8');
    p(wx, winY, 15, 1, '#fff4d0');
    p(wx+7, winY, 1, 14, '#c9a76a');
    p(wx, winY+6, 15, 1, '#c9a76a');
    p(wx-1, winY-1, 17, 1, '#8c3223');
  });
  // 匾额
  p(x+w/2-17, by+3, 34, 10, '#6d411a');
  p(x+w/2-16, by+4, 32, 8, '#e0b954');
  p(x+w/2-16, by+4, 32, 1, '#f7e3a6');
  p(x+w/2-9, by+7, 18, 2, '#7a4a1e');
  // 檐下红灯笼
  const lantern = (lx) => {
    p(lx, by-3, 1, 4, '#7a4a1e');
    p(lx-3, by+1, 7, 5, '#d0402f');
    p(lx-3, by+1, 7, 1, '#ef6a52');
    p(lx-3, by+5, 7, 1, '#a52c1f');
    p(lx-1, by+6, 3, 1, '#e0b954');
  };
  lantern(bx+12); lantern(bx+bw-15);
  // 下层屋檐（阶梯瓦面，檐口外挑）
  p(x+8, by-13, w-16, 3, '#41606d');
  p(x+8, by-13, w-16, 1, '#7d9ba6');
  p(x+5, by-10, w-10, 3, '#3f5a66');
  p(x+2, by-7, w-4, 3, '#3a545f');
  p(x-3, by-4, w+6, 2, '#2c424a');
  p(x-3, by-4, w+6, 1, '#5b7c88');
  // 上层屋檐
  p(x+26, by-26, w-52, 3, '#4d6a76');
  p(x+26, by-26, w-52, 1, '#8aacb7');
  p(x+18, by-23, w-36, 3, '#48636e');
  p(x+12, by-20, w-24, 7, '#41606d');
  p(x+12, by-14, w-24, 1, '#5b7c88');
  // 屋脊与宝顶
  p(x+30, by-31, w-60, 5, '#33505b');
  p(x+30, by-31, w-60, 1, '#5f808c');
  p(x+w/2-3, by-38, 6, 8, '#d8b04a');
  p(x+w/2-1, by-43, 2, 6, '#f0cd72');
  p(x+w/2-5, by-32, 10, 2, '#b8963c');
  // 石狮
  const lion = (lx) => {
    p(lx, base-5, 7, 5, '#c4bdb0');
    p(lx, base-5, 7, 1, '#e0dacd');
    p(lx+1, base-8, 5, 3, '#c4bdb0');
    p(lx+1, base-8, 5, 1, '#e0dacd');
    p(lx+5, base-7, 1, 1, '#6b6257');
  };
  lion(x+6); lion(x+w-13);
  // 香炉两座 + 香烟
  const censer = (cxp) => {
    p(cxp, base-11, 11, 2, '#a8834a');
    p(cxp+1, base-9, 9, 6, '#8a6a3a');
    p(cxp+1, base-9, 9, 1, '#b08e52');
    p(cxp+5, base-10, 1, 2, '#6b4a2a');
  };
  censer(x+18); censer(x+w-29);
  p(x+23, base-16, 1, 5, 'rgba(232,232,232,.55)');
  p(x+25, base-22, 2, 6, 'rgba(232,232,232,.32)');
  p(x+21, base-25, 2, 3, 'rgba(232,232,232,.2)');
}
function drawTravelAgency(b, x, y){
  const w = b.w*T, h = b.h*T, base = y + h - 6;
  // 人行道
  p(x+2, base+3, w-4, 4, '#b7b0a0');
  p(x+2, base+3, w-4, 1, '#d8d2c2');
  const top = base - 34;
  // 楼体
  p(x+4, top, w-8, 34, '#e8eff3');
  p(x+4, top, w-8, 2, '#f9fdff');
  p(x+w-9, top, 5, 34, '#c8d5dc');
  // 顶部旗杆与小旗
  p(x+w-18, top-9, 1, 9, '#9aa6ad');
  p(x+w-17, top-9, 8, 5, '#3f92c8');
  p(x+w-17, top-9, 8, 1, '#6fbde8');
  // 招牌
  p(x+4, top-11, w-8, 10, '#1f6fa8');
  p(x+4, top-11, w-8, 1, '#5bb1e0');
  // 地球图标
  p(x+7, top-9, 7, 6, '#bfe9ff');
  p(x+8, top-8, 5, 4, '#2f8ec0');
  p(x+9, top-7, 3, 2, '#bfe9ff');
  // 飞机图标
  p(x+w-22, top-8, 13, 2, '#eaf6ff');
  p(x+w-19, top-6, 4, 1, '#eaf6ff');
  p(x+w-22, top-9, 4, 1, '#eaf6ff');
  // 条纹雨棚
  for(let i=0;i<8;i++) p(x+5+i*7, top+1, 6, 4, i%2 ? '#f4f7fa' : '#3f92c8');
  p(x+4, top, w-8, 1, '#2f6f94');
  p(x+4, top+5, w-8, 2, '#2f6f94');
  // 两张风景海报
  const pw = Math.floor((w - 20) / 2);
  const poster = (px0, sky, sea, hill) => {
    p(px0, top+8, pw, 15, '#12202b');
    p(px0+1, top+9, pw-2, 13, sky);
    p(px0+1, top+9, pw-2, 4, '#e8f7ff');
    p(px0+3, top+13, 5, 3, hill);
    p(px0+6, top+12, 3, 2, hill);
    p(px0+1, top+17, pw-2, 5, sea);
    p(px0+2, top+18, 4, 1, '#f4fbff');
    p(px0+8, top+20, 3, 1, '#f4fbff');
  };
  poster(x+6, '#9adbf6', '#3f92c8', '#8fa6b0');
  poster(x+12+pw, '#ffd9a3', '#e0a856', '#c0854a');
  // 玻璃门
  p(x+w/2-7, base-13, 14, 13, '#22333f');
  p(x+w/2-5, base-11, 10, 11, '#8ec7e2');
  p(x+w/2-5, base-11, 10, 1, '#c9ebf8');
  p(x+w/2-5, base-5, 10, 1, '#b6dcee');
  p(x+w/2+2, base-6, 2, 3, '#ffd451');
  // 门口的行李箱与导游小旗
  p(x+4, base-5, 6, 5, '#c0392b'); p(x+4, base-5, 6, 1, '#e0614f'); p(x+5, base-7, 2, 2, '#8a2a20');
  p(x+w-10, base-5, 6, 5, '#2f6f94'); p(x+w-10, base-5, 6, 1, '#4f95bb');
  p(x+w-13, base-8, 1, 8, '#9aa6ad');
  p(x+w-12, base-8, 5, 3, '#e0614f');
}
function drawArcade(b, x, y){
  const w = b.w*T, h = b.h*T, base = y + h - 6;
  // 地面与台阶
  p(x+2, base+3, w-4, 4, '#9a8a6a');
  p(x+2, base+3, w-4, 1, '#c2b18c');
  p(x+w/2-13, base+1, 26, 2, '#7c6b52');
  // 楼体
  p(x+4, base-34, w-8, 34, '#4b4368');
  p(x+4, base-34, w-8, 2, '#6d639a');
  p(x+w-9, base-34, 5, 34, '#3a3354');
  // 顶部霓虹招牌
  p(x+3, base-44, w-6, 10, '#17132a');
  p(x+3, base-44, w-6, 1, '#2c2550');
  p(x+7, base-42, w-14, 2, '#ff5fa2');
  p(x+7, base-39, w-14, 2, '#49d6ff');
  p(x+9, base-42, 3, 2, '#ffe97a');
  p(x+w-13, base-42, 3, 2, '#ffe97a');
  // 条纹雨棚
  for(let i=0;i<8;i++) p(x+5+i*8, base-31, 7, 4, i%2 ? '#f2f4f8' : '#e0556f');
  p(x+4, base-32, w-8, 1, '#8a7fb5');
  // 橱窗：彩色街机屏
  const neon = ['#ff5fa2','#49d6ff','#ffd451','#7dff9a','#ff8a5c'];
  for(let i=0;i<6;i++){
    const gx = x + 8 + i*9;
    p(gx, base-26, 7, 10, '#141126');
    p(gx+1, base-25, 5, 8, neon[i%5]);
    p(gx+1, base-25, 5, 2, '#ffffff');
    p(gx+2, base-22, 3, 3, '#1d1a2e');
  }
  // 玻璃门
  p(x+w/2-8, base-19, 16, 19, '#221d34');
  p(x+w/2-6, base-17, 12, 17, '#7d6fb0');
  p(x+w/2-6, base-17, 12, 1, '#b4a9dd');
  p(x+w/2+3, base-9, 2, 2, '#ffd451');
  // 门口霓虹灯与地垫
  p(x+1, base-22, 2, 8, '#ffe97a');
  p(x+w-3, base-22, 2, 8, '#ffe97a');
  p(x+w/2-11, base+1, 22, 2, '#6d5fa0');
}
function drawBillboard(b, x, y){
  const w = b.w*T, h = b.h*T, base = y + h - 6;
  p(x+2, base+3, w-4, 4, '#9a8f74');
  p(x+2, base+3, w-4, 1, '#c0b494');
  // 双柱与斜撑
  p(x+13, base-11, 4, 11, '#8b9293');
  p(x+13, base-11, 1, 11, '#b6bdbe');
  p(x+w-17, base-11, 4, 11, '#8b9293');
  p(x+w-17, base-11, 1, 11, '#b6bdbe');
  p(x+8, base-4, 12, 3, '#6f7677');
  p(x+w-20, base-4, 12, 3, '#6f7677');
  p(x+15, base-8, w-30, 1, '#9aa0a5');
  // 屏幕外框
  const sx = x+2, sy = base-28, sw = w-4, sh = 18;
  p(sx, sy, sw, sh, '#161d24');
  p(sx, sy, sw, 1, '#46535e');
  p(sx+1, sy+1, sw-2, 1, '#0d1216');
  // 广告画面
  p(sx+2, sy+2, sw-4, sh-4, '#3f7bad');
  p(sx+2, sy+2, sw-4, 7, '#86c9ea');
  p(sx+2, sy+2, sw-4, 1, '#c9ebfa');
  p(sx+4, sy+11, sw-24, 3, '#ffd451');
  p(sx+4, sy+15, sw-38, 2, '#f8fbfe');
  p(sx+sw-20, sy+11, 8, 6, '#f4ecd6');
  p(sx+sw-17, sy+13, 3, 3, '#c0392b');
  // 角标与顶灯
  p(sx+2, sy+2, 4, 2, '#e0554a');
  p(x+w/2-4, sy-3, 8, 3, '#9aa0a5');
  p(x+w/2-4, sy-3, 8, 1, '#c9ced2');
}
function drawTVStation(b, x, y){
  const w = b.w*T, h = b.h*T, base = y + h - 6;
  // 台基与广场
  p(x+3, base+3, w-6, 4, '#b9b099');
  p(x+3, base+3, w-6, 1, '#d6cdb7');
  p(x+w/2-14, base+1, 28, 2, '#a49b84');
  // 主楼
  p(x+10, base-58, w-20, 58, '#dfe4ea');
  p(x+10, base-58, w-20, 2, '#f8fbfd');
  p(x+w-14, base-58, 4, 58, '#c3cad2');
  p(x+10, base-58, 1, 58, '#f1f5f8');
  // 玻璃幕墙 4x5
  for(let r=0;r<4;r++){
    for(let c=0;c<5;c++){
      const gx = x+14+c*15, gy = base-54+r*11;
      p(gx, gy, 12, 9, ((r+c)%3===0) ? '#8fc3d6' : '#aed7e4');
      p(gx, gy, 12, 1, '#e6f5fb');
      p(gx, gy+8, 12, 1, '#7fa9ba');
    }
  }
  // 大门与雨棚
  p(x+w/2-11, base-16, 22, 16, '#5d6b7a');
  p(x+w/2-9, base-14, 18, 14, '#9db6c6');
  p(x+w/2-9, base-14, 1, 14, '#cfe2ec');
  p(x+w/2-14, base-19, 28, 4, '#c0392b');
  p(x+w/2-14, base-19, 28, 1, '#dd5a49');
  // 屋顶演播厅
  p(x+12, base-72, w-24, 14, '#eef3f7');
  p(x+12, base-72, w-24, 1, '#ffffff');
  p(x+15, base-69, 9, 8, '#9fd0e2');
  p(x+28, base-69, 9, 8, '#9fd0e2');
  p(x+41, base-69, 9, 8, '#9fd0e2');
  p(x+54, base-69, 9, 8, '#9fd0e2');
  p(x+12, base-58, w-24, 1, '#b9c2c9');
  // 红色 TV 牌（居中）
  const sx = x + w/2 - 13, sy = base-88;
  p(sx, sy, 26, 12, '#b93327');
  p(sx, sy, 26, 1, '#e2604f');
  p(sx+1, sy+11, 24, 1, '#8f2419');
  // T
  p(sx+4, sy+3, 8, 2, '#fff8f0');
  p(sx+7, sy+3, 2, 6, '#fff8f0');
  // V（斜笔画）
  p(sx+14, sy+3, 2, 3, '#fff8f0');
  p(sx+15, sy+6, 2, 2, '#fff8f0');
  p(sx+16, sy+8, 2, 2, '#fff8f0');
  p(sx+18, sy+8, 2, 2, '#fff8f0');
  p(sx+19, sy+6, 2, 2, '#fff8f0');
  p(sx+20, sy+3, 2, 3, '#fff8f0');
  // 卫星锅
  const dx = x + w - 24, dy = base - 74;
  p(dx+2, dy+4, 3, 12, '#8b9293');
  p(dx-7, dy-4, 17, 8, '#d6dade');
  p(dx-4, dy-2, 11, 4, '#aab2b8');
  p(dx+7, dy-7, 2, 5, '#8b9293');
  p(dx+8, dy-7, 2, 2, '#e6eaee');
  // 发射天线
  p(x+22, base-84, 2, 14, '#8b9293');
  p(x+16, base-81, 14, 2, '#8b9293');
  p(x+18, base-76, 10, 2, '#a5acad');
  p(x+22, base-86, 2, 2, '#ff6b5a');
}
function drawTechTower(b, x, y){
  const w = b.w*T, h = b.h*T, base = y + h - 6, cx = x + w/2;
  // 广场台阶
  p(x+2, base+2, w-4, 4, '#b9b099');
  p(x+2, base+2, w-4, 1, '#d6cdb7');
  p(cx-16, base+1, 32, 2, '#a49b84');
  // 裙楼
  p(x+6, base-24, w-12, 24, '#e6ebef');
  p(x+6, base-24, w-12, 2, '#f8fbfd');
  p(x+6, base-2, w-12, 2, '#c2c9d0');
  for(let i=0;i<8;i++){
    const gx = x+9+i*11;
    p(gx, base-20, 8, 13, (i===3||i===4) ? '#9fd0e2' : '#8fc3d6');
    p(gx, base-20, 8, 1, '#dff2fa');
  }
  // 门厅雨棚
  p(cx-13, base-25, 26, 3, '#2f5a8a');
  p(cx-13, base-25, 26, 1, '#4f86bd');
  // 主塔
  p(x+22, base-84, w-44, 60, '#c9d5df');
  p(x+22, base-84, 1, 60, '#eef4f8');
  p(x+w-23, base-84, 1, 60, '#9fadb9');
  // 幕墙玻璃
  for(let r=0;r<5;r++) for(let c=0;c<5;c++){
    const gx = x+26+c*12, gy = base-79+r*10;
    p(gx, gy, 9, 7, ((r*5+c)%4===0) ? '#7fb6cc' : '#a9d7e6');
    p(gx, gy, 9, 1, '#e3f4fa');
    p(gx, gy+7, 9, 1, '#8fb6c6');
  }
  for(let r=0;r<6;r++) p(x+23, base-80+r*10, w-46, 1, '#b8c4ce');
  // 竖向灯带
  p(x+24, base-82, 1, 54, '#e0a53e');
  p(x+w-25, base-82, 1, 54, '#e0a53e');
  // 屋顶机组
  p(x+28, base-92, 16, 8, '#dbe3ea'); p(x+28, base-92, 16, 1, '#ffffff');
  p(x+50, base-90, 12, 6, '#cfd8e0'); p(x+50, base-90, 12, 1, '#f2f7fb');
  p(x+66, base-89, 9, 5, '#c7d1da');
  // 天线 + 航空灯
  p(cx-1, base-101, 2, 10, '#9aa4ad');
  p(cx-3, base-103, 6, 3, '#c0503f');
  // 招牌
  p(x+11, base-14, 18, 9, '#22456f');
  p(x+13, base-13, 5, 5, '#f2f7fb');
  p(x+20, base-13, 4, 1, '#f2f7fb');
  p(x+20, base-11, 4, 1, '#f2f7fb');
  // 门口绿植
  p(x+4, base-8, 4, 8, '#8a6a45'); p(x+3, base-13, 6, 6, '#5f9e4a');
  p(x+w-8, base-8, 4, 8, '#8a6a45'); p(x+w-9, base-13, 6, 6, '#5f9e4a');
}
function drawTaxOffice(b, x, y){
  const w = b.w*T, h = b.h*T;
  const base = y + h - 6;
  // 台阶
  p(x+3, base+3, w-6, 4, '#b9b099');
  p(x+3, base+3, w-6, 1, '#d6cdb7');
  // 主体墙
  const top = base - 32;
  p(x+6, top, w-12, base-top, '#eef0e3');
  p(x+w-13, top+1, 7, base-top-1, '#d2d6c2');
  p(x+6, top, w-12, 1, '#f7f9ee');
  // 两层窗带
  for(let r=0;r<2;r++){
    for(let i=0;i<5;i++){
      const wx = x+10+i*12, wy = top+6+r*12;
      p(wx, wy, 8, 7, '#587a90');
      p(wx, wy, 8, 1, '#9cc3d6');
      p(wx+3, wy, 1, 7, '#3d5a6c');
      p(wx, wy+6, 8, 1, '#7f9aa8');
    }
  }
  // 檐口
  p(x+2, top-4, w-4, 5, '#c8ccb4');
  p(x+2, top-4, w-4, 1, '#e9ecda');
  // 红招牌 + 金色徽记
  p(x+9, top-13, w-18, 9, '#b23a2e');
  p(x+9, top-13, w-18, 1, '#d75a48');
  p(x+9, top-5, w-18, 1, '#8c2a20');
  const gx = x + Math.round(w/2);
  p(gx-9, top-11, 5, 5, '#e8c86a');
  p(gx+4, top-11, 5, 5, '#e8c86a');
  p(gx-1, top-12, 2, 6, '#f3dd9a');
  // 门廊
  p(gx-9, base-10, 18, 10, '#8ea2a9');
  p(gx-9, base-10, 18, 1, '#b8c9cd');
  p(gx-1, base-10, 2, 10, '#5f7378');
  p(gx-11, base-12, 22, 3, '#b23a2e');
  // 门口两盆绿植
  p(x+8, base-6, 5, 5, '#4f7f45');
  p(x+9, base-1, 3, 3, '#a9754a');
  p(x+w-13, base-6, 5, 5, '#4f7f45');
  p(x+w-12, base-1, 3, 3, '#a9754a');
}
function drawFinanceBuilding(b, x, y){
  const w = b.w*T, h = b.h*T;
  const base = y + h - 8;
  // 三层台阶
  p(x+4, base+5, w-8, 4, '#b8ad94');
  p(x+4, base+5, w-8, 1, '#d3c9b0');
  p(x+8, base+1, w-16, 5, '#c6bba2');
  p(x+8, base+1, w-16, 1, '#ded4bd');
  // 主体墙
  const bodyTop = base - 34;
  p(x+10, bodyTop, w-20, base-bodyTop, '#f4eeda');
  p(x+w-16, bodyTop+2, 6, base-bodyTop-2, '#ded5bd');
  // 柱间窗
  for(let i=0;i<5;i++){
    if(i === 2) continue;
    const wx = x+16 + i*16;
    p(wx, bodyTop+6, 8, 10, '#4e6f86');
    p(wx, bodyTop+6, 8, 1, '#8fbdd4');
    p(wx+3, bodyTop+6, 1, 10, '#3a566a');
  }
  // 六根立柱
  for(let i=0;i<6;i++){
    const cx = x+12 + i*16;
    p(cx, bodyTop+2, 6, base-bodyTop-2, '#fbf6e6');
    p(cx, bodyTop+2, 1, base-bodyTop-2, '#fffdf4');
    p(cx+5, bodyTop+2, 1, base-bodyTop-2, '#d8cfb6');
    p(cx-1, bodyTop+2, 8, 2, '#e6dcc4');
    p(cx-1, base-3, 8, 3, '#e6dcc4');
  }
  // 檐部
  p(x+6, bodyTop-7, w-12, 7, '#e9e0c9');
  p(x+6, bodyTop-7, w-12, 1, '#fbf6e6');
  p(x+6, bodyTop-2, w-12, 1, '#c9bfa4');
  // 山花
  for(let i=0;i<6;i++){
    const inset = 6 + i*6;
    p(x+inset, bodyTop-9-i*2, w-inset*2, 2, i%2 ? '#efe7d0' : '#f7f1de');
  }
  // 金币徽章
  const ex = x+w/2-7, ey = bodyTop-21;
  p(ex, ey, 14, 12, '#c9a24a');
  p(ex+1, ey+1, 12, 10, '#e8c86a');
  p(ex+4, ey+3, 6, 6, '#b8873a');
  p(ex+5, ey+4, 4, 4, '#f3dd9a');
  // 屋顶栏杆与旗杆
  p(x+10, bodyTop-24, w-20, 3, '#dcd2b8');
  for(let i=0;i<6;i++) p(x+12+i*15, bodyTop-27, 2, 4, '#c9bfa4');
  p(x+w-14, bodyTop-42, 2, 15, '#8f8675');
  p(x+w-13, bodyTop-42, 9, 5, '#c0503f');
  p(x+w-13, bodyTop-42, 9, 1, '#e0685a');
  // 大门
  const dx = x+w/2-11, dy = base-18;
  p(dx-3, dy-4, 28, 4, '#dccfb2');
  p(dx, dy, 22, 18, '#3f5a70');
  p(dx+1, dy+1, 9, 17, '#4e6f86');
  p(dx+12, dy+1, 9, 17, '#4e6f86');
  p(dx+1, dy+1, 9, 1, '#8fbdd4');
  p(dx+12, dy+1, 9, 1, '#8fbdd4');
  p(dx+10, dy+7, 2, 2, '#e8c86a');
  // 铜匾
  p(dx-2, dy-10, 26, 5, '#c9a24a');
  p(dx-1, dy-9, 24, 3, '#a87f2f');
}
function drawInnArt(b){
  const x = b.x*T, y = b.y*T, w = b.w*T, h = b.h*T;
  // 墙体
  p(x+3, y+13, w-6, h-15, '#f7f0de');
  p(x+3, y+13, w-6, 2, '#e4d7bc');
  p(x+3, y+h-3, w-6, 2, '#cfc0a2');
  // 灰瓦屋顶 + 屋脊
  p(x+1, y+7, w-2, 6, '#5d6b70');
  p(x+2, y+6, w-4, 2, '#7d8b90');
  p(x+5, y+5, 4, 3, '#5d6b70'); p(x+w-9, y+5, 4, 3, '#5d6b70');
  // 二楼窗（左右各两扇）
  for(let i=0;i<4;i++){
    const wx = x + 10 + i*13;
    p(wx, y+17, 7, 6, '#7a5230');
    p(wx+1, y+18, 5, 4, i%2 ? '#ffe6a8' : '#cfe0ee');
    p(wx+3, y+17, 1, 6, '#7a5230');
  }
  // 大门 + 台阶
  p(x+w/2-7, y+h-15, 14, 13, '#8a5a34');
  p(x+w/2-6, y+h-14, 12, 11, '#b98a58');
  p(x+w/2+2, y+h-9, 2, 2, '#e0b060');
  p(x+w/2-10, y+h-2, 20, 2, '#cbb68c');
  // 招牌 + 红灯笼
  p(x+3, y+1, 16, 5, '#8a3f2f');
  p(x+4, y+2, 14, 1, '#e0b060');
  p(x+5, y+3, 2, 1, '#ffd76a'); p(x+9, y+3, 2, 1, '#ffd76a'); p(x+13, y+3, 2, 1, '#ffd76a');
  p(x+w-10, y+9, 5, 6, '#c0503f');
  p(x+w-9, y+15, 1, 3, '#e0b060');
  p(x+w-10, y+18, 5, 1, '#e0b060');
}
function drawBuilding(b){  const def = BUILD[b.type];
  const x = b.x*T, y = b.y*T, w = b.w*T, h = b.h*T;
  if(!isEdgeBuilding(b)) shadow(x,y,w,h);
  switch(b.type){
    case 'inn': {
      drawInnArt(b);
      break;
    }
    case 'house': {
      drawHouseBuilding(b, x, y);
      break;
    }
    case 'apartment':
    case 'splitLevel':
    case 'stacked': {
      drawResTower(b, x, y);
      break;
    }
    default: {
      if(smallShopDef(b.type)) drawSmallShop(b, x, y);
      break;
    }
    case 'gate': {
      drawGate(b, x, y);
      break;
    }
    case 'gateSide': {
      drawSideGate(b, x, y);
      break;
    }
    case 'financeTower': {
      drawFinanceBuilding(b, x, y);
      break;
    }
    case 'taxOffice': {
      drawTaxOffice(b, x, y);
      break;
    }
    case 'agriBureau': {
      drawAgriBureauArt(b, x, y);
      break;
    }
    case 'police': {
      drawPoliceStation(b, x, y);
      break;
    }
    case 'cityHall': {
      drawCityHallArt(b, x, y);
      break;
    }
    case 'powerCo': {
      drawPowerPlant(b, x, y);
      break;
    }
    case 'gasCo': {
      drawGasPlant(b, x, y);
      break;
    }
    case 'temple': {
      drawTemple(b, x, y);
      break;
    }
    case 'travelAgency': {
      drawTravelAgency(b, x, y);
      break;
    }
    case 'arcade': {
      drawArcade(b, x, y);
      break;
    }
    case 'billboard': {
      drawBillboard(b, x, y);
      break;
    }
    case 'techTower': {
      drawTechTower(b, x, y);
      break;
    }
    case 'tvStation': {
      drawTVStation(b, x, y);
      break;
    }
    case 'farm': {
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
      break;
    }
    case 'lumber': {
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
      break;
    }
    case 'quarry': {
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
      break;
    }
    case 'coalMine': {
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
      break;
    }
    case 'bakery': {
      p(x+4,y+12,28,21,'#f4e3c2');
      p(x+4,y+31,28,3,'#dcc7a0');
      p(x+2,y+9,32,5,'#8a4b2f');
      for(let i=0;i<5;i++) p(x+3+i*7,y+14,6,5,i%2?'#f5efe0':'#c0503f');
      p(x+14,y+24,8,9,'#8a5a3a');
      p(x+9,y+21,5,4,'#e0b070');
      p(x+24,y+20,5,4,'#e0b070');
      break;
    }
    case 'market': {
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
      break;
    }
    case 'restaurant': {
      p(x+5,y+13,w-10,20,'#f0dfbf');
      p(x+2,y+10,w-4,5,'#8f3f2f');
      p(x+8,y+18,10,7,'#ffcf6a');
      p(x+8,y+18,10,1,'#fff0b8');
      p(x+w-20,y+18,10,7,'#ffcf6a');
      p(x+w/2-5,y+25,10,9,'#6d472a');
      p(x+4,y+31,10,3,'#8a5a3a');
      p(x+w-14,y+31,10,3,'#8a5a3a');
      break;
    }
    case 'warehouse': {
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
      break;
    }
    case 'park': {
      if(w < 60){
        p(x+3,y+24,30,10,'#6fae55');
        p(x+16,y+18,4,10,'#7a5230');
        p(x+8,y+10,16,9,'#5f9e4a');
        p(x+11,y+6,11,6,'#4f8f3f');
        p(x+6,y+28,12,3,'#a9764a');
        p(x+6,y+31,3,4,'#7a5230'); p(x+15,y+31,3,4,'#7a5230');
        p(x+24,y+26,2,6,'#4f8f3f');
        p(x+22,y+24,5,3,'#f3b3c8');
        break;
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
      /* ---- 小公园按等级越长越漂亮：2 级石板环径+路灯，3 级喷泉+花阶，
         4 级凉亭，5 级金雕像+灯串 ---- */
      const plv = prodLevel(b);
      if(plv >= 2){
        p(x+5, cy-15, w-10, 2, '#cfc7b6');
        p(x+5, cy+13, w-10, 2, '#cfc7b6');
        p(cx-15, y+5, 2, h-10, '#cfc7b6');
        p(cx+13, y+5, 2, h-10, '#cfc7b6');
        for(const lp of [[x+7, y+7], [x+w-10, y+h-11]]){
          p(lp[0], lp[1], 1, 7, '#6b6b6b');
          p(lp[0]-1, lp[1]-3, 3, 3, '#ffe9a8');
          p(lp[0], lp[1]-2, 1, 1, '#fff6d0');
        }
      }
      if(plv >= 3){
        /* 水池上的喷泉水柱与水珠 */
        p(cx-1, cy-9, 2, 8, '#bfe8ff');
        p(cx-4, cy-11, 8, 2, '#eaf9ff');
        p(cx-1, cy-13, 2, 2, '#ffffff');
        p(cx-6, cy-7, 2, 2, '#dff4ff'); p(cx+4, cy-7, 2, 2, '#dff4ff');
        /* 花坛加一层花阶 */
        p(x+45, y+22, 16, 4, '#6fae55');
        p(x+46, y+23, 2, 2, '#ffe08a'); p(x+50, y+23, 2, 2, '#f3b3c8');
        p(x+54, y+23, 2, 2, '#e885a0'); p(x+57, y+23, 2, 2, '#fff2b0');
      }
      if(plv >= 4){
        /* 凉亭：右下角，红顶木柱 */
        p(x+46, y+52, 22, 3, '#8a3f2f');
        p(x+48, y+55, 18, 2, '#a9533f');
        p(x+48, y+57, 2, 10, '#7a5230'); p(x+64, y+57, 2, 10, '#7a5230');
        p(x+48, y+65, 18, 2, '#c99462');
        p(x+51, y+60, 12, 4, 'rgba(255,246,210,.35)');
      }
      if(plv >= 5){
        /* 中央金雕像 + 四周灯串 + 光点 */
        p(cx-4, cy-18, 8, 3, '#c8c2b0');
        p(cx-2, cy-23, 5, 5, '#ffd35c');
        p(cx-1, cy-26, 3, 3, '#ffe9a8');
        for(let i=0;i<5;i++) p(x+11+i*11, y+2, 2, 2, '#fff2b0');
        p(x+5, y+h-7, 2, 2, 'rgba(255,246,196,.9)');
        p(x+w-7, y+7, 2, 2, 'rgba(255,246,196,.9)');
        p(x+5, y+7, 2, 2, 'rgba(255,246,196,.75)');
      }
      ctx.restore();
      break;
    }
    case 'chessRoom': {
      // 棋牌室：青瓦小屋，门楣挂一块棋盘招牌
      p(x+4,y+13,w-8,20,'#e8d5b0');
      p(x+4,y+31,w-8,3,'#cbb68c');
      p(x+2,y+8,w-4,6,'#3f7a54');
      p(x+3,y+9,w-6,2,'#5f9e6a');
      p(x+w/2-10,y+11,20,8,'#6b4326');
      for(let r=0;r<2;r++) for(let c=0;c<4;c++)
        p(x+w/2-8+c*4,y+12+r*3,4,3,(c+r)%2?'#f5efe0':'#3b3028');
      p(x+7,y+21,11,8,'#9fc0c8');
      p(x+w-18,y+21,11,8,'#9fc0c8');
      p(x+8,y+22,9,6,'#cfe8ef');
      p(x+w-17,y+22,9,6,'#cfe8ef');
      p(x+w/2-5,y+24,10,9,'#6d472a');
      p(x+w/2-5,y+24,10,2,'#8a5a3a');
      p(x+w-8,y+15,3,5,'#c0503f');
      p(x+w-8,y+15,3,1,'#f0a24a');
      break;
    }
    case 'mahjong': {
      // 麻将馆：红漆门面 + 三张牌招牌
      p(x+5,y+13,w-10,20,'#efe0bd');
      p(x+5,y+31,w-10,3,'#d6c198');
      p(x+2,y+8,w-4,6,'#a04432');
      p(x+4,y+9,w-8,2,'#c46048');
      p(x+w/2-13,y+12,26,8,'#2f6b4f');
      p(x+w/2-11,y+13,6,6,'#f5efe0'); p(x+w/2-3,y+13,6,6,'#f5efe0'); p(x+w/2+5,y+13,6,6,'#f5efe0');
      p(x+w/2-10,y+14,3,3,'#c0503f'); p(x+w/2-2,y+14,3,3,'#2f6b4f'); p(x+w/2+6,y+14,3,3,'#3f7a54');
      p(x+8,y+22,11,7,'#e8c27a');
      p(x+w-19,y+22,11,7,'#e8c27a');
      p(x+9,y+23,9,5,'#ffe6a8');
      p(x+w-18,y+23,9,5,'#ffe6a8');
      p(x+w/2-6,y+24,12,9,'#7a3a2a');
      p(x+w/2-6,y+24,12,2,'#a04432');
      p(x+6,y+17,6,10,'#6b4326'); p(x+w-12,y+17,6,10,'#6b4326');
      break;
    }
    case 'golf': {
      // 高尔夫球场：条纹草坪、沙坑、果岭旗和小会所
      p(x+2,y+8,w-4,h-12,'#6fae55');
      for(let i=0;i<7;i++) p(x+3,y+10+i*19,w-6,10, i%2 ? '#7cba63' : '#68a54f');
      p(x+9,y+22,18,9,'#e8d7a6'); p(x+11,y+24,14,5,'#f3e6c4');
      p(x+w-20,y+72,12,8,'#e8d7a6');
      p(x+w-15,y+60,2,18,'#f4ecd6'); p(x+w-13,y+60,9,6,'#c0503f');
      p(x+w-6,y+31,4,4,'#f7edd2');
      p(x+4,y+4,w-8,10,'#d8c8a4'); p(x+4,y+4,w-8,3,'#efe2c0');
      p(x+8,y+12,4,10,'#8a6a45'); p(x+w-12,y+12,4,10,'#8a6a45');
      p(x+10,y+1,2,4,'#6b4a2f'); p(x+w-12,y+1,2,4,'#6b4a2f');
      break;
    }
    case 'amusement': {
      // 游乐场：红白帐篷、摩天轮和彩旗
      p(x+4,y+38,w-8,50,'#f0e0bc');
      p(x+5,y+44,w-10,40,'#d8c8a4');
      for(let i=0;i<5;i++) p(x+7+i*10,y+48,8,36, i%2 ? '#f6efe0' : '#c0503f');
      p(x+4,y+32,w-8,8,'#c0503f');
      for(let i=0;i<5;i++) p(x+8+i*11,y+34,5,4,'#f6efe0');
      const fx=x+w/2, fy=y+21, r=14;
      for(let a=0;a<12;a++){
        const ang=a*Math.PI/6;
        p(fx+Math.cos(ang)*r-2, fy+Math.sin(ang)*r-2, 4,4, a%2?'#e9a33e':'#5f9e7a');
      }
      p(fx-2,fy-2,4,4,'#8a5a34');
      p(fx-5,fy-5,10,10,'#d8c8a4');
      p(fx-3,fy-3,6,6,'#e9a33e');
      for(let i=0;i<4;i++) p(x+8+i*16,y+4,3,14, '#c0503f');
      p(x+8,y+4,50,3,'#f4ecd6');
      break;
    }
    case 'ranch': {
      // 养殖场：红顶谷仓、围栏和牛羊
      p(x+5,y+30,w-10,55,'#c39a68');
      p(x+3,y+24,w-6,9,'#a04432');
      p(x+5,y+26,w-10,3,'#c0503f');
      p(x+w/2-9,y+38,18,32,'#7a5230');
      p(x+w/2-9,y+38,18,3,'#9a6a40');
      p(x+w/2-1,y+38,2,32,'#5f3d26');
      p(x+8,y+77,30,3,'#8a6a45');
      p(x+3,y+88,w-6,4,'#a9764a');
      for(let i=0;i<5;i++) p(x+5+i*12,y+82,2,12,'#8a6a45');
      p(x+4,y+8,3,20,'#8a6a45'); p(x+w-7,y+8,3,20,'#8a6a45');
      drawYardAnimals(b, x, y, w, h, Tt);
      break;
    }
    case 'racecourse': {
      // 跑马场：椭圆跑道、栅栏和赛马
      p(x+3,y+22,w-6,h-30,'#8a6a45');
      p(x+9,y+30,w-18,h-46,'#6fae55');
      p(x+9,y+30,w-18,4,'#7cba63');
      p(x+9,y+h-26,w-18,4,'#7cba63');
      p(x+3,y+22,w-6,3,'#f4ecd6');
      for(let i=0;i<7;i++) p(x+5+i*9,y+19,2,8,'#f4ecd6');
      p(x+w-19,y+48,12,7,'#8a5a3a'); p(x+w-18,y+45,9,5,'#c9a06a'); p(x+w-15,y+43,4,3,'#3b2a1c');
      p(x+12,y+58,7,7,'#e8e2c8'); p(x+14,y+56,4,3,'#7a5230');
      p(x+3,y+12,w-6,8,'#d8c8a4'); p(x+3,y+12,w-6,2,'#efe2c0');
      p(x+w/2-2,y+14,4,8,'#c0503f');
      break;
    }
    case 'flowerShop': {
      p(x+4,y+18,w-8,46,'#f4e3c2');
      p(x+3,y+14,w-6,6,'#c0503f');
      for(let i=0;i<4;i++) p(x+5+i*7,y+15,5,4, i%2?'#f6efe0':'#e9a33e');
      p(x+8,y+28,14,12,'#9fcfe4'); p(x+9,y+29,12,2,'#f4ecd6');
      p(x+w/2-6,y+46,12,18,'#7a5230'); p(x+w/2-4,y+48,8,14,'#a9764a');
      for(let i=0;i<4;i++){
        p(x+5+i*8,y+61,6,7,'#8a6a45');
        p(x+6+i*8,y+57,4,4, ['#e06050','#f3b3c8','#ffd76a','#9f7fd0'][i]);
      }
      p(x+3,y+68,w-6,3,'#b89f78');
      break;
    }
    case 'herbTrade': case 'vegTrade': case 'fruitTrade': case 'grainTrade': case 'fishTrade': case 'meatTrade': {
      const td = TRADE_DEFS[b.type] || TRADE_DEFS.herbTrade;
      // 三层小楼 + 招牌 + 门口的货车
      p(x+4,y+14,w-8,h-24,'#efe0c0');
      p(x+3,y+10,w-6,6,'#8a6a45');
      p(x+3,y+10,w-6,2,'#b08a5a');
      for(let r=0;r<2;r++) for(let c=0;c<4;c++){
        const wx = x+6+c*16, wy = y+24+r*10;
        if(r===0 && (c===1 || c===2)) continue;
        p(wx, wy, 12, 7, '#9fcfe4');
        p(wx, wy, 12, 1, '#cfe6f2');
        p(wx+5, wy, 1, 7, '#7fb0c6');
      }
      // 遮阳篷
      p(x+3, y+27, w-6, 3, td.color);
      p(x+3, y+27, w-6, 1, '#ffffff');
      // 招牌
      p(x+w/2-9,y+15,18,11,td.color);
      p(x+w/2-7,y+17,14,7,'#f6eed6');
      p(x+w/2-4,y+19,8,1,'#8a6a2a');
      p(x+w/2-4,y+21,6,1,'#8a6a2a');
      // 门头 + 门
      p(x+w/2-10,y+43,20,3,td.color);
      p(x+w/2-10,y+43,20,1,'#ffffff');
      p(x+w/2-7,y+46,14,18,'#7a5230'); p(x+w/2-5,y+48,10,14,'#a9764a');
      // 门口货车
      p(x+3,y+h-14,18,8,td.color);
      p(x+4,y+h-18,11,5,'#f2e8cf');
      p(x+13,y+h-18,8,5,td.color);
      p(x+6,y+h-6,4,4,'#3a2818'); p(x+15,y+h-6,4,4,'#3a2818');
      // 门口货箱
      p(x+w-14,y+h-12,9,8,'#c9b07a'); p(x+w-13,y+h-14,7,3,'#dcc492');
      if(b.type === 'fishTrade'){
        // 蓝色鱼箱 + 冰块 + 泡沫箱
        p(x+3,y+h-25,10,7,'#dfe8ee');
        p(x+4,y+h-24,8,2,'#9fcfe4');
        p(x+8,y+h-26,2,3,'#7fb6cc');
        p(x+w-16,y+h-22,11,8,'#3f7fa0');
        p(x+w-15,y+h-24,9,3,'#a8dcea');
        p(x+w-13,y+h-21,7,2,'#cfeaf4');
      }
      if(b.type === 'meatTrade'){
        // 晾肉钩 + 红白条纹棚
        for(let i=0;i<3;i++) p(x+6+i*8, y+h-32, 1, 6, '#9aa4ad');
        p(x+5, y+h-26, 22, 2, '#9aa4ad');
        for(let i=0;i<3;i++){
          p(x+6+i*8, y+h-26, 4, 7, '#c0605a');
          p(x+7+i*8, y+h-24, 2, 4, '#e08a80');
        }
        for(let i=0;i<5;i++) p(x+w-22+i*4, y+h-17, 4, 3, i%2 ? '#f2e8cf' : '#b0503f');
      }
      break;
    }
    case 'herbShop': {
      // 草药铺：木柜台 + 成串药材 + 药柜抽屉
      p(x+4,y+18,w-8,48,'#efe0c0');
      p(x+2,y+13,w-4,6,'#4f7f4a');
      for(let i=0;i<5;i++) p(x+4+i*8,y+14,4,4, i%2?'#6f9e5a':'#7fae66');
      // 药柜抽屉
      for(let r=0;r<3;r++) for(let q=0;q<2;q++){
        p(x+7+q*13,y+25+r*8,11,6,'#b98a52');
        p(x+11+q*13,y+27+r*8,3,2,'#6b4a2c');
      }
      // 门
      p(x+w/2-6,y+50,12,16,'#7a5230'); p(x+w/2-4,y+52,8,12,'#a9764a');
      // 挂着晒干的草药串
      p(x+4,y+24,2,10,'#8a5a30'); p(x+3,y+33,4,5,'#6f9e5a');
      p(x+w-6,y+24,2,9,'#8a5a30'); p(x+w-7,y+32,4,5,'#c9a06a');
      // 门口麻袋与药篓
      p(x+6,y+64,9,7,'#c9b07a'); p(x+7,y+62,7,3,'#dcc492');
      p(x+w-15,y+63,8,8,'#a9764a'); p(x+w-14,y+61,6,3,'#c79a62');
      p(x+3,y+70,w-6,3,'#b89f78');
      break;
    }
    case 'petShop': {
      p(x+4,y+20,w-8,44,'#f0dfbf');
      p(x+3,y+16,w-6,5,'#5f9e7a');
      p(x+7,y+26,10,9,'#9fcfe4'); p(x+w-17,y+26,10,9,'#9fcfe4');
      p(x+w/2-7,y+44,14,20,'#7a5230'); p(x+w/2-5,y+48,10,12,'#d8c8a4');
      // 爪印招牌
      p(x+w/2-6,y+2,12,12,'#efe2c0');
      p(x+w/2-3,y+5,6,5,'#8a5a34');
      p(x+w/2-6,y+3,2,2,'#8a5a34'); p(x+w/2+4,y+3,2,2,'#8a5a34');
      p(x+w/2-6,y+8,2,2,'#8a5a34'); p(x+w/2+4,y+8,2,2,'#8a5a34');
      p(x+9,y+62,18,6,'#8a6a45');
      p(x+11,y+58,6,4,'#f3b3c8'); p(x+18,y+58,6,4,'#ffd76a');
      break;
    }
    case 'sportsGear': {
      const lvl = shopLevel(b);
      // 门脸
      p(x+3,y+11,w-6,22,'#f2e6cc');
      p(x+2,y+8,w-4,4,'#3f6f96');
      for(let i=0;i<9;i++) p(x+3+i*8,y+8,4,4, i%2?'#f6f0e0':'#3f6f96');
      // 左橱窗：球
      p(x+7,y+17,20,11,'#cfe6f2'); p(x+8,y+18,18,1,'#eaf6fc');
      p(x+10,y+21,6,6,'#d97a35'); p(x+11,y+22,1,1,'#8a4a1f'); p(x+14,y+25,1,1,'#8a4a1f');
      p(x+18,y+22,5,5,'#f2f2e6'); p(x+19,y+19,3,3,'#e0e0d0');
      // 右橱窗：哑铃
      p(x+w-28,y+17,20,11,'#cfe6f2');
      p(x+w-24,y+21,12,2,'#8a8e96');
      p(x+w-27,y+20,3,4,'#697079'); p(x+w-12,y+20,3,4,'#697079');
      // 门
      p(x+w/2-7,y+17,14,16,'#7a5230'); p(x+w/2-5,y+19,10,14,'#a9764a');
      // 招牌：小哑铃
      p(x+w/2-10,y+2,20,6,'#2f5a7a');
      p(x+w/2-6,y+4,12,2,'#cfe6f2');
      p(x+w/2-9,y+3,2,4,'#cfe6f2'); p(x+w/2+7,y+3,2,4,'#cfe6f2');
      // 升级：更多货架与彩旗
      if(lvl>=2){
        p(x+4,y+30,12,5,'#a9764a'); p(x+5,y+29,3,2,'#7fae4a'); p(x+9,y+29,3,2,'#e0a040'); p(x+13,y+29,2,2,'#d97a35');
        p(x+w-16,y+30,12,5,'#a9764a'); p(x+w-15,y+29,3,2,'#5f9e7a'); p(x+w-11,y+29,3,2,'#e06050');
      }
      if(lvl>=3){
        for(let i=0;i<5;i++) p(x+5+i*14,y+7,3,5, i%2?'#e06050':'#ffd76a');
        p(x+w-10,y+2,4,7,'#c0503f'); p(x+w-9,y+9,2,3,'#7a4a24');
      }
      p(x+3,y+33,w-6,2,'#b89f78');
      break;
    }
    case 'sportsWear': {
      const lvl = shopLevel(b);
      p(x+3,y+11,w-6,22,'#f7ecdf');
      p(x+2,y+8,w-4,4,'#c0507a');
      for(let i=0;i<9;i++) p(x+3+i*8,y+8,4,4, i%2?'#fdf6ec':'#c0507a');
      // 橱窗：挂着的运动T恤
      p(x+7,y+16,22,12,'#e6dff0'); p(x+8,y+17,20,1,'#f4eefa');
      p(x+10,y+19,8,6,'#5f9e7a'); p(x+11,y+19,6,2,'#4f8f6a'); p(x+9,y+19,2,3,'#5f9e7a'); p(x+17,y+19,2,3,'#5f9e7a');
      p(x+20,y+21,7,5,'#e06050');
      // 右橱窗：跑鞋
      p(x+w-28,y+16,20,12,'#e6dff0');
      p(x+w-24,y+23,8,4,'#f4f4ee'); p(x+w-24,y+27,8,1,'#8a8e96');
      p(x+w-14,y+23,8,4,'#d97a35'); p(x+w-14,y+27,8,1,'#8a8e96');
      // 门
      p(x+w/2-7,y+17,14,16,'#7a5230'); p(x+w/2-5,y+19,10,14,'#a9764a');
      // 招牌：衣架
      p(x+w/2-10,y+2,20,6,'#8a3f5f');
      p(x+w/2-5,y+4,10,1,'#fdf6ec'); p(x+w/2,y+3,1,4,'#fdf6ec');
      if(lvl>=2){
        p(x+4,y+30,12,5,'#a9764a'); p(x+5,y+29,3,2,'#5f9e7a'); p(x+9,y+29,3,2,'#e06050'); p(x+13,y+29,2,2,'#f0d060');
        p(x+w-16,y+30,12,5,'#a9764a'); p(x+w-15,y+29,3,2,'#5f9e7a'); p(x+w-11,y+29,3,2,'#9f7fd0');
      }
      if(lvl>=3){
        for(let i=0;i<5;i++) p(x+5+i*14,y+7,3,5, i%2?'#f0d060':'#5f9e7a');
        p(x+w-12,y+31,8,3,'#8a8e96'); // 门口鞋架
      }
      p(x+3,y+33,w-6,2,'#b89f78');
      break;
    }
    case 'haoyaMarket': {
      const lvl = shopLevel(b);
      // 主楼
      p(x+4,y+16,w-8,40,'#f6ecd4');
      p(x+5,y+17,w-10,3,'#e2d2b0');
      // 条纹雨棚
      p(x+3,y+12,w-6,6,'#2f8a78');
      for(let i=0;i<9;i++) p(x+4+i*8,y+12,4,6, i%2 ? '#f7efd9' : '#2f8a78');
      // 左橱窗：蔬果
      p(x+8,y+24,22,14,'#cfe6e0'); p(x+9,y+25,20,2,'#eef8f4');
      p(x+11,y+31,5,5,'#e06050'); p(x+17,y+30,5,6,'#7fae4a'); p(x+23,y+32,5,4,'#f0c050');
      // 右橱窗：米袋与罐头
      p(x+w-30,y+24,22,14,'#cfe6e0');
      p(x+w-27,y+30,6,7,'#e8e0c8'); p(x+w-19,y+30,6,7,'#d8b070'); p(x+w-11,y+32,5,5,'#9fb8c8');
      // 中央玻璃门
      p(x+w/2-9,y+33,18,23,'#7a5230');
      p(x+w/2-7,y+35,14,21,'#bcd8d2');
      p(x+w/2-1,y+35,2,21,'#7a5230');
      // 招牌：黄鸭头
      p(x+w/2-22,y+1,44,10,'#2f8a78');
      p(x+w/2-21,y+2,42,1,'#7fc8b6');
      p(x+w/2-8,y+3,8,6,'#f5d24a');
      p(x+w/2-6,y+2,5,2,'#f5d24a');
      p(x+w/2-1,y+5,4,2,'#e98a3a');
      p(x+w/2-5,y+4,1,1,'#3b3028');
      // 窗下矮货架
      p(x+7,y+40,24,4,'#c9a86a');
      p(x+w-31,y+40,24,4,'#c9a86a');
      p(x+4,y+45,w-8,2,'#b89f78');
      // 门口菜筐
      p(x+8,y+53,10,6,'#a9764a'); p(x+9,y+52,3,2,'#7fae4a'); p(x+13,y+52,3,2,'#e06050');
      if(lvl >= 2){
        for(let i=0;i<6;i++) p(x+6+i*10,y+9,4,3, i%2 ? '#e06050' : '#ffd76a');
        p(x+4,y+28,w-8,2,'#8fbf4a');
        p(x+w-13,y+53,9,6,'#c9a86a'); p(x+w-12,y+55,7,1,'#8a6a3a');
      }
      if(lvl >= 3){
        p(x+5,y+6,w-10,4,'#f2e6cc');
        for(let i=0;i<5;i++) p(x+8+i*13,y+22,5,5,'#ffe6a8');
        p(x+w/2-3,y-6,6,6,'#ffd76a');
        p(x+w-9,y+3,4,7,'#c0503f');
      }
      break;
    }
    case 'hotel': {
      const lvl = hotelLevel(b);
      // 楼体与屋顶
      p(x+4,y+15,w-8,50,'#f4e6d2');
      p(x+4,y+15,w-8,3,'#e2cfb4');
      p(x+1,y+8,w-2,9,'#a04432');
      p(x+3,y+9,w-6,2,'#c46048');
      p(x+2,y+17,w-4,2,'#8a3f2f');
      // 招牌 + 星级
      p(x+w/2-23,y+1,46,8,'#8a3f2f');
      p(x+w/2-21,y+2,42,1,'#e0b060');
      for(let i=0;i<lvl+1;i++) p(x+w/2-6+i*5,y+4,3,3,'#ffd76a');
      // 窗户三列
      for(let r=0;r<3;r++) for(let c=0;c<3;c++){
        p(x+9+c*19,y+22+r*13,13,9,'#7a5230');
        p(x+10+c*19,y+23+r*13,11,7, (r+c)%2 ? '#ffe6a8' : '#cfe0ee');
      }
      // 门厅与旋转门
      p(x+w/2-11,y+57,22,8,'#8a5a34');
      p(x+w/2-8,y+59,16,6,'#bcd8d2');
      p(x+w/2-1,y+59,2,6,'#8a5a34');
      // 台阶
      p(x+w/2-16,y+65,32,3,'#cbb68c');
      p(x+w/2-20,y+68,40,2,'#b89f78');
      // 红灯笼
      p(x+6,y+30,4,6,'#c0503f'); p(x+6,y+36,1,3,'#e0b060');
      p(x+w-10,y+30,4,6,'#c0503f'); p(x+w-9,y+36,1,3,'#e0b060');
      if(lvl >= 2){
        // 二层阳台与遮阳棚
        p(x+7,y+47,w-14,3,'#d8c8a4');
        for(let i=0;i<6;i++) p(x+9+i*10,y+44-1,7,5, i%2 ? '#f7efd9' : '#c0503f');
        p(x+w-14,y+2,4,7,'#2f7a6a');
      }
      if(lvl >= 3){
        // 顶楼观景台：屋顶围栏 + 边角旗帜，不遮招牌
        p(x+5,y+10,w-10,2,'#e8dcc4');
        for(let i=0;i<7;i++) p(x+7+i*8,y+8,2,4,'#f4ecd6');
        p(x+4,y-4,2,8,'#8a8e96');
        p(x+5,y-4,9,5,'#c0503f');
        for(let i=0;i<4;i++) p(x+11+i*13,y+11,4,2,'#ffd76a');
      }
      break;
    }
    case 'logistics': {
      const lvl = logiLevel(b);
      // 小仓库门脸
      p(x+4,y+12,w-8,22,'#f2e6cc');
      p(x+3,y+9,w-6,4,'#3f6f96');
      for(let i=0;i<9;i++) p(x+4+i*8,y+9,4,4, i%2?'#f6f0e0':'#3f6f96');
      // 卷帘门
      p(x+9,y+18,20,15,'#9aa2a2');
      for(let i=0;i<5;i++) p(x+9,y+19+i*3,20,1,'#7f8888');
      // 纸箱
      p(x+6,y+26,7,6,'#c9a86a'); p(x+6,y+28,7,1,'#8a6a3a');
      p(x+30,y+27,7,5,'#c9a86a'); p(x+30,y+29,7,1,'#8a6a3a');
      // 招牌：小货车
      p(x+w/2-12,y+1,24,7,'#2f5a7a');
      p(x+w/2-9,y+4,10,3,'#eef4fa');
      p(x+w/2+1,y+3,6,4,'#c0503f');
      p(x+w/2-8,y+7,3,2,'#2a2118'); p(x+w/2+4,y+7,3,2,'#2a2118');
      // 门口停的摩托
      p(x+w-12,y+31,10,4,'#c0503f');
      p(x+w-12,y+34,3,3,'#2a2118'); p(x+w-5,y+34,3,3,'#2a2118');
      if(lvl >= 2){
        for(let i=0;i<8;i++) p(x+4+i*4,y+9,2,4, i%2?'#c0503f':'#f7efd9');
        p(x+2,y+33,w-4,2,'#b89f78');
      }
      if(lvl >= 3){
        for(let i=0;i<5;i++) p(x+6+i*14,y+6,3,5,'#ffd76a');
        p(x+w-14,y+1,5,8,'#e9a33e');
      }
      if(lvl >= 4){
        p(x+w/2-6,y-6,12,6,'#c9a86a');
        p(x+w/2-4,y-11,3,6,'#8a6a3a'); p(x+w/2+2,y-11,3,6,'#8a6a3a');
      }
      if(lvl >= 5){
        p(x+w/2-16,y+40,32,3,'#ffd76a');
        p(x+5,y+37,4,4,'#5f9e7a'); p(x+w-9,y+37,4,4,'#e06050');
      }
      break;
    }
    case 'ticketBooth': {
      // 小亭子
      p(x+5,y+13,26,19,'#f2e6cc');
      p(x+4,y+9,28,4,'#c0503f');
      for(let i=0;i<7;i++) p(x+5+i*4,y+9,2,4, i%2?'#f7efd9':'#c0503f');
      // 售票窗口
      p(x+9,y+17,18,8,'#cfd9e6'); p(x+9,y+17,18,1,'#8a7a5c');
      p(x+9,y+21,18,1,'#8a7a5c'); p(x+17,y+17,1,8,'#8a7a5c');
      // 柜台
      p(x+7,y+27,22,5,'#b89f78'); p(x+7,y+27,22,1,'#d8c8a4');
      // 票
      p(x+24,y+18,4,3,'#ffd76a'); p(x+25,y+19,2,1,'#c0503f');
      // 招牌
      p(x+w/2-7,y+2,14,5,'#3f6f96'); p(x+w/2-5,y+3,10,3,'#ffd76a');
      p(x+2,y+32,32,2,'#b89f78');
      break;
    }
    case 'petHospital': {
      p(x+6,y+26,w-12,36,'#f4f4ee');
      p(x+4,y+22,w-8,6,'#5f9e7a');
      p(x+8,y+32,10,8,'#bcd9e8'); p(x+w-18,y+32,10,8,'#bcd9e8');
      p(x+w/2-8,y+48,16,14,'#6d472a');
      p(x+w/2-2,y+12,4,14,'#c0503f'); p(x+w/2-7,y+17,14,4,'#c0503f');
      // 门口小爪印
      p(x+9,y+60,9,2,'#8a5a34'); p(x+11,y+57,2,3,'#8a5a34'); p(x+16,y+57,2,3,'#8a5a34');
      p(x+3,y+h-6,w-6,4,'#b89f78');
      break;
    }
    case 'petShelter': {
      // 草地围栏院子
      p(x+3,y+8,w-6,h-12,'#b9d29a');
      // 收容站小屋
      p(x+5,y+14,w-10,27,'#f0dfbf');
      p(x+3,y+9,w-6,7,'#5f9e7a');
      p(x+3,y+10,w-6,2,'#78b28e');
      p(x+10,y+20,11,7,'#bcd9e8'); p(x+w-21,y+20,11,7,'#bcd9e8');
      p(x+w/2-6,y+30,12,11,'#7a5230'); p(x+w/2-4,y+32,8,8,'#d8c8a4');
      // 门旁的小爪印招牌
      p(x+w-16,y+30,10,10,'#efe2c0');
      p(x+w-13,y+33,4,4,'#8a5a34');
      p(x+w-15,y+31,2,2,'#8a5a34'); p(x+w-9,y+31,2,2,'#8a5a34');
      // 院子木栅栏
      for(let i=0;i<6;i++) p(x+5+i*11,y+45,3,17,'#a9764a');
      p(x+5,y+47,w-10,3,'#c99462');
      p(x+5,y+57,w-10,3,'#c99462');
      // 小狗屋和食盆
      p(x+10,y+47,17,12,'#b98252');
      p(x+8,y+44,21,4,'#8a5a34');
      p(x+16,y+53,5,6,'#6d472a');
      p(x+w-18,y+55,8,4,'#e9c46a');
      drawYardAnimals(b, x, y, w, h, Tt);
      break;
    }
    case 'fishingPort': {
      const wd = adjacentWaterDir('fishingPort', b.x, b.y) || 'right';
      // 岸边小屋
      p(x+6,y+10,24,16,'#d8c8a4');
      p(x+3,y+6,30,7,'#8a5a34');
      p(x+3,y+7,30,2,'#a9764a');
      p(x+15,y+16,7,10,'#6d472a');
      p(x+w-8,y+2,2,10,'#7a5230'); p(x+w-8,y+2,7,4,'#c0503f');
      // 木栈桥伸向水面
      if(wd === 'right'){
        p(x+w,y+20,18,10,'#a9764a');
        for(let i=0;i<4;i++) p(x+w+2+i*4,y+20,2,10,'#8a5a3a');
        p(x+w+2,y+16,2,10,'#7a5230'); p(x+w+14,y+16,2,10,'#7a5230');
      } else if(wd === 'left'){
        p(x-18,y+20,18,10,'#a9764a');
        for(let i=0;i<4;i++) p(x-16+i*4,y+20,2,10,'#8a5a3a');
        p(x-16,y+16,2,10,'#7a5230'); p(x-4,y+16,2,10,'#7a5230');
      } else if(wd === 'down'){
        p(x+9,y+h,16,18,'#a9764a');
        for(let i=0;i<4;i++) p(x+9,y+h+2+i*4,16,2,'#8a5a3a');
        p(x+7,y+h+2,2,14,'#7a5230'); p(x+24,y+h+2,2,14,'#7a5230');
      } else {
        p(x+9,y-18,16,18,'#a9764a');
        for(let i=0;i<4;i++) p(x+9,y-16+i*4,16,2,'#8a5a3a');
        p(x+7,y-16,2,14,'#7a5230'); p(x+24,y-16,2,14,'#7a5230');
      }
      p(x+3,y+30,30,3,'#b89f78');
      break;
    }
    case 'school': {
      p(x+6,y+12,w-12,22,'#dce6ea');
      p(x+3,y+9,w-6,5,'#5f7f9a');
      p(x+10,y+17,9,8,'#9fcfe4');
      p(x+w-19,y+17,9,8,'#9fcfe4');
      p(x+w/2-5,y+23,10,11,'#6d472a');
      p(x+w-10,y+2,2,10,'#7a5230');
      p(x+w-13,y+2,8,5,'#c0503f');
      break;
    }
    case 'vocational': {
      // 技校：砖墙工坊 + 齿轮招牌
      p(x+8,y+13,w-16,20,'#d9c7a2');
      p(x+5,y+9,w-10,6,'#8a5a34');
      p(x+5,y+10,w-10,2,'#a9764a');
      p(x+12,y+17,11,9,'#9fc0c8');
      p(x+w-23,y+17,11,9,'#9fc0c8');
      p(x+w/2-6,y+24,12,9,'#6d472a');
      p(x+w/2-1,y+26,3,3,'#e9a33e');
      // 招牌齿轮
      const gx = x + w/2, gy = y + 6;
      p(gx-7,gy-2,14,4,'#c9a24a'); p(gx-2,gy-7,4,14,'#c9a24a');
      p(gx-5,gy-5,10,10,'#6b5a3a');
      p(gx-3,gy-3,6,6,'#c9a24a');
      p(gx-1,gy-1,2,2,'#6b5a3a');
      p(x+3,y+31,w-6,3,'#b89f78');
      break;
    }
    case 'clinic': {
      const cl = b ? clinicLevel(b) : 1;
      if(cl === 1){
        p(x+6,y+12,w-12,22,'#f4f4ee');
        p(x+3,y+9,w-6,5,'#9a3f3f');
        p(x+10,y+18,9,8,'#bcd9e8');
        p(x+w-19,y+18,9,8,'#bcd9e8');
        p(x+w/2-6,y+3,12,4,'#c0503f');
        p(x+w/2-2,y-1,4,12,'#c0503f');
        break;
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
        break;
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
      break;
    }
    case 'townhall': {
      const tl = b ? townhallLevel(b) : 1;
      p(x+6,y+20,w-12,48,'#d8d2c0');
      p(x+4,y+16,w-8,6,'#8a6a45');
      p(x+8,y+10,w-16,7,'#7a5230');
      p(x+14,y+6,w-28,5,'#95522d');
      p(x+10,y+26,8,30,'#bdb6a4');
      p(x+w-18,y+26,8,30,'#bdb6a4');
      p(x+w/2-8,y+34,16,22,'#6d472a');
      p(x+w/2-6,y+24,12,8,'#f7edd2');
      p(x+w/2-4,y+26,8,4,'#3b2a1c');
      p(x+w/2-1,y+27,2,2,'#e9a33e');
      p(x+2,y+h-6,w-4,6,'#a89f8a');
      p(x+w/2-1,y+2,2,10,'#7a5230');
      p(x+w/2+1,y+3,10,4,'#c0503f');
      // 等级越高，门面越气派
      if(tl >= 2){
        p(x+1,y+12,3,18,'#8a6a45'); p(x+w-4,y+12,3,18,'#8a6a45');
        p(x+1,y+10,6,4,'#c0503f'); p(x+w-7,y+10,6,4,'#c0503f');
        p(x+8,y+22,4,4,'#ffd76a'); p(x+w-12,y+22,4,4,'#ffd76a');
      }
      if(tl >= 3){
        p(x-2,y+22,5,20,'#cbb68c'); p(x+w-3,y+22,5,20,'#cbb68c');
        p(x-1,y+20,3,4,'#f4ecd6'); p(x+w-2,y+20,3,4,'#f4ecd6');
        p(x+3,y+58,12,4,'#b89f78'); p(x+w-15,y+58,12,4,'#b89f78');
        p(x+12,y+16,3,10,'#7a5230'); p(x+w-15,y+16,3,10,'#7a5230');
      }
      if(tl >= 4){
        p(x+w/2-10,y+2,20,12,'#d8d2c0');
        p(x+w/2-8,y-2,16,4,'#8a6a45');
        p(x+w/2-4,y-8,8,6,'#c99462');
        p(x+w/2-2,y-10,4,3,'#e9a33e'); p(x+w/2-1,y-13,2,3,'#c0503f');
        p(x+w/2-6,y+6,12,5,'#f7edd2'); p(x+w/2-4,y+8,8,2,'#3b2a1c');
        p(x+4,y+34,5,12,'#f4ecd6'); p(x+w-9,y+34,5,12,'#f4ecd6');
      }
      if(tl >= 5){
        for(let i=0;i<4;i++) p(x+4+i*10,y+15,8,2,'#ffd76a');
        p(x+2,y+18,w-4,2,'#e9a33e');
        p(x+w/2-16,y+44,32,3,'#ffd76a');
        p(x+w/2-13,y+40,3,7,'#e9a33e'); p(x+w/2+11,y+40,3,7,'#e9a33e');
        p(x+6,y+52,4,6,'#c0503f'); p(x+w-10,y+52,4,6,'#c0503f');
      }
      break;
    }
    case 'townPlanning': {
      drawPlanningBuilding(b, x, y);
      break;
    }
    case 'tower': {
      p(x+7,y+13,22,23,'#9aa2a2');
      p(x+7,y+13,22,2,'#c2c8c8');
      for(let i=0;i<4;i++) p(x+8,y+17+i*5,20,1,'#7f8888');
      p(x+3,y+7,30,7,'#87908f');
      p(x+3,y+7,30,2,'#aab2b2');
      p(x+4,y+3,5,5,'#9aa2a2');
      p(x+15,y+3,6,5,'#9aa2a2');
      p(x+27,y+3,5,5,'#9aa2a2');
      p(x+14,y+19,8,9,'#3b2a1c');
      p(x+17,y+21,3,4,state.phase==='night' ? '#ffd76a' : '#6b5a3a');
      p(x+31,y+9,2,2,'#e9e2c8');
      break;
    }
    case 'weapon': {
      const lv = clamp(parseInt(b.level, 10) || 1, 1, WEAPON_KEYS.length);
      const glow = state.phase === 'night' ? '#ffcf6a' : '#e8893e';
      if(lv <= 1){
        // 1 级：石砌小作坊，低烟囱，门口一座铁砧
        p(x+5,y+14,26,20,'#8f8a7e');
        for(let i=0;i<3;i++) for(let j=0;j<2;j++)
          p(x+6+i*9,y+16+j*8,8,7, (i+j)%2 ? '#9a9488' : '#857f73');
        p(x+3,y+10,30,5,'#6f6a62');
        p(x+3,y+10,30,2,'#857f73');
        p(x+22,y+2,7,10,'#6f6a62');
        p(x+23,y+2,5,2,'#9a9488');
        p(x+24,y-3,2,2,'rgba(220,220,220,.55)');
        p(x+27,y-8,3,3,'rgba(220,220,220,.3)');
        p(x+10,y+22,9,12,'#4a3a2a');
        p(x+12,y+25,5,6,glow);
        p(x+28,y+23,6,8,'#4d4a46');
        p(x+29,y+21,4,3,'#6a6560');
        p(x+29,y+20,6,2,'#3e3b38');
        break;
      }
      if(lv === 2){
        // 2 级：红砖厂房、铜色屋檐，门口挂上兵器架和小旗
        p(x+3,y+14,30,20,'#a05a43');
        for(let i=0;i<6;i++) p(x+4,y+16+i*3,28,1,'#8f4b38');
        p(x+3,y+14,3,20,'#8c7f70'); p(x+30,y+14,3,20,'#8c7f70');
        p(x+1,y+8,34,7,'#6c4a39');
        p(x+2,y+8,32,2,'#c58b56');
        p(x+1,y+14,34,2,'#4f382d');
        p(x+22,y-2,7,12,'#6c4a39');
        p(x+23,y-2,5,2,'#c58b56');
        p(x+9,y+19,7,7,glow); p(x+10,y+20,5,5,'#ffd98a');
        p(x+24,y+19,7,7,glow); p(x+25,y+20,5,5,'#ffd98a');
        p(x+13,y+27,12,13,'#3d2d22');
        p(x+16,y+30,6,7,glow);
        // 左侧兵器架：长矛、猎弓
        p(x+2,y+20,2,16,'#6b4a2f'); p(x+4,y+20,2,16,'#6b4a2f');
        p(x+7,y+20,2,16,'#6b4a2f');
        p(x+1,y+20,10,2,'#8a6a45');
        p(x+2,y+16,1,5,'#d6dde0'); p(x+4,y+16,1,5,'#d6dde0'); p(x+7,y+17,1,4,'#d6dde0');
        // 右侧小旗
        p(x+31,y+13,1,15,'#6b4a2f'); p(x+32,y+13,7,5,'#c0503f'); p(x+33,y+14,5,1,'#f1d7a2');
        break;
      }
      // 3 级：石基大铁厂，双烟囱、齿轮、金边屋顶和旗帜
      p(x+2,y+13,32,21,'#80776a');
      for(let i=0;i<4;i++) p(x+3,y+16+i*4,30,1,'#6d655a');
      p(x+4,y+18,28,16,'#9a4f39');
      for(let i=0;i<5;i++) p(x+5,y+20+i*3,26,1,'#83412f');
      p(x+2,y+13,4,21,'#b2a58e'); p(x+30,y+13,4,21,'#b2a58e');
      p(x,y+7,36,8,'#4f4a4e');
      p(x+2,y+7,32,2,'#e0b45a');
      p(x,y+14,36,2,'#373337');
      // 双烟囱与烟
      p(x+5,y-3,7,12,'#5a5450'); p(x+6,y-3,5,2,'#8d8377');
      p(x+25,y-1,7,11,'#5a5450'); p(x+26,y-1,5,2,'#8d8377');
      const smoke = (Tt * 0.8 + b.id * 0.23) % 1;
      p(x+7,y-7-smoke*6,3,3,'rgba(220,220,220,.34)');
      p(x+9,y-11-smoke*7,4,4,'rgba(220,220,220,.2)');
      p(x+27,y-5-smoke*5,3,3,'rgba(220,220,220,.3)');
      // 中央锻炉与大铁砧
      p(x+13,y+25,15,14,'#332820');
      p(x+16,y+28,8,8,glow);
      p(x+17,y+29,6,6,'#ffd98a');
      p(x+20,y+23,9,3,'#4b4742'); p(x+22,y+21,5,3,'#645f57');
      // 右侧齿轮
      p(x+30,y+20,7,7,'#7d7568'); p(x+32,y+22,3,3,'#3e3a35');
      p(x+31,y+18,2,2,'#9d9485'); p(x+31,y+27,2,2,'#9d9485');
      p(x+35,y+21,2,2,'#9d9485'); p(x+28,y+21,2,2,'#9d9485');
      // 屋顶金饰与双旗
      p(x+11,y+9,8,5,'#c89a44'); p(x+14,y+10,2,3,'#ffe2a0');
      p(x+4,y+6,1,13,'#6b4a2f'); p(x+5,y+6,7,4,'#b84c3c');
      p(x+28,y+5,1,13,'#6b4a2f'); p(x+29,y+5,7,4,'#3f6f8c');
      break;
    }
    case 'trafficLight': {
      const a = lampAnchor(b);
      const d = LAMP_DIRS[clamp(b.dir !== undefined ? b.dir : a.side, 0, 3)];
      p(a.x-4, a.y-1, 8, 3, 'rgba(0,0,0,.24)');
      p(a.x-4, a.y, 8, 2, '#4e4e4e');
      p(a.x-1, a.y-26, 3, 26, '#5a6068');
      p(a.x, a.y-26, 1, 25, '#939aa4');
      const bx = a.x - 5, by = a.y - 42;
      p(bx, by, 10, 16, '#33383f');
      p(bx+1, by+1, 8, 14, '#14181d');
      const ph = Math.floor((Tt || 0) * 0.7) % 3;
      const dim = ['#5c1d1d', '#5c4a1a', '#1d4a26'];
      const lit = ['#ff4b4b', '#ffcc3a', '#3ee06a'];
      for(let li=0; li<3; li++){
        const on = ph === li;
        p(bx+3, by+2+li*4, 4, 4, on ? lit[li] : dim[li]);
        if(on) p(bx+2, by+1+li*4, 6, 6, 'rgba(255,255,220,.10)');
      }
      p(a.x-3, a.y-16, 6, 2, '#4a4f56');
      if(state.phase === 'night') p(bx-8, by-6, 26, 30, 'rgba(255,255,220,.05)');
      break;
    }
    case 'signpost': {
      const a = lampAnchor(b);
      const d = LAMP_DIRS[clamp(b.dir !== undefined ? b.dir : a.side, 0, 3)];
      p(a.x-4, a.y-1, 8, 3, 'rgba(0,0,0,.24)');
      p(a.x-2, a.y-20, 4, 20, '#8a5f36');
      p(a.x-1, a.y-20, 1, 19, '#b3884f');
      const bw = 32, bh = 17;
      const bx = Math.round(a.x - bw/2 + d.dx * 5);
      const by = Math.round(a.y - 38 + d.dy * 4);
      p(bx, by, bw, bh, '#7d5427');
      p(bx+1, by+1, bw-2, bh-2, '#d9b98a');
      p(bx+2, by+2, bw-4, bh-4, '#f0dcb4');
      p(bx, by+bh-2, bw, 2, '#8a5f36');
      const txt = String(b.customName || '').trim();
      if(txt){
        ctx.save();
        let fsz = 9;
        const setF = () => { ctx.font = 'bold ' + fsz + 'px "Microsoft YaHei",sans-serif'; };
        setF();
        while(fsz > 5 && ctx.measureText(txt).width > bw - 6){ fsz -= 0.5; setF(); }
        let cut = txt;
        while(cut.length > 1 && ctx.measureText(cut).width > bw - 6) cut = cut.slice(0, -1);
        ctx.fillStyle = '#4a2c10';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(cut, bx + bw/2, by + bh/2 + 1);
        ctx.restore();
        ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      } else {
        p(bx+4, by+5, bw-8, 2, '#b08a52');
        p(bx+4, by+10, bw-13, 2, '#b08a52');
      }
      break;
    }
    case 'lamp': {
      if(b.edge){
        const a = lampAnchor(b);
        const d = LAMP_DIRS[clamp(b.dir !== undefined ? b.dir : a.side, 0, 3)];
        // 灯柱立在路边，不铺满格子
        p(a.x-4, a.y-1, 8, 3, 'rgba(0,0,0,.24)');
        p(a.x-4, a.y, 8, 2, '#4e4e4e');
        p(a.x-1, a.y-22, 3, 22, '#666');
        p(a.x, a.y-22, 1, 21, '#9a9a9a');
        const hx = a.x + d.dx * 9;
        const hy = a.y - 22 + d.dy * 9;
        ctx.strokeStyle = '#666'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(a.x, a.y-21); ctx.lineTo(hx, hy); ctx.stroke();
        p(hx-4, hy-2, 8, 5, '#ffd76a');
        p(hx-3, hy-1, 6, 2, '#fff0b8');
        p(hx-1, hy-5, 2, 3, '#8d6b2f');
        if(state.phase === 'night') p(hx-6, hy-5, 12, 9, 'rgba(255,228,160,.12)');
      } else {
        p(x+16,y+12,3,20,'#5f5f5f');
        p(x+12,y+8,11,6,'#ffd76a');
        p(x+13,y+9,9,4,'#fff0b8');
        p(x+14,y+31,7,3,'#4f4f4f');
      }
      break;
    }
    case 'flower': {
      p(x+6,y+22,24,10,'#a9764a');
      p(x+7,y+23,22,2,'#8a5a3a');
      for(let i=0;i<3;i++){
        p(x+9+i*7,y+16,2,6,'#4f8f3f');
        p(x+7+i*7,y+13,6,4,['#f3b3c8','#ffe08a','#c9a0dc'][i]);
      }
      break;
    }
  }
  // 地图上不挂等级牌；点开建筑后，等级显示在右侧详情里
  if(b.id != null){
    if(state.selected === b.id){
      const pulse = (Math.sin(Tt * 5) + 1) / 2;
      ctx.strokeStyle = 'rgba(255,215,106,' + (.45 + pulse * .45) + ')';
      ctx.lineWidth = 2;
      ctx.strokeRect(x - 1, y - 1, w + 2, h + 2);
    }
    if(state.upgradeFlash && state.upgradeFlash.id === b.id && state.upgradeFlash.t > 0){
      const a = Math.min(1, state.upgradeFlash.t / 1.4);
      ctx.strokeStyle = 'rgba(255,230,120,' + (a * .95) + ')';
      ctx.lineWidth = 3;
      ctx.strokeRect(x - 3, y - 3, w + 6, h + 6);
    }
  }
}

/* 统一入口：本地坐标（0,0）烘焙 / 世界坐标直接画都行 */
function drawBuildingFull(b){
  drawBuilding(b);
}

if (typeof window !== 'undefined') {
  window.FullArt = { state, BUILD, SMALL_SHOPS, BUILD_CAT_OF, CROPS, DEFAULT_CROP, CLINIC_LEVELS, PROD_MAX_LEVEL,
    prodLevel, clinicLevel, drawFarmProduce, drawBuilding, drawBuildingFull, setArtTime: setArtTime2 };
}
})();
