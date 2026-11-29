// ==================== 暮光哨站 - 游戏引擎 ====================

class GameEngine {
    constructor() {
        this.reset();
    }

    reset() {
        this.phase = 'idle'; // idle|preparing|combat|intermission|event|boss_prep|boss|result
        this.paused = false;
        this.timer = 420;
        this.phaseTimer = 0;
        this.dp = 0;
        this.dpRate = 1.0;
        this.dpRateMult = 1.0;
        this.coreHp = 3;
        this.maxCoreHp = 3;
        this.wave = 0;
        this.totalWaves = 6;
        this.speed = 1;

        this.mission = null;
        this.map = null;
        this.tiles = null;

        this.hand = [];
        this.units = [];
        this.enemies = [];
        this.projectiles = [];
        this.effects = [];
        this.floatTexts = [];

        this.deployLimit = 12;
        this.deployCount = 0;

        this.kills = 0;
        this.leaked = 0;
        this.bossKilled = false;

        this.selectedHandIdx = -1;
        this.hoveredSlot = -1;
        this.selectedUnit = null; // 当前选中的已部署单位（用于升级/撤退）

        this.spawnQueue = [];
        this.spawnTimer = 0;

        this.eventPending = null;
        this.eventApplied = [];

        this.atkMultGlobal = 1.0;
        this.enemyHpMult = 1.0;
        this.enemySpdMult = 1.0;
        this.bossHpMult = 1.0;

        this.bossShieldActive = false;
        this.bossShieldTimer = 0;
        this.bossSummonTimer = 0;
        this.bossDashed = [];

        this.gameOver = false;
        this.victory = false;
    }

    togglePause() {
        if (this.gameOver) return;
        this.paused = !this.paused;
    }

    init(mission, selectedCards, selectedMap) {
        this.reset();
        this.mission = mission;
        this.map = selectedMap || MAP_DOUBLE_GATE;
        this.tiles = generateMapTiles(this.map);
        this.hand = selectedCards;
        this.dp = 5;
        this.dpRate = 1.2;

        // 应用词缀
        if (mission.affixes) {
            for (const aff of mission.affixes) {
                if (aff.type === 'enemy_hp_mult') this.enemyHpMult *= (aff.value || 1);
                if (aff.type === 'enemy_speed_mult') this.enemySpdMult *= (aff.value || 1);
                if (aff.type === 'dp_rate_mult') this.dpRateMult *= (aff.value || 1);
            }
        }

        this.phase = 'preparing';
        this.phaseTimer = 20; // 20秒部署准备
    }

    update(dt) {
        if (this.gameOver || this.paused) return;

        dt *= this.speed;
        this.timer = Math.max(0, this.timer - dt);

        // DP自动增长
        if (this.phase !== 'idle' && this.phase !== 'result') {
            this.dp += this.dpRate * this.dpRateMult * dt;
        }

        // 更新特效
        this.updateEffects(dt);
        this.updateFloatTexts(dt);
        this.updateProjectiles(dt);

        switch (this.phase) {
            case 'preparing':
                this.phaseTimer -= dt;
                if (this.phaseTimer <= 0) this.startWave();
                break;
            case 'combat':
                this.updateCombat(dt);
                break;
            case 'intermission':
                this.phaseTimer -= dt;
                if (this.phaseTimer <= 0) {
                    // 检查是否该出事件
                    if (this.wave === 2 && !this.eventApplied.includes('after_wave_2')) {
                        this.triggerEvent('after_wave_2');
                    } else if (this.wave === 4 && !this.eventApplied.includes('after_wave_4')) {
                        this.triggerEvent('after_wave_4');
                    } else {
                        this.startWave();
                    }
                }
                break;
            case 'event':
                // 等待玩家选择（由UI处理）
                break;
            case 'boss_prep':
                this.phaseTimer -= dt;
                if (this.phaseTimer <= 0) this.startBoss();
                break;
            case 'boss':
                this.updateCombat(dt);
                this.updateBossMechanics(dt);
                break;
        }

        // 更新所有单位
        this.updateUnits(dt);
        // 更新所有敌人
        this.updateEnemies(dt);

        // 检查胜败
        this.checkGameEnd();
    }

