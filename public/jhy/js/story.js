/**
 * 《镜花缘 · 序章》剧情状态机与文案表
 */

export const QUESTIONS = {
  "S01-Q1": {
    id: "S01-Q1",
    title: "喜差捧袍等着，只剩二十文怎么办？",
    limit: 0,
    timeout: -1,
    options: [
      { key: "1A", label: "掏十文请二位喝茶", flag: "TEN_COINS", next: "s01_TA" },
      { key: "1B", label: "只剩饭钱，改天请酒", flag: "HONEST_POOR", next: "s01_TB" },
      { key: "1C", label: "拿题字逼掌柜垫钱", flag: "INNKEEPER_PAY", next: "s01_TC" },
    ],
  },
  "S01-Q2": {
    id: "S01-Q2",
    title: "世家同科当众逼你摘花，怎么回？",
    limit: 0,
    timeout: -1,
    options: [
      { key: "2A", label: "指着杏花，借花点破", flag: "DAYA", next: "s01_AS" },
      { key: "2B", label: "抬出圣人，拿御赐压他", flag: "DAYB_BLUFF", next: "s01_B2" },
      { key: "2C", label: "低头赔笑，敬酒认个栽", flag: "DAYC_YIELD", next: "s01_C2" },
    ],
  },
  "S01-Q3": {
    id: "S01-Q3",
    title: "王家给银宅又挡崔家，接不接？",
    limit: 0,
    timeout: -1,
    options: [
      { key: "3A", label: "接下红帖，应了这亲事", flag: "reply-d", next: "s01_SA" },
      { key: "3B", label: "我有妻女，这帖不能收", flag: "reply-c", next: "s01_SB" },
      { key: "3C", label: "拿酒泼地契，我不卖！", flag: "reply-b", next: "s01_SC" },
    ],
  },
  "S02-Q1": {
    id: "S02-Q1",
    title: "羽林卫举链锁你进死牢，怎么办？",
    limit: 8.0,
    timeout: 3,
    options: [
      { key: "1A", label: "老实戴链，跟他们走", flag: "CALM", next: "s02_chains" },
      { key: "1B", label: "扑过去求周兄作证！", flag: "BEGGED_ZHOU", next: "s02_beg" },
      { key: "1C", label: "不服！跪雨里求见圣人", flag: "RESIST", next: "s02_AC" },
    ],
    timeoutNext: "s02_lateCloak",
  },
  "S02-Q2": {
    id: "S02-Q2",
    title: "推官拿妻女逼你按手印，怎么办？",
    limit: 0,
    timeout: -1,
    options: [
      { key: "2A", label: "我认了，求他放过妻女", flag: "CONFESS", next: "s02_sign" },
      { key: "2B", label: "我没谋反，宁死不画！", flag: "HOLD", next: "s02_resist" },
      { key: "2C", label: "扑上去，把家书抢回来！", flag: "GRAB", next: "s02_cage" },
    ],
  },
  "S02-Q2b": {
    id: "S02-Q2b",
    title: "崔景衡隔栅扔进半块灰饼，吃不吃？",
    limit: 0,
    timeout: -1,
    options: [
      { key: "A", label: "抓起灰饼，硬咽下去", flag: "ATE", next: "s02_cakeE" },
      { key: "B", label: "饿死不吃，一脚踢出去", flag: "KICKED", next: "s02_cakeK" },
    ],
  },
  "S02-Q2c": {
    id: "S02-Q2c",
    title: "推官端来一碗热面，先吃不吃？",
    limit: 0,
    timeout: -1,
    options: [
      { key: "A", label: "先扒两口，留命要紧", flag: "ATE", next: "s02_soupE" },
      { key: "B", label: "推开热碗，绝不低头", flag: "REFUSED", next: "s02_soupR" },
    ],
  },
  "S02-Q3": {
    id: "S02-Q3",
    title: "推官拿保官逼你写恩公，写不写？",
    limit: 0,
    timeout: -1,
    options: [
      { key: "3A", label: "写吧，保官接妻女要紧", flag: "BETRAY", next: "s02_CA" },
      { key: "3B", label: "瞎编个假铺子先糊弄", flag: "FAKE", next: "s02_CB" },
      { key: "3C", label: "扫翻毛笔，宁死不卖友", flag: "SWEEP", next: "s02_CC" },
    ],
  },
};

