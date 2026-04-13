# P4 graph-view 实施计划

**范围**：全局图谱视图（AntV G6）+ 过滤面板 + 上下游高亮 + 容器节点折叠 + 记忆功能  
**依赖**：P2 graph-engine（图查询 API：subgraph、upstream、downstream、neighbors）+ P3 frontend-core（React骨架、四栏布局、路由）  
**产出物**：可用的全局图谱视图，支持影响范围排查和功能全貌理解，用户状态持久化（飞书 user_id 绑定）

---

## 技术选型补充

| 用途 | 选型 | 说明 |
|------|------|------|
| 全局图谱 | AntV G6 v5 | 支持复杂自定义节点、Combo（容器节点）、布局切换 |
| 布局 | G6 内置 DagreLayout（层级）+ ForceLayout（力导向）| 平滑切换使用 G6 layout transition |
| 状态持久化 | 后端 `user_graph_state` 表 + 前端 Zustand | 后端持久，前端作为 session 缓存 |

---

## 任务拆分

### Step 1 — AntV G6 集成与基础画布

**目标**：在 P3 的第三节图标栏（🕸️）位置挂载全局图谱视图，G6 画布可渲染、可交互

**任务列表**：

1. 安装依赖：
   ```bash
   npm install @antv/g6
   ```

2. 创建 `GlobalGraphView` 页面组件（`src/pages/GlobalGraphView/index.tsx`），注册到路由（`/graph`）

3. 创建 `GraphCanvas` 组件（`src/pages/GlobalGraphView/GraphCanvas.tsx`）：
   - 初始化 G6 Graph 实例，挂载到 `div#g6-container`
   - 配置画布基础参数：`width`/`height` 自适应父容器（ResizeObserver）、开启 `fitView`、开启缩放/平移
   - `useEffect` 中初始化，`return () => graph.destroy()` 清理

4. 全局图谱视图整体布局：
   ```
   ┌─────────────────────────────────────────────────────┐
   │  顶部工具栏：范围选择器 | 布局切换 | 过滤 | 适合视口  │
   ├──────────────────────────────────┬──────────────────┤
   │                                  │                  │
   │         G6 画布（主体）           │  右侧预览面板     │
   │                                  │  （单击节点时出现）│
   │                                  │                  │
   └──────────────────────────────────┴──────────────────┘
   ```

5. 顶部工具栏骨架（占位组件，后续步骤填充）

**验收**：打开 `/graph` 路由，G6 画布可正常渲染空白画布，缩放/平移正常

---

### Step 2 — 图数据加载与范围选择器

**目标**：首次进入时显示范围选择器，选择后从后端加载对应子图数据

**API 依赖**（P2 已实现）：
- `GET /api/v1/graph/subgraph?type=PRODUCT_LINE&id=1` — 返回 `{ nodes, edges }`
- `GET /api/v1/graph/subgraph?type=DOMAIN&id=2`

**任务列表**：

1. 后端新增接口（P4 阶段补充 P2 未覆盖的全图接口）：
   ```
   GET /api/v1/graph/full?groupIds=1,2&entityTypes=FEATURE,SERVICE,API
   ```
   - 参数：`groupIds`（按业务组过滤）、`entityTypes`（按实体类型过滤，默认全部）、`maxNodes`（上限500，防止过载）
   - 返回：`{ nodes: [...], edges: [...], totalCount: N }` — 超出 maxNodes 时返回 truncated=true 提示

2. `RangeSelectorModal` 组件（`src/pages/GlobalGraphView/RangeSelectorModal.tsx`）：
   - 首次进入（无记忆状态）时自动弹出
   - 内容：选择「显示范围」
     - **按产品线**：多选 ProductLine（Checkbox 列表）
     - **按业务域**：多选 Domain
     - **按业务组**：多选 Group（当前用户可见的组）
     - **全部**：加载所有（提示节点可能较多）
   - 「确认」后调用 `GET /api/v1/graph/full` 并关闭弹窗

