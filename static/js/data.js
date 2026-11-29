// ==================== 暮光哨站 - 游戏数据定义 ====================

const TILE_SIZE = 56;

// 职业定义
const CLASSES = {
    pioneer:  { name: '先锋', color: '#00cc66', icon: '⚡', deployType: 'ground' },
    guard:    { name: '近卫', color: '#ff6633', icon: '⚔', deployType: 'ground' },
    defender: { name: '重装', color: '#3388ff', icon: '🛡', deployType: 'ground' },
    sniper:   { name: '狙击', color: '#cc44ff', icon: '🎯', deployType: 'high' },
    caster:   { name: '术师', color: '#ff3366', icon: '🔥', deployType: 'high' },
    support:  { name: '辅助', color: '#33ccff', icon: '💫', deployType: 'high' },
    device:   { name: '装置', color: '#99cc00', icon: '⚙', deployType: 'device' },
};

// 20张协定体卡牌
const ALL_CARDS = [
    // ===== 先锋 (4) =====
    {
        id: 'foglight', name: '雾灯·信使', cls: 'pioneer', deployType: 'ground',
        dp: 8, block: 1, hp: 400, atk: 60, atkInterval: 1.2, range: 1.5,
        stats: [2,2,1], desc: '快速落地产费',
        skill: { name: '信号灯', desc: '每12s +3DP', cd: 12, type: 'generate_dp', value: 3 },
        traitPool: [
            { name: '产费+1', desc: '产费效果+1DP', fx: {type:'skill_bonus', val:1} },
            { name: '部署返还', desc: '部署时返还2DP', fx: {type:'deploy_refund', val:2} },
            { name: '首部署奖励', desc: '首次部署+4DP', fx: {type:'first_dp', val:4} },
        ],
        tags: ['economy'],
    },
    {
        id: 'rivet', name: '铆钉·开路者', cls: 'pioneer', deployType: 'ground',
        dp: 10, block: 2, hp: 550, atk: 70, atkInterval: 1.3, range: 1.5,
        stats: [3,2,1], desc: '堵第一口、稳产费',
        skill: { name: '阻挡产费', desc: '阻挡期间每10s +2DP', cd: 10, type: 'block_dp', value: 2 },
        traitPool: [
            { name: '阻挡+1', desc: '阻挡+1 攻速-10%', fx: {type:'block_bonus', val:1} },
            { name: '快速产费', desc: '产费触发更快(-2s)', fx: {type:'cd_reduce', val:2} },
            { name: '高额返还', desc: '撤退返还+20%', fx: {type:'retreat_refund', val:0.2} },
        ],
        tags: ['economy', 'block'],
    },
    {
        id: 'pulse', name: '脉冲·掷标手', cls: 'pioneer', deployType: 'high',
        dp: 9, block: 0, hp: 300, atk: 75, atkInterval: 1.0, range: 3.0,
        stats: [1,3,1], desc: '远程清杂兼产费',
        skill: { name: '击杀产费', desc: '击杀小怪概率+1DP', cd: 0, type: 'kill_dp', value: 1 },
        traitPool: [
            { name: '群潮克星', desc: '对群潮伤害+10%', fx: {type:'vs_bonus', target:'swarm', val:0.1} },
            { name: '暴击射手', desc: '暴击率+8%', fx: {type:'crit_rate', val:0.08} },
            { name: '高效狩猎', desc: '击杀产费概率提升', fx: {type:'kill_dp_rate', val:0.15} },
        ],
        tags: ['economy', 'clear'],
    },
    {
        id: 'bridge', name: '栈桥·工程先锋', cls: 'device', deployType: 'device',
        dp: 6, block: 0, hp: 200, atk: 0, atkInterval: 0, range: 2.5,
        stats: [1,1,2], desc: '低费装置控场',
        skill: { name: '减速桩', desc: '范围内减速20%', cd: 8, type: 'slow_aura', value: 0.2 },
        traitPool: [
            { name: '延长减速', desc: '减速桩持续+2s', fx: {type:'duration_bonus', val:2} },
            { name: '强力减速', desc: '减速效果+10%', fx: {type:'slow_bonus', val:0.1} },
            { name: '爆破桩', desc: '桩爆炸造成范围伤害', fx: {type:'explode', val:40} },
        ],
        tags: ['control'],
    },
    // ===== 重装 (3) =====
    {
        id: 'hearth', name: '壁炉·守门', cls: 'defender', deployType: 'ground',
        dp: 16, block: 3, hp: 1800, atk: 80, atkInterval: 1.8, range: 1.2,
        stats: [5,1,1], desc: '主路口核心坦',
        skill: { name: '紧急护盾', desc: '低血获盾8s', cd: 25, type: 'shield', value: 400 },
        traitPool: [
            { name: '厚盾', desc: '护盾值+50%', fx: {type:'shield_bonus', val:0.5} },
            { name: '铁壁', desc: '阻挡+1 DP+2', fx: {type:'block_bonus', val:1} },
            { name: '回复增强', desc: '受治疗+20%', fx: {type:'heal_bonus', val:0.2} },
        ],
        tags: ['block', 'tank'],
    },
    {
        id: 'ironlaw', name: '铁律·盾墙', cls: 'defender', deployType: 'ground',
        dp: 18, block: 3, hp: 2000, atk: 70, atkInterval: 2.0, range: 1.2,
        stats: [5,1,2], desc: '抗压+嘲讽',
        skill: { name: '嘲讽', desc: '周期嘲讽附近敌人', cd: 15, type: 'taunt', value: 3 },
        traitPool: [
            { name: '广域嘲讽', desc: '嘲讽范围更大', fx: {type:'skill_range', val:1} },
            { name: '减伤强化', desc: '减伤+8%', fx: {type:'def_mult', val:0.08} },
            { name: '锁敌', desc: '阻挡敌人移速-15%', fx: {type:'block_slow', val:0.15} },
        ],
        tags: ['block', 'tank'],
    },
    {
        id: 'threshold', name: '阈值·反冲装甲', cls: 'defender', deployType: 'ground',
        dp: 15, block: 2, hp: 1500, atk: 100, atkInterval: 1.5, range: 1.2,
        stats: [4,2,2], desc: '防冲线击退',
        skill: { name: '反冲', desc: '被近身攻击时概率击退', cd: 5, type: 'knockback', value: 2 },
        traitPool: [
            { name: '稳定击退', desc: '击退概率提升', fx: {type:'proc_rate', val:0.2} },
            { name: '远距击退', desc: '击退距离+1', fx: {type:'kb_dist', val:1} },
            { name: '击退减速', desc: '击退后减速2s', fx: {type:'kb_slow', val:0.3} },
        ],
        tags: ['block', 'control'],
    },
    // ===== 近卫 (3) =====
    {
        id: 'ember', name: '烬刃·清道', cls: 'guard', deployType: 'ground',
        dp: 14, block: 2, hp: 1000, atk: 130, atkInterval: 1.3, range: 1.5,
        stats: [3,4,1], desc: '路口范围清杂',
        skill: { name: '旋斩', desc: '周期范围伤害', cd: 8, type: 'aoe_attack', value: 1.5 },
        traitPool: [
            { name: '强力旋斩', desc: '旋斩伤害+10%', fx: {type:'skill_dmg', val:0.1} },
            { name: '疾风', desc: '攻速+10%', fx: {type:'aspd_bonus', val:0.1} },
            { name: '群潮杀手', desc: '对群潮额外+15%', fx: {type:'vs_bonus', target:'swarm', val:0.15} },
        ],
        tags: ['clear', 'block'],
    },
    {
        id: 'punct', name: '断句·处决', cls: 'guard', deployType: 'ground',
        dp: 13, block: 1, hp: 800, atk: 180, atkInterval: 1.5, range: 1.2,
        stats: [2,5,1], desc: '点杀精英单体',
        skill: { name: '处决', desc: '残血目标增伤30%', cd: 0, type: 'execute', value: 0.3 },
        traitPool: [
            { name: '宽幅处决', desc: '处决阈值提高至40%', fx: {type:'exec_threshold', val:0.4} },
            { name: '暴击强化', desc: '暴击伤害+20%', fx: {type:'crit_dmg', val:0.2} },
            { name: '破盾', desc: '对护盾目标增伤+15%', fx: {type:'vs_bonus', target:'shield', val:0.15} },
        ],
        tags: ['dps'],
    },
    {
        id: 'anchor', name: '锚点·连携近卫', cls: 'guard', deployType: 'ground',
        dp: 12, block: 2, hp: 900, atk: 110, atkInterval: 1.2, range: 1.5,
        stats: [3,3,2], desc: '配合控场增伤',
        skill: { name: '连携打击', desc: '对被减速目标+20%', cd: 0, type: 'slow_bonus', value: 0.2 },
        traitPool: [
            { name: '强力连携', desc: '增伤提升至+30%', fx: {type:'skill_bonus', val:0.1} },
            { name: '附带减速', desc: '自身攻击附带微减速', fx: {type:'atk_slow', val:0.1} },
            { name: '装置共鸣', desc: '装置附近增伤+10%', fx: {type:'device_synergy', val:0.1} },
        ],
        tags: ['dps', 'control'],
    },
    // ===== 狙击 (3) =====
    {
        id: 'caliber', name: '刻度·对空狙', cls: 'sniper', deployType: 'high',
        dp: 12, block: 0, hp: 350, atk: 150, atkInterval: 1.4, range: 4.0,
        stats: [1,4,1], desc: '飞行克星',
        skill: { name: '对空锁定', desc: '优先攻击飞行目标', cd: 0, type: 'priority_air', value: 1 },
        traitPool: [
            { name: '对空专精', desc: '对飞行+15%', fx: {type:'vs_bonus', target:'flying', val:0.15} },
            { name: '延伸射程', desc: '射程+1', fx: {type:'range_bonus', val:1} },
            { name: '首杀暴击', desc: '首个飞行必暴击', fx: {type:'first_crit', target:'flying'} },
        ],
        tags: ['antiair', 'dps'],
    },
    {
        id: 'prism', name: '棱镜·穿透狙', cls: 'sniper', deployType: 'high',
        dp: 14, block: 0, hp: 320, atk: 170, atkInterval: 1.6, range: 3.5,
        stats: [1,4,1], desc: '打重甲/护盾',
        skill: { name: '穿透弹', desc: '周期无视部分减伤', cd: 10, type: 'armor_pierce', value: 0.5 },
        traitPool: [
            { name: '深度穿透', desc: '穿透更强', fx: {type:'pierce_bonus', val:0.2} },
            { name: '重甲克星', desc: '对重甲+15%', fx: {type:'vs_bonus', target:'armored', val:0.15} },
            { name: '碎盾', desc: '对护盾削减更快', fx: {type:'vs_bonus', target:'shield', val:0.15} },
        ],
        tags: ['antiarmor', 'dps'],
    },
    {
        id: 'echo_sniper', name: '回声·速射狙', cls: 'sniper', deployType: 'high',
        dp: 11, block: 0, hp: 280, atk: 90, atkInterval: 0.6, range: 3.5,
        stats: [1,3,1], desc: '清小快速射',
        skill: { name: '急速射击', desc: '短时间攻速提升50%', cd: 15, type: 'aspd_buff', value: 0.5 },
        traitPool: [
            { name: '超速', desc: '技能攻速更高', fx: {type:'skill_bonus', val:0.2} },
            { name: '短换弹', desc: '技能冷却-3s', fx: {type:'cd_reduce', val:3} },
            { name: '疾跑命中', desc: '对疾跑额外命中+15%', fx: {type:'vs_bonus', target:'runner', val:0.15} },
        ],
        tags: ['clear', 'dps'],
    },
    // ===== 术师 (3) =====
    {
        id: 'ash_caster', name: '灰烬·灼烧术', cls: 'caster', deployType: 'high',
        dp: 15, block: 0, hp: 350, atk: 120, atkInterval: 1.8, range: 3.0,
        stats: [1,4,1], desc: '持续灼烧打肉',
        skill: { name: '灼烧', desc: '命中附灼烧叠层', cd: 0, type: 'burn', value: 20 },
        traitPool: [
            { name: '持久灼烧', desc: '灼烧持续更久', fx: {type:'duration_bonus', val:2} },
            { name: '重甲熔蚀', desc: '对重甲额外+12%', fx: {type:'vs_bonus', target:'armored', val:0.12} },
            { name: '叠层+1', desc: '灼烧叠层上限+1', fx: {type:'stack_bonus', val:1} },
        ],
        tags: ['antiarmor', 'dps'],
    },
    {
        id: 'static_caster', name: '静电·链式术', cls: 'caster', deployType: 'high',
        dp: 16, block: 0, hp: 330, atk: 100, atkInterval: 1.5, range: 3.0,
        stats: [1,4,1], desc: '链式清群潮',
        skill: { name: '连锁', desc: '命中可连锁2次', cd: 0, type: 'chain', value: 2 },
        traitPool: [
            { name: '连锁+1', desc: '连锁次数+1', fx: {type:'chain_bonus', val:1} },
            { name: '群潮增伤', desc: '对群潮+12%', fx: {type:'vs_bonus', target:'swarm', val:0.12} },
            { name: '密集优先', desc: '连锁优先密集目标', fx: {type:'chain_cluster'} },
        ],
        tags: ['clear'],
    },
    {
        id: 'terminus', name: '终止符·爆裂术', cls: 'caster', deployType: 'high',
        dp: 17, block: 0, hp: 300, atk: 250, atkInterval: 3.0, range: 3.5,
        stats: [1,5,0], desc: '爆发打Boss',
        skill: { name: '蓄力一击', desc: '周期大伤害', cd: 12, type: 'burst', value: 3.0 },
        traitPool: [
            { name: '快速蓄力', desc: '蓄力更快(-2s)', fx: {type:'cd_reduce', val:2} },
            { name: 'Boss杀手', desc: '对Boss+20%', fx: {type:'vs_bonus', target:'boss', val:0.2} },
            { name: '蓄力护体', desc: '蓄力期间减伤20%', fx: {type:'charge_def', val:0.2} },
        ],
        tags: ['dps'],
    },
    // ===== 辅助/装置 (4) =====
    {
        id: 'fogveil', name: '雾幕·减速辅助', cls: 'support', deployType: 'high',
        dp: 13, block: 0, hp: 350, atk: 30, atkInterval: 2.0, range: 3.5,
        stats: [1,1,5], desc: '大范围减速',
        skill: { name: '减速雾', desc: '周期区域减速30%', cd: 10, type: 'slow_area', value: 0.3 },
        traitPool: [
            { name: '广域雾', desc: '雾范围+10%', fx: {type:'skill_range', val:0.1} },
            { name: '浓厚雾', desc: '减速+10%', fx: {type:'slow_bonus', val:0.1} },
            { name: '持久雾', desc: '雾持续+2s', fx: {type:'duration_bonus', val:2} },
        ],
        tags: ['control'],
    },
    {
        id: 'fracture', name: '裂纹·破甲辅助', cls: 'support', deployType: 'high',
        dp: 14, block: 0, hp: 320, atk: 50, atkInterval: 1.8, range: 3.0,
        stats: [1,2,3], desc: '标记破甲',
        skill: { name: '破甲标记', desc: '攻击附破甲标记+15%受伤', cd: 0, type: 'mark', value: 0.15 },
        traitPool: [
            { name: '深度标记', desc: '标记增伤更高+5%', fx: {type:'mark_bonus', val:0.05} },
            { name: '标记传播', desc: '标记可传播', fx: {type:'mark_spread'} },
            { name: '破盾标记', desc: '对护盾额外削减', fx: {type:'vs_bonus', target:'shield', val:0.12} },
        ],
        tags: ['antiarmor', 'control'],
    },
    {
        id: 'beacon', name: '哨灯·侦测装置', cls: 'device', deployType: 'device',
        dp: 6, block: 0, hp: 150, atk: 0, atkInterval: 0, range: 3.0,
        stats: [1,0,4], desc: '反潜行照明',
        skill: { name: '照明', desc: '区域潜行显形', cd: 0, type: 'reveal', value: 3 },
        traitPool: [
            { name: '广域照明', desc: '照明范围+1', fx: {type:'range_bonus', val:1} },
            { name: '灼光', desc: '显形后敌受伤+8%', fx: {type:'reveal_debuff', val:0.08} },
            { name: '持久照明', desc: '照明持续更久', fx: {type:'duration_bonus', val:3} },
        ],
        tags: ['detect'],
    },
    {
        id: 'ratchet', name: '棘轮·地雷工坊', cls: 'device', deployType: 'device',
        dp: 7, block: 0, hp: 180, atk: 200, atkInterval: 8.0, range: 2.5,
        stats: [1,3,2], desc: '一次性爆发',
        skill: { name: '埋雷', desc: '触发爆炸+短减速', cd: 8, type: 'mine', value: 200 },
        traitPool: [
            { name: '大爆炸', desc: '爆炸范围更大', fx: {type:'skill_range', val:0.5} },
            { name: '双雷', desc: '地雷数量+1', fx: {type:'mine_count', val:1} },
            { name: '疾跑克制', desc: '对疾跑额外伤害+20%', fx: {type:'vs_bonus', target:'runner', val:0.2} },
        ],
        tags: ['dps', 'control'],
    },
];

