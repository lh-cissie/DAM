# DAM UX 重设计 Plan C — 视觉优化

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 优化全局图谱（节点样式/连线/筛选面板/minimap）并重构 Skill 中心为统一浅色风格的两栏即时预览布局，支持批量导出。

**Architecture:** GlobalGraphView 修改 GraphCanvas 节点渲染逻辑，移除 RangeSelectorModal 使用，新增 FilterSidePanel；SkillExport 整体重构布局，左栏 MatchPanel，右栏 PreviewPanel 即时响应选中变化。

**Tech Stack:** React 18, TypeScript, Ant Design 5, @antv/g6 v5, React Query v5, jszip

**Spec:** `docs/superpowers/specs/2026-04-20-dam-ux-redesign.md`

**前置条件:** Plan A 已完成

---

### Task 1：图谱节点改为圆角矩形卡片

**Files:**
- Modify: `dam-web/src/pages/GlobalGraphView/GraphCanvas.tsx`

- [ ] **Step 1: 确认当前节点注册方式**

  ```powershell
  Select-String -Path "dam-web/src/pages/GlobalGraphView/GraphCanvas.tsx" -Pattern "registerNode|node.*type|type.*circle|type.*rect"
  ```
  确认 G6 版本（v4 用 `G6.registerNode`，v5 用节点配置对象）。

- [ ] **Step 2: 确认 ENTITY_COLORS 定义位置**

  ```powershell
  Select-String -Path "dam-web/src/pages/GlobalGraphView/GraphCanvas.tsx" -Pattern "ENTITY_COLORS|entityColors|color"
  ```

- [ ] **Step 3: 修改节点颜色和形状配置**

  找到节点样式配置并替换为圆角矩形：
  ```ts
  // 实体类型色条颜色
  const ENTITY_TYPE_COLORS: Record<string, string> = {
    FEATURE: '#f97316',
    FEATURE_GROUP: '#8b5cf6',
    APPLICATION: '#06b6d4',
    PRODUCT_LINE: '#0ea5e9',
    SERVICE: '#22c55e',
    API: '#3b82f6',
    DB_TABLE: '#ef4444',
    DOMAIN: '#f59e0b',
    TECH_DOC: '#6b7280',
    REQUIREMENT: '#fb923c',
    PAGE: '#ec4899',
  };

  // G6 v5 节点默认样式（在 graph 配置的 defaultNode 中设置）
  defaultNode: {
    type: 'rect',
    size: [180, 56],
    style: {
      radius: 8,
      fill: '#1e2433',
      stroke: '#374151',
      lineWidth: 1,
      cursor: 'pointer',
    },
    labelCfg: {
      style: {
        fill: '#f3f4f6',
        fontSize: 12,
        fontWeight: 500,
      },
    },
  },
  ```

- [ ] **Step 4: 注册自定义节点（左侧色条 + 图标）**

  在 GraphCanvas 初始化之前注册自定义节点：
  ```ts
  import G6 from '@antv/g6';

  G6.registerNode('dam-node', {
    draw(cfg: any, group: any) {
      const width = 180;
      const height = 56;
      const entityColor = ENTITY_TYPE_COLORS[cfg.entityType] || '#6b7280';
      const name = cfg.label || cfg.name || String(cfg.id);
      const displayName = name.length > 20 ? name.slice(0, 18) + '…' : name;

      // 背景矩形
      const keyShape = group.addShape('rect', {
        attrs: {
          x: -width / 2, y: -height / 2,
          width, height, radius: 8,
          fill: '#1e2433', stroke: '#374151', lineWidth: 1,
          cursor: 'pointer',
        },
        name: 'bg',
        draggable: true,
      });

      // 左侧色条
      group.addShape('rect', {
        attrs: {
          x: -width / 2, y: -height / 2,
          width: 4, height, radius: [8, 0, 0, 8],
          fill: entityColor,
        },
        name: 'type-bar',
        draggable: true,
      });

      // 实体类型小标签
      group.addShape('text', {
        attrs: {
          x: -width / 2 + 14, y: -height / 2 + 14,
          text: cfg.entityType || '',
          fontSize: 9, fill: entityColor, fontWeight: 600,
        },
        name: 'type-label',
        draggable: true,
      });

      // 节点名称
      group.addShape('text', {
        attrs: {
          x: -width / 2 + 14, y: 6,
          text: displayName,
          fontSize: 12, fill: '#f3f4f6', fontWeight: 500,
        },
        name: 'name-label',
        draggable: true,
      });

      return keyShape;
    },

    // hover 状态：高亮边框
    setState(name: string, value: boolean, item: any) {
      const group = item.getContainer();
      const bg = group.get('children').find((c: any) => c.get('name') === 'bg');
      if (!bg) return;
      if (name === 'hover' && value) {
        bg.attr({ stroke: '#60a5fa', lineWidth: 2 });
      } else if (name === 'hover' && !value) {
        bg.attr({ stroke: '#374151', lineWidth: 1 });
      }
    },
  }, 'single-node');
  ```

  在 graph 配置中指定：`defaultNode: { type: 'dam-node' }`

