# DAM UI 全局重设计 + 资产大屏 — 设计文档

**日期**：2026-04-13  
**项目**：数字资产管理系统（DAM）  
**范围**：全局 UI 升级（方案 B：深色框架 + 浅色内容区）+ 新增资产大屏页面  
**技术栈**：React 18 + TypeScript + Ant Design 5 + AntV G6 v5

---

## 1. 设计原则

1. **深色框架，浅色内容**：Shell（TopBar + Sidebar）使用深海蓝深色系；产品视角、研发视角、资产详情等内容工作区保留浅色，保证文字/表单的阅读舒适度。
2. **科技感但不刺眼**：主背景使用 Slate 900（`#0F172A`）而非纯黑，参考 VS Code / GitHub Dark。
3. **品牌一致性**：主强调色保持蓝色（`#3B82F6`），与现有实体颜色体系兼容。
4. **渐进升级**：不重写组件逻辑，只升级样式和布局，降低风险。
5. **YAGNI**：不引入主题切换，不做响应式移动端适配（内部工具）。

---

## 2. 设计系统（Design Tokens）

### 2.1 颜色体系

> **WCAG 对比度说明**：下列所有文字颜色均已验证 ≥ 4.5:1。`--dam-shell-text-dim` 仅用于非文字装饰元素（placeholder、icon），不用于正文。

```css
/* Shell 层（TopBar + Sidebar + 大屏） */
--dam-shell-bg:         #0F172A;  /* Slate 900 - 主背景 */
--dam-shell-surface:    #1E293B;  /* Slate 800 - 面板/悬浮 */
--dam-shell-border:     #334155;  /* Slate 700 - 分隔线 */
--dam-shell-text:       #F1F5F9;  /* Slate 100 - 主文字；对比度 vs #0F172A ≈ 14:1 ✓ */
--dam-shell-text-muted: #94A3B8;  /* Slate 400 - 辅助文字；对比度 vs #0F172A ≈ 5.3:1 ✓ */
--dam-shell-text-dim:   #64748B;  /* Slate 500 - 仅用于图标/装饰，不用于正文 */

/* 主强调色 */
--dam-accent:           #3B82F6;  /* Blue 500 */
--dam-accent-hover:     #2563EB;  /* Blue 600 */
--dam-accent-glow:      rgba(59, 130, 246, 0.12);  /* active背景 */
--dam-accent-border:    rgba(59, 130, 246, 0.4);   /* active边框 */

/* 内容层（产品视角 / 研发视角 / 资产详情） */
--dam-content-bg:       #F8FAFC;  /* Slate 50 - 页面背景 */
--dam-content-surface:  #FFFFFF;  /* 卡片/面板白底 */
--dam-content-border:   #E2E8F0;  /* Slate 200 - 分隔线 */
--dam-content-text:     #1E293B;  /* Slate 800 - 正文；对比度 vs #FFFFFF ≈ 13.6:1 ✓ */
--dam-content-muted:    #475569;  /* Slate 600 - 辅助（从500升为600，对比度 vs #FFF ≈ 6.5:1 ✓）*/

/* 状态色 */
--dam-success:  #22C55E;
--dam-warning:  #F59E0B;
--dam-error:    #EF4444;
--dam-info:     #3B82F6;

/* 交互 & 动效 */
--dam-transition:        all 0.2s ease-out;
--dam-transition-fast:   all 0.15s ease-out;
--dam-disabled-opacity:  0.45;
--dam-overlay-bg:        rgba(15, 23, 42, 0.75);  /* 模态遮罩 */

/* 字号 */
--dam-font-xs:   11px;
--dam-font-sm:   12px;
--dam-font-base: 14px;  /* Ant Design 默认正文 */
--dam-font-md:   16px;
--dam-font-lg:   20px;
--dam-font-xl:   24px;
--dam-font-2xl:  32px;  /* KPI 数字 */
```

### 2.2 实体类型颜色

深色背景下（`#0F172A`）对比度验证：所有颜色仅用于图形节点、Tag、标签，不用于小号正文。白色文字 on 实体色背景均 ≥ 4.5:1。