    // ==================== 波次管理 ====================

    startWave() {
        this.wave++;
        if (this.wave > this.totalWaves) {
            this.phase = 'boss_prep';
            this.phaseTimer = 10;
            return;
        }

        this.phase = 'combat';
        this.phaseTimer = 40; // 40秒战斗

        // 从任务数据获取波次配置
        const waveData = this.mission.waves?.[this.wave - 1];
        if (waveData && waveData.enemies) {
            this.spawnQueue = [];
            for (const group of waveData.enemies) {
                for (let i = 0; i < group.count; i++) {
                    this.spawnQueue.push({
                        type: group.type,
                        pathIdx: group.path || 0,
                        delay: (group.delay || 0) + i * 1.5,
                        elite: group.elite || false,
                    });
                }
            }
            this.spawnQueue.sort((a, b) => a.delay - b.delay);
        } else {
            this.generateDefaultWave();
        }
        this.spawnTimer = 0;
    }

    generateDefaultWave() {
        this.spawnQueue = [];
        const count = 6 + this.wave * 2;
        for (let i = 0; i < count; i++) {
            this.spawnQueue.push({
                type: 'swarm',
                pathIdx: i % 2,
                delay: i * 1.2,
                elite: false,
            });
        }
        if (this.wave >= 3) {
            for (let i = 0; i < Math.floor(this.wave / 2); i++) {
                this.spawnQueue.push({
                    type: 'runner',
                    pathIdx: i % 2,
                    delay: 10 + i * 2,
                    elite: false,
                });
            }
        }
        if (this.wave >= 4) {
            this.spawnQueue.push({
                type: 'armored',
                pathIdx: 0,
                delay: 15,
                elite: false,
            });
        }
        this.spawnQueue.sort((a, b) => a.delay - b.delay);
    }

    startBoss() {
        this.phase = 'boss';
        this.phaseTimer = 50;

        const bossType = this.mission.bossType || 'shield_boss';
        const bossData = BOSS_TYPES[bossType];
        if (!bossData) return;

        const path = this.map.paths[0];
        const boss = this.createEnemy('boss', 0, false);
        boss.isBoss = true;
        boss.hp = bossData.hp * this.bossHpMult;
        boss.maxHp = boss.hp;
        boss.speed = bossData.speed * this.enemySpdMult;
        boss.atk = bossData.atk;
        boss.def = bossData.def;
        boss.size = bossData.size;
        boss.color = bossData.color;
        boss.name = bossData.name;
        boss.mechanics = bossData.mechanics;
        this.enemies.push(boss);

        // Boss护卫加入生成队列
        this.spawnQueue = [];
        const escorts = this.mission.bossWave?.escorts || [];
        for (const esc of escorts) {
            for (let i = 0; i < (esc.count || 0); i++) {
                this.spawnQueue.push({
                    type: esc.type || 'swarm',
                    pathIdx: i % 2,
                    delay: 3 + i * 2.5,
                    elite: false,
                });
            }
        }
        this.spawnQueue.sort((a, b) => a.delay - b.delay);
        this.spawnTimer = 0;

        this.bossShieldTimer = 0;
        this.bossSummonTimer = 0;
        this.bossDashed = [];
    }

    // ==================== 敌人创建与移动 ====================

    createEnemy(type, pathIdx, elite) {
        const template = ENEMY_TYPES[type] || ENEMY_TYPES.swarm;
        // 安全取路径：如果索引越界则取模
        const safeIdx = pathIdx % this.map.paths.length;
        const path = this.map.paths[safeIdx] || this.map.paths[0];

        const e = {
            id: Math.random().toString(36).substr(2, 9),
            type: type,
            name: template.name,
            hp: template.hp * this.enemyHpMult * (elite ? 2 : 1),
            maxHp: template.hp * this.enemyHpMult * (elite ? 2 : 1),
            speed: template.speed * this.enemySpdMult,
            atk: template.atk,
            def: template.def || 0,
            flying: template.flying || false,
            stealth: template.stealth || false,
            revealed: false,
            shieldHp: (template.shieldHp || 0) * (elite ? 1.5 : 1),
            maxShieldHp: template.shieldHp || 0,
            elite: elite,
            reward: template.reward * (elite ? 2 : 1),
            color: template.color,
            size: template.size * (elite ? 1.3 : 1),

            pathIdx: pathIdx,
            pathProgress: 0,
            x: path[0].x,
            y: path[0].y,

            slowAmount: 0,
            slowTimer: 0,
            burnDamage: 0,
            burnTimer: 0,
            marked: false,
            markTimer: 0,

            isBoss: false,
            mechanics: null,
            blocked: false,
            dead: false,
        };
        return e;
    }