// 敌人类型定义
const ENEMY_TYPES = {
    swarm:   { name: '群潮', hp: 80, speed: 1.0, atk: 5, def: 0, flying: false, stealth: false, reward: 3, color: '#ff4444', size: 8 },
    runner:  { name: '疾跑', hp: 60, speed: 2.0, atk: 3, def: 0, flying: false, stealth: false, reward: 4, color: '#ffaa00', size: 7 },
    armored: { name: '重甲', hp: 300, speed: 0.6, atk: 8, def: 15, flying: false, stealth: false, reward: 8, color: '#888899', size: 10 },
    flying:  { name: '飞行', hp: 100, speed: 1.2, atk: 4, def: 0, flying: true, stealth: false, reward: 6, color: '#aa44ff', size: 7 },
    shield:  { name: '护盾', hp: 150, speed: 0.8, atk: 6, def: 5, flying: false, stealth: false, reward: 7, color: '#44aaff', size: 9, shieldHp: 80 },
    stealth: { name: '潜行', hp: 90, speed: 1.3, atk: 5, def: 0, flying: false, stealth: true, reward: 5, color: '#336644', size: 7 },
};

// Boss类型
const BOSS_TYPES = {
    shield_boss: {
        name: '封印者', hp: 3000, speed: 0.4, atk: 20, def: 10, size: 16,
        color: '#4488ff', flying: false,
        hint: '护盾循环：抓住护盾消失后的输出窗口',
        mechanics: { type: 'shield_cycle', shieldInterval: 12, shieldDuration: 6, shieldReduction: 0.7 },
    },
    summon_boss: {
        name: '繁殖者', hp: 2500, speed: 0.5, atk: 15, def: 5, size: 16,
        color: '#ff6644', flying: false,
        hint: '召唤不断：清杂能力决定你能否持续集火',
        mechanics: { type: 'summon', summonInterval: 10, summonCount: 3, summonType: 'swarm' },
    },
    dash_boss: {
        name: '断句者', hp: 2800, speed: 0.5, atk: 25, def: 8, size: 16,
        color: '#ff3388', flying: false,
        hint: '阈值冲刺：留二线防守，控场越早越安全',
        mechanics: { type: 'dash', thresholds: [0.7, 0.4], dashDistance: 6, stunDuration: 2 },
    },
};

