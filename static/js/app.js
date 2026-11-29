// ==================== 暮光哨站 - 主应用控制器 ====================

const API_CONFIG_STORAGE_KEY = 'twilight_outpost_api_config';

const DEFAULT_PROVIDER_PRESETS = [
    { id: 'gemini', name: 'Google Gemini', protocol: 'gemini', defaultBaseUrl: 'https://generativelanguage.googleapis.com/v1beta', defaultModel: 'gemini-2.5-flash', models: ['gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-2.0-flash'], requiresKey: true },
    { id: 'openai', name: 'OpenAI', protocol: 'openai', defaultBaseUrl: 'https://api.openai.com/v1', defaultModel: 'gpt-4o-mini', models: ['gpt-4o-mini', 'gpt-4o', 'gpt-4.1-mini'], requiresKey: true },
    { id: 'deepseek', name: 'DeepSeek', protocol: 'openai', defaultBaseUrl: 'https://api.deepseek.com/v1', defaultModel: 'deepseek-chat', models: ['deepseek-chat', 'deepseek-reasoner'], requiresKey: true },
    { id: 'anthropic', name: 'Anthropic Claude', protocol: 'anthropic', defaultBaseUrl: 'https://api.anthropic.com/v1', defaultModel: 'claude-sonnet-4-20250514', models: ['claude-sonnet-4-20250514', 'claude-3-5-sonnet-latest', 'claude-3-5-haiku-latest'], requiresKey: true },
    { id: 'qwen', name: '通义千问 Qwen (DashScope)', protocol: 'openai', defaultBaseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1', defaultModel: 'qwen-plus', models: ['qwen-plus', 'qwen-turbo', 'qwen-max'], requiresKey: true },
    { id: 'zhipu', name: '智谱 GLM', protocol: 'openai', defaultBaseUrl: 'https://open.bigmodel.cn/api/paas/v4', defaultModel: 'glm-4-flash', models: ['glm-4-flash', 'glm-4-plus', 'glm-4-air'], requiresKey: true },
    { id: 'moonshot', name: '月之暗面 Kimi', protocol: 'openai', defaultBaseUrl: 'https://api.moonshot.cn/v1', defaultModel: 'moonshot-v1-8k', models: ['moonshot-v1-8k', 'kimi-k2-0711-preview'], requiresKey: true },
    { id: 'siliconflow', name: '硅基流动 SiliconFlow', protocol: 'openai', defaultBaseUrl: 'https://api.siliconflow.cn/v1', defaultModel: 'deepseek-ai/DeepSeek-V3', models: ['deepseek-ai/DeepSeek-V3', 'Qwen/Qwen2.5-72B-Instruct'], requiresKey: true },
    { id: 'custom', name: '自定义兼容接口 (OpenAI/Ollama/中转)', protocol: 'openai', defaultBaseUrl: 'http://localhost:11434/v1', defaultModel: 'qwen2.5:7b', models: ['qwen2.5:7b', 'llama3.1:8b'], requiresKey: false },
];

class App {
    constructor() {
        this.engine = new GameEngine();
        this.renderer = null;
        this.state = 'menu';
        this.mission = null;
        this.cardPool = [];
        this.selectedPoolCards = [];
        this.selectedMap = null;
        this.lastTime = 0;
        this.eventTimerId = null;

        this.providerPresets = DEFAULT_PROVIDER_PRESETS;
        this.apiStatus = { configured: false, provider: '', protocol: '', baseUrl: '', model: '', maskedKey: '' };

        this.init();
    }

    init() {
        // 菜单
        document.getElementById('btnStart').addEventListener('click', () => this.showMapSelect());
        document.getElementById('btnRestart').addEventListener('click', () => this.showMapSelect());
        document.getElementById('btnOpenApiConfig').addEventListener('click', () => this.openApiModal());
        document.getElementById('btnQuickDeleteApi').addEventListener('click', () => this.deleteApiConfig(true));

        // 地图选择
        document.getElementById('btnGenMap').addEventListener('click', () => this.generateNewMap());
        document.getElementById('btnAiMap').addEventListener('click', () => this.aiGenerateMap());
        document.getElementById('btnMapApiConfig').addEventListener('click', () => this.openApiModal());
        document.getElementById('btnBackMenu').addEventListener('click', () => this.showScreen('menuScreen'));
        document.getElementById('btnClearMaps').addEventListener('click', () => this.clearAllGenerated());

        // API 配置弹窗
        document.getElementById('btnCloseApiModal').addEventListener('click', () => this.closeApiModal());
        document.getElementById('apiConfigModal').addEventListener('click', (e) => {
            if (e.target.id === 'apiConfigModal') this.closeApiModal();
        });
        document.getElementById('apiProvider').addEventListener('change', (e) => this.onProviderChange(e.target.value, false));
        document.getElementById('btnToggleApiKey').addEventListener('click', () => this.toggleApiKeyVisibility());
        document.getElementById('btnTestApi').addEventListener('click', () => this.testApiConnection());
        document.getElementById('btnSaveApi').addEventListener('click', () => this.saveApiConfig());
        document.getElementById('btnDeleteApi').addEventListener('click', () => this.deleteApiConfig(false));

        // 情报→选卡
        document.getElementById('btnToSelect').addEventListener('click', () => this.goToSelect());
        document.getElementById('btnConfirmCards').addEventListener('click', () => this.confirmCards());

        // 游戏中
        document.getElementById('btnSpeed').addEventListener('click', () => this.toggleSpeed());
        document.getElementById('btnPause').addEventListener('click', () => this.togglePause());
        document.getElementById('btnResume').addEventListener('click', () => this.togglePause());

        // 升级/撤退面板
        document.getElementById('btnUpgrade').addEventListener('click', () => this.upgradeSelected());
        document.getElementById('btnRetreat').addEventListener('click', () => this.retreatSelected());
        document.getElementById('btnCloseUap').addEventListener('click', () => this.closeUnitPanel());

        // 事件
        document.getElementById('eventOptA').addEventListener('click', () => this.chooseEvent('A'));
        document.getElementById('eventOptB').addEventListener('click', () => this.chooseEvent('B'));

        // Canvas 交互
        const canvas = document.getElementById('gameCanvas');
        canvas.addEventListener('mousemove', (e) => this.onCanvasMouseMove(e));
        canvas.addEventListener('click', (e) => this.onCanvasClick(e));
        canvas.addEventListener('contextmenu', (e) => { e.preventDefault(); this.onCanvasRightClick(e); });

        // 全局键盘
        document.addEventListener('keydown', (e) => {
            if (e.code === 'Space' && this.state === 'playing' && !this.isApiModalOpen()) {
                e.preventDefault();
                this.togglePause();
            }
            if (e.code === 'Escape') {
                if (this.isApiModalOpen()) {
                    this.closeApiModal();
                    return;
                }
                this.closeUnitPanel();
                this.engine.selectedHandIdx = -1;
            }
        });

        // 确保默认地图库 & 初始化 API 配置状态
        ensureDefaultMaps();
        this.initApiConfig();
    }

    // ==================== 多厂商 API 配置 & 一键删除 ====================

    isApiModalOpen() {
        return document.getElementById('apiConfigModal').classList.contains('active');
    }

    getProviderPreset(id) {
        return this.providerPresets.find(p => p.id === id) || this.providerPresets[0];
    }

    getProviderDisplayName(id) {
        const preset = this.providerPresets.find(p => p.id === id);
        return preset ? preset.name : (id || '自定义');
    }

    async initApiConfig() {
        try {
            const resp = await fetch('/api/providers', { cache: 'no-store' });
            if (resp.ok) {
                const data = await resp.json();
                if (Array.isArray(data.providers) && data.providers.length > 0) {
                    this.providerPresets = data.providers;
                }
            }
        } catch (err) {
            console.warn('获取厂商预设失败，使用内置列表:', err);
        }

        this.renderProviderOptions();
        await this.refreshApiStatus();

        // 若后端当前未配置，但用户此前明确勾选了“在当前浏览器记住配置”，自动同步至后端内存
        if (!this.apiStatus.configured) {
            const remembered = this.loadRememberedApiConfig();
            if (remembered && remembered.provider && remembered.baseUrl && remembered.model) {
                try {
                    const resp = await fetch('/api/config', {
                        method: 'POST',
                        cache: 'no-store',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(remembered),
                    });
                    if (resp.ok) {
                        const data = await resp.json();
                        if (data.ok && data.status) {
                            this.apiStatus = data.status;
                            this.renderApiStatusUI();
                        }
                    }
                } catch (err) {
                    console.warn('同步本地记住的 API 配置失败:', err);
                }
            }
        }
    }

    renderProviderOptions() {
        const select = document.getElementById('apiProvider');
        select.innerHTML = '';
        for (const p of this.providerPresets) {
            const opt = document.createElement('option');
            opt.value = p.id;
            opt.textContent = p.name;
            select.appendChild(opt);
        }
        this.onProviderChange(this.providerPresets[0].id, false);
    }

    onProviderChange(providerId, preserveValues) {
        const preset = this.getProviderPreset(providerId);
        if (!preset) return;

        if (!preserveValues) {
            document.getElementById('apiProtocol').value = preset.protocol;
            document.getElementById('apiBaseUrl').value = preset.defaultBaseUrl;
            document.getElementById('apiModel').value = preset.defaultModel;
        }

        const chips = document.getElementById('apiModelChips');
        chips.innerHTML = '';
        const currentModel = document.getElementById('apiModel').value;
        for (const m of preset.models || []) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'model-chip' + (m === currentModel ? ' active' : '');
            btn.textContent = m;
            btn.addEventListener('click', () => {
                document.getElementById('apiModel').value = m;
                chips.querySelectorAll('.model-chip').forEach(el => el.classList.toggle('active', el.textContent === m));
            });
            chips.appendChild(btn);
        }

        const keyInput = document.getElementById('apiKeyInput');
        keyInput.placeholder = preset.requiresKey
            ? `输入 ${preset.name} 的 API Key`
            : '可选：自定义接口或本地 Ollama 可留空';
    }

    async refreshApiStatus() {
        try {
            const resp = await fetch('/api/config', { cache: 'no-store' });
            if (resp.ok) {
                this.apiStatus = await resp.json();
            }
        } catch (err) {
            this.apiStatus = { configured: false, provider: '', protocol: '', baseUrl: '', model: '', maskedKey: '' };
        }
        this.renderApiStatusUI();
    }

    renderApiStatusUI() {
        const st = this.apiStatus || { configured: false };
        const menuPill = document.getElementById('menuApiStatus');
        const quickDelBtn = document.getElementById('btnQuickDeleteApi');
        const mapBadge = document.getElementById('mapApiBadge');
        const statusBar = document.getElementById('apiStatusBar');
        const statusSummary = document.getElementById('apiStatusSummary');

        if (st.configured) {
            const providerName = this.getProviderDisplayName(st.provider);
            menuPill.classList.add('online');
            menuPill.classList.remove('offline');
            menuPill.querySelector('.status-text').textContent = `AI导演已启用 · ${providerName} (${st.model})`;
            quickDelBtn.style.display = 'inline-block';

            mapBadge.textContent = `AI 导演已就绪：${providerName} · ${st.model}（密钥 ${st.maskedKey || '无密钥'}）`;
            mapBadge.classList.add('online');

            statusBar.classList.add('online');
            statusBar.classList.remove('offline');
            statusSummary.textContent = `后台状态：已启用 · ${providerName} / ${st.model}${st.maskedKey ? ' (' + st.maskedKey + ')' : ''}`;
        } else {
            menuPill.classList.remove('online');
            menuPill.classList.add('offline');
            menuPill.querySelector('.status-text').textContent = 'AI导演：未配置（本地模式）';
            quickDelBtn.style.display = 'none';

            mapBadge.textContent = '当前模式：本地生成（配置 AI API 后可启用实时大模型生成）';
            mapBadge.classList.remove('online');

            statusBar.classList.remove('online');
            statusBar.classList.add('offline');
            statusSummary.textContent = '后台状态：未配置（内存无任何密钥缓存）';
        }
    }

    async openApiModal() {
        this.clearApiMsg();
        await this.refreshApiStatus();

        const remembered = this.loadRememberedApiConfig();
        document.getElementById('apiRememberLocal').checked = Boolean(remembered);

        if (this.apiStatus.configured) {
            document.getElementById('apiProvider').value = this.apiStatus.provider || 'custom';
            document.getElementById('apiProtocol').value = this.apiStatus.protocol || 'openai';
            document.getElementById('apiBaseUrl').value = this.apiStatus.baseUrl || '';
            document.getElementById('apiModel').value = this.apiStatus.model || '';
            this.onProviderChange(this.apiStatus.provider || 'custom', true);
            const keyInput = document.getElementById('apiKeyInput');
            keyInput.value = remembered?.apiKey || '';
            if (!keyInput.value && this.apiStatus.maskedKey) {
                keyInput.placeholder = `已配置 (${this.apiStatus.maskedKey})，重新输入可覆盖`;
            }
        } else {
            const defaultProvider = this.providerPresets[0]?.id || 'gemini';
            document.getElementById('apiProvider').value = defaultProvider;
            this.onProviderChange(defaultProvider, false);
            document.getElementById('apiKeyInput').value = '';
        }

        document.getElementById('apiKeyInput').type = 'password';
        document.getElementById('apiConfigModal').classList.add('active');
    }

    closeApiModal() {
        document.getElementById('apiConfigModal').classList.remove('active');
        // 关闭弹窗时顺手清理密码框中的明文显示状态
        document.getElementById('apiKeyInput').type = 'password';
    }

    toggleApiKeyVisibility() {
        const input = document.getElementById('apiKeyInput');
        input.type = input.type === 'password' ? 'text' : 'password';
    }

    showApiMsg(text, type = 'info') {
        const el = document.getElementById('apiConfigMsg');
        el.textContent = text;
        el.className = `api-config-msg ${type}`;
        el.style.display = 'block';
    }

    clearApiMsg() {
        const el = document.getElementById('apiConfigMsg');
        el.style.display = 'none';
        el.textContent = '';
    }

    collectApiForm() {
        return {
            provider: document.getElementById('apiProvider').value,
            protocol: document.getElementById('apiProtocol').value,
            baseUrl: document.getElementById('apiBaseUrl').value.trim(),
            model: document.getElementById('apiModel').value.trim(),
            apiKey: document.getElementById('apiKeyInput').value.trim(),
        };
    }

    async testApiConnection() {
        const payload = this.collectApiForm();
        if (!payload.apiKey && this.apiStatus.configured && this.apiStatus.provider === payload.provider) {
            payload.useSaved = true;
        }

        const btn = document.getElementById('btnTestApi');
        btn.disabled = true;
        btn.textContent = '测试中...';
        this.showApiMsg('正在向目标厂商发送连通性探测...', 'info');

        try {
            const resp = await fetch('/api/config/test', {
                method: 'POST',
                cache: 'no-store',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });
            const data = await resp.json();
            if (data.ok) {
                this.showApiMsg(`✅ ${data.message}，接口可正常响应`, 'success');
            } else {
                this.showApiMsg(`❌ 连接失败：${data.error || '未知错误'}`, 'error');
            }
        } catch (err) {
            this.showApiMsg(`❌ 请求后端失败：${err.message}`, 'error');
        } finally {
            btn.disabled = false;
            btn.textContent = '🔌 测试连接';
        }
    }

    async saveApiConfig() {
        const payload = this.collectApiForm();
        const remember = document.getElementById('apiRememberLocal').checked;

        const btn = document.getElementById('btnSaveApi');
        btn.disabled = true;
        btn.textContent = '保存中...';

        try {
            const resp = await fetch('/api/config', {
                method: 'POST',
                cache: 'no-store',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });
            const data = await resp.json();
            if (!resp.ok || !data.ok) {
                this.showApiMsg(`❌ 保存失败：${data.error || '参数校验不通过'}`, 'error');
                return;
            }

            this.apiStatus = data.status;
            if (remember) {
                localStorage.setItem(API_CONFIG_STORAGE_KEY, JSON.stringify(payload));
            } else {
                localStorage.removeItem(API_CONFIG_STORAGE_KEY);
                sessionStorage.removeItem(API_CONFIG_STORAGE_KEY);
            }

            // 清除输入框中的明文密钥，防止停留在 DOM
            document.getElementById('apiKeyInput').value = '';
            if (this.apiStatus.maskedKey) {
                document.getElementById('apiKeyInput').placeholder = `已配置 (${this.apiStatus.maskedKey})，重新输入可覆盖`;
            }

            this.renderApiStatusUI();
            this.showApiMsg(
                remember
                    ? '✅ API 已启用并保存至当前浏览器，随时可点击“一键删除 API”彻底清除'
                    : '✅ API 已启用（仅存于后端运行时内存，未写入磁盘或浏览器存储）',
                'success'
            );
        } catch (err) {
            this.showApiMsg(`❌ 保存失败：${err.message}`, 'error');
        } finally {
            btn.disabled = false;
            btn.textContent = '💾 保存并启用';
        }
    }

    async deleteApiConfig(fromQuickButton = false) {
        const btnModal = document.getElementById('btnDeleteApi');
        const btnQuick = document.getElementById('btnQuickDeleteApi');
        btnModal.disabled = true;
        btnQuick.disabled = true;

        try {
            // 1. 清除前端所有可能的缓存与表单明文
            localStorage.removeItem(API_CONFIG_STORAGE_KEY);
            sessionStorage.removeItem(API_CONFIG_STORAGE_KEY);
            document.getElementById('apiKeyInput').value = '';
            document.getElementById('apiKeyInput').type = 'password';
            document.getElementById('apiRememberLocal').checked = false;

            // 2. 通知后端覆写密钥内存、关闭空闲连接并触发 GC
            const resp = await fetch('/api/config', {
                method: 'DELETE',
                cache: 'no-store',
            });
            if (!resp.ok) {
                throw new Error(`HTTP ${resp.status}`);
            }

            // 3. 再次向后端回查确认零残留
            await this.refreshApiStatus();
            const verifiedClean = !this.apiStatus.configured && !this.apiStatus.maskedKey;

            if (!fromQuickButton) {
                this.showApiMsg(
                    verifiedClean
                        ? '🗑 已一键删除 API：前后端配置、密钥内存与连接缓存已彻底清空（回查确认零残留）'
                        : '⚠ 删除请求已发送，但状态回查异常，请重启服务确认',
                    verifiedClean ? 'success' : 'error'
                );
            } else {
                const menuPill = document.getElementById('menuApiStatus');
                menuPill.querySelector('.status-text').textContent = '已一键清除 API 与后台缓存（本地模式）';
            }
        } catch (err) {
            if (!fromQuickButton) {
                this.showApiMsg(`❌ 清除失败：${err.message}`, 'error');
            }
        } finally {
            btnModal.disabled = false;
            btnQuick.disabled = false;
        }
    }

    loadRememberedApiConfig() {
        try {
            const raw = localStorage.getItem(API_CONFIG_STORAGE_KEY);
            return raw ? JSON.parse(raw) : null;
        } catch {
            return null;
        }
    }

    // ==================== 地图选择 ====================

    showMapSelect() {
        this.showScreen('mapScreen');
        this.state = 'mapSelect';
        this.renderMapList();
    }

    renderMapList() {
        const maps = loadMapDB();
        const container = document.getElementById('mapList');
        container.innerHTML = '';

        for (const map of maps) {
            const card = document.createElement('div');
            card.className = 'map-card';
            const isDefault = map.id === 'double_gate';
            const pathCount = map.paths?.length || map.numPaths || 2;
            const slotCount = map.slots?.length || 12;

            card.innerHTML = `
                <div class="mc-name">${map.name || '未知地图'}</div>
                ${isDefault ? '<span class="mc-badge">默认</span>' : (map.generated ? '<span class="mc-badge">生成</span>' : '')}
                <div class="mc-info">
                    尺寸: ${map.width}×${map.height} | 路径: ${pathCount}条 | 部署点: ${slotCount}个
                </div>
                <div class="mc-preview"><canvas data-mapid="${map.id}"></canvas></div>
                <button class="btn-play-map" data-mapid="${map.id}">进入此地图</button>
                ${!isDefault ? `<button class="mc-delete" data-mapid="${map.id}">删除此地图</button>` : ''}
            `;
            container.appendChild(card);

            // 小预览图
            setTimeout(() => this.drawMapPreview(card.querySelector('canvas'), map), 10);
        }

        // 绑定事件
        container.querySelectorAll('.btn-play-map').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const mapId = btn.dataset.mapid;
                const maps = loadMapDB();
                this.selectedMap = maps.find(m => m.id === mapId) || MAP_DOUBLE_GATE;
                this.startRunWithMap();
            });
        });
        container.querySelectorAll('.mc-delete').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                removeMapFromDB(btn.dataset.mapid);
                this.renderMapList();
            });
        });
    }

    drawMapPreview(canvas, map) {
        if (!canvas || !map.paths) return;
        const scale = 4;
        canvas.width = map.width * scale;
        canvas.height = map.height * scale;
        const ctx = canvas.getContext('2d');

        ctx.fillStyle = '#08081a';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // 路径
        for (const path of map.paths) {
            ctx.fillStyle = '#2a2a44';
            for (const p of path) {
                ctx.fillRect(p.x * scale, p.y * scale, scale, scale);
            }
        }
        // 部署格
        for (const s of map.slots || []) {
            ctx.fillStyle = s.type === 'ground' ? '#2a4a2a' : s.type === 'high' ? '#2a2a5a' : '#4a2a4a';
            ctx.fillRect(s.x * scale, s.y * scale, scale, scale);
        }
        // 核心
        ctx.fillStyle = '#ffd700';
        ctx.fillRect(map.core.x * scale, map.core.y * scale, scale, scale);
        // 刷怪点
        ctx.fillStyle = '#ff4444';
        for (const sp of map.spawns || []) {
            ctx.fillRect(sp.x * scale, sp.y * scale, scale, scale);
        }
    }

    generateNewMap() {
        const map = generateRandomMap();
        addMapToDB(map);
        this.renderMapList();
    }

    clearAllGenerated() {
        let maps = loadMapDB();
        maps = maps.filter(m => m.id === 'double_gate');
        saveMapDB(maps);
        ensureDefaultMaps();
        this.renderMapList();
    }

    async aiGenerateMap() {
        const btn = document.getElementById('btnAiMap');
        btn.disabled = true;
        btn.textContent = '生成中...';

        try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 20000);
            const resp = await fetch('/api/generate-map', { signal: controller.signal, cache: 'no-store' });
            clearTimeout(timeoutId);
            const mapData = await resp.json();

            if (mapData && mapData.paths) {
                // 确保数据结构完整
                mapData.id = mapData.id || 'ai_' + Date.now();
                mapData.generated = true;
                mapData.slots = mapData.slots || [];
                // 给 slots 编号
                mapData.slots.forEach((s, i) => s.id = i);
                addMapToDB(mapData);
            } else {
                // 未配置 API 或 AI 返回不完整，降级为本地生成
                const map = generateRandomMap();
                map.name = (mapData && mapData._configured === false ? '⚙ ' : '✦ ') + map.name;
                addMapToDB(map);
            }
        } catch (err) {
            console.warn('AI地图生成失败，使用本地:', err);
            const map = generateRandomMap();
            map.name = '⚡ ' + map.name;
            addMapToDB(map);
        }

        btn.disabled = false;
        btn.textContent = 'AI生成';
        this.renderMapList();
    }

    // ==================== 游戏流程 ====================

    async startRunWithMap() {
        this.showScreen('loadingScreen');
        this.state = 'loading';

        try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 20000);
            const resp = await fetch('/api/generate-mission', { signal: controller.signal, cache: 'no-store' });
            clearTimeout(timeoutId);
            this.mission = await resp.json();
        } catch (err) {
            console.warn('AI导演连接失败，使用本地生成:', err);
            this.mission = this.generateLocalMission();
        }

        this.cardPool = this.generateCardPool(this.mission);
        this.selectedPoolCards = [];

        this.showScreen('intelScreen');
        this.state = 'intel';
        this.showIntel();
    }

    showIntel() {
        const m = this.mission;
        const sourceBadge = document.getElementById('intelSourceBadge');
        if (sourceBadge) {
            if (m._source === 'ai') {
                const providerName = this.getProviderDisplayName(m._provider);
                sourceBadge.textContent = `🤖 AI 导演编排 · ${providerName}${m._model ? ' (' + m._model + ')' : ''}`;
                sourceBadge.className = 'intel-source-badge ai';
            } else {
                sourceBadge.textContent = '⚙ 本地战术导演编排（配置 API 可切换至实时大模型）';
                sourceBadge.className = 'intel-source-badge';
            }
        }
        document.getElementById('intelFlavor').textContent = m.flavorText || '暮光窗口开启，420秒倒计时开始……';
        document.getElementById('intelBias').textContent = BIAS_NAMES[m.enemyBias] || m.enemyBias || '未知';
        document.getElementById('intelBoss').textContent = BOSS_NAMES[m.bossType] || m.bossHint || '未知';
        document.getElementById('intelStyle').textContent = STYLE_NAMES[m.style] || m.style || '未知';
        document.getElementById('intelAffixes').textContent =
            (m.affixes || []).map(a => `${a.name}: ${a.desc}`).join('；') || '无';
    }

    goToSelect() {
        this.showScreen('selectScreen');
        this.state = 'selecting';
        this.renderCardPool();
    }

    generateCardPool(mission) {
        const pool = [];
        const used = new Set();

        const pick = (arr) => this.pickRandom(arr.filter(c => !used.has(c.id)), used);

        pool.push(pick(ALL_CARDS.filter(c => c.tags.includes('economy'))));
        pool.push(pick(ALL_CARDS.filter(c => c.tags.includes('block'))));
        pool.push(pick(ALL_CARDS.filter(c => c.cls === 'sniper' || c.cls === 'caster')));
        pool.push(pick(ALL_CARDS.filter(c => c.tags.includes('clear') || c.tags.includes('control'))));

        let counter;
        switch (mission.enemyBias) {
            case 'air': counter = ALL_CARDS.filter(c => c.tags.includes('antiair') && !used.has(c.id)); break;
            case 'stealth': counter = ALL_CARDS.filter(c => c.tags.includes('detect') && !used.has(c.id)); break;
            case 'armor': counter = ALL_CARDS.filter(c => c.tags.includes('antiarmor') && !used.has(c.id)); break;
            default: counter = ALL_CARDS.filter(c => c.tags.includes('control') && !used.has(c.id));
        }
        if (counter.length === 0) counter = ALL_CARDS.filter(c => !used.has(c.id));
        pool.push(this.pickRandom(counter, used));

        const remaining = ALL_CARDS.filter(c => !used.has(c.id));
        for (let i = 0; i < 3 && remaining.length > 0; i++) {
            const idx = Math.floor(Math.random() * remaining.length);
            const card = remaining.splice(idx, 1)[0];
            used.add(card.id);
            pool.push(card);
        }

        return pool.map(card => {
            const trait = card.traitPool[Math.floor(Math.random() * card.traitPool.length)];
            return { ...card, trait, deployed: false, cooldown: 0 };
        });
    }

    pickRandom(arr, used) {
        if (arr.length === 0) {
            const all = ALL_CARDS.filter(c => !used.has(c.id));
            const card = all[Math.floor(Math.random() * all.length)] || ALL_CARDS[0];
            used.add(card.id);
            return card;
        }
        const card = arr[Math.floor(Math.random() * arr.length)];
        used.add(card.id);
        return card;
    }

    renderCardPool() {
        const container = document.getElementById('cardPool');
        container.innerHTML = '';

        const hints = [];
        if (this.mission.enemyBias === 'air') hints.push('对空');
        if (this.mission.enemyBias === 'stealth') hints.push('侦测');
        if (this.mission.enemyBias === 'armor') hints.push('破甲');
        hints.push('阻挡', '经济');
        document.getElementById('hintTags').textContent = hints.join(' · ');

        for (let i = 0; i < this.cardPool.length; i++) {
            const card = this.cardPool[i];
            const div = document.createElement('div');
            div.className = 'pool-card';
            div.dataset.index = i;

            const classInfo = CLASSES[card.cls];
            const slotVis = SLOT_VISUALS[card.deployType];
            div.innerHTML = `
                <div class="card-class" style="color:${classInfo?.color || '#888'}">${classInfo?.name || card.cls}</div>
                <div class="card-name">${card.name}</div>
                <div class="card-dp">${card.dp}DP</div>
                <div class="card-stats">
                    ${card.desc} | 阻挡:${card.block} | 射程:${card.range}
                </div>
                <div class="card-stats" style="color:${slotVis?.labelColor || '#888'}">
                    部署: ${slotVis?.icon || '?'} ${slotVis?.label || card.deployType}格
                </div>
                <div class="card-skill">技能: ${card.skill?.desc || '无'}</div>
                <div class="card-trait">词条: ${card.trait?.desc || '无'}</div>
                <div class="card-tags">
                    ${card.tags.map(t => `<span class="tag" style="color:${TAG_COLORS[t]||'#888'}">${TAG_NAMES[t]||t}</span>`).join('')}
                </div>
            `;

            div.addEventListener('click', () => this.togglePoolCard(i, div));
            container.appendChild(div);
        }
        this.updateSelectCount();
    }

    togglePoolCard(index, div) {
        const idx = this.selectedPoolCards.indexOf(index);
        if (idx >= 0) {
            this.selectedPoolCards.splice(idx, 1);
            div.classList.remove('selected');
        } else if (this.selectedPoolCards.length < 6) {
            this.selectedPoolCards.push(index);
            div.classList.add('selected');
        }
        this.updateSelectCount();
    }

    updateSelectCount() {
        document.getElementById('selectCount').textContent = `(${this.selectedPoolCards.length}/6)`;
        document.getElementById('btnConfirmCards').disabled = this.selectedPoolCards.length !== 6;
    }

    confirmCards() {
        if (this.selectedPoolCards.length !== 6) return;

        const hand = this.selectedPoolCards.map(i => ({ ...this.cardPool[i] }));
        this.engine.init(this.mission, hand, this.selectedMap);

        const canvas = document.getElementById('gameCanvas');
        this.renderer = new GameRenderer(canvas);
        this.renderer.resize(this.engine.map);

        this.showScreen('gameScreen');
        this.state = 'playing';
        this.renderHandCards();
        this.closeUnitPanel();

        this.lastTime = performance.now();
        requestAnimationFrame((t) => this.gameLoop(t));
    }

    // ==================== 游戏主循环 ====================

    gameLoop(timestamp) {
        if (this.state !== 'playing') return;

        const dt = Math.min((timestamp - this.lastTime) / 1000, 0.1);
        this.lastTime = timestamp;

        this.engine.update(dt);
        this.renderer.render(this.engine, dt);
        this.updateHUD();

        // 事件弹窗
        if (this.engine.phase === 'event' && this.engine.eventPending && !document.getElementById('eventModal').classList.contains('active')) {
            this.showEventModal();
        }
        // Boss警告
        if (this.engine.phase === 'boss_prep' && !document.getElementById('bossWarning').classList.contains('active')) {
            this.showBossWarning();
        }
        // 游戏结束
        if (this.engine.gameOver) {
            this.showResult();
            return;
        }

        requestAnimationFrame((t) => this.gameLoop(t));
    }

    // ==================== 暂停 ====================

    togglePause() {
        if (this.state !== 'playing') return;
        this.engine.togglePause();
        const overlay = document.getElementById('pauseOverlay');
        overlay.classList.toggle('active', this.engine.paused);
        document.getElementById('btnPause').textContent = this.engine.paused ? '▶' : '⏸';
    }

    // ==================== HUD ====================

    updateHUD() {
        const e = this.engine;
        const mins = Math.floor(e.timer / 60);
        const secs = Math.floor(e.timer % 60);
        const timerEl = document.getElementById('hudTimer');
        timerEl.textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
        timerEl.classList.toggle('warning', e.timer < 60);

        document.getElementById('hudDp').textContent = Math.floor(e.dp);

        let hearts = '';
        for (let i = 0; i < e.maxCoreHp; i++) hearts += i < e.coreHp ? '♥' : '♡';
        document.getElementById('hudCore').textContent = hearts;

        document.getElementById('hudWave').textContent = e.getPhaseDisplay();

        const tactic = document.getElementById('hudEnemyTactic');
        if (e.phase === 'combat' || e.phase === 'boss') {
            tactic.textContent = e.phase === 'boss' ? 'BOSS战' : `战术: ${BIAS_NAMES[this.mission?.enemyBias] || ''}`;
            tactic.style.display = 'block';
        } else {
            tactic.style.display = 'none';
        }

        this.updateHandCardStates();
        this.updateUnitPanel();
    }

    // ==================== 手牌 ====================

    renderHandCards() {
        const container = document.getElementById('handCards');
        container.innerHTML = '';

        for (let i = 0; i < this.engine.hand.length; i++) {
            const card = this.engine.hand[i];
            const div = document.createElement('div');
            div.className = 'hand-card';
            div.dataset.index = i;

            const classInfo = CLASSES[card.cls];
            const slotVis = SLOT_VISUALS[card.deployType];
            div.innerHTML = `
                <div class="hc-class" style="color:${classInfo?.color || '#888'}">${classInfo?.name || ''} <small style="color:${slotVis?.labelColor || '#888'}">${slotVis?.icon || ''}</small></div>
                <div class="hc-name">${card.name}</div>
                <div class="hc-dp">${card.dp}</div>
                <div class="hc-trait">${card.trait?.name || ''}</div>
            `;

            div.addEventListener('click', () => this.selectHandCard(i));
            div.addEventListener('mouseenter', () => this.showCardInfo(i));
            container.appendChild(div);
        }
    }

    selectHandCard(index) {
        const card = this.engine.hand[index];
        if (card.deployed || card.cooldown > 0) return;
        this.closeUnitPanel();
        this.engine.selectedUnit = null;
        this.engine.selectedHandIdx = this.engine.selectedHandIdx === index ? -1 : index;
        this.updateHandCardStates();
    }

    updateHandCardStates() {
        const cards = document.querySelectorAll('.hand-card');
        cards.forEach((div, i) => {
            const card = this.engine.hand[i];
            div.classList.toggle('selected', this.engine.selectedHandIdx === i);
            div.classList.toggle('deployed', card.deployed);

            let cdEl = div.querySelector('.hc-cooldown');
            if (card.cooldown > 0 && !card.deployed) {
                if (!cdEl) { cdEl = document.createElement('div'); cdEl.className = 'hc-cooldown'; div.appendChild(cdEl); }
                cdEl.textContent = Math.ceil(card.cooldown);
                cdEl.style.display = 'flex';
            } else if (cdEl) { cdEl.style.display = 'none'; }

            div.style.opacity = (!card.deployed && card.cooldown <= 0 && this.engine.dp < card.dp) ? '0.5' : '';
        });
    }

    showCardInfo(index) {
        const card = this.engine.hand[index];
        const classInfo = CLASSES[card.cls];
        const slotVis = SLOT_VISUALS[card.deployType];
        const info = document.getElementById('cardInfo');
        info.innerHTML = `
            <div class="ci-title" style="color:${classInfo?.color || '#888'}">${card.name}</div>
            <div class="ci-stat">费用:${card.dp}DP | 阻挡:${card.block}</div>
            <div class="ci-stat">HP:${card.hp} | ATK:${card.atk}</div>
            <div class="ci-stat">射程:${card.range} | 攻速:${card.atkInterval}s</div>
            <div class="ci-stat" style="color:${slotVis?.labelColor}">部署:${slotVis?.icon} ${slotVis?.label}格</div>
            <div class="ci-stat" style="color:#aa44ff">技能:${card.skill?.desc || '无'}</div>
            <div class="ci-stat" style="color:#00ff88">词条:${card.trait?.desc || '无'}</div>
        `;
    }

    // ==================== 升级/操作面板 ====================

    showUnitPanel(unit) {
        this.engine.selectedUnit = unit.id;
        this.engine.selectedHandIdx = -1;

        const panel = document.getElementById('unitActionPanel');
        const card = this.engine.hand[unit.handIdx];
        const classInfo = CLASSES[unit.cls];

        document.getElementById('uapName').textContent = unit.name;
        document.getElementById('uapName').style.color = classInfo?.color || '#fff';
        document.getElementById('uapLevel').textContent = `★${unit.level}`;

        const upInfo = this.engine.getUpgradeInfo(unit.id);

        let statsHtml = `HP: ${Math.floor(unit.hp)}/${unit.maxHp} | ATK: ${Math.floor(unit.atk)}<br>射程: ${unit.range.toFixed(1)} | 阻挡: ${unit.block}`;
        if (upInfo) {
            statsHtml += `<br><span style="color:#ffd700">升级→Lv${upInfo.nextLevel}: ATK×${upInfo.atkMult} HP×${upInfo.hpMult}</span>`;
        }
        document.getElementById('uapStats').innerHTML = statsHtml;

        const btnUp = document.getElementById('btnUpgrade');
        if (upInfo) {
            btnUp.textContent = `升级 (${upInfo.cost}DP)`;
            btnUp.disabled = !upInfo.canAfford;
            btnUp.style.display = '';
        } else {
            btnUp.textContent = '已满级';
            btnUp.disabled = true;
            btnUp.style.display = '';
        }

        // 定位在画布内单位附近
        const canvas = document.getElementById('gameCanvas');
        const rect = canvas.getBoundingClientRect();
        const scaleX = rect.width / canvas.width;
        const scaleY = rect.height / canvas.height;
        const px = rect.left + (unit.x * TILE_SIZE + TILE_SIZE) * scaleX;
        const py = rect.top + (unit.y * TILE_SIZE - 20) * scaleY;

        panel.style.left = Math.min(px, window.innerWidth - 200) + 'px';
        panel.style.top = Math.min(py, window.innerHeight - 200) + 'px';
        panel.style.display = 'block';
    }

    updateUnitPanel() {
        if (!this.engine.selectedUnit) return;
        const unit = this.engine.units.find(u => u.id === this.engine.selectedUnit);
        if (!unit) { this.closeUnitPanel(); return; }

        const upInfo = this.engine.getUpgradeInfo(unit.id);
        const btnUp = document.getElementById('btnUpgrade');
        if (upInfo) {
            btnUp.textContent = `升级 (${upInfo.cost}DP)`;
            btnUp.disabled = !upInfo.canAfford;
        }
    }

    closeUnitPanel() {
        document.getElementById('unitActionPanel').style.display = 'none';
        this.engine.selectedUnit = null;
    }

    upgradeSelected() {
        if (!this.engine.selectedUnit) return;
        if (this.engine.upgradeUnit(this.engine.selectedUnit)) {
            const unit = this.engine.units.find(u => u.id === this.engine.selectedUnit);
            if (unit) this.showUnitPanel(unit); // 刷新面板
        }
    }

    retreatSelected() {
        if (!this.engine.selectedUnit) return;
        this.engine.retreatUnit(this.engine.selectedUnit);
        this.closeUnitPanel();
        this.updateHandCardStates();
    }

    // ==================== Canvas 交互 ====================

    getCanvasCoords(e) {
        const canvas = this.renderer.canvas;
        const rect = canvas.getBoundingClientRect();
        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;
        return {
            mx: (e.clientX - rect.left) * scaleX,
            my: (e.clientY - rect.top) * scaleY,
        };
    }

    onCanvasMouseMove(e) {
        if (this.state !== 'playing') return;
        const { mx, my } = this.getCanvasCoords(e);
        this.engine.hoveredSlot = this.renderer.getSlotAt(mx, my, this.engine);
    }

    onCanvasClick(e) {
        if (this.state !== 'playing' || this.engine.paused) return;
        const { mx, my } = this.getCanvasCoords(e);
        const slotId = this.renderer.getSlotAt(mx, my, this.engine);

        // 1. 如果选中了手牌且点击了格子 → 部署
        if (slotId >= 0 && this.engine.selectedHandIdx >= 0) {
            if (this.engine.deploy(this.engine.selectedHandIdx, slotId)) {
                this.engine.selectedHandIdx = -1;
                this.closeUnitPanel();
                this.updateHandCardStates();
                return;
            }
        }

        // 2. 点击已部署的单位 → 打开操作面板
        const unit = this.renderer.getUnitAt(mx, my, this.engine);
        if (unit) {
            this.showUnitPanel(unit);
            return;
        }

        // 3. 点击空白 → 关闭面板
        this.closeUnitPanel();
        this.engine.selectedHandIdx = -1;
    }

    onCanvasRightClick(e) {
        if (this.state !== 'playing') return;
        const { mx, my } = this.getCanvasCoords(e);
        const unit = this.renderer.getUnitAt(mx, my, this.engine);
        if (unit) {
            this.engine.retreatUnit(unit.id);
            this.closeUnitPanel();
            this.updateHandCardStates();
        }
    }

    // ==================== 事件 ====================

    showEventModal() {
        const ev = this.engine.eventPending;
        if (!ev) return;

        document.getElementById('eventTitle').textContent = ev.name;
        document.getElementById('eventOptAName').textContent = ev.optionA?.name || '选项A';
        document.getElementById('eventOptADesc').textContent = ev.optionA?.desc || '';
        document.getElementById('eventOptBName').textContent = ev.optionB?.name || '选项B';
        document.getElementById('eventOptBDesc').textContent = ev.optionB?.desc || '';
        document.getElementById('eventModal').classList.add('active');

        let countdown = 10;
        const timerEl = document.getElementById('eventTimer');
        timerEl.textContent = countdown;
        if (this.eventTimerId) clearInterval(this.eventTimerId);
        this.eventTimerId = setInterval(() => {
            countdown--;
            timerEl.textContent = countdown;
            if (countdown <= 0) this.chooseEvent(Math.random() < 0.5 ? 'A' : 'B');
        }, 1000);
    }

    chooseEvent(option) {
        if (this.eventTimerId) { clearInterval(this.eventTimerId); this.eventTimerId = null; }
        document.getElementById('eventModal').classList.remove('active');
        this.engine.applyEvent(option);
    }

    showBossWarning() {
        const hint = this.mission?.bossHint || BOSS_TYPES[this.mission?.bossType]?.hint || '';
        document.getElementById('bossHintText').textContent = hint;
        document.getElementById('bossWarning').classList.add('active');
        setTimeout(() => document.getElementById('bossWarning').classList.remove('active'), 3000);
    }

    // ==================== 结算 ====================

    showResult() {
        this.state = 'result';
        const e = this.engine;
        const score = e.getScore();

        const title = document.getElementById('resultTitle');
        title.textContent = e.victory ? '协定达成' : '协定失败';
        title.className = 'result-title ' + (e.victory ? 'victory' : 'defeat');

        document.getElementById('resultText').textContent =
            e.victory ? '暮光窗口即将关闭，信标核心依然闪耀。' : '核心失守，语噬潮吞没了最后的秩序……';
        document.getElementById('statCore').textContent = `${e.coreHp}/${e.maxCoreHp}`;
        document.getElementById('statKills').textContent = e.kills;
        document.getElementById('statLeaked').textContent = e.leaked;
        document.getElementById('statScore').textContent = score;
        document.getElementById('resultEnding').textContent =
            this.mission?.endingText || '暮光窗口关闭，一切归于沉寂……直到下一次。';

        this.showScreen('resultScreen');
    }

    toggleSpeed() {
        const speeds = [1, 2, 3];
        const cur = speeds.indexOf(this.engine.speed);
        this.engine.speed = speeds[(cur + 1) % speeds.length];
        document.getElementById('btnSpeed').textContent = `${this.engine.speed}x`;
    }

    showScreen(id) {
        document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
        document.getElementById(id).classList.add('active');
    }

    generateLocalMission() {
        const biases = ['rush', 'armor', 'swarm'];
        const bosses = ['shield_boss', 'summon_boss', 'dash_boss'];
        const bias = biases[Math.floor(Math.random() * biases.length)];
        const boss = bosses[Math.floor(Math.random() * bosses.length)];

        return {
            enemyBias: bias, bossType: boss, style: 'ordered', difficulty: 1,
            affixes: [{ name: '标准模式', desc: '无特殊词缀', type: 'none', value: 1 }],
            waves: this.generateDefaultWaves(bias),
            bossWave: { escorts: [{ type: 'swarm', count: 4 }] },
            events: [
                { name: '加速薪火', timing: 'after_wave_2',
                    optionA: { name: '加速产费', desc: 'DP回复+15%', effects: [{ type: 'dp_rate_mult', value: 1.15 }] },
                    optionB: { name: '节省升级', desc: 'DP回复-8%', effects: [{ type: 'dp_rate_mult', value: 0.92 }] } },
                { name: '火力倾斜', timing: 'after_wave_4',
                    optionA: { name: '远程强化', desc: '远程伤害+12%', effects: [{ type: 'ranged_atk_mult', value: 1.12 }] },
                    optionB: { name: '近战强化', desc: '近战生命+12%', effects: [{ type: 'melee_hp_mult', value: 1.12 }] } },
            ],
            flavorText: '暮光窗口开启，420秒的协定开始了。',
            bossHint: BOSS_TYPES[boss]?.hint || '准备迎战',
            endingText: '窗口即将关闭……',
        };
    }

    generateDefaultWaves(bias) {
        const waves = [];
        for (let w = 1; w <= 6; w++) {
            const enemies = [];
            const base = 4 + w * 2;
            enemies.push({ type: 'swarm', count: base, path: 0, delay: 0, elite: false });
            enemies.push({ type: 'swarm', count: Math.floor(base * 0.7), path: 1, delay: 1, elite: false });
            if (w >= 2) {
                const extra = bias === 'rush' ? 'runner' : bias === 'armor' ? 'armored' : 'swarm';
                enemies.push({ type: extra, count: Math.floor(w * 0.8) + 1, path: w % 2, delay: 5, elite: false });
            }
            if (w >= 4) enemies.push({ type: 'runner', count: 2, path: (w + 1) % 2, delay: 10, elite: w >= 5 });
            if (w >= 5) enemies.push({ type: 'armored', count: 1, path: 0, delay: 15, elite: false });
            waves.push({ enemies });
        }
        return waves;
    }
}

// ==================== 启动 ====================
window.addEventListener('DOMContentLoaded', () => {
    window.app = new App();
});