    updateEnemies(dt) {
        // 生成队列
        if ((this.phase === 'combat' || this.phase === 'boss') && this.spawnQueue.length > 0) {
            this.spawnTimer += dt;
            while (this.spawnQueue.length > 0 && this.spawnQueue[0].delay <= this.spawnTimer) {
                const spawn = this.spawnQueue.shift();
                const e = this.createEnemy(spawn.type, spawn.pathIdx, spawn.elite);
                this.enemies.push(e);
            }
        }

        for (const e of this.enemies) {
            if (e.dead) continue;

            // 减速衰减
            if (e.slowTimer > 0) {
                e.slowTimer -= dt;
                if (e.slowTimer <= 0) { e.slowAmount = 0; e.slowTimer = 0; }
            }

            // 灼烧伤害
            if (e.burnTimer > 0) {
                e.burnTimer -= dt;
                e.hp -= e.burnDamage * dt;
                if (e.burnTimer <= 0) { e.burnDamage = 0; }
            }

            // 标记衰减
            if (e.markTimer > 0) {
                e.markTimer -= dt;
                if (e.markTimer <= 0) { e.marked = false; }
            }

            // 沿路径移动（被阻挡时不移动）
            const safePathIdx = e.pathIdx % this.map.paths.length;
            const path = this.map.paths[safePathIdx] || this.map.paths[0];
            if (!e.blocked && (!e.isBoss || !this.isBossStunned(e))) {
                const speed = e.speed * (1 - e.slowAmount);
                e.pathProgress += speed * dt * 0.5;
            }

            const pi = Math.floor(e.pathProgress);
            const pf = e.pathProgress - pi;

            if (pi >= path.length - 1) {
                // 到达核心
                e.dead = true;
                this.coreHp--;
                this.leaked++;
                this.addEffect(this.map.core.x, this.map.core.y, 'damage', 0.5);
                continue;
            }

            const p0 = path[Math.min(pi, path.length - 1)];
            const p1 = path[Math.min(pi + 1, path.length - 1)];
            e.x = p0.x + (p1.x - p0.x) * pf;
            e.y = p0.y + (p1.y - p0.y) * pf;

            // 死亡检查
            if (e.hp <= 0) {
                e.dead = true;
                this.kills++;
                this.dp += e.reward * 0.3;
                this.addFloatText(e.x, e.y, `+${Math.floor(e.reward * 0.3)}DP`, '#ffd700');
                this.addEffect(e.x, e.y, 'death', 0.3);
                if (e.isBoss) this.bossKilled = true;
            }
        }

        this.enemies = this.enemies.filter(e => !e.dead);

        // 战斗阶段结束检查
        if (this.phase === 'combat') {
            this.phaseTimer -= dt;
            if (this.phaseTimer <= 0 || (this.spawnQueue.length === 0 && this.enemies.filter(e => !e.isBoss).length === 0)) {
                if (this.phaseTimer <= 0 || this.enemies.length === 0) {
                    this.phase = 'intermission';
                    this.phaseTimer = 10;
                }
            }
        }

        // Boss阶段计时
        if (this.phase === 'boss') {
            this.phaseTimer -= dt;
        }
    }

    // ==================== 单位部署与更新 ====================

    canDeploy(handIdx, slotId) {
        if (handIdx < 0 || handIdx >= this.hand.length) return false;
        const card = this.hand[handIdx];
        if (!card || card.deployed) return false;
        if (this.dp < card.dp) return false;
        if (this.deployCount >= this.deployLimit) return false;

        const slot = this.map.slots.find(s => s.id === slotId);
        if (!slot) return false;

        // 检查格子是否已被占用
        if (this.units.some(u => u.slotId === slotId)) return false;

        // 检查部署类型匹配
        const cardDeployType = card.deployType;
        if (cardDeployType === 'ground' && slot.type !== 'ground') return false;
        if (cardDeployType === 'high' && slot.type !== 'high') return false;
        if (cardDeployType === 'device' && slot.type !== 'device') return false;

        return true;
    }