export const BE_SPECS = {
  抗旨折骨: {
    code: "结局 01",
    title: "抗旨折骨",
    verdict: "当街喊冤以为能惊动圣听，却忘了签下锁拿旨意的，正是圣人亲手提的朱笔。",
    speaker: "传旨官",
    avatar: "chuanzhi",
    line: "旨意落了御印，闹得越响，死得越快。拖走。",
    echoAudio: null,
    rewindLabel: "回到端门雨中",
    rewindTarget: { node: "s02_gate", start: 0 },
  },
  画押即斩: {
    code: "结局 02",
    title: "画押即斩",
    verdict: "谋反罪名从没有一人扛下的慈悲，推事院的供状按完，就是全家催命符。",
    speaker: "推官",
    avatar: "tuiguan",
    line: "多谢唐探花体谅本官辛苦。这枚红指印一落，岭南那头也省得跑腿了。",
    echoAudio: null,
    rewindLabel: "回到公堂逼供",
    rewindTarget: { node: "s02_judge", start: 0 },
  },
  焦信铁笼: {
    code: "结局 03",
    title: "焦信铁笼",
    verdict: "锁在刑架上拿命硬扑，抢不回半纸家书，只替酷吏递了上大刑的把柄。",
    speaker: "推官",
    avatar: "tuiguan",
    line: "一封破家书就叫你丢了体面。押回铁笼，看他的骨头硬，还是炭火硬。",
    echoAudio: null,
    rewindLabel: "回到公堂逼供",
    rewindTarget: { node: "s02_judge", start: 0 },
  },
  再没醒来: {
    code: "结局 04",
    title: "再没醒来",
    verdict: "丽景门里最温柔的催命符，是浑身发冷时那一刻只想睡过去的念头。",
    speaker: "林氏幻听",
    avatar: "tang_ao",
    line: "以亭，天冷了，别在外面睡着……小山还等着看你画的牡丹呢……",
    echoAudio: null,
    rewindLabel: "再撑一次",
    rewindTarget: { node: "s02_resist", start: 83.5 },
  },
  硬骨饿死鬼: {
    code: "结局 05",
    title: "硬骨饿死鬼",
    verdict: "宁死不咽仇人扔来的半块脏饼，骨气很俊，却硬生生饿死在了丽景门大牢里。乱世里想活着算总账，总得先吞下一口活命食。",
    speaker: "老狱卒",
    avatar: "yuzu",
    line: "傻书生，这牢里最不值钱的就是骨气。那半块灰饼但凡咽下去，也不至于卷草席。",
    echoAudio: null,
    rewindLabel: "回到第十日 · 灰饼",
    rewindTarget: { node: "s02_breadWait", start: 0, firstEntry: false },
  },
  卖友换官: {
    code: "结局 06",
    title: "卖友换官",
    verdict: "换来这一纸九品官身，往后余生咽下的全是故人与恩公的血。",
    speaker: "唐敖",
    avatar: "tang_ao",
    line: "官袍穿在身上了，可每次闭上眼，满手都是老药翁和骆家的血。",
    echoAudio: "echo_maiyou.m4a",
    rewindLabel: "回到暗室问供",
    rewindTarget: { node: "s02_pen", start: 0 },
  },
  弄巧成拙: {
    code: "结局 07",
    title: "弄巧成拙",
    verdict: "在推事院酷吏面前瞎编假话耍聪明，等于亲口替自己招了我真知情。",
    speaker: "推官",
    avatar: "tuiguan",
    line: "海丰哪来的什么赵家咸鱼栈。既然急着替人打掩护，铁钳下慢慢招吧。",
    echoAudio: "echo_nongqiao.m4a",
    rewindLabel: "回到暗室问供",
    rewindTarget: { node: "s02_pen", start: 0 },
  },
  红线封口: {
    code: "结局 08",
    title: "红线封口",
    verdict: "春宴贪一时富贵瞒妻应亲，走出大牢那天，便成了豪门最急着除掉的晦气活口。",
    speaker: "王管事",
    avatar: "guanshi",
    line: "唐公子别怪老奴心狠。我家小姐要嫁的是探花郎，不是刚出制狱的废人。",
    echoAudio: null,
    rewindLabel: "回春宴改选红帖",
    rewindTarget: { node: "s01_BF", start: 23.8 },
  },
};

const SETTLEMENT_ARCHETYPES = [
  {
    test: (f) => f.card_reply === "reply-b",
    stamp: "宁折不弯",
    subtitle: "一杯春酒泼权贵，半生风骨压黑牢",
    colophon: "青衫换绿袍只半日，可脊梁没弯过半分。",
    views: [
      { speaker: "周承简", quote: "那晚他把酒泼在王家地契上，我手心全是汗。换了我，绝不敢这么活。" },
      { speaker: "丽景门推官", quote: "断食两日还敢扫翻本官的笔。这种硬骨头，押回岭南也未必肯低头。" },
    ],
  },
  {
    test: (f) => f.FLAG_TIP_STYLE === "INNKEEPER_PAY",
    stamp: "忍锋藏刃",
    subtitle: "该狠时狠，该咽时咽",
    colophon: "留得一条命出丽景门，往后的账慢慢算。",
    views: [
      { speaker: "城南客栈掌柜", quote: "嘴上温文尔雅，转头就拿一块匾额逼我掏出一贯钱。这穷书生不好惹。" },
      { speaker: "崔景衡", quote: "连沾灰的饼都面不改色咽得下去。放他活着出洛阳，日后怕是个祸患。" },
    ],
  },
  {
    test: (f) => f.choice_feast_counter === "DAYB_BLUFF",
    stamp: "少年气盛",
    subtitle: "一句妄言撞铁板，误把毒蛇当恩公",
    colophon: "吃过一次嘴快的亏，才懂官场水有多深。",
    views: [
      { speaker: "崔景衡", quote: "春宴上顺手替他解了一次围，就真把我当恩人。这种初出茅庐的书生，最好摆布。" },
      { speaker: "周承简", quote: "那日他搬出圣人差点惹出大祸，我急得手心冒汗。幸亏后来大牢里总算扛住了。" },
    ],
  },
  {
    test: (f) => f.choice_feast_counter === "DAYC_YIELD",
    stamp: "委曲求全",
    subtitle: "春宴低头避风头，却叫寒门冷了心",
    colophon: "退一步未必换来太平，有些腰弯下去就难再挺直。",
    views: [
      { speaker: "周承简", quote: "春宴上他冲世家低头赔笑那一刻，满桌寒门都替他憋屈。好在进了死牢，脊梁终究没断。" },
      { speaker: "关中世家同科", quote: "原本以为是个不好惹的硬骨头，没成想两句话就敬酒服软，寒门探花也不过如此。" },
    ],
  },
  {
    test: (f) => f.FLAG_DUANMEN === "BEGGED_ZHOU",
    stamp: "犹念旧情",
    subtitle: "泥泞里伸过手，才看清谁会抽袖",
    colophon: "一场端门大雨，把旧交情冲得干干净净。",
    views: [
      { speaker: "周承简", quote: "端门外我掰开他手指那一下，这辈子睡不安稳。以亭，别怪我贪生。" },
      { speaker: "城南小吏", quote: "都进死牢前还惦记着旧友拉一把，读书人那点热心肠，在洛阳最容易伤己。" },
    ],
  },
  {
    test: () => true,
    stamp: "守心而行",
    subtitle: "十一年寒窗一场梦，唯留赤心归岭南",
    colophon: "掌心冷雨未干，好在腰间玉牌还在，南归河源。",
    views: [
      { speaker: "报喜小吏", quote: "衣袋里统共二十文钱，说话却大大方方，看着就像个正经清官坯子。" },
      { speaker: "丽景门推官", quote: "拿妻女逼他也不画押，拿官位诱他也不卖友。可惜生错了时候。" },
    ],
  },
];

