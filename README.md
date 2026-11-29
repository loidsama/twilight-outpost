<div align="center">

![暮光哨站 Twilight Outpost Hero Banner](docs/images/hero-banner.jpg)

# 🏰 暮光哨站 · Twilight Outpost

**420 秒短局 · AI Native 轻量 Roguelite 网格塔防**

![Go](https://img.shields.io/badge/Backend-Go%201.22+-0e7490?style=flat-square&labelColor=1e293b&logo=go&logoColor=white)
![Frontend](https://img.shields.io/badge/Frontend-HTML5%20Canvas%20%2B%20Vanilla%20JS-b45309?style=flat-square&labelColor=1e293b&logo=javascript&logoColor=fbbf24)
![AI Director](https://img.shields.io/badge/AI%20Director-Multi--Provider%20LLM-4f46e5?style=flat-square&labelColor=1e293b)
![Security](https://img.shields.io/badge/API%20Key-In--Memory%20%26%20Zero--Residue-047857?style=flat-square&labelColor=1e293b)

> 语噬潮吞噬规则与秩序，城市只能在“暮光窗口”中维持短暂稳定。  
> 你只有 **420 秒（7 分钟）**，作为哨站协定师召唤协定体，守住最后的信标核心。

</div>

---

## ✨ 核心特色

- **⏱ 420 秒高密度短局节奏**：开局情报 → 8 选 6 构筑 → 20s 部署准备 → 6 波攻防（每波 40s 战斗 + 10s 间歇）→ 第 2/4 波二选一事件 → 终局 Boss 战，完整体验压缩在 7 分钟内。
- **🤖 零打字 AI Native 导演**：玩家无需输入提示词，AI 在后台自动编排本局敌人偏向、波次配方、扰动词缀、事件卡、氛围文案与战场地图；**未配置 API 时自动无缝启用本地战术引擎，开箱即玩**。
- **🔌 多厂商 AI API 前端配置 & 一键零残留删除**：内置 9 种主流大模型厂商与自定义 OpenAI 兼容协议（含本地 Ollama），支持前端连通性测试与一键彻底清除后台密钥与连接缓存。
- **🃏 20 张协定体卡 + 每局随机词条**：涵盖先锋、近卫、重装、狙击、术师、辅助、装置 7 大定位，采用「5 功能保底槽 + 3 自由槽」防废局抽卡算法，每张卡每局从专属池抽取差异化词条。
- **🗺 程序化 & AI 双模式地图库**：内置经典双门直道与分段平衡随机地图生成器，支持浏览器本地收藏、预览、删除与 AI 实时设计新地图。
- **⚔ 轻操作强布阵**：支持 1x / 2x / 3x 倍速、Space 键随时暂停、点击已部署单位升级（Lv1 → Lv2 → Lv3）与右键撤退返还 50% DP 换位救火。

---

## 🎮 战场与玩法预览

![暮光哨站战术网格与部署预览](docs/images/tactical-battlefield.svg)

### 三类部署格与职业分工

| 部署格标识 | 适用职业 | 战术职责 |
| :--- | :--- | :--- |
| `▣` **地面格**（绿色） | 先锋 / 近卫 / 重装 | 前中后段路口堵口、阻挡地面敌人、开局产 DP |
| `△` **高台格**（蓝色） | 狙击 / 术师 / 辅助 | 远程点杀、对空防线、链式清群、灼烧破甲与范围减速 |
| `◎` **装置格**（紫色） | 装置 | 减速桩、反潜行照明哨灯、地雷工坊等低费战术控场 |

### 敌人谱系与三型可读 Boss

| 类别 | 类型与机制 | 应对思路 |
| :--- | :--- | :--- |
| **常规敌人** | 群潮 / 疾跑 / 重甲 / 飞行 / 护盾 / 潜行 | 依据开局情报卡提示，针对性携带清群、减速、破甲、对空或侦测单位 |
| **封印者（护盾型 Boss）** | 每 12s 开启持续 6s 的高减伤护盾，结束时触发范围反震 | 护盾期间清理护卫，护盾消失瞬间集中爆发输出 |
| **繁殖者（召唤型 Boss）** | 每 10s 持续召唤小怪群干扰防线 | 交叉口部署范围/链式清杂单位，保障单体火力锁定 Boss |
| **断句者（冲刺型 Boss）** | 血量降至 70% / 40% 时无视阻挡高速冲刺，随后眩晕 2s | 提前减速控场、核心前预留二线保险防线，利用眩晕窗口集火 |

<details>
<summary>🎨 查看游戏宣传封面图</summary>
<p align="center">
  <img src="./封面.png" alt="暮光哨站封面插画" width="360" />
</p>
</details>

---

## 🔐 多厂商 AI API 配置与零残留清除

![多厂商 AI API 接入与无残留一键清除架构](docs/images/api-architecture.svg)

### 支持的厂商与协议

点击主菜单或选图界面的 **「⚙ 配置 AI API」**，即可一键切换以下厂商预设并支持自定义中转地址：

| 厂商 / 预设 | 协议适配 | 默认 Base URL | 推荐模型示例 |
| :--- | :--- | :--- | :--- |
| **Google Gemini** | Gemini 原生 (`x-goog-api-key`) | `https://generativelanguage.googleapis.com/v1beta` | `gemini-2.5-flash` / `gemini-2.5-pro` |
| **OpenAI** | OpenAI 兼容 | `https://api.openai.com/v1` | `gpt-4o-mini` / `gpt-4o` |
| **DeepSeek** | OpenAI 兼容 | `https://api.deepseek.com/v1` | `deepseek-chat` / `deepseek-reasoner` |
| **Anthropic Claude** | Anthropic Messages API | `https://api.anthropic.com/v1` | `claude-sonnet-4-20250514` / `claude-3-5-haiku-latest` |
| **通义千问 Qwen** | OpenAI 兼容 | `https://dashscope.aliyuncs.com/compatible-mode/v1` | `qwen-plus` / `qwen-turbo` / `qwen-max` |
| **智谱 GLM** | OpenAI 兼容 | `https://open.bigmodel.cn/api/paas/v4` | `glm-4-flash` / `glm-4-plus` |
| **月之暗面 Kimi** | OpenAI 兼容 | `https://api.moonshot.cn/v1` | `moonshot-v1-8k` / `kimi-k2-0711-preview` |
| **硅基流动 SiliconFlow** | OpenAI 兼容 | `https://api.siliconflow.cn/v1` | `deepseek-ai/DeepSeek-V3` |
| **自定义兼容接口** | OpenAI / Gemini / Anthropic | 如 `http://localhost:11434/v1` (Ollama) | 任意本地或中转模型（Ollama 可留空 Key） |

### 隐私与后台零残留保障

1. **源码零密钥**：仓库不包含任何硬编码 API Key，后端绝不将密钥写入磁盘文件或输出至日志。
2. **默认仅驻留内存**：前端默认不写入 `localStorage`（仅在用户主动勾选「在当前浏览器记住配置」时才会本地保存）；后端密钥以可变字节切片 `[]byte` 存放，状态查询仅返回脱敏格式（如 `sk-****1234`）。
3. **一键彻底删除**：点击 **「🗑 一键删除 API」** 后将按序执行：
   - 清空前端 `localStorage`、`sessionStorage` 与 DOM 输入框明文；
   - 发送 `DELETE /api/config`，后端加锁逐字节覆写清零密钥内存（`wipeBytes`），清空全部配置字段；
   - 关闭并重建底层 `http.Transport`（已设置 `DisableKeepAlives: true`），主动触发 `runtime.GC()`；
   - 所有 `/api/*` 端点统一返回 `Cache-Control: no-store, no-cache, must-revalidate`，删除后前端自动回查 `GET /api/config` 验证后台确已零残留。

---

## 🚀 快速开始

### 环境要求

- [Go 1.22+](https://go.dev/dl/)（零第三方依赖，仅使用 Go 标准库）
- 任意现代浏览器（Chrome / Edge / Firefox / Safari）

### 运行项目

```bash
# 1. 克隆仓库
git clone https://github.com/loidsama/twilight-outpost.git
cd twilight-outpost

# 2. 启动本地服务（默认端口 8088）
go run main.go
```

如需指定端口，可通过环境变量 `PORT` 设置：

```bash
# Linux / macOS
PORT=9090 go run main.go

# Windows PowerShell
$env:PORT="9090"; go run main.go
```

启动后在浏览器访问：**`http://localhost:8088`**

- **直接开玩**：点击「选择战场」即可使用内置本地战术导演离线游玩。
- **接入 AI 导演**：点击主菜单「⚙ 配置 AI API」→ 选择厂商并填入 Key → 点击「🔌 测试连接」确认延迟 → 点击「💾 保存并启用」；使用完毕后可随时点击「🗑 一键删除 API」清除全部前后端凭证与缓存。

### 常用操作指南

| 操作 | 方式 |
| :--- | :--- |
| **部署单位** | 点击底部手牌 → 点击高亮兼容的网格部署 |
| **升级单位 (Lv1→Lv3)** | 左键点击场上已部署单位 → 在操作面板点击「升级」 |
| **撤退换位（返还 50% DP）** | 右键点击场上单位，或在单位操作面板点击「撤退」 |
| **暂停 / 恢复** | 按 `Space` 键或点击顶部 `⏸` 按钮 |
| **取消选中 / 关闭弹窗** | 按 `Esc` 键 |
| **倍速切换** | 点击顶部 `1x / 2x / 3x` 按钮 |

---

## 📡 后端 API 端点一览

| 方法 | 路径 | 说明 |
| :--- | :--- | :--- |
| `GET` | `/api/providers` | 获取内置 AI 厂商预设列表 |
| `GET` | `/api/config` | 查询当前后端运行时配置状态（仅返回脱敏 Key） |
| `POST` | `/api/config` | 设置/更新运行时 AI API 配置（纯内存，不落盘） |
| `DELETE` | `/api/config` | 一键彻底清除密钥内存、重建传输层并触发 GC |
| `POST` | `/api/config/test` | 测试目标厂商接口连通性并返回响应延迟 |
| `GET` | `/api/generate-mission` | 生成本局任务档案（未配置或异常时自动降级本地模板） |
| `GET` | `/api/generate-map` | 由 AI 生成新战场地图（未配置时返回本地降级标记） |

---

## 📁 项目结构

```text
.
├── main.go                       # Go 静态服务、多厂商 LLM 适配器与无残留密钥管理
├── go.mod                        # Go 模块定义（零外部依赖）
├── static/
│   ├── index.html                # 主菜单、API 配置弹窗、选图、选卡、战斗与结算界面
│   ├── css/style.css             # 暗色科幻暮光主题样式
│   └── js/
│       ├── data.js               # 20张协定体卡、词条池、敌人/Boss数据与地图随机生成器
│       ├── game.js               # 420秒核心战斗引擎、阻挡/技能/升级/Boss/事件逻辑
│       ├── render.js             # HTML5 Canvas 2D 渲染器与特效系统
│       └── app.js                # 应用状态控制器与多厂商 API 管理交互
├── docs/
│   └── images/                   # README 视觉横幅与架构示意图
├── 玩法策划案｜《暮光哨站》.md    # 完整游戏玩法设计文档（GDD）
├── CHANGELOG.md                  # 版本迭代更新日志
└── .gitignore                    # 忽略编译产物、密钥文件与本地缓存
```

---

## 📚 相关文档

- [玩法策划案｜《暮光哨站》.md](./玩法策划案｜《暮光哨站》.md) — 世界观、20 张协定体卡池、10 张地图变体、6 套波次模板、20 条事件库与 30 条通用词条池设计
- [CHANGELOG.md](./CHANGELOG.md) — v0.1.0 至 v0.5.0 完整开发与迭代记录