    deploy(handIdx, slotId) {
        if (!this.canDeploy(handIdx, slotId)) return false;

        const card = this.hand[handIdx];
        const slot = this.map.slots.find(s => s.id === slotId);

        this.dp -= card.dp;
        card.deployed = true;
        card.cooldown = 0;
        this.deployCount++;

        const unit = {
            id: Math.random().toString(36).substr(2, 9),
            cardId: card.id,
            handIdx: handIdx,
            slotId: slotId,
            x: slot.x,
            y: slot.y,
            hp: card.hp,
            maxHp: card.hp,
            atk: card.atk * this.atkMultGlobal,
            atkInterval: card.atkInterval,
            range: card.range,
            block: card.block,
            cls: card.cls,
            name: card.name,
            skill: { ...card.skill },
            trait: card.trait,
            level: 1,

            atkTimer: 0,
            skillTimer: 0,
            blocking: [],
            target: null,
        };

        // 应用词条效果（部署时）
        if (card.trait?.fx?.type === 'deploy_refund') {
            this.dp += card.trait.fx.val;
            this.addFloatText(slot.x, slot.y, `+${card.trait.fx.val}DP`, '#ffd700');
        }
        if (card.trait?.fx?.type === 'first_dp') {
            this.dp += card.trait.fx.val;
            this.addFloatText(slot.x, slot.y, `+${card.trait.fx.val}DP`, '#ffd700');
        }

        this.units.push(unit);
        this.addEffect(slot.x, slot.y, 'deploy', 0.4);
        return true;
    }

    retreatUnit(unitId) {
        const idx = this.units.findIndex(u => u.id === unitId);
        if (idx === -1) return;

        const unit = this.units[idx];
        const card = this.hand[unit.handIdx];

        // 返还部分DP
        const refund = Math.floor(card.dp * 0.5);
        this.dp += refund;
        this.addFloatText(unit.x, unit.y, `+${refund}DP`, '#ffd700');

        card.deployed = false;
        card.cooldown = 5; // 5秒冷却
        this.deployCount--;

        this.addEffect(unit.x, unit.y, 'retreat', 0.3);
        this.units.splice(idx, 1);
    }

    // ==================== 升级系统 ====================

    canUpgrade(unitId) {
        const unit = this.units.find(u => u.id === unitId);
        if (!unit || unit.level >= 3) return false;
        const card = this.hand[unit.handIdx];
        const cost = getUpgradeCost(card, unit.level);
        return this.dp >= cost;
    }

    getUpgradeInfo(unitId) {
        const unit = this.units.find(u => u.id === unitId);
        if (!unit || unit.level >= 3) return null;
        const card = this.hand[unit.handIdx];
        const cost = getUpgradeCost(card, unit.level);
        const nextData = UPGRADE_DATA[unit.level + 1];
        return {
            cost,
            nextLevel: unit.level + 1,
            atkMult: nextData.atkMult,
            hpMult: nextData.hpMult,
            canAfford: this.dp >= cost,
        };
    }

    upgradeUnit(unitId) {
        const unit = this.units.find(u => u.id === unitId);
        if (!unit || unit.level >= 3) return false;

        const card = this.hand[unit.handIdx];
        const cost = getUpgradeCost(card, unit.level);
        if (this.dp < cost) return false;

        this.dp -= cost;
        unit.level++;

        const data = UPGRADE_DATA[unit.level];
        // 基于原始卡牌数值乘以等级倍率
        unit.atk = Math.floor(card.atk * data.atkMult * this.atkMultGlobal);
        unit.maxHp = Math.floor(card.hp * data.hpMult);
        unit.hp = Math.min(unit.hp + Math.floor(card.hp * 0.3), unit.maxHp); // 升级回复30%基础HP
        unit.range = card.range + data.rangeBonus;

        this.addFloatText(unit.x, unit.y, `Lv${unit.level}!`, '#ffd700');
        this.addEffect(unit.x, unit.y, 'buff', 0.5);
        return true;
    }

