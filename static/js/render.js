// ==================== 暮光哨站 - Canvas 渲染系统 ====================

class GameRenderer {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.ts = TILE_SIZE;
        this.animTime = 0;
    }

    resize(map) {
        this.canvas.width = map.width * this.ts;
        this.canvas.height = map.height * this.ts;
    }

    render(engine, dt) {
        if (!engine.map) return;
        this.animTime += dt;

        const ctx = this.ctx;
        const ts = this.ts;

        ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

        this.drawBackground(engine);
        this.drawPaths(engine);
        this.drawSlots(engine);
        this.drawCore(engine);
        this.drawUnits(engine);
        this.drawEnemies(engine);
        this.drawProjectiles(engine);
        this.drawEffects(engine);
        this.drawFloatTexts(engine);
        this.drawHoverSlot(engine);
    }

    drawBackground(engine) {
        const ctx = this.ctx;
        const ts = this.ts;
        const map = engine.map;

        // 深色背景
        ctx.fillStyle = '#08081a';
        ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        // 网格线
        ctx.strokeStyle = 'rgba(30,30,60,0.4)';
        ctx.lineWidth = 0.5;
        for (let x = 0; x <= map.width; x++) {
            ctx.beginPath();
            ctx.moveTo(x * ts, 0);
            ctx.lineTo(x * ts, map.height * ts);
            ctx.stroke();
        }
        for (let y = 0; y <= map.height; y++) {
            ctx.beginPath();
            ctx.moveTo(0, y * ts);
            ctx.lineTo(map.width * ts, y * ts);
            ctx.stroke();
        }
    }

    drawPaths(engine) {
        const ctx = this.ctx;
        const ts = this.ts;

        for (const path of engine.map.paths) {
            // 路径底色
            for (const p of path) {
                ctx.fillStyle = '#1a1a30';
                ctx.fillRect(p.x * ts + 1, p.y * ts + 1, ts - 2, ts - 2);
            }

            // 路径流动线
            ctx.strokeStyle = 'rgba(0,212,255,0.08)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            for (let i = 0; i < path.length; i++) {
                const px = path[i].x * ts + ts/2;
                const py = path[i].y * ts + ts/2;
                if (i === 0) ctx.moveTo(px, py);
                else ctx.lineTo(px, py);
            }
            ctx.stroke();

            // 方向箭头（动画）
            const offset = (this.animTime * 2) % 3;
            ctx.fillStyle = 'rgba(0,212,255,0.15)';
            for (let i = Math.floor(offset); i < path.length - 1; i += 3) {
                const p0 = path[i];
                const p1 = path[i + 1];
                const cx = (p0.x + p1.x) / 2 * ts + ts/2;
                const cy = (p0.y + p1.y) / 2 * ts + ts/2;
                ctx.beginPath();
                ctx.arc(cx, cy, 3, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        // 刷怪点标记
        for (const sp of engine.map.spawns) {
            const pulse = 0.5 + 0.5 * Math.sin(this.animTime * 3);
            ctx.fillStyle = `rgba(255,68,68,${0.1 + pulse * 0.1})`;
            ctx.fillRect(sp.x * ts + 2, sp.y * ts + 2, ts - 4, ts - 4);
            ctx.strokeStyle = `rgba(255,68,68,${0.3 + pulse * 0.2})`;
            ctx.lineWidth = 1;
            ctx.strokeRect(sp.x * ts + 2, sp.y * ts + 2, ts - 4, ts - 4);

            ctx.fillStyle = 'rgba(255,68,68,0.6)';
            ctx.font = '10px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('SPAWN', sp.x * ts + ts/2, sp.y * ts + ts/2 + 4);
        }
    }

    drawSlots(engine) {
        const ctx = this.ctx;
        const ts = this.ts;

        // 当选中手牌时，判断哪些格子可部署
        let selectedCardType = null;
        if (engine.selectedHandIdx >= 0) {
            const card = engine.hand[engine.selectedHandIdx];
            if (card && !card.deployed && card.cooldown <= 0) {
                selectedCardType = card.deployType;
            }
        }

        for (const slot of engine.map.slots) {
            const sv = SLOT_VISUALS[slot.type] || SLOT_VISUALS.ground;
            const occupied = engine.units.some(u => u.slotId === slot.id);
            const compatible = selectedCardType && slot.type === selectedCardType && !occupied && engine.dp >= (engine.hand[engine.selectedHandIdx]?.dp || 999);

            // 背景
            if (compatible) {
                // 兼容的格子发光高亮
                const pulse = 0.6 + 0.4 * Math.sin(this.animTime * 4);
                ctx.fillStyle = `rgba(0,255,136,${0.08 + 0.06 * pulse})`;
            } else {
                ctx.fillStyle = occupied ? 'rgba(255,255,255,0.03)' : sv.bg;
            }
            ctx.fillRect(slot.x * ts + 1, slot.y * ts + 1, ts - 2, ts - 2);

            // 边框
            if (compatible) {
                const pulse = 0.6 + 0.4 * Math.sin(this.animTime * 4);
                ctx.strokeStyle = `rgba(0,255,136,${0.4 + 0.3 * pulse})`;
                ctx.lineWidth = 2;
            } else {
                ctx.strokeStyle = occupied ? 'rgba(255,255,255,0.1)' : sv.border;
                ctx.lineWidth = 1;
            }
            ctx.strokeRect(slot.x * ts + 1, slot.y * ts + 1, ts - 2, ts - 2);

            // 标签（未占用时显示类型）
            if (!occupied) {
                ctx.fillStyle = compatible ? 'rgba(0,255,136,0.5)' : sv.labelColor + '40';
                ctx.font = 'bold 16px sans-serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(sv.icon, slot.x * ts + ts/2, slot.y * ts + ts/2 - 2);

                ctx.fillStyle = compatible ? 'rgba(0,255,136,0.6)' : sv.labelColor + '60';
                ctx.font = '9px sans-serif';
                ctx.textBaseline = 'top';
                ctx.fillText(sv.label, slot.x * ts + ts/2, slot.y * ts + ts/2 + 8);
            }
        }
    }

    drawCore(engine) {
        const ctx = this.ctx;
        const ts = this.ts;
        const core = engine.map.core;
        const cx = core.x * ts + ts/2;
        const cy = core.y * ts + ts/2;

        // 发光效果
        const pulse = 0.7 + 0.3 * Math.sin(this.animTime * 2);
        const grad = ctx.createRadialGradient(cx, cy, 5, cx, cy, ts);
        grad.addColorStop(0, `rgba(255,215,0,${0.3 * pulse})`);
        grad.addColorStop(1, 'rgba(255,215,0,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(core.x * ts, core.y * ts, ts, ts);

        // 核心图标
        ctx.fillStyle = `rgba(255,215,0,${0.6 + 0.4 * pulse})`;
        ctx.beginPath();
        ctx.arc(cx, cy, 12, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#1a1000';
        ctx.font = 'bold 14px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('♦', cx, cy);

        // 耐久指示
        ctx.fillStyle = engine.coreHp > 1 ? '#ffd700' : '#ff3366';
        ctx.font = 'bold 10px sans-serif';
        ctx.textBaseline = 'top';
        ctx.fillText(`HP:${engine.coreHp}`, cx, cy + 16);
    }

    drawUnits(engine) {
        const ctx = this.ctx;
        const ts = this.ts;

        for (const unit of engine.units) {
            const cx = unit.x * ts + ts/2;
            const cy = unit.y * ts + ts/2;
            const classInfo = CLASSES[unit.cls];
            const color = classInfo?.color || '#888';

            // 攻击范围（选中时显示）
            if (engine.selectedHandIdx >= 0 && engine.units.some(u => u.handIdx === engine.selectedHandIdx && u.id === unit.id)) {
                ctx.strokeStyle = `rgba(${this.hexToRgb(color)},0.2)`;
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.arc(cx, cy, unit.range * ts, 0, Math.PI * 2);
                ctx.stroke();
            }

            // 底座
            ctx.fillStyle = 'rgba(0,0,0,0.4)';
            ctx.beginPath();
            ctx.ellipse(cx, cy + 10, 14, 6, 0, 0, Math.PI * 2);
            ctx.fill();

            // 主体
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.arc(cx, cy, 14, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = 'rgba(0,0,0,0.3)';
            ctx.beginPath();
            ctx.arc(cx, cy, 14, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.arc(cx, cy - 2, 12, 0, Math.PI * 2);
            ctx.fill();

            // 图标
            ctx.fillStyle = '#fff';
            ctx.font = '16px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(classInfo?.icon || '?', cx, cy - 2);

            // 血条
            this.drawHealthBar(cx, cy - 22, 24, 3, unit.hp, unit.maxHp, '#00ff88');

            // 等级 + 升级提示
            ctx.textBaseline = 'top';
            if (unit.level >= 2) {
                ctx.fillStyle = unit.level === 3 ? '#ffd700' : '#88ccff';
                ctx.font = 'bold 10px sans-serif';
                ctx.fillText(`★${unit.level}`, cx, cy + 12);
            } else {
                ctx.fillStyle = '#aaa';
                ctx.font = '9px sans-serif';
                ctx.fillText(`Lv${unit.level}`, cx, cy + 12);
            }

            // 选中高亮（可升级/可撤退）
            if (engine.selectedUnit === unit.id) {
                ctx.strokeStyle = '#ffd700';
                ctx.lineWidth = 2;
                ctx.setLineDash([4, 3]);
                ctx.beginPath();
                ctx.arc(cx, cy, 18, 0, Math.PI * 2);
                ctx.stroke();
                ctx.setLineDash([]);

                // 显示射程
                ctx.strokeStyle = 'rgba(255,215,0,0.15)';
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.arc(cx, cy, unit.range * ts, 0, Math.PI * 2);
                ctx.stroke();
            }

            // 攻击线
            if (unit.target) {
                const target = engine.enemies.find(e => e.id === unit.target);
                if (target) {
                    ctx.strokeStyle = `rgba(${this.hexToRgb(color)},0.3)`;
                    ctx.lineWidth = 1;
                    ctx.setLineDash([4, 4]);
                    ctx.beginPath();
                    ctx.moveTo(cx, cy);
                    ctx.lineTo(target.x * ts + ts/2, target.y * ts + ts/2);
                    ctx.stroke();
                    ctx.setLineDash([]);
                }
            }
        }
    }

    drawEnemies(engine) {
        const ctx = this.ctx;
        const ts = this.ts;

        for (const e of engine.enemies) {
            if (e.dead) continue;
            if (e.stealth && !e.revealed) continue;

            const cx = e.x * ts + ts/2;
            const cy = e.y * ts + ts/2;
            const size = e.size || 8;

            // Boss特殊渲染
            if (e.isBoss) {
                this.drawBoss(e, engine);
                continue;
            }

            // 飞行敌人偏移
            const flyOffset = e.flying ? -8 : 0;

            // 阴影
            if (e.flying) {
                ctx.fillStyle = 'rgba(0,0,0,0.3)';
                ctx.beginPath();
                ctx.ellipse(cx, cy + 4, size * 0.8, size * 0.4, 0, 0, Math.PI * 2);
                ctx.fill();
            }

            // 敌人主体
            ctx.fillStyle = e.color;
            if (e.elite) {
                ctx.shadowColor = e.color;
                ctx.shadowBlur = 8;
            }
            ctx.beginPath();
            if (e.flying) {
                // 菱形
                ctx.moveTo(cx, cy + flyOffset - size);
                ctx.lineTo(cx + size, cy + flyOffset);
                ctx.lineTo(cx, cy + flyOffset + size * 0.5);
                ctx.lineTo(cx - size, cy + flyOffset);
            } else {
                ctx.arc(cx, cy + flyOffset, size, 0, Math.PI * 2);
            }
            ctx.fill();
            ctx.shadowBlur = 0;

            // 精英标记
            if (e.elite) {
                ctx.strokeStyle = '#ffd700';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.arc(cx, cy + flyOffset, size + 3, 0, Math.PI * 2);
                ctx.stroke();
            }

            // 减速指示
            if (e.slowAmount > 0) {
                ctx.fillStyle = 'rgba(0,180,255,0.4)';
                ctx.beginPath();
                ctx.arc(cx, cy + flyOffset, size + 2, 0, Math.PI * 2);
                ctx.fill();
            }

            // 灼烧指示
            if (e.burnTimer > 0) {
                ctx.fillStyle = `rgba(255,100,0,${0.3 + 0.3 * Math.sin(this.animTime * 8)})`;
                ctx.beginPath();
                ctx.arc(cx, cy + flyOffset, size + 1, 0, Math.PI * 2);
                ctx.fill();
            }

            // 血条
            const barY = cy + flyOffset - size - 6;
            this.drawHealthBar(cx, barY, size * 2, 3, e.hp, e.maxHp, '#ff4444');

            // 护盾条
            if (e.maxShieldHp > 0) {
                this.drawHealthBar(cx, barY - 4, size * 2, 2, e.shieldHp, e.maxShieldHp, '#44aaff');
            }

            // 标记
            if (e.marked) {
                ctx.strokeStyle = '#ff6600';
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.arc(cx, cy + flyOffset, size + 4, 0, Math.PI * 2);
                ctx.stroke();
            }
        }
    }

    drawBoss(boss, engine) {
        const ctx = this.ctx;
        const ts = this.ts;
        const cx = boss.x * ts + ts/2;
        const cy = boss.y * ts + ts/2;
        const size = boss.size;

        // Boss光晕
        const grad = ctx.createRadialGradient(cx, cy, size, cx, cy, size * 3);
        grad.addColorStop(0, `rgba(${this.hexToRgb(boss.color)},0.15)`);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(cx - size * 3, cy - size * 3, size * 6, size * 6);

        // Boss护盾
        if (engine.bossShieldActive) {
            const pulse = 0.5 + 0.5 * Math.sin(this.animTime * 5);
            ctx.strokeStyle = `rgba(68,170,255,${0.5 + pulse * 0.3})`;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(cx, cy, size + 6, 0, Math.PI * 2);
            ctx.stroke();

            ctx.fillStyle = `rgba(68,170,255,${0.1 + pulse * 0.05})`;
            ctx.beginPath();
            ctx.arc(cx, cy, size + 6, 0, Math.PI * 2);
            ctx.fill();
        }

        // Boss主体
        ctx.fillStyle = boss.color;
        ctx.shadowColor = boss.color;
        ctx.shadowBlur = 12;

        // 六边形
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
            const angle = (Math.PI / 3) * i - Math.PI / 6;
            const px = cx + size * Math.cos(angle);
            const py = cy + size * Math.sin(angle);
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.shadowBlur = 0;

        // Boss名
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('BOSS', cx, cy);

        // 血条（大）
        this.drawHealthBar(cx, cy - size - 10, size * 3, 5, boss.hp, boss.maxHp, '#ff3366');

        // 眩晕指示
        if (boss._stunTimer > 0) {
            ctx.fillStyle = 'rgba(255,255,0,0.3)';
            ctx.font = '14px sans-serif';
            ctx.fillText('💫', cx + size + 4, cy - size);
        }
    }

    drawProjectiles(engine) {
        const ctx = this.ctx;
        const ts = this.ts;

        for (const p of engine.projectiles) {
            const alpha = p.timer / 0.15;
            ctx.strokeStyle = p.color.replace(')', `,${alpha})`).replace('rgb', 'rgba');
            if (!ctx.strokeStyle.includes('rgba')) {
                ctx.strokeStyle = p.color;
                ctx.globalAlpha = alpha;
            }
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(p.x1 * ts + ts/2, p.y1 * ts + ts/2);
            ctx.lineTo(p.x2 * ts + ts/2, p.y2 * ts + ts/2);
            ctx.stroke();
            ctx.globalAlpha = 1;
        }
    }

    drawEffects(engine) {
        const ctx = this.ctx;
        const ts = this.ts;

        for (const fx of engine.effects) {
            const cx = fx.x * ts + ts/2;
            const cy = fx.y * ts + ts/2;
            const progress = fx.timer / fx.duration;

            switch (fx.type) {
                case 'deploy':
                    ctx.strokeStyle = `rgba(0,212,255,${1 - progress})`;
                    ctx.lineWidth = 2;
                    ctx.beginPath();
                    ctx.arc(cx, cy, 20 * progress, 0, Math.PI * 2);
                    ctx.stroke();
                    break;
                case 'death':
                    ctx.fillStyle = `rgba(255,100,50,${1 - progress})`;
                    for (let i = 0; i < 4; i++) {
                        const angle = (Math.PI / 2) * i + progress * 2;
                        const d = 10 * progress;
                        ctx.beginPath();
                        ctx.arc(cx + Math.cos(angle)*d, cy + Math.sin(angle)*d, 3*(1-progress), 0, Math.PI*2);
                        ctx.fill();
                    }
                    break;
                case 'aoe':
                    ctx.fillStyle = `rgba(255,100,50,${0.3*(1-progress)})`;
                    ctx.beginPath();
                    ctx.arc(cx, cy, 30 * progress, 0, Math.PI * 2);
                    ctx.fill();
                    break;
                case 'chain':
                    ctx.fillStyle = `rgba(100,180,255,${1-progress})`;
                    ctx.beginPath();
                    ctx.arc(cx, cy, 8*(1-progress), 0, Math.PI * 2);
                    ctx.fill();
                    break;
                case 'burst':
                    ctx.fillStyle = `rgba(255,50,100,${0.4*(1-progress)})`;
                    ctx.beginPath();
                    ctx.arc(cx, cy, 40*progress, 0, Math.PI*2);
                    ctx.fill();
                    break;
                case 'explosion':
                    ctx.fillStyle = `rgba(255,150,0,${0.5*(1-progress)})`;
                    ctx.beginPath();
                    ctx.arc(cx, cy, 35*progress, 0, Math.PI*2);
                    ctx.fill();
                    break;
                case 'boss_shield':
                    ctx.strokeStyle = `rgba(68,170,255,${0.3*(1-progress)})`;
                    ctx.lineWidth = 3;
                    ctx.beginPath();
                    ctx.arc(cx, cy, 25 + 10*progress, 0, Math.PI*2);
                    ctx.stroke();
                    break;
                case 'summon':
                    ctx.fillStyle = `rgba(255,100,68,${0.4*(1-progress)})`;
                    ctx.beginPath();
                    ctx.arc(cx, cy, 20*progress, 0, Math.PI*2);
                    ctx.fill();
                    break;
                case 'dash':
                    ctx.strokeStyle = `rgba(255,50,136,${1-progress})`;
                    ctx.lineWidth = 3;
                    ctx.beginPath();
                    ctx.moveTo(cx - 20, cy);
                    ctx.lineTo(cx + 20, cy);
                    ctx.stroke();
                    break;
                case 'damage':
                    ctx.fillStyle = `rgba(255,0,0,${0.4*(1-progress)})`;
                    ctx.fillRect(cx - ts/2, cy - ts/2, ts, ts);
                    break;
                case 'shield':
                    ctx.strokeStyle = `rgba(0,255,136,${1-progress})`;
                    ctx.lineWidth = 2;
                    ctx.beginPath();
                    ctx.arc(cx, cy, 18, 0, Math.PI*2);
                    ctx.stroke();
                    break;
                case 'buff':
                    ctx.fillStyle = `rgba(255,215,0,${0.3*(1-progress)})`;
                    ctx.beginPath();
                    ctx.arc(cx, cy, 15*(1+progress), 0, Math.PI*2);
                    ctx.fill();
                    break;
                case 'shockwave':
                    ctx.strokeStyle = `rgba(255,200,50,${1-progress})`;
                    ctx.lineWidth = 2;
                    ctx.beginPath();
                    ctx.arc(cx, cy, 50*progress, 0, Math.PI*2);
                    ctx.stroke();
                    break;
            }
        }
    }

    drawFloatTexts(engine) {
        const ctx = this.ctx;
        const ts = this.ts;

        for (const ft of engine.floatTexts) {
            const alpha = 1 - ft.timer / ft.duration;
            ctx.fillStyle = ft.color;
            ctx.globalAlpha = alpha;
            ctx.font = 'bold 13px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(ft.text, ft.x * ts + ts/2, ft.y * ts + ts/2);
            ctx.globalAlpha = 1;
        }
    }

    drawHoverSlot(engine) {
        if (engine.hoveredSlot < 0) return;
        const slot = engine.map.slots.find(s => s.id === engine.hoveredSlot);
        if (!slot) return;

        const ctx = this.ctx;
        const ts = this.ts;

        const canPlace = engine.selectedHandIdx >= 0 && engine.canDeploy(engine.selectedHandIdx, slot.id);
        ctx.strokeStyle = canPlace ? 'rgba(0,255,136,0.6)' : 'rgba(255,51,102,0.4)';
        ctx.lineWidth = 2;
        ctx.strokeRect(slot.x * ts, slot.y * ts, ts, ts);

        // 显示范围预览
        if (canPlace) {
            const card = engine.hand[engine.selectedHandIdx];
            if (card && card.range > 0) {
                ctx.strokeStyle = 'rgba(0,255,136,0.15)';
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.arc(slot.x * ts + ts/2, slot.y * ts + ts/2, card.range * ts, 0, Math.PI * 2);
                ctx.stroke();
            }
        }
    }

    // ==================== 辅助函数 ====================

    drawHealthBar(cx, cy, width, height, current, max, color) {
        const ctx = this.ctx;
        const ratio = Math.max(0, current / max);
        const x = cx - width / 2;

        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.fillRect(x, cy, width, height);

        ctx.fillStyle = color;
        ctx.fillRect(x, cy, width * ratio, height);
    }

    hexToRgb(hex) {
        const r = parseInt(hex.slice(1,3), 16);
        const g = parseInt(hex.slice(3,5), 16);
        const b = parseInt(hex.slice(5,7), 16);
        return `${r},${g},${b}`;
    }

    getSlotAt(mx, my, engine) {
        const ts = this.ts;
        const gx = Math.floor(mx / ts);
        const gy = Math.floor(my / ts);

        const slots = engine ? engine.map.slots : (this._currentMap ? this._currentMap.slots : MAP_DOUBLE_GATE.slots);
        for (const slot of slots) {
            if (slot.x === gx && slot.y === gy) return slot.id;
        }
        return -1;
    }

    getUnitAt(mx, my, engine) {
        const ts = this.ts;
        for (const unit of engine.units) {
            const cx = unit.x * ts + ts/2;
            const cy = unit.y * ts + ts/2;
            if (Math.abs(mx - cx) < ts/2 && Math.abs(my - cy) < ts/2) {
                return unit;
            }
        }
        return null;
    }
}