3. `useGraphData` Hook（`src/pages/GlobalGraphView/useGraphData.ts`）：
   - 管理图数据加载状态（loading / data / error）
   - 数据转换：后端格式 → G6 数据格式（`{ nodes: G6NodeModel[], edges: G6EdgeModel[] }`）
   - 节点数据映射：`{ id, entityType, name, pgId, groupId, summary }` → G6 model（附加 `data` 字段）

4. 加载完成后调用 `graph.setData()` + `graph.render()`；加载中显示骨架屏 Spin

**验收**：首次进入弹出范围选择器 → 选择一个产品线 → 图谱加载并渲染节点

---

### Step 3 — 节点与边的样式定义

**目标**：10 种实体节点、10 种关系边，视觉上可区分，节点显示名称

**任务列表**：

1. 节点样式配置（`src/pages/GlobalGraphView/graphStyles.ts`）：

   | 实体类型 | 形状 | 主色 | 图标 |
   |---------|------|------|------|
   | ProductLine | 圆角矩形（Combo容器）| #1677FF 蓝 | 📦 |
   | Application | 椭圆 | #13C2C2 青 | 📱 |
   | Feature | 矩形 | #52C41A 绿 | ⚡ |
   | Page | 矩形（虚线边框）| #FAAD14 黄 | 📄 |
   | Requirement | 矩形 | #FA8C16 橙 | 📋 |
   | Domain | 圆角矩形（Combo容器）| #722ED1 紫 | 🏛️ |
   | Service | 六边形 | #EB2F96 粉 | ⚙️ |
   | API | 矩形（小） | #FF4D4F 红 | 🔌 |
   | DbTable | 圆柱形 | #597EF7 靛 | 🗄️ |
   | TechDoc | 矩形 | #8C8C8C 灰 | 📘 |
   | CodePath | 矩形（细边框）| #8C8C8C 灰 | 📁 |

2. 边样式配置：

   | 关系类型 | 线型 | 颜色 | 箭头 |
   |---------|------|------|------|
   | CALLS | 实线 | #1677FF | 有向箭头 |
   | DEPENDS_ON | 虚线 | #FA8C16 | 有向箭头 |
   | READS | 实线 | #52C41A | 有向箭头 |
   | WRITES | 实线 | #FF4D4F | 有向箭头 |
   | OWNS | 实线 | #722ED1 | 有向箭头 |
   | MAPPED_TO | 点线 | #8C8C8C | 有向箭头 |
   | DEFINES | 实线 | #13C2C2 | 有向箭头 |
   | DESCRIBES | 实线 | #8C8C8C | 有向箭头 |

3. 节点渲染规则：
   - 节点主标签：`name`（超过10字截断 + ...）
   - 鼠标悬停时显示完整 `name` + `summary`（G6 tooltip 插件）
   - 缩放 < 0.5 时节点标签隐藏（防止字符重叠）
   - 节点大小：Feature/Service 较大（60x30），API/Table 较小（50x24）

4. 使用 G6 自定义节点注册（`graph.registerNode`），实现上述样式

**验收**：图谱中各实体节点颜色形状可区分，鼠标悬停显示 tooltip

---

### Step 4 — 布局引擎（层级 + 力导向，切换动画）

**目标**：支持两种布局，切换时平滑过渡

**任务列表**：

1. 工具栏「布局切换」按钮组（`SegmentedControl`）：
   - **层级布局**（Dagre）：适合展示依赖关系，从上到下排列
   - **力导向布局**（Force）：适合探索全局，节点自由分布

2. G6 布局配置：
   ```typescript
   const dagreLayout = {
     type: 'dagre',
     rankdir: 'TB',        // 从上到下
     nodesep: 40,          // 节点间距
     ranksep: 80,          // 层间距
     align: 'DL',
   };

   const forceLayout = {
     type: 'force',
     linkDistance: 120,
     nodeStrength: -300,
     edgeStrength: 0.3,
     preventOverlap: true,
     nodeSize: 60,
   };
   ```

3. 布局切换动画：
   - 切换时调用 `graph.layout(newLayoutConfig)` — G6 v5 内置过渡动画
   - 切换过程中工具栏按钮 disabled，防止重复触发

4. 「适合视口」按钮：调用 `graph.fitView()`，加动画（`{ duration: 300 }`）

5. 将当前布局类型存入 Zustand `graphState`（记忆功能 Step 9 中持久化到后端）