const TRACE_LINES = {
  TEN_COINS: "喜差上门时，掏出一半饭钱体面请茶。",
  HONEST_POOR: "兜里只剩二十文，大大方方约喜差领俸再请酒。",
  INNKEEPER_PAY: "拿探花匾额反将一军，逼势利掌柜当街掏出一贯喜钱。",
  DAYA: "春宴上指着早春杏花借花点破，当众呛得世家同科哑口无言。",
  DAYB_BLUFF: "春宴上搬出圣人压人反被扣帽，险些下不来台，错把崔景衡解围当了真恩情。",
  DAYC_YIELD: "春宴上顾忌世家低头赔笑认栽，躲过一时冲突，却叫满桌寒门暗暗失望。",
  "reply-b": "春宴上酒泼豪门地契，彻底不留退路。",
  "reply-c": "当众婉拒豪门重金红帖，守住了河源妻女。",
  CAKE_ATE: "大牢第十日忍辱咽下沾灰胡饼，硬撑出了一条活路。",
};

export function computePrologueSettlement(answers) {
  const q1 = QUESTIONS["S01-Q1"].options[answers["S01-Q1"] ?? 0];
  const q2 = QUESTIONS["S01-Q2"].options[answers["S01-Q2"] ?? 0];
  const q3 = QUESTIONS["S01-Q3"].options[answers["S01-Q3"] ?? 1];
  const s2q1 = answers["S02-Q1"] === 1 ? "BEGGED_ZHOU" : answers["S02-Q1"] === 3 ? "TIMEOUT" : "CALM";
  const flags = {
    FLAG_TIP_STYLE: q1?.flag || "TEN_COINS",
    choice_feast_counter: q2?.flag || "DAYA",
    card_reply: q3?.flag || "reply-c",
    FLAG_DUANMEN: s2q1,
    FLAG_CUI_CAKE: "ATE",
  };
  const arch = SETTLEMENT_ARCHETYPES.find((a) => a.test(flags)) || SETTLEMENT_ARCHETYPES[SETTLEMENT_ARCHETYPES.length - 1];
  const traces = [
    TRACE_LINES[flags.choice_feast_counter],
    TRACE_LINES[flags.FLAG_TIP_STYLE],
    TRACE_LINES[flags.card_reply],
    TRACE_LINES.CAKE_ATE,
  ].filter(Boolean).slice(0, 3);
  return {
    chapterTitle: "序章 · 完",
    stamp: arch.stamp,
    subtitle: arch.subtitle,
    colophon: arch.colophon,
    views: arch.views,
    traces,
  };
}

/**
 * All playable nodes in Prologue v2.
 * Each node defines its media file, subtitles key, speed/seek rules, QTEs, choice triggers, and routing.
 */