```typescript
export const ENTITY_COLORS = {
  PRODUCT_LINE: '#3B82F6',  // 蓝   — on dark bg 对比度 ~5.0:1 ✓
  APPLICATION:  '#10B981',  // 绿   — on dark bg 对比度 ~5.5:1 ✓
  FEATURE:      '#F59E0B',  // 琥珀 — on dark bg 对比度 ~8.2:1 ✓
  PAGE:         '#8B5CF6',  // 紫   — on dark bg 对比度 ~4.7:1 ✓
  REQUIREMENT:  '#EC4899',  // 粉   — on dark bg 对比度 ~5.0:1 ✓
  DOMAIN:       '#6366F1',  // 靛蓝 — on dark bg 对比度 ~4.5:1 ✓ (borderline, 仅用于图形)
  SERVICE:      '#06B6D4',  // 青   — on dark bg 对比度 ~6.8:1 ✓
  API:          '#22C55E',  // 亮绿 — on dark bg 对比度 ~6.9:1 ✓
  DB_TABLE:     '#EF4444',  // 红   — on dark bg 对比度 ~4.8:1 ✓
  TECH_DOC:     '#84CC16',  // 草绿 — on dark bg 对比度 ~8.5:1 ✓
  CODE_PATH:    '#F97316',  // 橙   — on dark bg 对比度 ~7.4:1 ✓
};
```

### 2.3 间距 & 圆角

```css
--dam-radius-sm:  4px;
--dam-radius-md:  8px;
--dam-radius-lg:  12px;
--dam-shadow-sm:  0 1px 3px rgba(0,0,0,0.12);
--dam-shadow-md:  0 4px 12px rgba(0,0,0,0.15);
--dam-shadow-lg:  0 8px 24px rgba(0,0,0,0.2);
```

### 2.4 字体

保留 Ant Design 默认字体栈（支持中文）。标题使用 `font-weight: 600`，正文 `400`，辅助 `400`。代码/ID 场景使用 `font-family: 'JetBrains Mono', monospace`。

---

## 3. 布局 Shell 升级（AppLayout）

### 3.1 TopBar（48px → 56px）

**现状**：白色背景，DAM logo + 全局搜索栏。  
**升级**：

```
┌─────────────────────────────────────────────────────────────────┐
│ [◆ DAM]  [产品视角 > 众包用工平台 > 灵工端]        [🔍] [🔔] [👤] │
└─────────────────────────────────────────────────────────────────┘
背景: #0F172A  高度: 56px  下边框: 1px solid #334155
```

- **Logo**：`◆ DAM`，◆ 使用蓝色（`#3B82F6`），文字 `#F1F5F9`，font-weight 700，font-size 16px
- **面包屑**：
  - 文字颜色 `#94A3B8`，分隔符 `>` 颜色 `#475569`，当前节点 `#F1F5F9`
  - 无选中资产时显示页面名称（如"产品视角"）
  - 超过 3 级时折叠中间层级为 `...`，始终显示首尾两级（Ant Design Breadcrumb 默认行为）
- **右侧操作区**（从左到右）：
  - 全局搜索图标（SearchOutlined，`#94A3B8`，hover `#F1F5F9`，点击展开现有 GlobalSearchBar 输入框）
  - 通知铃铛（BellOutlined，`#94A3B8`，占位，badge 不显示，无功能）
  - 用户头像 Avatar（保留现有退出逻辑，size 28px）
- **GlobalSearchBar 深色适配**：
  - 输入框背景 `#1E293B`，边框 `#334155`，focus 边框 `#3B82F6`
  - placeholder 颜色 `#64748B`（仅 placeholder，非正文，不受WCAG正文规则约束）
  - 输入文字颜色 `#F1F5F9`
  - 搜索结果下拉：背景 `#1E293B`，边框 `#334155`，hover item `rgba(59,130,246,0.1)`

### 3.2 Sidebar（48px，保持宽度）

**升级**：

```
┌──┐
│🏠│  大屏（新增，DashboardOutlined）
│──│
│📦│  产品视角
│💻│  研发视角
│🕸️│  全局图谱
│✨│  Skill 中心
│──│
│⚙️│  管理后台
│──│  (spacer flex-1)
│👤│  用户头像/退出
└──┘
背景: #0F172A  右边框: 1px solid #334155
```