**验收**：点击「力导向」→ 节点动画重排布；点击「层级」→ 节点动画重排为层级结构；「适合视口」将图缩放至填满画布

---

### Step 5 — 过滤面板

**目标**：按实体类型、业务组、关键词过滤，不刷新数据，本地过滤

**任务列表**：

1. 工具栏「过滤」按钮 → 点击展开右侧抽屉（`Drawer`，宽280px，不遮挡画布）

2. `FilterPanel` 组件（`src/pages/GlobalGraphView/FilterPanel.tsx`）：

   **实体类型过滤**（多选 Checkbox）：
   - 产品视角：ProductLine / Application / Feature / Page / Requirement
   - 研发视角：Domain / Service / API / DbTable / TechDoc / CodePath
   - 全选/取消全选

   **关系类型过滤**（多选 Checkbox）：
   - 勾选/取消某种关系 → 对应边显示/隐藏

   **业务组过滤**（多选 Select）：
   - 只显示属于所选业务组的节点（按 `groupId` 过滤）

   **关键词搜索**（Input）：
   - 输入后高亮匹配名称的节点（黄色描边），不匹配的节点半透明

3. 过滤逻辑（本地执行，不调用 API）：
   - 维护 `hiddenNodeIds: Set<string>` 和 `hiddenEdgeIds: Set<string>`
   - 应用过滤：`graph.hideItem(id)` / `graph.showItem(id)`
   - 过滤变更时重新计算 `hiddenNodeIds`，批量更新（避免频繁重渲染）

4. 「重置过滤」按钮：清空所有过滤条件，恢复所有节点/边显示

5. 工具栏上显示当前激活的过滤条件数量（Badge）

**验收**：取消勾选「API」→ 所有 API 节点隐藏；恢复勾选 → 重新显示；关键词「支付」→ 名称包含「支付」的节点高亮

---

### Step 6 — 节点交互（单击、双击、右键）

**目标**：节点单击展开右侧预览面板，双击跳转详情页，右键弹出操作菜单

**任务列表**：

1. **单击节点 → 右侧预览面板**：

   `NodePreviewPanel` 组件（`src/pages/GlobalGraphView/NodePreviewPanel.tsx`）：
   - 位置：画布右侧，固定宽度320px，动画滑入
   - 内容：
     - 节点类型徽标 + 名称（标题）
     - `summary`（摘要，1-2行）
     - 所属业务组
     - 关联资产统计（如：API 6个、Table 2个）
     - 「查看详情」按钮 → 跳转到详情页（`/assets/{entityType}/{pgId}`）
     - 「在图谱中高亮上下游」按钮（触发 Step 7 的高亮逻辑）
   - 点击画布空白处关闭

2. **双击节点**：直接跳转到对应详情页（`navigate(/assets/{entityType}/{pgId})`）

3. **右键节点 → 上下文菜单**（`ContextMenu`）：
   - 高亮上游（橙）
   - 高亮下游（蓝）
   - 清除高亮
   - 折叠/展开（仅容器节点）
   - 复制节点名称

4. G6 事件绑定：
   ```typescript
   graph.on('node:click', (e) => setSelectedNode(e.item.getModel()));
   graph.on('node:dblclick', (e) => navigate(...));
   graph.on('node:contextmenu', (e) => showContextMenu(e));
   ```

5. 从 P3 详情页「关系图」标签的「进入全局图谱并高亮」按钮跳转过来时（URL params `?highlight=FEATURE_10`），自动选中并高亮该节点

**验收**：单击 Feature 节点 → 右侧展示预览面板；双击 → 跳转详情页；右键 → 弹出菜单

---

### Step 7 — 上下游高亮

**目标**：右键节点可高亮上游（橙色）/ 下游（蓝色），无关节点半透明

**API 依赖**（P2 已实现）：
- `GET /api/v1/graph/upstream?type=FEATURE&id=10&depth=3`
- `GET /api/v1/graph/downstream?type=SERVICE&id=1&depth=3`

**任务列表**：