export const NODES = {
  // === 第一场 · 洛城春宴 ===
  s01_hwar: {
    file: "s01_hwar.mp4",
    subKey: "s01_hwar",
    scene: 1,
    next: () => "s01_J",
    lookahead: () => ["s01_J"],
  },
  s01_J: {
    file: "s01_J.mp4",
    subKey: "s01_J",
    scene: 1,
    qte: { type: "jade", at: 22.208, duration: 3.5, holdAudio: "s01_J_hold.m4a" },
    next: () => "s01_WK",
    lookahead: () => ["s01_WK"],
  },
  s01_WK: {
    file: "s01_WK.mp4",
    subKey: "s01_WK",
    scene: 1,
    choiceOnEnd: "S01-Q1",
    waitLoop: { file: "s01_WK_wait.mp4", audio: "s01_WK_wait.m4a" },
    lookahead: () => ["s01_WK_wait.mp4", "s01_TA", "s01_TB", "s01_TC"],
  },
  s01_TA: {
    file: "s01_TA.mp4",
    subKey: "s01_TA",
    scene: 1,
    next: () => "s01_AT",
    lookahead: () => ["s01_AT", "s01_JL"],
  },
  s01_TB: {
    file: "s01_TB.mp4",
    subKey: "s01_TB",
    scene: 1,
    next: () => "s01_AT",
    lookahead: () => ["s01_AT", "s01_JL"],
  },
  s01_TC: {
    file: "s01_TC.mp4",
    subKey: "s01_TC",
    scene: 1,
    next: () => "s01_CT",
    lookahead: () => ["s01_CT", "s01_JL"],
  },
  s01_AT: {
    file: "s01_AT.mp4",
    subKey: "s01_AT",
    scene: 1,
    next: () => "s01_JL",
    lookahead: () => ["s01_JL"],
  },
  s01_CT: {
    file: "s01_CT.mp4",
    subKey: "s01_CT",
    scene: 1,
    next: () => "s01_JL",
    lookahead: () => ["s01_JL"],
  },
  s01_JL: {
    file: "s01_JL.mp4",
    subKey: "s01_JL",
    scene: 1,
    qte: { type: "latch", at: 0.958, resumeAt: 1.083, duration: 3.4, holdAudio: "s01_JL_hold.m4a" },
    next: () => "s01_P_P05",
    lookahead: () => ["s01_P_P05", "s01_G"],
  },
  s01_P_P05: {
    file: "s01_P_P05.mp4",
    subKey: "s01_P_P05",
    scene: 1,
    next: () => "s01_G",
    lookahead: () => ["s01_G"],
  },
  s01_G: {
    file: "s01_G.mp4",
    subKey: "s01_G",
    scene: 1,
    cuiNameplate: { start: 36.125, end: 38.625 },
    choiceAt: 72.875,
    choiceId: "S01-Q2",
    waitLoop: { file: "s01_G_wait.mp4", audio: "s01_G_wait.m4a" },
    lookahead: () => ["s01_G_wait.mp4", "s01_AS", "s01_B2", "s01_C2"],
  },
  s01_AS: {
    file: "s01_AS.mp4",
    subKey: "s01_AS",
    scene: 1,
    next: () => "s01_D",
    lookahead: () => ["s01_D", "s01_R"],
  },
  s01_D: {
    file: "s01_D.mp4",
    subKey: "s01_D",
    scene: 1,
    next: () => ({ node: "s01_R", start: 0.0 }),
    lookahead: () => ["s01_R", "s01_BF"],
  },
  s01_B2: {
    file: "s01_B2.mp4",
    subKey: "s01_B2",
    scene: 1,
    next: () => ({ node: "s01_R", start: 1.0 }),
    lookahead: () => ["s01_R", "s01_BF"],
  },
  s01_C2: {
    file: "s01_C2.mp4",
    subKey: "s01_C2",
    scene: 1,
    next: () => ({ node: "s01_R", start: 1.0 }),
    lookahead: () => ["s01_R", "s01_BF"],
  },
  s01_R: {
    file: "s01_R.mp4",
    subKey: "s01_R",
    scene: 1,
    next: () => "s01_BF",
    lookahead: () => ["s01_BF"],
  },
  s01_BF: {
    file: "s01_BF.mp4",
    subKey: "s01_BF",
    scene: 1,
    choiceAt: 24.0,
    choiceId: "S01-Q3",
    waitLoop: { file: "s01_BF_wait.mp4", audio: "s01_BF_wait.m4a" },
    lookahead: () => ["s01_BF_wait.mp4", "s01_SA", "s01_SB", "s01_SC"],
  },
  s01_SA: {
    file: "s01_SA.mp4",
    subKey: "s01_SA",
    scene: 1,
    witnessBadge: { start: 23.542, end: 26.542 },
    next: () => "s01_DV",
    lookahead: () => ["s01_DV"],
  },
  s01_SB: {
    file: "s01_SB.mp4",
    subKey: "s01_SB",
    scene: 1,
    next: () => "s01_DV",
    lookahead: () => ["s01_DV"],
  },
  s01_SC: {
    file: "s01_SC.mp4",
    subKey: "s01_SC",
    scene: 1,
    next: () => "s01_DV",
    lookahead: () => ["s01_DV"],
  },
  s01_DV: {
    file: "s01_DV.mp4",
    subKey: "s01_DV",
    scene: 1,
    next: () => "s01_Y",
    lookahead: () => ["s01_Y", "s01_RM"],
  },
  s01_Y: {
    file: "s01_Y.mp4",
    subKey: "s01_Y",
    scene: 1,
    next: () => "s01_RM",
    lookahead: () => ["s01_RM", "s01_N"],
  },
  s01_RM: {
    file: "s01_RM.mp4",
    subKey: "s01_RM",
    scene: 1,
    next: () => "s01_N",
    lookahead: () => ["s01_N", "s02_rain"],
  },
  s01_N: {
    file: "s01_N.mp4",
    subKey: null,
    scene: 1,
    next: () => "s02_rain",
    lookahead: () => ["s02_rain"],
  },

  // === 第二场 · 端门骤雨与丽景门大牢 ===
  s02_rain: {
    file: "s02_rain.mp4",
    subKey: "s02_rain",
    scene: 2,
    next: () => "s02_gate",
    lookahead: () => ["s02_gate", "s02_chains", "s02_beg", "s02_AC", "s02_lateCloak"],
  },
  s02_gate: {
    file: "s02_gate.mp4",
    subKey: null,
    scene: 2,
    forceOneX: true,
    unseekable: true,
    immediateChoice: "S02-Q1",
    loopCount: 2, // 4s x 2 = 8s
    lookahead: () => ["s02_chains", "s02_beg", "s02_AC", "s02_lateCloak"],
  },
  s02_AC: {
    file: "s02_AC.mp4",
    subKey: "s02_AC",
    scene: 2,
    ending: "抗旨折骨",
    lookahead: () => [],
  },
  s02_chains: {
    file: "s02_chains.mp4",
    subKey: "s02_chains",
    scene: 2,
    next: (ans) => ({ node: ans["S01-Q3"] === 0 ? "s02_hide" : "s02_west", start: 0 }),
    lookahead: (ans) => [ans["S01-Q3"] === 0 ? "s02_hide" : "s02_west"],
  },
  s02_beg: {
    file: "s02_beg.mp4",
    subKey: "s02_beg",
    scene: 2,
    next: (ans) => ({ node: ans["S01-Q3"] === 0 ? "s02_hide" : "s02_west", start: 0 }),
    lookahead: (ans) => [ans["S01-Q3"] === 0 ? "s02_hide" : "s02_west"],
  },
  s02_lateCloak: {
    file: "s02_lateCloak.mp4",
    subKey: null,
    scene: 2,
    next: (ans) => ({ node: ans["S01-Q3"] === 0 ? "s02_hide" : "s02_west", start: 58800 / 44100 }),
    lookahead: (ans) => [ans["S01-Q3"] === 0 ? "s02_hide" : "s02_west"],
  },
  s02_west: {
    file: "s02_west.mp4",
    subKey: null,
    scene: 2,
    next: (ans) => {
      const r = ans["S02-Q1"] === 1 ? "B" : ans["S02-Q1"] === 3 ? "T" : "A";
      return `s02_cell${r}`;
    },
    lookahead: (ans) => {
      const r = ans["S02-Q1"] === 1 ? "B" : ans["S02-Q1"] === 3 ? "T" : "A";
      return [`s02_cell${r}`, "s02_court_chain"];
    },
  },
  s02_hide: {
    file: "s02_hide.mp4",
    subKey: null,
    scene: 2,
    next: (ans) => {
      const r = ans["S02-Q1"] === 1 ? "B" : ans["S02-Q1"] === 3 ? "T" : "A";
      return `s02_cell${r}P`;
    },
    lookahead: (ans) => {
      const r = ans["S02-Q1"] === 1 ? "B" : ans["S02-Q1"] === 3 ? "T" : "A";
      return [`s02_cell${r}P`, "s02_court_chain"];
    },
  },
  s02_cellA: { file: "s02_cellA.mp4", subKey: "s02_cellA", scene: 2, next: () => "s02_court_chain", lookahead: () => ["s02_court_chain"] },
  s02_cellAP: { file: "s02_cellAP.mp4", subKey: "s02_cellAP", scene: 2, next: () => "s02_court_chain", lookahead: () => ["s02_court_chain"] },
  s02_cellB: { file: "s02_cellB.mp4", subKey: "s02_cellB", scene: 2, next: () => "s02_court_chain", lookahead: () => ["s02_court_chain"] },
  s02_cellBP: { file: "s02_cellBP.mp4", subKey: "s02_cellBP", scene: 2, next: () => "s02_court_chain", lookahead: () => ["s02_court_chain"] },
  s02_cellT: { file: "s02_cellT.mp4", subKey: "s02_cellT", scene: 2, next: () => "s02_court_chain", lookahead: () => ["s02_court_chain"] },
  s02_cellTP: { file: "s02_cellTP.mp4", subKey: "s02_cellTP", scene: 2, next: () => "s02_court_chain", lookahead: () => ["s02_court_chain"] },

  s02_court_chain: {
    file: "s02_court_chain.mp4",
    subKey: "s02_court_chain",
    scene: 2,
    next: () => "s02_judge",
    lookahead: () => ["s02_judge", "s02_sign", "s02_resist", "s02_cage"],
  },
  s02_judge: {
    file: "s02_judge.mp4",
    subKey: null,
    scene: 2,
    loop: true,
    unseekable: true,
    forceOneX: true,
    immediateChoice: "S02-Q2",
    lookahead: () => ["s02_sign", "s02_resist", "s02_cage"],
  },
  s02_sign: { file: "s02_sign.mp4", subKey: "s02_sign", scene: 2, ending: "画押即斩", lookahead: () => [] },
  s02_cage: { file: "s02_cage.mp4", subKey: "s02_cage", scene: 2, ending: "焦信铁笼", lookahead: () => [] },

  s02_resist: {
    file: "s02_resist.mp4",
    subKey: "s02_resist",
    scene: 2,
    qte: { type: "wall", lockOneXAt: 83.5, startAt: 86.0, endAt: 96.35, holdTarget: 2.6, decayDuration: 0.2 },
    next: () => "s02_gripF", // Reaching EOF without completing wall hold -> gripF
    qteWinNext: "s02_gripA",
    lookahead: () => ["s02_gripA", "s02_gripF"],
  },
  s02_gripA: {
    file: "s02_gripA.mp4",
    subKey: "s02_gripA",
    scene: 2,
    next: () => "s02_visit",
    lookahead: () => ["s02_visit", "s02_bread"],
  },
  s02_gripF: {
    file: "s02_gripF.mp4",
    subKey: "s02_gripF",
    scene: 2,
    ending: "再没醒来",
    lookahead: () => [],
  },
  s02_visit: {
    file: "s02_visit.mp4",
    subKey: "s02_visit",
    scene: 2,
    next: () => "s02_bread",
    lookahead: () => ["s02_bread", "s02_breadWait"],
  },
  s02_bread: {
    file: "s02_bread.mp4",
    subKey: "s02_bread",
    scene: 2,
    next: () => ({ node: "s02_breadWait", start: 0, firstEntry: true }),
    lookahead: () => ["s02_breadWait", "s02_cakeE", "s02_cakeK"],
  },
  s02_breadWait: {
    file: "s02_breadWait.mp4",
    subKey: null,
    scene: 2,
    loop: true,
    unseekable: true,
    forceOneX: true,
    immediateChoice: "S02-Q2b",
    firstEntryAudio: { file: "s02_bread_growl.m4a", delaySec: 0.48 },
    lookahead: () => ["s02_cakeE", "s02_cakeK"],
  },
  // 吃灰饼继续主线，踢开灰饼直接进入饿死结局
  s02_cakeE: {
    file: "s02_cakeE.mp4",
    subKey: "s02_cakeE",
    scene: 2,
    next: () => "s02_cheek_debt_ink",
    lookahead: () => ["s02_cheek_debt_ink"],
  },
  s02_cakeK: {
    file: "s02_cakeK.mp4",
    subKey: "s02_cakeK",
    scene: 2,
    next: () => "s02_CN",
    lookahead: () => ["s02_CN"],
  },
  s02_CN: {
    file: "s02_CN.mp4",
    subKey: "s02_CN",
    scene: 2,
    ending: "硬骨饿死鬼",
    lookahead: () => [],
  },
  s02_cheek_debt_ink: {
    file: "s02_cheek_debt_ink.mp4",
    subKey: "s02_cheek_debt_ink",
    scene: 2,
    next: () => "s02_pushA",
    lookahead: () => ["s02_pushA", "s02_soupE", "s02_soupR"],
  },
  s02_pushA: {
    file: "s02_pushA.mp4",
    subKey: "s02_pushA",
    scene: 2,
    choiceAt: 7.5,
    choiceId: "S02-Q2c",
    loopFrom: 7.5,
    lookahead: () => ["s02_soupE", "s02_soupR"],
  },
  s02_soupE: {
    file: "s02_soupE.mp4",
    subKey: null,
    scene: 2,
    next: () => "s02_thought",
    lookahead: () => ["s02_thought", "s02_pen"],
  },
  s02_soupR: {
    file: "s02_soupR.mp4",
    subKey: null,
    scene: 2,
    next: () => "s02_thought",
    lookahead: () => ["s02_thought", "s02_pen"],
  },
  s02_thought: {
    file: "s02_thought.mp4",
    subKey: "s02_thought",
    scene: 2,
    next: () => "s02_pen",
    lookahead: () => ["s02_pen", "s02_CA", "s02_CB", "s02_CC"],
  },
  s02_pen: {
    file: "s02_pen.mp4",
    subKey: null,
    scene: 2,
    loop: true,
    unseekable: true,
    forceOneX: true,
    choiceAt: 1.5,
    choiceId: "S02-Q3",
    lookahead: () => ["s02_CA", "s02_CB", "s02_CC"],
  },
  s02_CA: {
    file: "s02_CA.mp4",
    subKey: "s02_CA",
    scene: 2,
    intertitleAfter: { text: "两个多月后 · 初夏", duration: 2.0, next: "s02_boots" },
    lookahead: () => ["s02_boots"],
  },
  s02_boots: {
    file: "s02_boots.mp4",
    subKey: "s02_boots",
    scene: 2,
    ending: "卖友换官",
    lookahead: () => [],
  },
  s02_CB: {
    file: "s02_CB.mp4",
    subKey: "s02_CB",
    scene: 2,
    ending: "弄巧成拙",
    lookahead: () => [],
  },
  // 拒供硬扛后进入宣敕开释流程
  s02_CC: {
    file: "s02_CC.mp4",
    subKey: "s02_CC",
    scene: 2,
    next: () => "s02_release_chain",
    lookahead: () => ["s02_release_chain"],
  },
  s02_release_chain: {
    file: "s02_release_chain.mp4",
    subKey: "s02_release_chain",
    scene: 2,
    next: (ans) => (ans["S01-Q3"] === 0 ? "s02_seal_chain" : "voyage"),
    lookahead: (ans) => (ans["S01-Q3"] === 0 ? ["s02_seal_chain"] : ["voyage"]),
  },
  s02_seal_chain: {
    file: "s02_seal_chain.mp4",
    subKey: "s02_seal_chain",
    scene: 2,
    ending: "红线封口",
    lookahead: () => [],
  },
  voyage: {
    file: "voyage_base.mp4",
    subKey: null, // Dynamic by S01-Q1: voyage_1A (S01-Q1===2) vs voyage_1B (S01-Q1===0,1)
    scene: 3,
    isVoyage: true,
    forceOneX: true,
    prologueSettlement: true,
    lookahead: () => [],
  },
};