// 地图定义：双门直道
const MAP_DOUBLE_GATE = {
    id: 'double_gate',
    name: '双门直道',
    width: 18,
    height: 11,
    // 核心位置
    core: { x: 15, y: 5 },
    // 刷怪点
    spawns: [
        { x: 1, y: 2, pathIdx: 0 },
        { x: 1, y: 8, pathIdx: 1 },
    ],
    // 路径（网格坐标）
    paths: [
        // 上路
        [{x:1,y:2},{x:2,y:2},{x:3,y:2},{x:4,y:2},{x:5,y:2},{x:6,y:2},{x:7,y:2},{x:8,y:2},{x:9,y:2},{x:10,y:2},{x:11,y:2},{x:12,y:2},{x:13,y:2},{x:14,y:2},{x:14,y:3},{x:14,y:4},{x:15,y:4},{x:15,y:5}],
        // 下路
        [{x:1,y:8},{x:2,y:8},{x:3,y:8},{x:4,y:8},{x:5,y:8},{x:6,y:8},{x:7,y:8},{x:8,y:8},{x:9,y:8},{x:10,y:8},{x:11,y:8},{x:12,y:8},{x:13,y:8},{x:14,y:8},{x:14,y:7},{x:14,y:6},{x:15,y:6},{x:15,y:5}],
    ],
    // 部署格（平衡分布：每路前/中/后段各有地面格堵口位）
    slots: [
        // ===== 上路 =====
        // 前段（刷怪口附近）
        { x: 3, y: 1, type: 'high', id: 0 },    // 高台：远程覆盖前段
        { x: 3, y: 3, type: 'ground', id: 1 },   // 地面：前段堵口
        // 中段（主战场）
        { x: 7, y: 1, type: 'high', id: 2 },     // 高台：中段火力
        { x: 6, y: 3, type: 'ground', id: 3 },   // 地面：中段堵口
        { x: 9, y: 3, type: 'ground', id: 4 },   // 地面：中段第二堵口
        { x: 10, y: 1, type: 'device', id: 5 },  // 装置：中段控场
        // ===== 下路 =====
        // 前段
        { x: 3, y: 9, type: 'high', id: 6 },
        { x: 3, y: 7, type: 'ground', id: 7 },
        // 中段
        { x: 7, y: 9, type: 'high', id: 8 },
        { x: 6, y: 7, type: 'ground', id: 9 },
        { x: 9, y: 7, type: 'ground', id: 10 },
        { x: 10, y: 9, type: 'device', id: 11 },
        // ===== 汇合区（靠近核心）=====
        { x: 13, y: 3, type: 'ground', id: 12 }, // 上路后段保险防线
        { x: 13, y: 7, type: 'ground', id: 13 }, // 下路后段保险防线
    ],
    // 地图瓦片类型 (0=空, 1=路径, 2=墙, 3=高台部署, 4=地面部署, 5=装置部署, 6=核心)
    // 自动从paths和slots生成
};