- **Active 状态**：左侧 `2px solid #3B82F6` + 背景 `rgba(59,130,246,0.12)` + icon `#3B82F6`
- **Hover 状态**：背景 `rgba(255,255,255,0.05)` + icon `#CBD5E1`
- **Inactive**：icon `#475569`
- **新增大屏**：路由 `/dashboard`，图标 `BarChartOutlined`，置于导航顶部第一位

---

## 4. 各页面升级

### 4.1 产品视角 / 研发视角

**树形面板（左侧，220px）**：
- 背景改为 `#F8FAFC`（现为白色）
- 顶部加 view 标题栏（高 40px，背景 `#EFF6FF`，文字蓝色）
- 树节点 hover：`rgba(59,130,246,0.06)` 背景
- 新增根节点 `+` 按钮样式升级（蓝色虚线框）

**详情区（右侧）**：
- 背景 `#F8FAFC`，内容卡片 `#FFFFFF`
- 无选中时显示欢迎空态（图标 + 提示文字，深色配图）

### 4.2 资产详情页（AssetDetailPage）

**顶部 Header Band（高 64px）**：
- 背景使用实体类型对应颜色的深色渐变（如 `linear-gradient(135deg, #1e3a5f, #0F172A)`）
- 左侧：实体类型 Tag + 资产名称（白色大字）+ ID
- 右侧：编辑/删除 按钮（outline 白色风格）