    updateUnits(dt) {
        for (const unit of this.units) {
            // 冷却更新（手牌冷却）
            const card = this.hand[unit.handIdx];

            // 攻击计时
            if (unit.atkInterval > 0) {
                unit.atkTimer += dt;
                if (unit.atkTimer >= unit.atkInterval) {
                    unit.atkTimer = 0;
                    this.unitAttack(unit);
                }
            }

            // 技能计时
            if (unit.skill && unit.skill.cd > 0) {
                unit.skillTimer += dt;
                if (unit.skillTimer >= unit.skill.cd) {
                    unit.skillTimer = 0;
                    this.unitSkill(unit);
                }
            }
        }

        // 更新手牌冷却
        for (const card of this.hand) {
            if (card.cooldown > 0) {
                card.cooldown -= dt;
                if (card.cooldown <= 0) card.cooldown = 0;
            }
        }
    }

    unitAttack(unit) {
        const target = this.findTarget(unit);
        if (!target) return;

        unit.target = target.id;
        let dmg = unit.atk;

        // 词条加成
        const trait = unit.trait;
        if (trait?.fx) {
            if (trait.fx.type === 'vs_bonus' && target.type === trait.fx.target) {
                dmg *= (1 + trait.fx.val);
            }
            if (trait.fx.type === 'aspd_bonus') {
                // 已在创建时应用
            }
        }

        // 标记增伤
        if (target.marked) dmg *= 1.15;

        // 减伤
        dmg = Math.max(dmg - target.def, dmg * 0.1);

        // Boss护盾减伤
        if (target.isBoss && this.bossShieldActive) {
            dmg *= 0.3;
        }

        // 护盾先扣
        if (target.shieldHp > 0) {
            const shieldDmg = Math.min(target.shieldHp, dmg);
            target.shieldHp -= shieldDmg;
            dmg -= shieldDmg;
        }

        target.hp -= dmg;

        // 连锁（链式术）
        if (unit.skill?.type === 'chain') {
            let chains = unit.skill.value + (trait?.fx?.type === 'chain_bonus' ? trait.fx.val : 0);
            let chainTarget = target;
            let chainDmg = dmg * 0.6;
            for (let i = 0; i < chains; i++) {
                const next = this.findNearestEnemyTo(chainTarget.x, chainTarget.y, 2.5, [chainTarget.id]);
                if (next) {
                    next.hp -= chainDmg;
                    chainTarget = next;
                    this.addEffect(next.x, next.y, 'chain', 0.2);
                }
            }
        }

        // 灼烧
        if (unit.skill?.type === 'burn') {
            target.burnDamage = unit.skill.value + (trait?.fx?.type === 'duration_bonus' ? 5 : 0);
            target.burnTimer = 3 + (trait?.fx?.type === 'duration_bonus' ? trait.fx.val : 0);
        }

        // 破甲标记
        if (unit.skill?.type === 'mark') {
            target.marked = true;
            target.markTimer = 5;
        }

        // 减速效果（辅助/装置）
        if (unit.skill?.type === 'slow_aura' || unit.skill?.type === 'slow_area') {
            const slowVal = unit.skill.value + (trait?.fx?.type === 'slow_bonus' ? trait.fx.val : 0);
            this.applySlow(target, slowVal, 2);
        }

        // 处决
        if (unit.skill?.type === 'execute' && target.hp / target.maxHp < 0.3) {
            const execBonus = unit.skill.value;
            target.hp -= dmg * execBonus;
        }

        // 击杀产费
        if (unit.skill?.type === 'kill_dp' && target.hp <= 0) {
            if (Math.random() < 0.3 + (trait?.fx?.type === 'kill_dp_rate' ? trait.fx.val : 0)) {
                this.dp += unit.skill.value;
            }
        }

        // 添加攻击特效
        this.projectiles.push({
            x1: unit.x, y1: unit.y,
            x2: target.x, y2: target.y,
            timer: 0.15,
            color: CLASSES[unit.cls]?.color || '#fff',
        });
    }