// 偏向名称映射
const BIAS_NAMES = {
    rush: '冲线', armor: '装甲推进', swarm: '群潮海啸',
    stealth: '潜行雾袭', air: '风暴空袭',
};
const STYLE_NAMES = {
    ordered: '守序', aggressive: '激进', trickster: '诡计',
};
const BOSS_NAMES = {
    shield_boss: '护盾型·封印者', summon_boss: '召唤型·繁殖者', dash_boss: '冲刺型·断句者',
};

// 卡牌功能标签映射
const TAG_NAMES = {
    economy: '经济', block: '阻挡', antiair: '对空', clear: '清群',
    antiarmor: '破甲', control: '控场', detect: '侦测', dps: '输出', tank: '坦克',
};
const TAG_COLORS = {
    economy: '#ffd700', block: '#3388ff', antiair: '#cc44ff', clear: '#ff6633',
    antiarmor: '#888899', control: '#33ccff', detect: '#99cc00', dps: '#ff3366', tank: '#3388ff',
};

// ==================== 升级系统数值 ====================
const UPGRADE_DATA = {
    // level → { costMult, atkMult, hpMult, rangeMult }
    2: { costMult: 0.6, atkMult: 1.25, hpMult: 1.20, rangeBonus: 0.2, label: 'Lv2' },
    3: { costMult: 0.85, atkMult: 1.55, hpMult: 1.45, rangeBonus: 0.4, label: 'Lv3' },
};