1. `useHighlight` Hook（`src/pages/GlobalGraphView/useHighlight.ts`）：
   - `highlightUpstream(entityType, pgId)` — 调用 upstream API，得到上游节点 ID 列表
   - `highlightDownstream(entityType, pgId)` — 调用 downstream API
   - `clearHighlight()` — 恢复所有节点样式

2. 高亮渲染逻辑：
   - 触发节点：描边加粗（3px），颜色不变
   - 上游节点（影响我的）：节点描边橙色（`#FA8C16`），边变橙色
   - 下游节点（我影响的）：节点描边蓝色（`#1677FF`），边变蓝色
   - 无关节点：`opacity: 0.15`（半透明）
   - 实现：`graph.setItemState(id, 'highlight-upstream', true)` + G6 状态样式映射

3. G6 全局状态样式注册（在初始化时配置 `nodeStateStyles`、`edgeStateStyles`）：
   ```typescript
   nodeStateStyles: {
     'highlight-upstream': { stroke: '#FA8C16', lineWidth: 3 },
     'highlight-downstream': { stroke: '#1677FF', lineWidth: 3 },
     'dim': { opacity: 0.15 },
   }
   ```

4. 工具栏加「清除高亮」按钮（高亮激活时出现）

5. 高亮时同步更新右侧预览面板（如果当前有选中节点，显示其在高亮路径中的角色）

**验收**：右键 Service 节点 → 高亮下游 → 依赖该 Service 的 Feature、Page 节点变蓝，其余半透明；清除高亮恢复正常

---

### Step 8 — 容器节点折叠（ProductLine / Domain / Application）

**目标**：ProductLine / Domain / Application 渲染为虚线边框的 Combo 容器，可折叠

**任务列表**：

1. 数据预处理（`useGraphData.ts` 中）：
   - ProductLine 和 Domain → G6 Combo 节点（`type: 'combo'`）
   - Application → 也作为 Combo（子节点为其下的 Feature）
   - Feature/Service 等普通节点加 `comboId` 指向所属容器

2. G6 Combo 配置：
   ```typescript
   combo: {
     style: {
       stroke: '#1677FF',
       lineDash: [6, 4],     // 虚线边框
       fill: 'rgba(22, 119, 255, 0.03)',
       radius: 8,
     },
     labelCfg: { position: 'top', style: { fontSize: 13, fontWeight: 600 } },
   }
   ```

3. 折叠/展开交互：
   - 双击 Combo 容器 → 折叠（内部节点隐藏，Combo 缩成一个小圆角矩形）
   - 再次双击 → 展开
   - G6 内置：`graph.collapseCombo(comboId)` / `graph.expandCombo(comboId)`

4. 折叠状态下 Combo 显示内部节点数量（如「Feature ×12」）

5. 折叠/展开状态存入 `graphState`（Step 9 记忆功能持久化）

**验收**：双击 ProductLine Combo → 内部所有 Feature/Page 节点隐藏，Combo 显示「已折叠（12节点）」；再次双击展开

---

### Step 9 — 记忆功能（后端持久化）

**目标**：用户的图谱状态（范围/布局/位置/缩放/过滤/折叠）绑定飞书 user_id 持久化，下次进入自动恢复

**后端任务**：

1. 新建 PG 表 `user_graph_state`：
   ```sql
   CREATE TABLE user_graph_state (
     id          BIGSERIAL PRIMARY KEY,
     user_id     BIGINT NOT NULL UNIQUE,   -- 关联 users 表
     state_json  JSONB NOT NULL,           -- 完整状态 JSON
     updated_at  TIMESTAMP NOT NULL DEFAULT now()
   );
   ```

2. `UserGraphStateController`：
   ```
   GET  /api/v1/graph/state       -- 读取当前用户状态（无则返回 null）
   PUT  /api/v1/graph/state       -- 保存当前用户状态（完整覆盖）
   ```

3. `state_json` 结构：
   ```json
   {
     "rangeConfig": { "type": "PRODUCT_LINE", "ids": [1, 2] },
     "layoutType": "dagre",
     "zoom": 0.85,
     "translate": { "x": -120, "y": 45 },
     "filterState": {
       "entityTypes": ["FEATURE", "SERVICE", "API"],
       "groupIds": [3],
       "keyword": ""
     },
     "collapsedCombos": ["PRODUCT_LINE_1"],
     "selectedNodeId": "FEATURE_10"
   }
   ```