    unitSkill(unit) {
        const skill = unit.skill;
        if (!skill) return;

        switch (skill.type) {
            case 'generate_dp':
            case 'block_dp': {
                let val = skill.value;
                if (unit.trait?.fx?.type === 'skill_bonus') val += unit.trait.fx.val;
                if (skill.type === 'block_dp' && unit.blocking.length === 0) return;
                this.dp += val;
                this.addFloatText(unit.x, unit.y, `+${val}DP`, '#ffd700');
                break;
            }
            case 'aoe_attack': {
                let dmg = unit.atk * skill.value;
                if (unit.trait?.fx?.type === 'skill_dmg') dmg *= (1 + unit.trait.fx.val);
                const nearby = this.getEnemiesInRange(unit.x, unit.y, unit.range + 0.5);
                for (const e of nearby) {
                    e.hp -= Math.max(dmg - e.def, dmg * 0.1);
                }
                this.addEffect(unit.x, unit.y, 'aoe', 0.3);
                break;
            }
            case 'burst': {
                const target = this.findTarget(unit);
                if (!target) return;
                let dmg = unit.atk * skill.value;
                if (unit.trait?.fx?.type === 'vs_bonus' && unit.trait.fx.target === 'boss' && target.isBoss) {
                    dmg *= (1 + unit.trait.fx.val);
                }
                target.hp -= dmg;
                this.addEffect(target.x, target.y, 'burst', 0.4);
                this.addFloatText(target.x, target.y, Math.floor(dmg).toString(), '#ff3366');
                break;
            }
            case 'shield': {
                if (unit.hp / unit.maxHp < 0.4) {
                    // 简化：直接回复
                    unit.hp = Math.min(unit.hp + skill.value, unit.maxHp);
                    this.addEffect(unit.x, unit.y, 'shield', 0.5);
                }
                break;
            }
            case 'mine': {
                let dmg = skill.value;
                const nearby = this.getEnemiesInRange(unit.x, unit.y, unit.range);
                if (nearby.length > 0) {
                    for (const e of nearby) {
                        e.hp -= dmg;
                        this.applySlow(e, 0.3, 2);
                    }
                    this.addEffect(unit.x, unit.y, 'explosion', 0.4);
                }
                break;
            }
            case 'aspd_buff': {
                // 简化：临时攻速翻倍
                const origInterval = unit.atkInterval;
                unit.atkInterval *= 0.5;
                setTimeout(() => { unit.atkInterval = origInterval; }, 5000);
                this.addEffect(unit.x, unit.y, 'buff', 0.3);
                break;
            }
            case 'reveal': {
                const range = unit.range + (unit.trait?.fx?.type === 'range_bonus' ? unit.trait.fx.val : 0);
                for (const e of this.enemies) {
                    if (e.stealth && this.dist(unit.x, unit.y, e.x, e.y) <= range) {
                        e.revealed = true;
                        e.stealth = false;
                    }
                }
                break;
            }
        }
    }

    // ==================== Boss机制 ====================

    updateBossMechanics(dt) {
        const boss = this.enemies.find(e => e.isBoss);
        if (!boss) return;

        const mech = boss.mechanics;
        if (!mech) return;

        switch (mech.type) {
            case 'shield_cycle':
                this.bossShieldTimer += dt;
                if (!this.bossShieldActive && this.bossShieldTimer >= mech.shieldInterval) {
                    this.bossShieldActive = true;
                    this.bossShieldTimer = 0;
                    this.addEffect(boss.x, boss.y, 'boss_shield', mech.shieldDuration);
                }
                if (this.bossShieldActive && this.bossShieldTimer >= mech.shieldDuration) {
                    this.bossShieldActive = false;
                    this.bossShieldTimer = 0;
                    // 盾爆反震
                    for (const u of this.units) {
                        if (this.dist(u.x, u.y, boss.x, boss.y) <= 2) {
                            u.hp -= 50;
                        }
                    }
                    this.addEffect(boss.x, boss.y, 'shockwave', 0.5);
                }
                break;

            case 'summon':
                this.bossSummonTimer += dt;
                if (this.bossSummonTimer >= mech.summonInterval) {
                    this.bossSummonTimer = 0;
                    for (let i = 0; i < mech.summonCount; i++) {
                        const e = this.createEnemy(mech.summonType, i % 2, false);
                        e.pathProgress = Math.max(0, boss.pathProgress - 3);
                        this.enemies.push(e);
                    }
                    this.addEffect(boss.x, boss.y, 'summon', 0.5);
                }
                break;

            case 'dash':
                const hpRatio = boss.hp / boss.maxHp;
                for (const threshold of mech.thresholds) {
                    if (hpRatio <= threshold && !this.bossDashed.includes(threshold)) {
                        this.bossDashed.push(threshold);
                        // 冲刺：快速前进
                        boss.pathProgress += mech.dashDistance;
                        this.addEffect(boss.x, boss.y, 'dash', 0.3);
                        // 冲刺后眩晕
                        boss._stunTimer = mech.stunDuration;
                        break;
                    }
                }
                if (boss._stunTimer > 0) {
                    boss._stunTimer -= dt;
                }
                break;
        }
    }