/**
 * 《借光》终曲动态玩家回忆叠加配置
 */
export function getVoyagePlan(answers) {
  const q1 = answers["S01-Q1"] ?? 0;
  const q2 = answers["S01-Q2"] ?? 0;
  const q3 = answers["S01-Q3"] === 2 ? 2 : 1;
  const gate = [0, 1, 3].includes(answers["S02-Q1"]) ? answers["S02-Q1"] : 0;
  const soup = answers["S02-Q2c"] === 1 ? 1 : 0;

  const videoOverlays = [];
  if (q2 === 1) videoOverlays.push({ slot: "S01-Q2", variant: "1", start: 27.5, end: 28.25, file: "voyage_ov_q2_1.mp4" });
  if (q2 === 2) videoOverlays.push({ slot: "S01-Q2", variant: "2", start: 27.5, end: 28.25, file: "voyage_ov_q2_2.mp4" });
  if (q3 === 2) videoOverlays.push({ slot: "S01-Q3", variant: "2", start: 28.25, end: 29.0, file: "voyage_ov_q3_2.mp4" });
  if (gate === 1) videoOverlays.push({ slot: "S02-Q1", variant: "1", start: 79.5, end: 82.5, file: "voyage_ov_gate_1.mp4" });
  if (gate === 3) videoOverlays.push({ slot: "S02-Q1", variant: "3", start: 79.5, end: 82.5, file: "voyage_ov_gate_3.mp4" });
  if (soup === 1) videoOverlays.push({ slot: "S02-Q2c", variant: "1", start: 88.0, end: 90.5, file: "voyage_ov_soup_1.mp4" });
  if (q1 === 2) videoOverlays.push({ slot: "S01-Q1", variant: "2", start: 90.5, end: 103.458, file: "voyage_ov_q1_2.mp4" });

  const audioOverlays = [
    gate === 0
      ? { slot: "S02-Q1", start: 81.05, end: 81.75, file: "voyage_snd_gate_0.m4a" }
      : gate === 1
      ? { slot: "S02-Q1", start: 81.57, end: 82.24, file: "voyage_snd_gate_1.m4a" }
      : { slot: "S02-Q1", start: 81.96, end: 82.5, file: "voyage_snd_gate_3.m4a" },
    q1 === 2
      ? { slot: "S01-Q1", start: 90.5, end: 103.56, file: "voyage_snd_q1_2.m4a" }
      : { slot: "S01-Q1", start: 90.5, end: 103.46, file: "voyage_snd_q1_01.m4a" },
  ];

  return {
    subKey: q1 === 2 ? "voyage_1A" : "voyage_1B",
    slots: { q1, q2, q3, gate, cake: 0, soup },
    videoOverlays,
    audioOverlays,
  };
}