function getUpgradeCost(card, currentLevel) {
    const next = UPGRADE_DATA[currentLevel + 1];
    if (!next) return Infinity;
    return Math.ceil(card.dp * next.costMult);
}

// 部署格类型的标识与颜色
const SLOT_VISUALS = {
    ground: { bg: '#1a2a1a', border: '#2a5a2a', icon: '▣', label: '地面', labelColor: '#44cc66' },
    high:   { bg: '#1a1a3a', border: '#2a2a6a', icon: '△', label: '高台', labelColor: '#6688ff' },
    device: { bg: '#2a1a2a', border: '#5a2a5a', icon: '◎', label: '装置', labelColor: '#cc66ff' },
};

// 卡牌可部署到哪种格子（用 deployType 字段，与格子 type 严格对应）
// ground 类卡 → ground 格
// high 类卡 → high 格
// device 类卡 → device 格

// 生成地图瓦片数据
function generateMapTiles(map) {
    const tiles = [];
    for (let y = 0; y < map.height; y++) {
        tiles[y] = [];
        for (let x = 0; x < map.width; x++) {
            tiles[y][x] = 0;
        }
    }
    for (const path of map.paths) {
        for (const p of path) { tiles[p.y][p.x] = 1; }
    }
    for (const s of map.slots) {
        if (s.type === 'high') tiles[s.y][s.x] = 3;
        else if (s.type === 'ground') tiles[s.y][s.x] = 4;
        else if (s.type === 'device') tiles[s.y][s.x] = 5;
    }
    tiles[map.core.y][map.core.x] = 6;
    return tiles;
}