    isBossStunned(boss) {
        return boss._stunTimer > 0;
    }

    // ==================== 事件系统 ====================

    triggerEvent(timing) {
        this.phase = 'event';
        const events = this.mission.events || [];
        this.eventPending = events.find(e => e.timing === timing) || null;
    }

    applyEvent(option) {
        if (!this.eventPending) return;
        const effects = option === 'A' ? this.eventPending.optionA?.effects : this.eventPending.optionB?.effects;
        if (effects) {
            for (const fx of effects) {
                switch (fx.type) {
                    case 'atk_mult': this.atkMultGlobal *= fx.value; break;
                    case 'dp_rate_mult': this.dpRateMult *= fx.value; break;
                    case 'enemy_speed_mult': this.enemySpdMult *= fx.value; break;
                    case 'core_hp': this.coreHp += fx.value; this.maxCoreHp += fx.value; break;
                    case 'deploy_limit': this.deployLimit += fx.value; break;
                    case 'gold_bonus': this.dp += fx.value * 0.5; break;
                    case 'boss_hp_mult': this.bossHpMult *= fx.value; break;
                    case 'ranged_atk_mult':
                        for (const u of this.units) {
                            if (['sniper','caster','support'].includes(u.cls)) u.atk *= fx.value;
                        }
                        break;
                    case 'melee_hp_mult':
                        for (const u of this.units) {
                            if (['guard','defender','pioneer'].includes(u.cls)) {
                                u.maxHp *= fx.value;
                                u.hp *= fx.value;
                            }
                        }
                        break;
                    case 'enemy_count_mult':
                        // 会影响下一波
                        break;
                }
            }
        }
        this.eventApplied.push(this.eventPending.timing);
        this.eventPending = null;
        this.phase = 'intermission';
        this.phaseTimer = 3; // 短暂恢复后进入下一波
    }

    // ==================== 战斗辅助函数 ====================

    updateCombat(dt) {
        // 先重置所有敌人的阻挡状态
        for (const e of this.enemies) {
            e.blocked = false;
        }

        // 阻挡逻辑
        for (const unit of this.units) {
            if (unit.block <= 0) continue;
            unit.blocking = [];

            const nearEnemies = this.enemies.filter(e =>
                !e.dead && !e.flying && !e.blocked && this.dist(unit.x, unit.y, e.x, e.y) < 1.2
            );

            for (let i = 0; i < Math.min(nearEnemies.length, unit.block); i++) {
                const e = nearEnemies[i];
                e.blocked = true; // 标记被阻挡，不改速度
                unit.blocking.push(e.id);

                // 敌人攻击阻挡单位
                unit.hp -= e.atk * dt * 0.5;
            }
        }

        // 清理死亡单位
        this.units = this.units.filter(u => {
            if (u.hp <= 0) {
                const card = this.hand[u.handIdx];
                card.deployed = false;
                card.cooldown = 8;
                this.deployCount--;
                this.addEffect(u.x, u.y, 'unit_death', 0.4);
                return false;
            }
            return true;
        });
    }