/**
 * Clean Prologue-only Storyline tabs (ZERO dev tags, ZERO Chapter 1/2 placeholders).
 */
export const STORYLINE_TABS = [
  {
    id: "s01",
    label: "第一场 · 洛城春宴",
    cards: [
      {
        title: "洛阳开篇",
        note: "天授二年 · 太平底下",
        jump: { node: "s01_hwar", start: 0, answers: {} },
      },
      {
        title: "放榜抢玉",
        note: "登科当日 · 护住妻玉",
        jump: { node: "s01_J", start: 0, answers: {} },
      },
      {
        title: QUESTIONS["S01-Q1"].title,
        note: "金榜题名 · 喜差上门",
        jump: { node: "s01_WK", start: 0, answers: {} },
        options: [
          { label: "掏十文请二位喝茶", jump: { node: "s01_TA", start: 0, answers: { "S01-Q1": 0 } } },
          { label: "只剩饭钱，改天请酒", jump: { node: "s01_TB", start: 0, answers: { "S01-Q1": 1 } } },
          { label: "拿题字逼掌柜垫钱", jump: { node: "s01_TC", start: 0, answers: { "S01-Q1": 2 } } },
        ],
      },
      {
        title: "落闩读家书",
        note: "换袍赴春宴",
        jump: { node: "s01_JL", start: 0, answers: { "S01-Q1": 0 } },
      },
      {
        title: QUESTIONS["S01-Q2"].title,
        note: "洛城春宴 · 当众交锋",
        jump: { node: "s01_G", start: 0, answers: { "S01-Q1": 0 } },
        options: [
          { label: "指着杏花，借花点破", jump: { node: "s01_AS", start: 0, answers: { "S01-Q1": 0, "S01-Q2": 0 } } },
          { label: "抬出圣人，拿御赐压他", jump: { node: "s01_B2", start: 0, answers: { "S01-Q1": 0, "S01-Q2": 1 } } },
          { label: "低头赔笑，敬酒认个栽", jump: { node: "s01_C2", start: 0, answers: { "S01-Q1": 0, "S01-Q2": 2 } } },
        ],
      },
      {
        title: QUESTIONS["S01-Q3"].title,
        note: "王家递帖 · 重金诱亲",
        jump: { node: "s01_BF", start: 0, answers: { "S01-Q1": 0, "S01-Q2": 0 } },
        options: [
          { label: "接下红帖，应了这亲事", jump: { node: "s01_SA", start: 0, answers: { "S01-Q1": 0, "S01-Q2": 0, "S01-Q3": 0 } } },
          { label: "我有妻女，这帖不能收", jump: { node: "s01_SB", start: 0, answers: { "S01-Q1": 0, "S01-Q2": 0, "S01-Q3": 1 } } },
          { label: "拿酒泼地契，我不卖！", jump: { node: "s01_SC", start: 0, answers: { "S01-Q1": 0, "S01-Q2": 0, "S01-Q3": 2 } } },
        ],
      },
      {
        title: "暮宴失言 · 晨起赴端门",
        note: "旧事重提 · 骤雨将至",
        jump: { node: "s01_DV", start: 0, answers: { "S01-Q1": 0, "S01-Q2": 0, "S01-Q3": 1 } },
      },
    ],
  },
  {
    id: "s02",
    label: "第二场 · 端门骤雨与大牢",
    cards: [
      {
        title: "卯正听旨",
        note: "端门骤雨 · 晴天霹雳",
        jump: { node: "s02_rain", start: 0, answers: { "S01-Q1": 0, "S01-Q2": 0, "S01-Q3": 1 } },
      },
      {
        title: QUESTIONS["S02-Q1"].title,
        note: "羽林卫锁拿 · 八息决断",
        jump: { node: "s02_gate", start: 0, answers: { "S01-Q1": 0, "S01-Q2": 0, "S01-Q3": 1 } },
        options: [
          { label: "老实戴链，跟他们走", jump: { node: "s02_chains", start: 0, answers: { "S01-Q1": 0, "S01-Q2": 0, "S01-Q3": 1, "S02-Q1": 0 } } },
          { label: "扑过去求周兄作证！", jump: { node: "s02_beg", start: 0, answers: { "S01-Q1": 0, "S01-Q2": 0, "S01-Q3": 1, "S02-Q1": 1 } } },
          { label: "不服！跪雨里求见圣人", ending: "抗旨折骨", jump: { node: "s02_AC", start: 0, answers: { "S01-Q1": 0, "S01-Q2": 0, "S01-Q3": 1, "S02-Q1": 2 } } },
          { label: "愣在雨里（超时）", jump: { node: "s02_lateCloak", start: 0, answers: { "S01-Q1": 0, "S01-Q2": 0, "S01-Q3": 1, "S02-Q1": 3 } } },
        ],
      },
      {
        title: "死牢初夜 · 公堂一审",
        note: "丽景门制狱",
        jump: { node: "s02_court_chain", start: 0, answers: { "S01-Q1": 0, "S01-Q2": 0, "S01-Q3": 1, "S02-Q1": 0 } },
      },
      {
        title: QUESTIONS["S02-Q2"].title,
        note: "悬腕逼供",
        jump: { node: "s02_judge", start: 0, answers: { "S01-Q1": 0, "S01-Q2": 0, "S01-Q3": 1, "S02-Q1": 0 } },
        options: [
          { label: "我认了，求他放过妻女", ending: "画押即斩", jump: { node: "s02_sign", start: 0, answers: { "S01-Q1": 0, "S01-Q2": 0, "S01-Q3": 1, "S02-Q1": 0, "S02-Q2": 0 } } },
          { label: "我没谋反，宁死不画！", jump: { node: "s02_resist", start: 0, answers: { "S01-Q1": 0, "S01-Q2": 0, "S01-Q3": 1, "S02-Q1": 0, "S02-Q2": 1 } } },
          { label: "扑上去，把家书抢回来！", ending: "焦信铁笼", jump: { node: "s02_cage", start: 0, answers: { "S01-Q1": 0, "S01-Q2": 0, "S01-Q3": 1, "S02-Q1": 0, "S02-Q2": 2 } } },
        ],
      },
      {
        title: "死抠墙砖 · 守神不昏",
        note: "二十大板后硬撑不睡",
        jump: { node: "s02_resist", start: 83.5, answers: { "S01-Q1": 0, "S01-Q2": 0, "S01-Q3": 1, "S02-Q1": 0, "S02-Q2": 1 } },
        options: [
          { label: "硬撑醒来", jump: { node: "s02_gripA", start: 0, answers: { "S01-Q1": 0, "S01-Q2": 0, "S01-Q3": 1, "S02-Q1": 0, "S02-Q2": 1, "S02-L1": 1 } } },
          { label: "昏睡过去", ending: "再没醒来", jump: { node: "s02_gripF", start: 0, answers: { "S01-Q1": 0, "S01-Q2": 0, "S01-Q3": 1, "S02-Q1": 0, "S02-Q2": 1, "S02-L1": 0 } } },
        ],
      },
      {
        title: QUESTIONS["S02-Q2b"].title,
        note: "第十日 · 崔景衡探监",
        jump: { node: "s02_visit", start: 0, answers: { "S01-Q1": 0, "S01-Q2": 0, "S01-Q3": 1, "S02-Q1": 0, "S02-Q2": 1, "S02-L1": 1 } },
        options: [
          { label: "抓起灰饼，硬咽下去", jump: { node: "s02_cakeE", start: 0, answers: { "S01-Q1": 0, "S01-Q2": 0, "S01-Q3": 1, "S02-Q1": 0, "S02-Q2": 1, "S02-L1": 1, "S02-Q2b": 0 } } },
          { label: "饿死不吃，一脚踢出去", ending: "硬骨饿死鬼", jump: { node: "s02_cakeK", start: 0, answers: { "S01-Q1": 0, "S01-Q2": 0, "S01-Q3": 1, "S02-Q1": 0, "S02-Q2": 1, "S02-L1": 1, "S02-Q2b": 1 } } },
        ],
      },
      {
        title: QUESTIONS["S02-Q2c"].title,
        note: "第二十夜 · 暗室热面",
        jump: { node: "s02_pushA", start: 0, answers: { "S01-Q1": 0, "S01-Q2": 0, "S01-Q3": 1, "S02-Q1": 0, "S02-Q2": 1, "S02-L1": 1, "S02-Q2b": 0 } },
        options: [
          { label: "先扒两口，留命要紧", jump: { node: "s02_soupE", start: 0, answers: { "S01-Q1": 0, "S01-Q2": 0, "S01-Q3": 1, "S02-Q1": 0, "S02-Q2": 1, "S02-L1": 1, "S02-Q2b": 0, "S02-Q2c": 0 } } },
          { label: "推开热碗，绝不低头", jump: { node: "s02_soupR", start: 0, answers: { "S01-Q1": 0, "S01-Q2": 0, "S01-Q3": 1, "S02-Q1": 0, "S02-Q2": 1, "S02-L1": 1, "S02-Q2b": 0, "S02-Q2c": 1 } } },
        ],
      },
      {
        title: QUESTIONS["S02-Q3"].title,
        note: "保官诱供 · 守心还是卖友",
        jump: { node: "s02_pen", start: 0, answers: { "S01-Q1": 0, "S01-Q2": 0, "S01-Q3": 1, "S02-Q1": 0, "S02-Q2": 1, "S02-L1": 1, "S02-Q2b": 0, "S02-Q2c": 0 } },
        options: [
          { label: "写吧，保官接妻女要紧", ending: "卖友换官", jump: { node: "s02_CA", start: 0, answers: { "S01-Q1": 0, "S01-Q2": 0, "S01-Q3": 1, "S02-Q1": 0, "S02-Q2": 1, "S02-L1": 1, "S02-Q2b": 0, "S02-Q2c": 0, "S02-Q3": 0 } } },
          { label: "瞎编个假铺子先糊弄", ending: "弄巧成拙", jump: { node: "s02_CB", start: 0, answers: { "S01-Q1": 0, "S01-Q2": 0, "S01-Q3": 1, "S02-Q1": 0, "S02-Q2": 1, "S02-L1": 1, "S02-Q2b": 0, "S02-Q2c": 0, "S02-Q3": 1 } } },
          { label: "扫翻毛笔，宁死不卖友", jump: { node: "s02_CC", start: 0, answers: { "S01-Q1": 0, "S01-Q2": 0, "S01-Q3": 1, "S02-Q1": 0, "S02-Q2": 1, "S02-L1": 1, "S02-Q2b": 0, "S02-Q2c": 0, "S02-Q3": 2 } } },
        ],
      },
      {
        title: "宣敕开释 · 走出大牢",
        note: "春宴红帖伏笔兑现",
        jump: { node: "s02_release_chain", start: 0, answers: { "S01-Q1": 0, "S01-Q2": 0, "S01-Q3": 1, "S02-Q1": 0, "S02-Q2": 1, "S02-L1": 1, "S02-Q2b": 0, "S02-Q2c": 0, "S02-Q3": 2 } },
        options: [
          { label: "春宴曾接红帖", ending: "红线封口", jump: { node: "s02_seal_chain", start: 0, answers: { "S01-Q1": 0, "S01-Q2": 0, "S01-Q3": 0, "S02-Q1": 0, "S02-Q2": 1, "S02-L1": 1, "S02-Q2b": 0, "S02-Q2c": 0, "S02-Q3": 2 } } },
          { label: "未曾应亲 · 南归启程", jump: { node: "voyage", start: 0, answers: { "S01-Q1": 0, "S01-Q2": 0, "S01-Q3": 1, "S02-Q1": 0, "S02-Q2": 1, "S02-L1": 1, "S02-Q2b": 0, "S02-Q2c": 0, "S02-Q3": 2 } } },
        ],
      },
    ],
  },
  {
    id: "voyage",
    label: "终曲 · 借光",
    cards: [
      {
        title: "《借光》南归终曲",
        note: "随本人序章选择动态回放回忆",
        jump: { node: "voyage", start: 0, useCurrentAnswers: true },
      },
    ],
  },
];