- [ ] **Step 5: 节点 tooltip 显示完整名称**

  在 graph 事件中新增 tooltip：
  ```ts
  graph.on('node:mouseenter', (evt) => {
    const model = evt.item?.getModel() as any;
    if (model?.label?.includes('…')) {
      // 使用 antd tooltip 或原生 title
      const el = evt.target?.get('el');
      if (el) el.setAttribute('title', model.label || model.name || '');
    }
  });
  ```

- [ ] **Step 6: Commit**

  ```powershell
  cd C:\Users\EDY\digital-asset-manager
  git add dam-web/src/pages/GlobalGraphView/GraphCanvas.tsx
  git commit -m "feat: graph nodes redesigned as rounded rect cards with type color bar"
  ```

---

### Task 2：图谱连线样式分级

**Files:**
- Modify: `dam-web/src/pages/GlobalGraphView/GraphCanvas.tsx`

- [ ] **Step 1: 找到当前 edge 数据转换位置**

  ```powershell
  Select-String -Path "dam-web/src/pages/GlobalGraphView/GraphCanvas.tsx" -Pattern "edges|relationType|edge"
  ```

- [ ] **Step 2: 新增 getEdgeStyle 函数并应用**

  ```ts
  const getEdgeStyle = (relationType: string): object => {
    switch (relationType) {
      case 'DEPENDS_ON':
        return { stroke: '#f97316', lineWidth: 3, lineDash: undefined,
          endArrow: { path: G6.Arrow.triangle(10, 8, 0), fill: '#f97316' } };
      case 'CALLS':
        return { stroke: '#3b82f6', lineWidth: 2, lineDash: undefined,
          endArrow: { path: G6.Arrow.triangle(8, 6, 0), fill: '#3b82f6' } };
      default:
        return { stroke: '#6b7280', lineWidth: 1, lineDash: [4, 2],
          endArrow: { path: G6.Arrow.triangle(6, 5, 0), fill: '#6b7280' } };
    }
  };
  ```

  在数据转换（relations → G6 edges）时应用：
  ```ts
  const edges = relations.map(r => ({
    id: `edge-${r.id}`,
    source: `node-${r.sourceType}-${r.sourceId}`,
    target: `node-${r.targetType}-${r.targetId}`,
    relationType: r.relationType,
    style: getEdgeStyle(r.relationType),
    // 连线 label（可选，仅 DEPENDS_ON 显示）
    label: r.relationType === 'DEPENDS_ON' ? 'DEPENDS_ON' : undefined,
    labelCfg: { style: { fontSize: 10, fill: '#6b7280' } },
  }));
  ```

- [ ] **Step 3: Commit**

  ```powershell
  git add dam-web/src/pages/GlobalGraphView/GraphCanvas.tsx
  git commit -m "feat: graph edge styles differentiated by relation type"
  ```

---

### Task 3：移除启动弹窗，新增左侧筛选面板

**Files:**
- Modify: `dam-web/src/pages/GlobalGraphView/index.tsx`
- Create: `dam-web/src/pages/GlobalGraphView/FilterSidePanel.tsx`