// ==================== 地图随机生成器 ====================

const MAP_PREFIXES = ['暗', '光', '晨', '暮', '冰', '焰', '雾', '风', '雷', '铁', '虚', '断', '双', '三', '折'];
const MAP_SUFFIXES = ['门', '桥', '塔', '廊', '径', '阵', '壁', '堡', '渡', '关', '台', '环', '坡', '隘', '哨'];

function randomMapName() {
    const p = MAP_PREFIXES[Math.floor(Math.random() * MAP_PREFIXES.length)];
    const s = MAP_SUFFIXES[Math.floor(Math.random() * MAP_SUFFIXES.length)];
    return p + s;
}

function generateRandomMap(seed) {
    // 可选种子，用于可复现
    const rng = seed ? seededRandom(seed) : Math.random.bind(Math);

    const width = 14 + Math.floor(rng() * 5);   // 14-18
    const height = 9 + Math.floor(rng() * 3);   // 9-11
    const numPaths = rng() < 0.3 ? 1 : (rng() < 0.7 ? 2 : 3);

    // 核心位置：右侧中央附近
    const coreX = width - 2;
    const coreY = Math.floor(height / 2);

    // 生成刷怪点（左侧，垂直均匀分布）
    const spawns = [];
    if (numPaths === 1) {
        spawns.push({ x: 1, y: coreY, pathIdx: 0 });
    } else if (numPaths === 2) {
        const gap = Math.max(3, Math.floor(height / 3));
        spawns.push({ x: 1, y: Math.max(2, coreY - gap), pathIdx: 0 });
        spawns.push({ x: 1, y: Math.min(height - 3, coreY + gap), pathIdx: 1 });
    } else {
        spawns.push({ x: 1, y: 2, pathIdx: 0 });
        spawns.push({ x: 1, y: coreY, pathIdx: 1 });
        spawns.push({ x: 1, y: height - 3, pathIdx: 2 });
    }

    // 生成路径
    const paths = [];
    const pathTileSet = new Set();
    for (let i = 0; i < spawns.length; i++) {
        const sp = spawns[i];
        const path = _generatePath(sp.x, sp.y, coreX, coreY, width, height, rng, pathTileSet);
        paths.push(path);
        for (const p of path) pathTileSet.add(`${p.x},${p.y}`);
    }

    // 生成部署格
    const slots = _generateSlots(paths, pathTileSet, width, height, rng);

    const name = randomMapName();
    const mapId = 'map_' + Date.now() + '_' + Math.floor(rng() * 9999);

    return {
        id: mapId,
        name: name,
        width, height,
        core: { x: coreX, y: coreY },
        spawns,
        paths,
        slots,
        numPaths,
        generated: true,
    };
}