    findTarget(unit) {
        let candidates = this.enemies.filter(e => {
            if (e.dead) return false;
            if (e.stealth && !e.revealed) return false;
            const d = this.dist(unit.x, unit.y, e.x, e.y);
            return d <= unit.range;
        });

        if (candidates.length === 0) return null;

        // 对空优先
        if (unit.skill?.type === 'priority_air') {
            const flying = candidates.filter(e => e.flying);
            if (flying.length > 0) candidates = flying;
        }

        // 选最近的
        candidates.sort((a, b) =>
            this.dist(unit.x, unit.y, a.x, a.y) - this.dist(unit.x, unit.y, b.x, b.y)
        );
        return candidates[0];
    }

    findNearestEnemyTo(x, y, range, excludeIds) {
        const candidates = this.enemies.filter(e =>
            !e.dead && !excludeIds.includes(e.id) && this.dist(x, y, e.x, e.y) <= range
        );
        if (candidates.length === 0) return null;
        candidates.sort((a, b) => this.dist(x, y, a.x, a.y) - this.dist(x, y, b.x, b.y));
        return candidates[0];
    }

    getEnemiesInRange(x, y, range) {
        return this.enemies.filter(e => !e.dead && this.dist(x, y, e.x, e.y) <= range);
    }

    applySlow(enemy, amount, duration) {
        if (amount > enemy.slowAmount) {
            enemy.slowAmount = Math.min(amount, 0.6);
            enemy.slowTimer = duration;
        }
    }

    dist(x1, y1, x2, y2) {
        return Math.sqrt((x1-x2)*(x1-x2) + (y1-y2)*(y1-y2));
    }

    // ==================== 特效与飘字 ====================

    addEffect(x, y, type, duration) {
        this.effects.push({ x, y, type, duration, maxDuration: duration, timer: 0 });
    }

    updateEffects(dt) {
        for (const fx of this.effects) {
            fx.timer += dt;
        }
        this.effects = this.effects.filter(fx => fx.timer < fx.duration);
    }

    addFloatText(x, y, text, color) {
        this.floatTexts.push({ x, y, text, color, timer: 0, duration: 1.0 });
    }

    updateFloatTexts(dt) {
        for (const ft of this.floatTexts) {
            ft.timer += dt;
            ft.y -= dt * 0.5;
        }
        this.floatTexts = this.floatTexts.filter(ft => ft.timer < ft.duration);
    }

    updateProjectiles(dt) {
        for (const p of this.projectiles) {
            p.timer -= dt;
        }
        this.projectiles = this.projectiles.filter(p => p.timer > 0);
    }

    // ==================== 游戏结束 ====================

    checkGameEnd() {
        if (this.gameOver) return;

        // 败
        if (this.coreHp <= 0) {
            this.gameOver = true;
            this.victory = false;
            this.phase = 'result';
            return;
        }

        // 胜（Boss击杀或Boss波时间到且核心存活）
        if (this.phase === 'boss') {
            if (this.bossKilled) {
                this.gameOver = true;
                this.victory = true;
                this.phase = 'result';
                return;
            }
            if (this.phaseTimer <= 0) {
                this.gameOver = true;
                this.victory = this.coreHp > 0;
                this.phase = 'result';
                return;
            }
        }

        // 总时间用尽
        if (this.timer <= 0) {
            this.gameOver = true;
            this.victory = this.coreHp > 0;
            this.phase = 'result';
        }
    }

    getScore() {
        let score = 0;
        score += this.coreHp * 100;
        score += this.kills * 10;
        score -= this.leaked * 20;
        if (this.bossKilled) score += 500;
        if (this.victory) score += 300;
        return Math.max(0, score);
    }

    getPhaseDisplay() {
        switch (this.phase) {
            case 'preparing': return `部署准备 ${Math.ceil(this.phaseTimer)}s`;
            case 'combat': return `第 ${this.wave}/${this.totalWaves} 波`;
            case 'intermission': return `间歇 ${Math.ceil(this.phaseTimer)}s`;
            case 'event': return '事件选择';
            case 'boss_prep': return `Boss准备 ${Math.ceil(this.phaseTimer)}s`;
            case 'boss': return 'BOSS战';
            case 'result': return this.victory ? '胜利' : '失败';
            default: return '';
        }
    }
}