- [ ] **Step 1: 新建 FilterSidePanel.tsx**

  ```tsx
  // dam-web/src/pages/GlobalGraphView/FilterSidePanel.tsx
  import { useState } from 'react';
  import { Checkbox, Divider, Button } from 'antd';
  import { FilterOutlined } from '@ant-design/icons';

  interface FilterState {
    productLines: string[];
    domains: string[];
    entityTypes: string[];
  }

  interface Props {
    availableProductLines: string[];
    availableDomains: string[];
    availableEntityTypes: string[];
    value: FilterState;
    onChange: (v: FilterState) => void;
  }

  export default function FilterSidePanel({
    availableProductLines, availableDomains, availableEntityTypes, value, onChange,
  }: Props) {
    const [collapsed, setCollapsed] = useState(true);

    const update = (key: keyof FilterState, selected: string[]) =>
      onChange({ ...value, [key]: selected });

    return (
      <div style={{
        position: 'absolute', left: 0, top: '50%', transform: 'translateY(-50%)',
        zIndex: 100, display: 'flex', alignItems: 'stretch',
      }}>
        {/* 展开/收起触发器 */}
        <div
          style={{
            width: 24, background: '#374151', borderRadius: '0 6px 6px 0',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            cursor: 'pointer', color: '#9ca3af', writingMode: 'vertical-rl',
            fontSize: 11, padding: '12px 4px', userSelect: 'none',
          }}
          onClick={() => setCollapsed(!collapsed)}
        >
          <FilterOutlined style={{ writingMode: 'horizontal-tb', marginBottom: 4 }} />
          {collapsed ? '过滤' : '收起'}
        </div>

        {/* 面板主体 */}
        {!collapsed && (
          <div style={{
            width: 220, background: '#1e2433', border: '1px solid #374151',
            borderLeft: 'none', borderRadius: '0 8px 8px 0',
            padding: '16px 12px', overflowY: 'auto', maxHeight: '70vh',
          }}>
            {availableProductLines.length > 0 && (
              <>
                <div style={{ color: '#9ca3af', fontSize: 11, fontWeight: 600, marginBottom: 8 }}>产品线</div>
                <Checkbox.Group
                  value={value.productLines}
                  onChange={v => update('productLines', v as string[])}
                  options={availableProductLines.map(pl => ({ label: pl, value: pl }))}
                  style={{ display: 'flex', flexDirection: 'column', gap: 4 }}
                />
                <Divider style={{ borderColor: '#374151', margin: '12px 0' }} />
              </>
            )}
            {availableDomains.length > 0 && (
              <>
                <div style={{ color: '#9ca3af', fontSize: 11, fontWeight: 600, marginBottom: 8 }}>业务域</div>
                <Checkbox.Group
                  value={value.domains}
                  onChange={v => update('domains', v as string[])}
                  options={availableDomains.map(d => ({ label: d, value: d }))}
                  style={{ display: 'flex', flexDirection: 'column', gap: 4 }}
                />
                <Divider style={{ borderColor: '#374151', margin: '12px 0' }} />
              </>
            )}
            <div style={{ color: '#9ca3af', fontSize: 11, fontWeight: 600, marginBottom: 8 }}>实体类型</div>
            <Checkbox.Group
              value={value.entityTypes}
              onChange={v => update('entityTypes', v as string[])}
              options={availableEntityTypes.map(t => ({ label: t, value: t }))}
              style={{ display: 'flex', flexDirection: 'column', gap: 4 }}
            />
            <Button type="link" size="small" style={{ marginTop: 8, padding: 0, color: '#6b7280' }}
              onClick={() => onChange({ productLines: [], domains: [], entityTypes: [] })}>
              清除筛选
            </Button>
          </div>
        )}
      </div>
    );
  }
  ```

- [ ] **Step 2: 修改 index.tsx — 移除弹窗，接入筛选面板**

  ```tsx
  // 移除 RangeSelectorModal 的 import 和使用（注释掉，不删文件）
  // import RangeSelectorModal from './RangeSelectorModal';

  // 新增 filter state
  const [filterState, setFilterState] = useState({ productLines: [], domains: [], entityTypes: [] });

  // 进入页面直接加载数据（移除原来的 showRangeModal state 和弹窗渲染）
  // useEffect 直接触发 loadGraphData()

  // 筛选逻辑（前端过滤 graphData）
  const filteredData = useMemo(() => {
    const { productLines, domains, entityTypes } = filterState;
    if (!productLines.length && !domains.length && !entityTypes.length) return graphData;
    return {
      nodes: graphData.nodes.filter(n => {
        if (entityTypes.length && !entityTypes.includes(n.entityType)) return false;
        if (productLines.length && !productLines.includes(n.productLine)) return false;
        if (domains.length && !domains.includes(n.domain)) return false;
        return true;
      }),
      edges: graphData.edges.filter(e => {
        const sourceVisible = filteredData.nodes.find(n => n.id === e.source);
        const targetVisible = filteredData.nodes.find(n => n.id === e.target);
        return sourceVisible && targetVisible;
      }),
    };
  }, [graphData, filterState]);

  // 返回 JSX 中添加 FilterSidePanel
  <FilterSidePanel
    availableProductLines={[...new Set(graphData.nodes.map(n => n.productLine).filter(Boolean))]}
    availableDomains={[...new Set(graphData.nodes.map(n => n.domain).filter(Boolean))]}
    availableEntityTypes={[...new Set(graphData.nodes.map(n => n.entityType).filter(Boolean))]}
    value={filterState}
    onChange={setFilterState}
  />
  ```