function _generatePath(sx, sy, ex, ey, w, h, rng, existingTiles) {
    const path = [{ x: sx, y: sy }];
    let x = sx, y = sy;
    let stuck = 0;

    while (x !== ex || y !== ey) {
        const dx = ex - x;
        const dy = ey - y;
        const choices = [];

        // 大概率向右走
        if (dx > 0) {
            choices.push({ x: x + 1, y }, { x: x + 1, y }); // 双倍权重
            // 靠近终点时更强烈
            if (Math.abs(dx) <= 3) choices.push({ x: x + 1, y });
        }
        // 上下移动（偏向目标方向）
        if (dy > 0 && y < h - 2) {
            choices.push({ x, y: y + 1 });
            if (dx <= 2) choices.push({ x, y: y + 1 });
        }
        if (dy < 0 && y > 1) {
            choices.push({ x, y: y - 1 });
            if (dx <= 2) choices.push({ x, y: y - 1 });
        }
        // 少量随机横向变化
        if (dy === 0 && dx > 2) {
            if (y > 1) choices.push({ x, y: y - 1 });
            if (y < h - 2) choices.push({ x, y: y + 1 });
        }

        if (choices.length === 0) {
            // 强制向目标走
            if (dx > 0) { x++; }
            else if (dy > 0) { y++; }
            else if (dy < 0) { y--; }
            else break;
            path.push({ x, y });
            continue;
        }

        const next = choices[Math.floor(rng() * choices.length)];

        // 避免回头
        if (path.length > 1) {
            const prev = path[path.length - 1];
            if (next.x === path[path.length - 2]?.x && next.y === path[path.length - 2]?.y) {
                stuck++;
                if (stuck < 3) continue;
            }
        }
        stuck = 0;

        x = Math.max(0, Math.min(w - 1, next.x));
        y = Math.max(1, Math.min(h - 2, next.y));

        // 避免重复坐标
        const last = path[path.length - 1];
        if (last.x === x && last.y === y) continue;

        path.push({ x, y });

        if (path.length > w * h) break; // 安全阀
    }

    // 补齐终点
    if (x !== ex || y !== ey) {
        while (x < ex) { x++; path.push({ x, y }); }
        while (x > ex) { x--; path.push({ x, y }); }
        while (y < ey) { y++; path.push({ x, y }); }
        while (y > ey) { y--; path.push({ x, y }); }
    }

    return path;
}

function _generateSlots(paths, pathTileSet, w, h, rng) {
    // === 第1步：收集所有候选位置，标注所属路径段（前/中/后）===
    const adjDirs = [{ dx: 0, dy: -1 }, { dx: 0, dy: 1 }, { dx: -1, dy: 0 }, { dx: 1, dy: 0 }];
    const diagDirs = [{ dx: 1, dy: -1 }, { dx: 1, dy: 1 }, { dx: -1, dy: -1 }, { dx: -1, dy: 1 }];
    const allDirs = adjDirs.concat(diagDirs);

    const candidateMap = new Map(); // key → { x, y, adjToPath, segments: Set, pathIndices: Set, isBend }

    for (let pi = 0; pi < paths.length; pi++) {
        const path = paths[pi];
        const len = path.length;
        for (let ti = 0; ti < len; ti++) {
            const p = path[ti];
            // 判断段落：前1/3、中1/3、后1/3
            const segment = ti < len / 3 ? 'early' : (ti < len * 2 / 3 ? 'mid' : 'late');
            // 判断是否拐角（方向变化点）
            const isBend = ti > 0 && ti < len - 1 && (
                path[ti - 1].x !== path[ti + 1].x && path[ti - 1].y !== path[ti + 1].y
            );

            for (const d of allDirs) {
                const nx = p.x + d.dx;
                const ny = p.y + d.dy;
                if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
                const key = `${nx},${ny}`;
                if (pathTileSet.has(key)) continue;

                const isAdj = Math.abs(d.dx) + Math.abs(d.dy) === 1;

                if (!candidateMap.has(key)) {
                    candidateMap.set(key, {
                        x: nx, y: ny,
                        adjToPath: isAdj,
                        segments: new Set(),
                        pathIndices: new Set(),
                        isBend: false,
                        score: 0,
                    });
                }
                const c = candidateMap.get(key);
                c.segments.add(segment);
                c.pathIndices.add(pi);
                if (isAdj) c.adjToPath = true;
                if (isBend) c.isBend = true;
            }
        }
    }

    const allCandidates = Array.from(candidateMap.values());

    // === 第2步：按分段+类型需求规划配额 ===
    // 目标：12个部署格 = 5地面 + 5高台 + 2装置，均匀覆盖前/中/后
    const totalSlots = Math.min(allCandidates.length, 10 + Math.floor(rng() * 5));

    // 每段需要的配额
    const plan = [
        // 前段（靠近刷怪点）：2地面（堵口）+ 1高台 + 1装置
        { segment: 'early', needs: [{ type: 'ground', count: 2 }, { type: 'high', count: 1 }, { type: 'device', count: 1 }] },
        // 中段（主战区）：2地面（关键路口）+ 2高台（火力点）
        { segment: 'mid', needs: [{ type: 'ground', count: 2 }, { type: 'high', count: 2 }] },
        // 后段（靠近核心）：1地面（保险防线）+ 2高台 + 1装置
        { segment: 'late', needs: [{ type: 'ground', count: 1 }, { type: 'high', count: 2 }, { type: 'device', count: 1 }] },
    ];

    const selected = [];
    const usedKeys = new Set();

    // === 第3步：按计划依次填充 ===
    for (const planItem of plan) {
        const seg = planItem.segment;
        for (const need of planItem.needs) {
            for (let n = 0; n < need.count && selected.length < totalSlots; n++) {
                // 筛选本段候选
                let pool = allCandidates.filter(c =>
                    c.segments.has(seg) &&
                    !usedKeys.has(`${c.x},${c.y}`)
                );

                // 对 ground 类型：优先紧邻路径的，拐角处加分
                if (need.type === 'ground') {
                    pool = pool.filter(c => c.adjToPath);
                    pool.sort((a, b) => {
                        // 拐角优先、多路交叉点优先
                        const sa = (a.isBend ? 3 : 0) + a.pathIndices.size * 2;
                        const sb = (b.isBend ? 3 : 0) + b.pathIndices.size * 2;
                        return sb - sa || rng() - 0.5;
                    });
                }
                // 对 high 类型：优先非紧邻（有视野距离）但覆盖多段
                else if (need.type === 'high') {
                    pool.sort((a, b) => {
                        const sa = a.segments.size * 2 + (a.adjToPath ? 0 : 1);
                        const sb = b.segments.size * 2 + (b.adjToPath ? 0 : 1);
                        return sb - sa || rng() - 0.5;
                    });
                }
                // 对 device 类型：优先拐角或交叉处
                else {
                    pool.sort((a, b) => {
                        const sa = (a.isBend ? 3 : 0) + a.pathIndices.size;
                        const sb = (b.isBend ? 3 : 0) + b.pathIndices.size;
                        return sb - sa || rng() - 0.5;
                    });
                }

                if (pool.length > 0) {
                    // 从前几个里随机选（加一点随机性）
                    const pick = pool[Math.floor(rng() * Math.min(3, pool.length))];
                    usedKeys.add(`${pick.x},${pick.y}`);
                    selected.push({ x: pick.x, y: pick.y, type: need.type, id: selected.length });
                }
            }
        }
    }

    // === 第4步：如果还没填满，用剩余候选补齐 ===
    const remaining = allCandidates.filter(c => !usedKeys.has(`${c.x},${c.y}`));
    // 打乱
    for (let i = remaining.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [remaining[i], remaining[j]] = [remaining[j], remaining[i]];
    }

    // 统计已有类型数
    let gc = selected.filter(s => s.type === 'ground').length;
    let hc = selected.filter(s => s.type === 'high').length;
    let dc = selected.filter(s => s.type === 'device').length;

    for (const c of remaining) {
        if (selected.length >= totalSlots) break;
        let type;
        // 按比例补充：ground和high各约40%，device约20%
        if (gc <= hc && gc <= dc * 2) { type = 'ground'; gc++; }
        else if (hc <= gc && hc <= dc * 2) { type = 'high'; hc++; }
        else if (dc < 3) { type = 'device'; dc++; }
        else { type = c.adjToPath ? 'ground' : 'high'; if (type === 'ground') gc++; else hc++; }

        selected.push({ x: c.x, y: c.y, type, id: selected.length });
    }

    return selected;
}