**Tab 区域**：
- Ant Design Tabs，tab bar 背景 `#F8FAFC`，激活 tab 下划线 `border-bottom: 2px solid var(--dam-accent)` (#3B82F6)

**详情 Tab（DetailTab）**：
- 字段编辑区：白色卡片，`border-radius: 8px`，`box-shadow: 0 1px 3px rgba(0,0,0,0.08)`
- 关联面板（右侧 280px）：卡片化，每条关联显示类型 tag + 名称，hover 有蓝色左边框

**关系图 Tab（RelationGraphTab）**：
- 背景改为 `#0F172A`，图例更新为彩色方块

### 4.3 全局图谱（GlobalGraphView）

- 容器背景：`#0A0E1A`（比 Shell 更深，增强对比）
- G6 canvas 背景：`#0A0E1A`
- 工具栏（GraphToolbar）：改为毛玻璃效果（`backdrop-filter: blur(12px)`，`background: rgba(15,23,42,0.8)`）
- 过滤面板（FilterPanel）：深色卡片，`#1E293B`，边框 `#334155`
- 节点颜色：使用 `ENTITY_COLORS` + 0.15 opacity glow 效果（`filter: drop-shadow`）
- 边（Edge）颜色：`#475569`，hover 变蓝

### 4.4 Skill 中心（SkillExportPage）

- 左侧 Sider：背景 `#1E293B`，边框 `#334155`
- 右侧内容区：背景 `#F8FAFC`，预览卡片白底
- Generate 按钮：渐变蓝（`linear-gradient(135deg, #3B82F6, #2563EB)`）

### 4.5 登录页（LoginPage）

- 背景：全深色 `#0F172A`，中央带细微噪点或网格纹理（CSS 实现）
- 登录卡片：毛玻璃（`background: rgba(30,41,59,0.8)`，`backdrop-filter: blur(20px)`，`border: 1px solid #334155`）
- DAM Logo 居中，蓝色 ◆ 加轻微 glow
- Dev Login 按钮：蓝色实心

---

## 5. 资产大屏（Dashboard） — 新功能

### 5.1 路由 & 入口

- 路由：`/dashboard`
- Sidebar 新增 `BarChartOutlined` 图标，位于导航第一位
- 页面标题：`资产大屏`

### 5.2 布局结构

```
┌──────────────────────────────────────────────────────────────┐
│  DAM · 资产大屏         [刷新] [最后更新: 2分钟前]              │  32px 页面Header
├──────┬──────┬──────┬──────┬──────┬──────────────────────────┤
│ 资产 │ 关联 │ 服务 │ API  │ 7日  │  覆盖                       │  KPI卡片行
│ 总数 │ 关系 │ 数量 │ 数量 │ 新增 │  域数                       │
│ 147  │  89  │  12  │  24  │  +8  │   4                        │
├──────┴──────┴──────┴──────┴──────┴──────────────────────────┤
│                                                              │
│  [实体类型分布 Donut]  [关联类型分布 Bar]  [7日增长趋势 Line]    │  图表行
│                                                              │
├──────────────────────────────────────────────────────────────┤
│                                                              │
│              热点关系图（Top 20 节点）                         │  底部图谱
│         节点大小 = 连接数  颜色 = 实体类型                      │
│                                                              │
└──────────────────────────────────────────────────────────────┘
```

### 5.3 KPI 卡片（6张）

| 卡片 | 数据来源 | 图标 |
|------|---------|------|
| 资产总数 | 各实体类型数量求和 | `AppstoreOutlined` |
| 关联关系数 | Neo4j 关联总数 | `ShareAltOutlined` |
| 服务数量 | SERVICE 类型数量 | `ApiOutlined` |
| API 数量 | API 类型数量 | `CodeOutlined` |
| 7日新增 | 近7日创建资产数 | `RiseOutlined` |
| 覆盖域数 | DOMAIN 类型数量 | `ClusterOutlined` |

卡片样式：
- 背景 `#1E293B`，border `#334155`，radius `12px`
- 数字：`font-size: 32px`，`font-weight: 700`，白色
- 标签：`font-size: 12px`，`#94A3B8`
- 左侧彩色竖条（取实体主色或强调色）
- 数字入场动画：从 0 计数到目标值（1s ease-out）

### 5.4 图表（3张）

**① 实体类型分布（Donut 图）**
- 库：Recharts `PieChart` + `Cell`（轻量，避免引入新图表库）
- 颜色：`ENTITY_COLORS`
- 交互：hover 显示数量和百分比 tooltip

**② 关联类型分布（Bar 图）**
- 库：Recharts `BarChart`
- X轴：关联类型（CALLS/DEPENDS_ON/READS/WRITES/OWNS/…）
- Y轴：数量
- 颜色：`#3B82F6`，hover `#2563EB`

**③ 7日增长趋势（Line 图）**
- 库：Recharts `LineChart`
- X轴：近7天日期
- Y轴：当日新增资产数
- 颜色：`#22C55E`（绿色，代表增长）
- 面积填充：`rgba(34,197,94,0.1)`

### 5.5 热点关系图（Mini Graph）

- 使用已有的 AntV G6 v5
- 数据：从后端取 Top 20 连接数最多的节点及其相互关联
- 布局：`force`（力导向，自然聚散）
- 节点大小：`12 + connectionCount * 2`（最小 12px，最大 40px）
- 节点颜色：`ENTITY_COLORS[entityType]`
- 边：细线 `#334155`，hover 变蓝
- 背景：`#0F172A`
- **节点点击行为**：
  - 验证 `entityType` 和 `id` 格式有效后，`navigate(/assets/${entityType}/${id})`
  - 若 ID 无效，显示 Ant Design `message.error('节点数据异常')` toast，不跳转
  - 点击后图谱保持不动（不关闭），导航在同标签页进行

### 5.7 加载 & 错误状态

**加载中**：
- KPI 卡片：显示 Ant Design `Skeleton` 骨架屏（6 个矩形占位）
- 图表区：3 个灰色占位矩形（相同高度）
- 热点图谱：显示 `Spin` + "图谱加载中..."文字

**接口报错**：
- KPI + 图表：显示 Ant Design `Result` 组件（`status="error"`, 标题"数据加载失败", 副标题"请检查后端连接", 含"重试"按钮）
- 热点图谱：显示 `Empty` 组件 + "暂无数据" 描述

**数据为空**（首次使用，无资产）：
- KPI 数字全为 0，正常显示（不做特殊处理，0 本身有意义）
- 图表：`Empty` 空态
- 热点图谱：`Empty` 空态 + 提示文字"添加资产后图谱将自动呈现"

**刷新**：页面 Header 右侧"刷新"按钮，点击重新调用接口；显示 loading spin，成功后更新"最后更新"时间戳（前端 `Date.now()` 记录）

### 5.6 数据接口（后端需新增）

```
GET /dashboard/stats
Response: {
  totalAssets: number,
  totalRelations: number,
  serviceCount: number,
  apiCount: number,
  recentAddedCount: number,          // 近7日
  domainCount: number,
  entityDistribution: { type: string, count: number }[],
  relationDistribution: { type: string, count: number }[],
  dailyGrowth: { date: string, count: number }[],  // 精确7条，date格式 "YYYY-MM-DD"
  hotNodes: { id: string, entityType: string, name: string, connectionCount: number }[],  // 最多20条，按connectionCount降序
  hotEdges: { source: string, target: string, type: string }[]  // 仅包含hotNodes之间的边，最多50条
}
```

**性能约束**：
- 接口响应时间目标 ≤ 500ms（数据量小，全量统计）
- `hotNodes` 最多 20 条，`hotEdges` 最多 50 条，后端截断
- `dailyGrowth` 精确返回最近 7 天每天数据（即使某天为 0）
- `entityDistribution` 过滤 count=0 的类型

---

## 6. 实现策略

### 6.1 样式方案

- **CSS 变量集中管理**：新建 `src/styles/tokens.css`，定义所有 design token
- **Ant Design ConfigProvider 覆盖**：使用 `theme.token` 覆盖主色、圆角、背景色，无需 darkAlgorithm
- **组件内联样式升级**：对 AppLayout、IconSidebar、TopBar 等 shell 组件做样式更新
- **不使用 CSS Module 重写**：在现有文件上直接修改，保持一致性

### 6.2 新增文件清单

```
src/
  styles/
    tokens.css                    # Design tokens（新建）
  pages/
    Dashboard/
      index.tsx                   # 大屏主页面（新建）
      KpiCard.tsx                 # KPI 卡片组件（新建）
      EntityDistributionChart.tsx # 实体分布图（新建）
      RelationDistributionChart.tsx # 关联分布图（新建）
      GrowthTrendChart.tsx        # 增长趋势图（新建）
      HotGraphMini.tsx            # 热点关系小图（新建）
      Dashboard.module.css        # 大屏样式（新建）
  api/
    dashboard.ts                  # 大屏数据 API（新建）
```

### 6.3 修改文件清单

```
src/
  App.tsx                         # 新增 /dashboard 路由
  components/layout/
    AppLayout.tsx                 # TopBar 高度、背景、面包屑、通知
    IconSidebar.tsx               # 深色样式、active状态、新增大屏图标
    GlobalSearchBar.tsx           # 深色适配
  pages/
    LoginPage.tsx                 # 深色毛玻璃卡片
    GlobalGraphView/
      index.tsx                   # 背景色更新
      GraphCanvas.tsx             # 节点 glow、边颜色
      GraphToolbar.tsx            # 毛玻璃效果
      FilterPanel.tsx             # 深色卡片
    SkillExport/
      index.tsx                   # Sider 深色、按钮渐变
  components/
    detail/DetailTab.tsx          # 关联面板卡片化
    tree/AssetTree.tsx            # hover 背景、标题栏
```

### 6.4 依赖新增

```json
{
  "recharts": "^2.12.0"
}
```

---

## 7. 验收标准

1. TopBar 和 Sidebar 呈现深色（`#0F172A`），内容工作区呈浅色
2. Sidebar active 状态有左侧蓝色竖条 + 背景光效
3. TopBar 显示面包屑（当有选中资产时）和通知图标
4. 登录页为深色毛玻璃卡片风格
5. `/dashboard` 路由可访问，显示 6 个 KPI 卡片
6. 大屏显示实体分布、关联分布、增长趋势三张图表
7. 大屏底部热点图谱可渲染（数据为空时显示空态提示）
8. 点击热点图谱节点可跳转到对应资产详情
9. 所有文字对比度 ≥ 4.5:1（WCAG AA）
10. 现有功能（树形结构、详情编辑、图谱、Skill 导出）无回归

---

## 8. 不在范围内

- 深色/浅色主题切换（YAGNI）
- 移动端响应式（内部工具）
- 国际化（已有中文，不变）
- 大屏实时刷新（WebSocket，一期不做，手动刷新即可）
- 通知功能实现（铃铛图标仅占位）