- [ ] **Step 3: Commit**

  ```powershell
  git add dam-web/src/pages/GlobalGraphView/
  git commit -m "feat: replace graph range modal with side filter panel"
  ```

---

### Task 4：图谱新增 minimap + 双击跳转

**Files:**
- Modify: `dam-web/src/pages/GlobalGraphView/GraphCanvas.tsx`

- [ ] **Step 1: 确认 G6 版本的 Minimap 导入方式**

  ```powershell
  Select-String -Path "dam-web/package.json" -Pattern "antv/g6"
  ```
  确认版本为 4.x 还是 5.x。

- [ ] **Step 2: 新增 Minimap 插件（G6 v4 方式）**

  ```ts
  import G6 from '@antv/g6';

  // 在 graph 初始化时加入 plugins
  const minimap = new G6.Minimap({
    size: [150, 100],
    className: 'g6-minimap',
    type: 'delegate',
  });

  const graph = new G6.Graph({
    // ...现有配置
    plugins: [minimap],
  });
  ```

  添加 minimap 定位 CSS（在组件的 style 或全局 CSS 中）：
  ```css
  .g6-minimap {
    position: absolute !important;
    bottom: 16px !important;
    right: 16px !important;
    border: 1px solid #374151 !important;
    border-radius: 4px !important;
    overflow: hidden !important;
  }
  ```

- [ ] **Step 3: 新增双击节点跳转**

  ```ts
  graph.on('node:dblclick', (evt) => {
    const model = evt.item?.getModel() as any;
    if (model?.entityType && model?.entityId) {
      // 使用 React Router navigate（通过 ref 或事件传出）
      const type = String(model.entityType).toLowerCase();
      window.location.href = `/assets/${type}/${model.entityId}`;
      // 若 GraphCanvas 接收 navigate prop，改用：
      // onNavigate(model.entityType, model.entityId);
    }
  });
  ```

  若 GraphCanvas 已接收 `navigate` 回调 prop，使用 prop 方式跳转；若无，在父组件 `index.tsx` 中监听事件传递 navigate。

- [ ] **Step 4: Commit**

  ```powershell
  git add dam-web/src/pages/GlobalGraphView/GraphCanvas.tsx
  git commit -m "feat: add minimap and double-click node navigation to graph"
  ```

---

### Task 5：Skill 中心整体布局重构

**Files:**
- Modify: `dam-web/src/pages/SkillExport/index.tsx`
- Create: `dam-web/src/pages/SkillExport/MatchPanel.tsx`
- Create: `dam-web/src/pages/SkillExport/PreviewPanel.tsx`

- [ ] **Step 1: 确认当前 index.tsx 结构**

  ```powershell
  Get-Content "dam-web/src/pages/SkillExport/index.tsx" | Select-Object -First 60
  ```

- [ ] **Step 2: 重构 index.tsx 为两栏布局**

  ```tsx
  // dam-web/src/pages/SkillExport/index.tsx
  import { useState } from 'react';
  import { Button, Space } from 'antd';
  import { DownloadOutlined } from '@ant-design/icons';
  import MatchPanel from './MatchPanel';
  import PreviewPanel from './PreviewPanel';
  import { skillApi } from '../../api/skill';

  export default function SkillExportPage() {
    const [selectedFeatureIds, setSelectedFeatureIds] = useState<number[]>([]);

    const downloadIndex = async () => {
      const blob = await skillApi.downloadIndex();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = 'business-index.md'; a.click();
    };

    const downloadClaude = async () => {
      const blob = await skillApi.downloadClaude();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = 'CLAUDE.md'; a.click();
    };

    return (
      <div style={{ background: '#F5F7FA', minHeight: '100vh', padding: '24px' }}>
        {/* 顶部标题栏 */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700 }}>Skill 中心</h2>
            <p style={{ color: '#6b7280', fontSize: 13, marginTop: 4, marginBottom: 0 }}>
              描述你要实现的需求，AI 匹配对应功能，导出完整技术上下文供 AI Coding Agent 使用
            </p>
          </div>
          <Space>
            <Button icon={<DownloadOutlined />} onClick={downloadIndex}>Business Index</Button>
            <Button onClick={downloadClaude}>CLAUDE.md 模板</Button>
          </Space>
        </div>

        {/* 两栏主体 */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: '2fr 3fr',
          gap: 20,
          height: 'calc(100vh - 140px)',
        }}>
          <MatchPanel onSelectionChange={setSelectedFeatureIds} />
          <PreviewPanel featureIds={selectedFeatureIds} />
        </div>
      </div>
    );
  }
  ```