**前端任务**：

4. `useGraphState` Hook（`src/pages/GlobalGraphView/useGraphState.ts`）：
   - 组件挂载时 `GET /api/v1/graph/state`：
     - 有状态 → 自动恢复（按 rangeConfig 加载数据、应用布局/缩放/过滤/折叠状态）
     - 无状态 → 弹出 RangeSelectorModal
   - 图谱变更（布局切换、过滤变更、拖动节点后松开、折叠/展开）时防抖保存（500ms 后 `PUT /api/v1/graph/state`）

5. 恢复流程：
   1. 加载图数据（按 rangeConfig）
   2. G6 render
   3. `graph.zoomTo(zoom)` + `graph.translate(x, y)`
   4. 应用 filterState（本地过滤）
   5. 折叠 collapsedCombos 中的 Combo
   6. 若有 selectedNodeId，模拟单击选中并打开预览面板

**验收**：选择范围 → 切换布局 → 拖动节点 → 关闭标签页 → 重新打开 `/graph` → 恢复到上次状态（范围/布局/视口位置一致）

---

### Step 10 — 从详情页跳转并高亮

**目标**：P3 详情页「关系图」标签的「进入全局图谱并高亮」按钮，跳转至 `/graph?highlight=FEATURE_10`，自动触发高亮

**任务列表**：

1. `GlobalGraphView` 读取 URL 参数 `highlight`（`useSearchParams`）

2. 若存在 `highlight` 参数（格式 `{ENTITY_TYPE}_{pgId}`）：
   - 加载该节点所属的子图数据（或按记忆状态加载）
   - 图谱渲染完成后：滚动/缩放至该节点，选中（触发预览面板）、高亮上下游

3. P3 详情页「关系图」标签「进入全局图谱」按钮链接：`/graph?highlight=FEATURE_10`

**验收**：从「订单支付」Feature 详情页点击「进入全局图谱并高亮」→ 跳转至图谱视图，「订单支付」节点高亮，视口居中于该节点

---

## 技术注意事项

1. **节点数量上限**：前端加载超过 300 个节点时，自动切换到「精简模式」（只显示节点不显示标签，边合并为粗细表达权重）；超过 500 个时提示用户缩小范围
2. **G6 画布尺寸**：监听父容器 ResizeObserver，动态调用 `graph.changeSize(width, height)`；避免使用固定像素
3. **过滤性能**：过滤仅操作 G6 的 item visibility，不重新调用 API，也不重新 setData
4. **记忆状态保存频率**：防抖 500ms，避免拖拽过程中频繁写接口；但布局切换/折叠等离散操作立即保存
5. **Combo 与力导向布局**：G6 Combo 与 ForceLayout 在大数据量下可能冲突，ForceLayout 时 Combo 只作视觉分组，不参与力计算

---

## 交付检查清单

完成 P4 时，以下全部为 ✓ 状态：

- [ ] G6 画布初始化并适配父容器尺寸
- [ ] 首次进入弹出范围选择器，可按产品线/域/业务组选择
- [ ] 10 种实体节点样式可区分（颜色/形状），边样式区分关系类型
- [ ] 层级布局 / 力导向布局切换有平滑动画
- [ ] 过滤面板可按实体类型、关系类型、关键词过滤（本地执行）
- [ ] 单击节点打开右侧预览面板，双击跳转详情页
- [ ] 右键菜单：高亮上游（橙）/ 高亮下游（蓝）/ 清除高亮
- [ ] 无关节点高亮时半透明（opacity 0.15）
- [ ] ProductLine / Domain Combo 可折叠/展开（虚线边框）
- [ ] 图谱状态（范围/布局/位置/过滤/折叠）持久化至后端
- [ ] 刷新页面后自动恢复上次状态
- [ ] 从详情页跳转过来时自动高亮指定节点

---

## 下一步

P4 完成后，全部5个计划均交付：
- P5 skill-engine（可与 P4 并行）已在 P2 之后独立启动
- 五个计划均完成后，系统进入集成测试阶段