// 简易伪随机种子
function seededRandom(seed) {
    let s = typeof seed === 'number' ? seed : hashStr(String(seed));
    return function () {
        s = (s * 1664525 + 1013904223) & 0xFFFFFFFF;
        return (s >>> 0) / 0xFFFFFFFF;
    };
}
function hashStr(str) {
    let h = 0;
    for (let i = 0; i < str.length; i++) {
        h = ((h << 5) - h + str.charCodeAt(i)) | 0;
    }
    return h;
}

// ==================== 地图本地数据库 ====================
const MAP_DB_KEY = 'twilight_outpost_maps';

function loadMapDB() {
    try {
        const raw = localStorage.getItem(MAP_DB_KEY);
        return raw ? JSON.parse(raw) : [];
    } catch { return []; }
}

function saveMapDB(maps) {
    localStorage.setItem(MAP_DB_KEY, JSON.stringify(maps));
}

function addMapToDB(map) {
    const maps = loadMapDB();
    // 去重
    if (maps.some(m => m.id === map.id)) return maps;
    maps.push(map);
    saveMapDB(maps);
    return maps;
}

function removeMapFromDB(mapId) {
    let maps = loadMapDB();
    maps = maps.filter(m => m.id !== mapId);
    saveMapDB(maps);
    return maps;
}

// 初始化：确保数据库中有默认地图
function ensureDefaultMaps() {
    let maps = loadMapDB();
    // 始终更新默认地图为最新版本
    maps = maps.filter(m => m.id !== 'double_gate');
    maps.unshift({ ...MAP_DOUBLE_GATE, generated: false });
    // 如果不到 3 张图，补生成几张
    while (maps.length < 3) {
        const m = generateRandomMap();
        maps.push(m);
    }
    saveMapDB(maps);
    return maps;
}