- [ ] **Step 3: Commit 初始重构**

  ```powershell
  git add dam-web/src/pages/SkillExport/index.tsx
  git commit -m "feat: SkillExport page restructured to light theme two-column layout"
  ```

---

### Task 6：新建 MatchPanel（输入+匹配结果）

**Files:**
- Create: `dam-web/src/pages/SkillExport/MatchPanel.tsx`

- [ ] **Step 1: 新建 MatchPanel.tsx**

  ```tsx
  // dam-web/src/pages/SkillExport/MatchPanel.tsx
  import { useState, useEffect, useRef } from 'react';
  import { Card, Input, Button, Checkbox, Progress, Tag, message } from 'antd';
  import { SearchOutlined } from '@ant-design/icons';
  import { skillApi } from '../../api/skill';

  const ENTITY_COLORS: Record<string, string> = {
    FEATURE: 'orange', SERVICE: 'green', API: 'blue',
    DB_TABLE: 'red', APPLICATION: 'cyan',
  };

  interface MatchResult {
    entityId: number;
    entityType: string;
    name: string;
    confidence: number;
  }

  interface Props {
    onSelectionChange: (featureIds: number[]) => void;
  }

  export default function MatchPanel({ onSelectionChange }: Props) {
    const [text, setText] = useState('');
    const [pastedImage, setPastedImage] = useState<string | null>(null);
    const [isMatching, setIsMatching] = useState(false);
    const [results, setResults] = useState<MatchResult[]>([]);
    const [visibleCount, setVisibleCount] = useState(0);
    const [selectedIds, setSelectedIds] = useState<number[]>([]);

    // 逐条浮现动画
    useEffect(() => {
      if (!results.length) { setVisibleCount(0); return; }
      setVisibleCount(0);
      const timer = setInterval(() => {
        setVisibleCount(c => {
          if (c >= results.length) { clearInterval(timer); return c; }
          return c + 1;
        });
      }, 300);
      return () => clearInterval(timer);
    }, [results]);

    // 选中变化通知父组件（只传 FEATURE 类型）
    useEffect(() => {
      const featureIds = results
        .filter(r => selectedIds.includes(r.entityId) && r.entityType === 'FEATURE')
        .map(r => r.entityId);
      onSelectionChange(featureIds);
    }, [selectedIds, results]);

    // 截图粘贴
    const handlePaste = (e: React.ClipboardEvent) => {
      const item = Array.from(e.clipboardData.items).find(i => i.type.startsWith('image'));
      if (!item) return;
      const file = item.getAsFile();
      if (!file) return;
      const reader = new FileReader();
      reader.onload = ev => setPastedImage(ev.target?.result as string);
      reader.readAsDataURL(file);
    };

    const handleMatch = async () => {
      if (!text.trim() && !pastedImage) { message.warning('请输入描述或粘贴截图'); return; }
      setIsMatching(true);
      setSelectedIds([]);
      try {
        const data = await skillApi.match({ text, image: pastedImage || undefined });
        setResults(data);
      } catch {
        message.error('匹配失败，请重试');
      } finally {
        setIsMatching(false);
      }
    };

    const toggleSelect = (id: number, checked: boolean) => {
      setSelectedIds(checked ? [...selectedIds, id] : selectedIds.filter(i => i !== id));
    };

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, overflow: 'auto' }}>
        {/* 输入区 */}
        <Card size="small">
          <Input.TextArea
            placeholder="例：实现灵工可接单时间投配置功能，需要前端页面和后端接口..."
            rows={4} value={text} onChange={e => setText(e.target.value)}
            style={{ marginBottom: 8 }}
          />
          {/* 截图粘贴区 */}
          <div
            onPaste={handlePaste}
            style={{
              border: '1px dashed #d1d5db', borderRadius: 6, padding: '10px',
              textAlign: 'center', color: '#9ca3af', marginBottom: 8,
              cursor: 'pointer', minHeight: 48, display: 'flex',
              alignItems: 'center', justifyContent: 'center',
            }}
          >
            {pastedImage
              ? <div style={{ position: 'relative' }}>
                  <img src={pastedImage} style={{ maxHeight: 80, borderRadius: 4 }} />
                  <Button type="text" size="small" onClick={() => setPastedImage(null)}
                    style={{ position: 'absolute', top: -8, right: -8 }}>✕</Button>
                </div>
              : <span style={{ fontSize: 13 }}>📎 粘贴截图（可选）</span>
            }
          </div>
          <Button type="primary" block loading={isMatching} onClick={handleMatch}>
            开始匹配
          </Button>
        </Card>

        {/* 匹配结果 */}
        {results.length > 0 && (
          <Card size="small" title={`匹配结果（${results.length}）`}
            extra={
              <Button type="link" size="small"
                onClick={() => setSelectedIds(results.filter(r => r.entityType === 'FEATURE').map(r => r.entityId))}>
                全选 Feature
              </Button>
            }>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {results.slice(0, visibleCount).map(r => (
                <div key={r.entityId} style={{
                  display: 'flex', alignItems: 'center', gap: 8,
                  padding: '8px 10px', background: '#fafafa', borderRadius: 6,
                  border: `1px solid ${selectedIds.includes(r.entityId) ? '#3b82f6' : '#e5e7eb'}`,
                  transition: 'border-color 0.15s',
                }}>
                  <Checkbox
                    checked={selectedIds.includes(r.entityId)}
                    onChange={e => toggleSelect(r.entityId, e.target.checked)}
                  />
                  <Tag color={ENTITY_COLORS[r.entityType] || 'default'} style={{ fontSize: 10 }}>
                    {r.entityType}
                  </Tag>
                  <span style={{ flex: 1, fontSize: 13, fontWeight: 500 }}>{r.name}</span>
                  <Progress
                    percent={Math.round(r.confidence * 100)}
                    size="small" style={{ width: 60, margin: 0 }}
                    showInfo={false}
                  />
                  <span style={{ fontSize: 11, color: '#6b7280', width: 32, textAlign: 'right' }}>
                    {Math.round(r.confidence * 100)}%
                  </span>
                </div>
              ))}
            </div>
          </Card>
        )}
      </div>
    );
  }
  ```

- [ ] **Step 2: Commit**

  ```powershell
  git add dam-web/src/pages/SkillExport/MatchPanel.tsx
  git commit -m "feat: MatchPanel with merged input area and animated match results"
  ```

---

### Task 7：新建 PreviewPanel（即时预览+批量导出）

**Files:**
- Create: `dam-web/src/pages/SkillExport/PreviewPanel.tsx`
- Check: `dam-web/package.json`（jszip 依赖）

- [ ] **Step 1: 检查 jszip 依赖**

  ```powershell
  Select-String -Path "dam-web/package.json" -Pattern "jszip"
  ```
  若无则安装：
  ```powershell
  cd C:\Users\EDY\digital-asset-manager\dam-web
  npm install jszip
  npm install --save-dev @types/jszip
  ```

- [ ] **Step 2: 新建 PreviewPanel.tsx**

  ```tsx
  // dam-web/src/pages/SkillExport/PreviewPanel.tsx
  import { useState, useEffect } from 'react';
  import { Card, Tabs, Button, Empty, message } from 'antd';
  import { DownloadOutlined, FileTextOutlined } from '@ant-design/icons';
  import JSZip from 'jszip';
  import { skillApi } from '../../api/skill';
  import SkillPreviewPanel from './SkillPreviewPanel';

  interface Props {
    featureIds: number[];
  }

  export default function PreviewPanel({ featureIds }: Props) {
    const [activeId, setActiveId] = useState<number | null>(null);
    const [exporting, setExporting] = useState(false);

    useEffect(() => {
      if (featureIds.length > 0 && (activeId === null || !featureIds.includes(activeId))) {
        setActiveId(featureIds[0]);
      }
      if (featureIds.length === 0) setActiveId(null);
    }, [featureIds]);

    const handleExportSingle = async (featureId: number) => {
      try {
        const blob = await skillApi.generate(featureId);
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = `skill-feature-${featureId}.md`; a.click();
        URL.revokeObjectURL(url);
      } catch {
        message.error('导出失败');
      }
    };

    const handleBatchExport = async (ids: number[]) => {
      setExporting(true);
      try {
        const zip = new JSZip();
        const results = await Promise.all(
          ids.map(async id => {
            const blob = await skillApi.generate(id);
            const text = await blob.text();
            return { id, text };
          })
        );
        results.forEach(({ id, text }) => zip.file(`skill-feature-${id}.md`, text));
        const zipBlob = await zip.generateAsync({ type: 'blob' });
        const url = URL.createObjectURL(zipBlob);
        const a = document.createElement('a');
        a.href = url; a.download = `skills-export-${Date.now()}.zip`; a.click();
        URL.revokeObjectURL(url);
        message.success(`已导出 ${ids.length} 个 Skill 文件`);
      } catch {
        message.error('批量导出失败');
      } finally {
        setExporting(false);
      }
    };

    if (!featureIds.length) {
      return (
        <Card style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          bodyStyle={{ width: '100%' }}>
          <Empty
            image={<FileTextOutlined style={{ fontSize: 48, color: '#d1d5db' }} />}
            imageStyle={{ height: 60 }}
            description={
              <span style={{ color: '#9ca3af', fontSize: 13 }}>
                在左侧匹配并勾选 Feature，这里即时显示导出预览
              </span>
            }
          />
        </Card>
      );
    }

    return (
      <Card
        style={{ height: '100%', display: 'flex', flexDirection: 'column' }}
        bodyStyle={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column', padding: 0 }}
      >
        {/* 多 Feature 时 Tab 切换 */}
        {featureIds.length > 1 && (
          <Tabs
            activeKey={String(activeId)}
            onChange={k => setActiveId(Number(k))}
            items={featureIds.map(id => ({ key: String(id), label: `Feature #${id}` }))}
            style={{ padding: '0 16px', borderBottom: '1px solid #f0f0f0' }}
            size="small"
          />
        )}

        {/* 预览内容 */}
        <div style={{ flex: 1, overflow: 'auto' }}>
          {activeId && <SkillPreviewPanel featureId={activeId} />}
        </div>

        {/* 底部操作栏 */}
        <div style={{
          padding: '12px 16px', borderTop: '1px solid #f0f0f0',
          display: 'flex', justifyContent: 'flex-end', gap: 8,
          background: '#fafafa',
        }}>
          <Button icon={<DownloadOutlined />} onClick={() => activeId && handleExportSingle(activeId)}>
            下载 Skill.md
          </Button>
          {featureIds.length > 1 && (
            <Button type="primary" icon={<DownloadOutlined />}
              loading={exporting}
              onClick={() => handleBatchExport(featureIds)}>
              批量导出 ZIP ({featureIds.length})
            </Button>
          )}
        </div>
      </Card>
    );
  }
  ```

- [ ] **Step 3: Commit**

  ```powershell
  git add dam-web/src/pages/SkillExport/
  git commit -m "feat: PreviewPanel with instant preview and batch ZIP export"
  ```

---

### Task 8：手动验收

- [ ] 启动前后端
- [ ] **全局图谱验收：**
  - 节点为圆角矩形，左侧有实体类型色条（FEATURE=橙，SERVICE=绿，API=蓝）
  - DEPENDS_ON 连线为粗橙色实线，CALLS 为蓝色中等线，其他为灰色虚线
  - 进入图谱页面无弹窗，左侧边缘有「过滤」收起触发器
  - 点击展开过滤面板，勾选产品线或类型后图谱实时过滤
  - 右下角显示 minimap
  - 双击某节点成功跳转到对应详情页
- [ ] **Skill 中心验收：**
  - 整体浅色背景，与主站风格一致
  - 顶部有引导说明文字
  - 左栏输入需求描述后点击「开始匹配」，结果逐条浮现（每隔 300ms 一条）
  - 勾选 1 个 FEATURE → 右栏即时显示预览内容
  - 勾选 2 个 FEATURE → 右栏出现 Tab，底部出现「批量导出 ZIP」按钮
  - 点击批量导出，成功下载 zip 文件
- [ ] `git commit -m "chore: Plan C complete — visual optimization"`
