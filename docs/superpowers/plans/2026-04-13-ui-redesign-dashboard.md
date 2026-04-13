# DAM UI 全局重设计 + 资产大屏 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 将 DAM 全局 Shell（TopBar + Sidebar）升级为深色科技风，内容工作区保持浅色，并新增 `/dashboard` 资产大屏页面（KPI 卡片 + 图表 + 热点图谱）。

**Architecture:** 方案 B——深色框架 + 浅色内容区。所有 design token 集中在 `src/styles/tokens.css`，Shell 组件（AppLayout、IconSidebar）改为深色，内容页（ProductView、DevView、AssetDetail）保持浅色。Dashboard 新增后端 `GET /dashboard/stats` 接口和前端完整页面。

**Tech Stack:** React 18 + TypeScript + Ant Design 5 + AntV G6 v5 + Recharts 2.x（新增）+ Spring Boot 3（后端新接口）

---

## File Map

### 新建文件
| 路径 | 职责 |
|------|------|
| `dam-web/src/styles/tokens.css` | 全局 CSS design token 变量 |
| `dam-web/src/constants/entityColors.ts` | 实体类型颜色常量（单一来源，避免重复定义）|
| `dam-web/src/pages/Dashboard/index.tsx` | 大屏主页面，编排所有子组件 |
| `dam-web/src/pages/Dashboard/KpiCard.tsx` | 单个 KPI 卡片（含计数动画） |
| `dam-web/src/pages/Dashboard/EntityDistributionChart.tsx` | 实体类型分布 Donut 图 |
| `dam-web/src/pages/Dashboard/RelationDistributionChart.tsx` | 关联类型分布 Bar 图 |
| `dam-web/src/pages/Dashboard/GrowthTrendChart.tsx` | 7日增长趋势 Line 图 |
| `dam-web/src/pages/Dashboard/HotGraphMini.tsx` | 热点关系小图（G6 force） |
| `dam-web/src/pages/Dashboard/Dashboard.module.css` | 大屏布局样式 |
| `dam-web/src/api/dashboard.ts` | `GET /dashboard/stats` 前端 API |
| `src/main/java/com/dam/controller/DashboardController.java` | 后端大屏统计接口 |
| `src/main/java/com/dam/service/DashboardService.java` | 接口（后端） |
| `src/main/java/com/dam/service/impl/DashboardServiceImpl.java` | 统计逻辑实现 |
| `src/main/java/com/dam/dto/dashboard/DashboardStatsDto.java` | 响应 DTO |

### 修改文件
| 路径 | 改动 |
|------|------|
| `dam-web/src/main.tsx` | 引入 `tokens.css` |
| `dam-web/src/App.tsx` | 新增 `/dashboard` 路由 |
| `dam-web/src/components/layout/AppLayout.tsx` | TopBar 深色、高度 56px、面包屑、通知图标 |
| `dam-web/src/components/layout/IconSidebar.tsx` | 深色样式、active 竖条、新增大屏图标 |
| `dam-web/src/components/layout/GlobalSearchBar.tsx` | 深色输入框适配 |
| `dam-web/src/pages/LoginPage.tsx` | 深色背景 + 毛玻璃卡片 |
| `dam-web/src/pages/GlobalGraphView/index.tsx` | 容器背景 `#0A0E1A` |
| `dam-web/src/pages/GlobalGraphView/GlobalGraphView.module.css` | container/canvas 背景色 |
| `dam-web/src/pages/GlobalGraphView/GraphToolbar.tsx` | 毛玻璃 toolbar |
| `dam-web/src/pages/GlobalGraphView/FilterPanel.tsx` | 深色 Drawer |
| `dam-web/src/pages/SkillExport/index.tsx` | Sider 深色、Generate 按钮渐变蓝 |
| `dam-web/src/components/tree/AssetTree.tsx` | view 标题栏 + hover 背景 |
| `dam-web/src/pages/AssetDetailPage.tsx` | Header Band |
| `dam-web/src/components/detail/DetailTab.tsx` | 关联面板卡片化 |
| `dam-web/package.json` | 新增 recharts 依赖 |

---

## Task 1: Design Tokens + 依赖安装

**Files:**
- Create: `dam-web/src/styles/tokens.css`
- Modify: `dam-web/src/main.tsx`
- Modify: `dam-web/package.json`

- [ ] **Step 1: 安装 recharts**

```bash
cd C:/Users/EDY/digital-asset-manager/dam-web
npm install recharts@^2.12.0
```
Expected: `recharts` 出现在 `package.json` dependencies 中。

- [ ] **Step 2: 创建 `src/constants/entityColors.ts`**（单一来源，被图表和 HotGraphMini 共用）

```typescript
// dam-web/src/constants/entityColors.ts
export const ENTITY_COLORS: Record<string, string> = {
  PRODUCT_LINE: '#3B82F6',
  APPLICATION:  '#10B981',
  FEATURE:      '#F59E0B',
  PAGE:         '#8B5CF6',
  REQUIREMENT:  '#EC4899',
  DOMAIN:       '#6366F1',
  SERVICE:      '#06B6D4',
  API:          '#22C55E',
  DB_TABLE:     '#EF4444',
  TECH_DOC:     '#84CC16',
  CODE_PATH:    '#F97316',
}

export const ENTITY_LABELS: Record<string, string> = {
  PRODUCT_LINE: '产品线', APPLICATION: '应用', FEATURE: '特性',
  PAGE: '页面', REQUIREMENT: '需求', DOMAIN: '域', SERVICE: '服务',
  API: '接口', DB_TABLE: '数据表', TECH_DOC: '技术文档', CODE_PATH: '代码路径',
}
```

- [ ] **Step 3: 创建 `src/styles/tokens.css`**

```css
/* src/styles/tokens.css */
:root {
  /* Shell 层 */
  --dam-shell-bg:         #0F172A;
  --dam-shell-surface:    #1E293B;
  --dam-shell-border:     #334155;
  --dam-shell-text:       #F1F5F9;
  --dam-shell-text-muted: #94A3B8;
  --dam-shell-text-dim:   #64748B; /* 仅用于 icon/placeholder，非正文 */

  /* 主强调色 */
  --dam-accent:           #3B82F6;
  --dam-accent-hover:     #2563EB;
  --dam-accent-glow:      rgba(59, 130, 246, 0.12);
  --dam-accent-border:    rgba(59, 130, 246, 0.4);

  /* 内容层 */
  --dam-content-bg:       #F8FAFC;
  --dam-content-surface:  #FFFFFF;
  --dam-content-border:   #E2E8F0;
  --dam-content-text:     #1E293B;
  --dam-content-muted:    #475569;

  /* 状态色 */
  --dam-success:  #22C55E;
  --dam-warning:  #F59E0B;
  --dam-error:    #EF4444;
  --dam-info:     #3B82F6;

  /* 动效 */
  --dam-transition:       all 0.2s ease-out;
  --dam-transition-fast:  all 0.15s ease-out;
  --dam-disabled-opacity: 0.45;
  --dam-overlay-bg:       rgba(15, 23, 42, 0.75);

  /* 字号 */
  --dam-font-xs:   11px;
  --dam-font-sm:   12px;
  --dam-font-base: 14px;
  --dam-font-md:   16px;
  --dam-font-lg:   20px;
  --dam-font-xl:   24px;
  --dam-font-2xl:  32px;

  /* 圆角 & 阴影 */
  --dam-radius-sm: 4px;
  --dam-radius-md: 8px;
  --dam-radius-lg: 12px;
  --dam-shadow-sm: 0 1px 3px rgba(0,0,0,0.12);
  --dam-shadow-md: 0 4px 12px rgba(0,0,0,0.15);
  --dam-shadow-lg: 0 8px 24px rgba(0,0,0,0.2);
}
```

- [ ] **Step 4: 在 `src/main.tsx` 顶部引入 tokens.css**

在第一行 import 之后，添加：
```typescript
import './styles/tokens.css'
```

- [ ] **Step 5: TypeScript 检查**

```bash
cd C:/Users/EDY/digital-asset-manager/dam-web
npx tsc --noEmit
```
Expected: 无报错。

- [ ] **Step 6: Commit**

```bash
git add dam-web/src/styles/tokens.css dam-web/src/constants/entityColors.ts dam-web/src/main.tsx dam-web/package.json dam-web/package-lock.json
git commit -m "feat: add design tokens, entity color constants, and install recharts"
```

---

## Task 2: 新增 Dashboard 路由骨架

**Files:**
- Modify: `dam-web/src/App.tsx`
- Create: `dam-web/src/pages/Dashboard/index.tsx`（骨架）

- [ ] **Step 1: 创建 Dashboard 骨架页**

```typescript
// dam-web/src/pages/Dashboard/index.tsx
export default function DashboardPage() {
  return (
    <div style={{ padding: 24, background: 'var(--dam-shell-bg)', minHeight: '100%', color: 'var(--dam-shell-text)' }}>
      <h1>资产大屏</h1>
      <p style={{ color: 'var(--dam-shell-text-muted)' }}>数据加载中...</p>
    </div>
  )
}
```

- [ ] **Step 2: 在 `App.tsx` 中新增路由**

在 `import SkillExportPage` 之后添加：
```typescript
import DashboardPage from './pages/Dashboard'
```

在 `<Route path="skill" .../>` 之后添加：
```tsx
<Route path="dashboard" element={<DashboardPage />} />
```

- [ ] **Step 3: 验证路由可访问**

启动前端后访问 `http://localhost:5173/dashboard`，应显示"资产大屏"标题。

- [ ] **Step 4: Commit**

```bash
git add dam-web/src/App.tsx dam-web/src/pages/Dashboard/index.tsx
git commit -m "feat: add /dashboard route skeleton"
```

---

## Task 3: IconSidebar 深色升级 + 大屏导航

**Files:**
- Modify: `dam-web/src/components/layout/IconSidebar.tsx`

- [ ] **Step 1: 更新 IconSidebar.tsx**

完整替换文件内容：

```typescript
import { Tooltip, Avatar, Popconfirm } from 'antd'
import {
  AppstoreOutlined,
  BarChartOutlined,
  CodeOutlined,
  ShareAltOutlined,
  BulbOutlined,
  SettingOutlined,
  LogoutOutlined,
} from '@ant-design/icons'
import { useNavigate, useLocation } from 'react-router-dom'
import { useAuthStore } from '../../stores/authStore'
import { useUiStore } from '../../stores/uiStore'
import type { ActiveView } from '../../stores/uiStore'

interface NavItem {
  key: string
  icon: React.ReactNode
  label: string
  path: string
}

const navItems: NavItem[] = [
  { key: 'dashboard', icon: <BarChartOutlined />, label: '资产大屏', path: '/dashboard' },
  { key: 'product',   icon: <AppstoreOutlined />, label: '产品视角', path: '/product' },
  { key: 'dev',       icon: <CodeOutlined />,     label: '研发视角', path: '/dev' },
  { key: 'graph',     icon: <ShareAltOutlined />, label: '全局图谱', path: '/graph' },
  { key: 'skill',     icon: <BulbOutlined />,     label: 'Skill 中心', path: '/skill' },
]

const btnStyle = (active: boolean): React.CSSProperties => ({
  width: 40,
  height: 40,
  border: 'none',
  borderRadius: 'var(--dam-radius-md)',
  background: active ? 'var(--dam-accent-glow)' : 'transparent',
  color: active ? 'var(--dam-accent)' : 'var(--dam-shell-text-dim)',
  cursor: 'pointer',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  fontSize: 18,
  transition: 'var(--dam-transition-fast)',
  position: 'relative',
  // left indicator bar via boxShadow on left edge
  boxShadow: active ? 'inset 2px 0 0 var(--dam-accent)' : 'none',
})

export default function IconSidebar() {
  const navigate = useNavigate()
  const location = useLocation()
  const { user, logout } = useAuthStore()
  const setActiveView = useUiStore(s => s.setActiveView)

  const handleNav = (item: NavItem) => {
    if (['product', 'dev', 'graph', 'skill'].includes(item.key)) {
      setActiveView(item.key as ActiveView)
    }
    navigate(item.path)
  }

  const isActive = (path: string) => location.pathname.startsWith(path)

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        height: '100%',
        padding: '8px 0',
        gap: 4,
      }}
    >
      {navItems.map(item => (
        <Tooltip key={item.key} title={item.label} placement="right">
          <button
            onClick={() => handleNav(item)}
            style={btnStyle(isActive(item.path))}
            onMouseEnter={e => {
              if (!isActive(item.path)) {
                (e.currentTarget as HTMLElement).style.background = 'rgba(255,255,255,0.05)'
                ;(e.currentTarget as HTMLElement).style.color = '#CBD5E1'
              }
            }}
            onMouseLeave={e => {
              if (!isActive(item.path)) {
                (e.currentTarget as HTMLElement).style.background = 'transparent'
                ;(e.currentTarget as HTMLElement).style.color = 'var(--dam-shell-text-dim)'
              }
            }}
          >
            {item.icon}
          </button>
        </Tooltip>
      ))}

      <div style={{ flex: 1 }} />

      <Tooltip title="管理后台" placement="right">
        <button
          onClick={() => navigate('/admin')}
          style={btnStyle(isActive('/admin'))}
        >
          <SettingOutlined />
        </button>
      </Tooltip>

      <Popconfirm title="确认退出登录？" onConfirm={logout} placement="right">
        <Tooltip title={user?.name ?? '退出'} placement="right">
          <div style={{ cursor: 'pointer', marginBottom: 4 }}>
            {user?.avatarUrl ? (
              <Avatar size={28} src={user.avatarUrl} />
            ) : (
              <Avatar size={28} icon={<LogoutOutlined />} style={{ background: 'var(--dam-shell-surface)' }} />
            )}
          </div>
        </Tooltip>
      </Popconfirm>
    </div>
  )
}
```

- [ ] **Step 2: TypeScript 检查**

```bash
cd C:/Users/EDY/digital-asset-manager/dam-web && npx tsc --noEmit
```
Expected: 无报错。

- [ ] **Step 3: 目视验证**

在浏览器中查看 Sidebar：
- 背景为深色 `#0F172A`
- 激活项左侧有蓝色竖线 + 蓝色 icon
- 新增大屏图标（BarChart）位于第一位
- hover 时 icon 变亮

- [ ] **Step 4: Commit**

```bash
git add dam-web/src/components/layout/IconSidebar.tsx
git commit -m "feat: upgrade IconSidebar to dark theme with dashboard nav"
```

---

## Task 4: AppLayout TopBar 深色升级

**Files:**
- Modify: `dam-web/src/components/layout/AppLayout.tsx`

> AppLayout 当前只有内联 JSX，无外部状态依赖。面包屑需要从 uiStore 或 react-router 读取当前路径和选中节点名称，简化处理：读取 `useLocation` pathname 渲染页面名称（不做深层路径解析，该功能可后续扩展）。

- [ ] **Step 1: 完整替换 AppLayout.tsx**

```typescript
import { Outlet, useLocation } from 'react-router-dom'
import { Avatar, Popconfirm, Tooltip } from 'antd'
import { BellOutlined, LogoutOutlined } from '@ant-design/icons'
import IconSidebar from './IconSidebar'
import GlobalSearchBar from './GlobalSearchBar'
import { useAuthStore } from '../../stores/authStore'

const PAGE_NAMES: Record<string, string> = {
  '/dashboard': '资产大屏',
  '/product': '产品视角',
  '/dev': '研发视角',
  '/graph': '全局图谱',
  '/skill': 'Skill 中心',
  '/admin': '管理后台',
}

function getPageName(pathname: string): string {
  for (const [prefix, name] of Object.entries(PAGE_NAMES)) {
    if (pathname.startsWith(prefix)) return name
  }
  return 'DAM'
}

export default function AppLayout() {
  const location = useLocation()
  const { user, logout } = useAuthStore()
  const pageName = getPageName(location.pathname)

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: '48px 1fr',
        gridTemplateRows: '56px 1fr',
        height: '100vh',
        overflow: 'hidden',
      }}
    >
      {/* TopBar */}
      <div
        style={{
          gridColumn: '1 / -1',
          gridRow: '1',
          borderBottom: '1px solid var(--dam-shell-border)',
          background: 'var(--dam-shell-bg)',
          display: 'flex',
          alignItems: 'center',
          padding: '0 16px',
          gap: 16,
          zIndex: 10,
        }}
      >
        {/* Logo */}
        <span style={{ fontWeight: 700, fontSize: 16, whiteSpace: 'nowrap', letterSpacing: '0.5px' }}>
          <span style={{ color: 'var(--dam-accent)' }}>◆</span>
          <span style={{ color: 'var(--dam-shell-text)', marginLeft: 6 }}>DAM</span>
        </span>

        {/* Breadcrumb */}
        <span style={{ color: 'var(--dam-shell-text-muted)', fontSize: 'var(--dam-font-base)' }}>
          {pageName}
        </span>

        {/* Spacer */}
        <div style={{ flex: 1 }} />

        {/* Search */}
        <GlobalSearchBar />

        {/* Bell */}
        <Tooltip title="通知（暂未开放）" placement="bottom">
          <BellOutlined
            style={{
              fontSize: 18,
              color: 'var(--dam-shell-text-muted)',
              cursor: 'default',
              opacity: 0.6,
            }}
          />
        </Tooltip>

        {/* Avatar */}
        <Popconfirm title="确认退出登录？" onConfirm={logout} placement="bottomRight">
          <Tooltip title={user?.name ?? '退出'} placement="bottom">
            <div style={{ cursor: 'pointer' }}>
              {user?.avatarUrl ? (
                <Avatar size={28} src={user.avatarUrl} />
              ) : (
                <Avatar size={28} icon={<LogoutOutlined />} style={{ background: 'var(--dam-shell-surface)' }} />
              )}
            </div>
          </Tooltip>
        </Popconfirm>
      </div>

      {/* Left Sidebar */}
      <div
        style={{
          gridColumn: '1',
          gridRow: '2',
          borderRight: '1px solid var(--dam-shell-border)',
          background: 'var(--dam-shell-bg)',
          overflow: 'hidden',
        }}
      >
        <IconSidebar />
      </div>

      {/* Main content */}
      <div
        style={{
          gridColumn: '2',
          gridRow: '2',
          overflow: 'hidden',
          background: 'var(--dam-content-bg)',
          height: '100%',
        }}
      >
        <Outlet />
      </div>
    </div>
  )
}
```

- [ ] **Step 2: TypeScript 检查**

```bash
cd C:/Users/EDY/digital-asset-manager/dam-web && npx tsc --noEmit
```

- [ ] **Step 3: 目视验证**

- TopBar 高度变为 56px，背景深色
- Logo "◆ DAM"：◆ 蓝色，DAM 白色
- 右侧有搜索、铃铛、头像
- 左侧 Sidebar 背景深色，与 TopBar 颜色一致

- [ ] **Step 4: Commit**

```bash
git add dam-web/src/components/layout/AppLayout.tsx
git commit -m "feat: upgrade AppLayout TopBar to dark shell with breadcrumb and icons"
```

---

## Task 5: GlobalSearchBar 深色适配

**Files:**
- Modify: `dam-web/src/components/layout/GlobalSearchBar.tsx`

- [ ] **Step 1: 修改 GlobalSearchBar.tsx 的 Input 样式**

找到 `return (` 中的 `<AutoComplete>` 和 `<Input>` 部分，替换为：

```tsx
  return (
    <AutoComplete
      style={{ flex: 1, maxWidth: 400 }}
      options={options}
      value={value}
      onSearch={handleSearch}
      onSelect={handleSelect}
      onChange={setValue}
      dropdownStyle={{
        background: 'var(--dam-shell-surface)',
        border: '1px solid var(--dam-shell-border)',
      }}
    >
      <Input
        prefix={<SearchOutlined style={{ color: 'var(--dam-shell-text-dim)' }} />}
        placeholder="全局搜索资产..."
        allowClear
        style={{
          background: 'var(--dam-shell-surface)',
          borderColor: 'var(--dam-shell-border)',
          color: 'var(--dam-shell-text)',
        }}
      />
    </AutoComplete>
  )
```

- [ ] **Step 2: TypeScript 检查**

```bash
cd C:/Users/EDY/digital-asset-manager/dam-web && npx tsc --noEmit
```

- [ ] **Step 3: 目视验证**

搜索框背景为深色，placeholder 文字为灰色，输入文字为白色。

- [ ] **Step 4: Commit**

```bash
git add dam-web/src/components/layout/GlobalSearchBar.tsx
git commit -m "feat: adapt GlobalSearchBar to dark shell theme"
```

---

## Task 6: LoginPage 深色毛玻璃

**Files:**
- Modify: `dam-web/src/pages/LoginPage.tsx`

- [ ] **Step 1: 替换 LoginPage.tsx 的 return 部分**

将 `return (` 中的整个 JSX 替换为：

```tsx
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '100vh',
        background: 'var(--dam-shell-bg)',
        backgroundImage: `
          radial-gradient(ellipse at 20% 50%, rgba(59,130,246,0.08) 0%, transparent 60%),
          radial-gradient(ellipse at 80% 20%, rgba(99,102,241,0.06) 0%, transparent 50%)
        `,
      }}
    >
      <div
        style={{
          width: 380,
          padding: '40px 32px',
          background: 'rgba(30,41,59,0.85)',
          backdropFilter: 'blur(20px)',
          WebkitBackdropFilter: 'blur(20px)',
          border: '1px solid var(--dam-shell-border)',
          borderRadius: 'var(--dam-radius-lg)',
          boxShadow: 'var(--dam-shadow-lg)',
          display: 'flex',
          flexDirection: 'column',
          gap: 24,
          alignItems: 'center',
          textAlign: 'center',
        }}
      >
        <div>
          <div style={{ fontSize: 32, fontWeight: 700, marginBottom: 8 }}>
            <span style={{ color: 'var(--dam-accent)', textShadow: '0 0 20px rgba(59,130,246,0.5)' }}>◆</span>
            <span style={{ color: 'var(--dam-shell-text)', marginLeft: 8 }}>DAM</span>
          </div>
          <div style={{ color: 'var(--dam-shell-text-muted)', fontSize: 'var(--dam-font-base)' }}>
            数字资产管理系统
          </div>
        </div>

        <Button
          type="primary"
          size="large"
          icon={<WechatOutlined />}
          onClick={handleLogin}
          style={{ width: '100%', background: '#00b96b', borderColor: '#00b96b' }}
        >
          使用飞书登录
        </Button>

        <Button
          size="large"
          onClick={handleDevLogin}
          style={{
            width: '100%',
            background: 'var(--dam-accent)',
            borderColor: 'var(--dam-accent)',
            color: '#fff',
          }}
        >
          Dev Login（仅开发环境）
        </Button>
      </div>
    </div>
  )
```

同时删除原来的 `Card`、`Space`、`Typography` 导入（已不再使用），保留 `Button`、`WechatOutlined`、`message`。

- [ ] **Step 2: TypeScript 检查**

```bash
cd C:/Users/EDY/digital-asset-manager/dam-web && npx tsc --noEmit
```

- [ ] **Step 3: 目视验证**

访问 `/login`，应显示深色背景 + 毛玻璃卡片 + 蓝色 ◆ logo。

- [ ] **Step 4: Commit**

```bash
git add dam-web/src/pages/LoginPage.tsx
git commit -m "feat: redesign LoginPage with dark glassmorphism card"
```

---

## Task 7: GlobalGraphView 深色升级

**Files:**
- Modify: `dam-web/src/pages/GlobalGraphView/GlobalGraphView.module.css`
- Modify: `dam-web/src/pages/GlobalGraphView/GraphToolbar.tsx`
- Modify: `dam-web/src/pages/GlobalGraphView/FilterPanel.tsx`

- [ ] **Step 1: 读取并更新 GlobalGraphView.module.css**

将 `.container` 的 `background` 改为 `#0A0E1A`，`.canvasWrapper` 同样改为 `#0A0E1A`：

```css
.container {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: #0A0E1A;
  position: relative;
}

.canvasWrapper {
  flex: 1;
  position: relative;
  overflow: hidden;
  background: #0A0E1A;
}

.spin {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  z-index: 10;
}
```

- [ ] **Step 2: 更新 GraphToolbar.tsx 为毛玻璃效果**

将 `style` 对象中的 background 和 border 替换：

```tsx
  <div
    style={{
      padding: '8px 16px',
      background: 'rgba(15,23,42,0.85)',
      backdropFilter: 'blur(12px)',
      WebkitBackdropFilter: 'blur(12px)',
      borderBottom: '1px solid #334155',
      display: 'flex',
      gap: 8,
      alignItems: 'center',
    }}
  >
```

同时让 `Segmented` 和 `Button` 在深色背景上可见，在 `<Segmented>` 后加 style：
```tsx
<Segmented
  value={layoutType}
  onChange={(v) => onLayoutChange(v as 'dagre' | 'force')}
  options={[
    { label: '层级布局', value: 'dagre', icon: <ApartmentOutlined /> },
    { label: '力导向', value: 'force', icon: <NodeIndexOutlined /> },
  ]}
  style={{ background: 'rgba(255,255,255,0.08)', color: '#F1F5F9' }}
/>
```

- [ ] **Step 3: 更新 FilterPanel.tsx Drawer 样式**

在 `<Drawer>` 上添加 `styles` prop（Ant Design 5 写法）：

```tsx
<Drawer
  title="过滤图谱"
  placement="right"
  width={280}
  open={open}
  onClose={onClose}
  styles={{
    header: { background: '#1E293B', borderBottom: '1px solid #334155', color: '#F1F5F9' },
    body: { background: '#1E293B', color: '#F1F5F9' },
  }}
  extra={<Button size="small" onClick={handleReset}>重置</Button>}
>
```

- [ ] **Step 4: TypeScript 检查**

```bash
cd C:/Users/EDY/digital-asset-manager/dam-web && npx tsc --noEmit
```

- [ ] **Step 5: 目视验证**

访问 `/graph`，应显示深色背景，工具栏为毛玻璃效果，点击"过滤"后侧边栏为深色。

- [ ] **Step 6: Commit**

```bash
git add dam-web/src/pages/GlobalGraphView/GlobalGraphView.module.css dam-web/src/pages/GlobalGraphView/GraphToolbar.tsx dam-web/src/pages/GlobalGraphView/FilterPanel.tsx
git commit -m "feat: upgrade GlobalGraphView to dark theme with glassmorphism toolbar"
```

---

## Task 8: SkillExport + AssetTree + DetailTab 升级

**Files:**
- Modify: `dam-web/src/pages/SkillExport/index.tsx`
- Modify: `dam-web/src/components/tree/AssetTree.tsx`
- Modify: `dam-web/src/components/detail/DetailTab.tsx`

- [ ] **Step 1: SkillExport — Sider 深色**

读取 `dam-web/src/pages/SkillExport/index.tsx`，找到 `<Sider>` 组件，添加 style：

```tsx
<Sider
  width={420}
  style={{
    background: 'var(--dam-shell-surface)',
    borderRight: '1px solid var(--dam-shell-border)',
    height: '100%',
    overflow: 'auto',
  }}
>
```

找到 Generate/下载按钮区域，将主 Generate 按钮样式改为渐变蓝：
```tsx
style={{
  background: 'linear-gradient(135deg, #3B82F6, #2563EB)',
  border: 'none',
  color: '#fff',
}}
```

- [ ] **Step 2: AssetTree — view 标题栏 + hover**

读取 `dam-web/src/components/tree/AssetTree.tsx`，在 tree 容器最外层 div 顶部，添加 view 标题栏。找到 return 语句的最外层容器，在 Tree 组件之前插入：

```tsx
{/* view 标题栏 */}
<div style={{
  height: 40,
  background: '#EFF6FF',
  borderBottom: '1px solid var(--dam-content-border)',
  display: 'flex',
  alignItems: 'center',
  padding: '0 12px',
  fontSize: 'var(--dam-font-sm)',
  fontWeight: 600,
  color: 'var(--dam-accent)',
  flexShrink: 0,
}}>
  {/* 根据 view 类型显示标题，从 props 传入或读取 URL */}
  资产树
</div>
```

同时给 tree 容器背景设为 `var(--dam-content-bg)`（`#F8FAFC`）。

- [ ] **Step 3: DetailTab — 关联面板卡片化**

读取 `dam-web/src/components/detail/DetailTab.tsx`，找到关联面板（RelationsPanel 或内联的关联列表），为每条关联项的容器 div 添加：

```tsx
style={{
  padding: '8px 12px',
  marginBottom: 6,
  background: '#fff',
  border: '1px solid var(--dam-content-border)',
  borderRadius: 'var(--dam-radius-md)',
  borderLeft: '3px solid var(--dam-accent)',
  transition: 'var(--dam-transition-fast)',
}}
```

- [ ] **Step 4: TypeScript 检查**

```bash
cd C:/Users/EDY/digital-asset-manager/dam-web && npx tsc --noEmit
```

- [ ] **Step 5: Commit**

```bash
git add dam-web/src/pages/SkillExport/index.tsx dam-web/src/components/tree/AssetTree.tsx dam-web/src/components/detail/DetailTab.tsx
git commit -m "feat: upgrade SkillExport sider, AssetTree header, DetailTab relations panel"
```

---

## Task 8.5: AssetDetailPage Header Band

**Files:**
- Modify: `dam-web/src/pages/AssetDetailPage.tsx`

> 现状：第 83 行 `<div style={{ padding: '16px 24px', height: '100%', overflow: 'auto' }}>` 内仅有 `<h2>` 标题 + `<Tabs>`。需要在 `<Tabs>` 前插入带渐变背景的 Header Band。

- [ ] **Step 1: 在 AssetDetailPage.tsx 中添加实体颜色映射和 Header Band**

在 `import` 区域添加：
```typescript
import { ENTITY_COLORS } from '../constants/entityColors'
```

将 `return (` 部分的最外层 div 和 h2 替换为：

```tsx
  const entityColor = ENTITY_COLORS[entityType] ?? '#3B82F6'

  return (
    <div style={{ height: '100%', overflow: 'auto', display: 'flex', flexDirection: 'column' }}>
      {/* Header Band */}
      <div style={{
        height: 64,
        background: `linear-gradient(135deg, ${entityColor}22 0%, #0F172A 100%)`,
        borderBottom: '1px solid #334155',
        display: 'flex',
        alignItems: 'center',
        padding: '0 24px',
        gap: 12,
        flexShrink: 0,
      }}>
        <span style={{
          background: entityColor,
          color: '#fff',
          fontSize: 11,
          fontWeight: 600,
          padding: '2px 8px',
          borderRadius: 4,
          textTransform: 'uppercase',
          letterSpacing: '0.5px',
        }}>
          {entityType.replace(/_/g, ' ')}
        </span>
        <span style={{ color: '#F1F5F9', fontWeight: 700, fontSize: 18, flex: 1 }}>
          {title}
        </span>
        <span style={{ color: '#64748B', fontSize: 12 }}>
          #{id}
        </span>
      </div>

      {/* Tabs */}
      <div style={{ flex: 1, padding: '0 24px', overflow: 'auto' }}>
        <Tabs
          defaultActiveKey="detail"
          style={{ height: '100%' }}
          items={[
            {
              key: 'detail',
              label: '详情',
              children: <DetailTab entityType={entityType} id={id} data={data} />,
            },
            {
              key: 'graph',
              label: '关系图',
              children: <RelationGraphTab entityType={entityType} id={id} />,
            },
            {
              key: 'skill',
              label: 'Skill 导出',
              children: <SkillExportTab entityType={entityType} id={id} featureName={title} />,
            },
          ]}
        />
      </div>
    </div>
  )
```

- [ ] **Step 2: TypeScript 检查**

```bash
cd C:/Users/EDY/digital-asset-manager/dam-web && npx tsc --noEmit
```

- [ ] **Step 3: 目视验证**

访问任意资产详情（如 `/assets/service/1`），Header Band 应显示实体类型 Tag（彩色）+ 资产名称 + ID。

- [ ] **Step 4: Commit**

```bash
git add dam-web/src/pages/AssetDetailPage.tsx
git commit -m "feat: add colored Header Band to AssetDetailPage"
```

---

## Task 9: 后端 Dashboard 统计接口

**Files:**
- Create: `src/main/java/com/dam/dto/dashboard/DashboardStatsDto.java`
- Create: `src/main/java/com/dam/service/DashboardService.java`
- Create: `src/main/java/com/dam/service/impl/DashboardServiceImpl.java`
- Create: `src/main/java/com/dam/controller/DashboardController.java`

- [ ] **Step 1: 创建 DTO**

```java
// src/main/java/com/dam/dto/dashboard/DashboardStatsDto.java
package com.dam.dto.dashboard;

import lombok.Builder;
import lombok.Data;
import java.util.List;

@Data
@Builder
public class DashboardStatsDto {
    private long totalAssets;
    private long totalRelations;
    private long serviceCount;
    private long apiCount;
    private long recentAddedCount;
    private long domainCount;
    private List<EntityCount> entityDistribution;
    private List<RelationCount> relationDistribution;
    private List<DailyGrowth> dailyGrowth;
    private List<HotNode> hotNodes;
    private List<HotEdge> hotEdges;

    @Data @Builder public static class EntityCount { private String type; private long count; }
    @Data @Builder public static class RelationCount { private String type; private long count; }
    @Data @Builder public static class DailyGrowth { private String date; private long count; }
    @Data @Builder public static class HotNode {
        private String id;
        private String entityType;
        private String name;
        private long connectionCount;
    }
    @Data @Builder public static class HotEdge {
        private String source;
        private String target;
        private String type;
    }
}
```

- [ ] **Step 2: 创建 Service 接口**

```java
// src/main/java/com/dam/service/DashboardService.java
package com.dam.service;

import com.dam.dto.dashboard.DashboardStatsDto;

public interface DashboardService {
    DashboardStatsDto getStats();
}
```

- [ ] **Step 3: 创建 ServiceImpl**

查看现有仓库。每个实体类型都有对应的 Repository（如 `ServiceRepository`, `ApiRepository` 等），使用它们的 `count()` 方法，以及 Neo4j 的 `GraphTraversalService` 或直接查询关联表。

```java
// src/main/java/com/dam/service/impl/DashboardServiceImpl.java
package com.dam.service.impl;

import com.dam.dto.dashboard.DashboardStatsDto;
import com.dam.repository.*;
import com.dam.service.DashboardService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class DashboardServiceImpl implements DashboardService {

    private final ProductLineRepository productLineRepository;
    private final ApplicationRepository applicationRepository;
    private final FeatureRepository featureRepository;
    private final ServiceRepository serviceRepository;
    private final ApiRepository apiRepository;
    private final DbTableRepository dbTableRepository;
    private final DomainRepository domainRepository;
    private final TechDocRepository techDocRepository;
    private final AssetRelationRepository assetRelationRepository;

    @Override
    public DashboardStatsDto getStats() {
        long serviceCount = serviceRepository.countByIsDeletedFalse();
        long apiCount = apiRepository.countByIsDeletedFalse();
        long domainCount = domainRepository.countByIsDeletedFalse();

        long totalAssets =
            productLineRepository.countByIsDeletedFalse() +
            applicationRepository.countByIsDeletedFalse() +
            featureRepository.countByIsDeletedFalse() +
            serviceCount + apiCount +
            dbTableRepository.countByIsDeletedFalse() +
            domainCount +
            techDocRepository.countByIsDeletedFalse();

        long totalRelations = assetRelationRepository.count();

        // 近7日新增（createdAt >= today-7）
        Instant sevenDaysAgo = LocalDate.now().minusDays(7).atStartOfDay(java.time.ZoneOffset.UTC).toInstant();
        long recentAdded = assetRelationRepository.countCreatedSince(sevenDaysAgo);

        // 实体分布
        List<DashboardStatsDto.EntityCount> entityDistribution = buildEntityDistribution(
            productLineRepository, applicationRepository, featureRepository,
            serviceRepository, apiRepository, dbTableRepository, domainRepository, techDocRepository
        );

        // 关联类型分布
        List<DashboardStatsDto.RelationCount> relationDistribution =
            assetRelationRepository.countGroupByRelationType()
                .stream()
                .map(r -> DashboardStatsDto.RelationCount.builder()
                    .type(r[0].toString()).count(((Number)r[1]).longValue()).build())
                .collect(Collectors.toList());

        // 7日增长（每天统计，不足补0）
        List<DashboardStatsDto.DailyGrowth> dailyGrowth = buildDailyGrowth();

        // 热点节点（简化：用关联表统计出现频率最高的节点）
        List<DashboardStatsDto.HotNode> hotNodes = buildHotNodes();
        List<DashboardStatsDto.HotEdge> hotEdges = buildHotEdges(hotNodes);

        return DashboardStatsDto.builder()
            .totalAssets(totalAssets)
            .totalRelations(totalRelations)
            .serviceCount(serviceCount)
            .apiCount(apiCount)
            .recentAddedCount(recentAdded)
            .domainCount(domainCount)
            .entityDistribution(entityDistribution)
            .relationDistribution(relationDistribution)
            .dailyGrowth(dailyGrowth)
            .hotNodes(hotNodes)
            .hotEdges(hotEdges)
            .build();
    }

    private List<DashboardStatsDto.EntityCount> buildEntityDistribution(
            ProductLineRepository plRepo, ApplicationRepository appRepo,
            FeatureRepository ftRepo, ServiceRepository svcRepo,
            ApiRepository apiRepo, DbTableRepository dbRepo,
            DomainRepository domRepo, TechDocRepository tdRepo) {
        Map<String,Long> counts = new LinkedHashMap<>();
        counts.put("PRODUCT_LINE", plRepo.countByIsDeletedFalse());
        counts.put("APPLICATION", appRepo.countByIsDeletedFalse());
        counts.put("FEATURE", ftRepo.countByIsDeletedFalse());
        counts.put("SERVICE", svcRepo.countByIsDeletedFalse());
        counts.put("API", apiRepo.countByIsDeletedFalse());
        counts.put("DB_TABLE", dbRepo.countByIsDeletedFalse());
        counts.put("DOMAIN", domRepo.countByIsDeletedFalse());
        counts.put("TECH_DOC", tdRepo.countByIsDeletedFalse());
        return counts.entrySet().stream()
            .filter(e -> e.getValue() > 0)
            .map(e -> DashboardStatsDto.EntityCount.builder().type(e.getKey()).count(e.getValue()).build())
            .collect(Collectors.toList());
    }

    private List<DashboardStatsDto.DailyGrowth> buildDailyGrowth() {
        DateTimeFormatter fmt = DateTimeFormatter.ofPattern("yyyy-MM-dd");
        List<DashboardStatsDto.DailyGrowth> result = new ArrayList<>();
        for (int i = 6; i >= 0; i--) {
            LocalDate day = LocalDate.now().minusDays(i);
            Instant from = day.atStartOfDay(java.time.ZoneOffset.UTC).toInstant();
            Instant to   = day.plusDays(1).atStartOfDay(java.time.ZoneOffset.UTC).toInstant();
            long count = assetRelationRepository.countCreatedOnDay(from, to);
            result.add(DashboardStatsDto.DailyGrowth.builder().date(day.format(fmt)).count(count).build());
        }
        return result;
    }

    private List<DashboardStatsDto.HotNode> buildHotNodes() {
        // row: [nodeKey, entityType, pgId, connectionCount]
        // name is not stored in asset_relations; use nodeKey as display fallback
        return assetRelationRepository.findTopNodesByConnectionCount(20)
            .stream()
            .map(r -> DashboardStatsDto.HotNode.builder()
                .id(r[2].toString())               // pgId
                .entityType(r[1].toString())        // entity_type
                .name(r[0].toString())              // nodeKey "SERVICE_1" as fallback name
                .connectionCount(((Number)r[3]).longValue())
                .build())
            .collect(Collectors.toList());
    }

    private List<DashboardStatsDto.HotEdge> buildHotEdges(List<DashboardStatsDto.HotNode> hotNodes) {
        Set<String> hotNodeIds = hotNodes.stream().map(n -> n.getEntityType() + "_" + n.getId()).collect(Collectors.toSet());
        return assetRelationRepository.findAll().stream()
            .filter(r -> {
                String src = r.getSourceType() + "_" + r.getSourceId();
                String tgt = r.getTargetType() + "_" + r.getTargetId();
                return hotNodeIds.contains(src) && hotNodeIds.contains(tgt);
            })
            .limit(50)
            .map(r -> DashboardStatsDto.HotEdge.builder()
                .source(r.getSourceType() + "_" + r.getSourceId())
                .target(r.getTargetType() + "_" + r.getTargetId())
                .type(r.getRelationType().name())
                .build())
            .collect(Collectors.toList());
    }
}
```

> **注意**：`AssetRelationRepository` 需要新增几个查询方法（Step 4）。

- [ ] **Step 4: 在 AssetRelationRepository 添加查询方法**

`AssetRelation` 实体字段：`sourceType`, `sourceId`, `relationType`, `targetType`, `targetId`, `createdAt`（无 `name` 字段）。追加以下方法：

```java
@Query("SELECT r.relationType as type, COUNT(r) as cnt FROM AssetRelation r GROUP BY r.relationType")
List<Object[]> countGroupByRelationType();

@Query("SELECT COUNT(r) FROM AssetRelation r WHERE r.createdAt >= :since")
long countCreatedSince(@Param("since") java.time.Instant since);

@Query("SELECT COUNT(r) FROM AssetRelation r WHERE r.createdAt >= :from AND r.createdAt < :to")
long countCreatedOnDay(@Param("from") java.time.Instant from, @Param("to") java.time.Instant to);

/** 返回 [nodeKey: "ENTITY_TYPE_123", entityType: "SERVICE", pgId: 123, connectionCount: N] */
@Query(value = """
    SELECT node_key, entity_type, pg_id, SUM(cnt) as connection_count
    FROM (
      SELECT CONCAT(source_type, '_', source_id) as node_key,
             source_type as entity_type, source_id as pg_id, COUNT(*) as cnt
      FROM asset_relations GROUP BY source_type, source_id
      UNION ALL
      SELECT CONCAT(target_type, '_', target_id),
             target_type, target_id, COUNT(*)
      FROM asset_relations GROUP BY target_type, target_id
    ) t
    GROUP BY node_key, entity_type, pg_id
    ORDER BY connection_count DESC
    LIMIT :limit
    """, nativeQuery = true)
List<Object[]> findTopNodesByConnectionCount(@Param("limit") int limit);
```

- [ ] **Step 5: 创建 DashboardController**

```java
// src/main/java/com/dam/controller/DashboardController.java
package com.dam.controller;

import com.dam.common.ApiResponse;
import com.dam.dto.dashboard.DashboardStatsDto;
import com.dam.service.DashboardService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "Dashboard", description = "资产大屏统计接口")
@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class DashboardController {

    private final DashboardService dashboardService;

    @Operation(summary = "获取资产大屏统计数据")
    @GetMapping("/dashboard/stats")
    public ApiResponse<DashboardStatsDto> getStats() {
        return ApiResponse.success(dashboardService.getStats());
    }
}
```

- [ ] **Step 6: 编译后端**

```bash
# 在 PowerShell 中运行（bash 不支持 $env: 语法）
cd C:/Users/EDY/digital-asset-manager
$env:JAVA_HOME = "C:\Users\EDY\.jdks\ms-17.0.18"
mvn compile -q
```
Expected: BUILD SUCCESS。若有编译错误（如字段名不匹配），根据实际 Repository 字段调整查询。

- [ ] **Step 7: 测试接口**

启动后端后：
```bash
TOKEN=$(curl -s -X POST http://localhost:8080/auth/dev-login | python3 -c "import sys,json;print(json.load(sys.stdin)['data']['token'])" 2>/dev/null || echo "")
curl -s http://localhost:8080/api/v1/dashboard/stats -H "Authorization: Bearer $TOKEN" | head -200
```
Expected: 返回 JSON，包含 `totalAssets`、`entityDistribution` 等字段。

- [ ] **Step 8: Commit**

```bash
git add src/main/java/com/dam/dto/dashboard/ src/main/java/com/dam/service/DashboardService.java src/main/java/com/dam/service/impl/DashboardServiceImpl.java src/main/java/com/dam/controller/DashboardController.java src/main/java/com/dam/repository/AssetRelationRepository.java
git commit -m "feat: add DashboardController and DashboardService for stats API"
```

---

## Task 10: 前端 Dashboard API + KPI 卡片

**Files:**
- Create: `dam-web/src/api/dashboard.ts`
- Create: `dam-web/src/pages/Dashboard/KpiCard.tsx`
- Modify: `dam-web/src/pages/Dashboard/index.tsx`

- [ ] **Step 1: 创建 `api/dashboard.ts`**

```typescript
// dam-web/src/api/dashboard.ts
import http from './http'

export interface EntityCount { type: string; count: number }
export interface RelationCount { type: string; count: number }
export interface DailyGrowth { date: string; count: number }
export interface HotNode { id: string; entityType: string; name: string; connectionCount: number }
export interface HotEdge { source: string; target: string; type: string }

export interface DashboardStats {
  totalAssets: number
  totalRelations: number
  serviceCount: number
  apiCount: number
  recentAddedCount: number
  domainCount: number
  entityDistribution: EntityCount[]
  relationDistribution: RelationCount[]
  dailyGrowth: DailyGrowth[]
  hotNodes: HotNode[]
  hotEdges: HotEdge[]
}

export async function getDashboardStats(): Promise<DashboardStats> {
  const res = await http.get<DashboardStats>('/api/v1/dashboard/stats')
  return res.data
}
```

- [ ] **Step 2: 创建 KpiCard.tsx**

```typescript
// dam-web/src/pages/Dashboard/KpiCard.tsx
import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'

interface Props {
  title: string
  value: number
  icon: ReactNode
  accentColor: string
  suffix?: string
}

function useCountUp(target: number, duration = 1000) {
  const [count, setCount] = useState(0)
  const raf = useRef<number>(0)

  useEffect(() => {
    if (target === 0) { setCount(0); return }
    const start = performance.now()
    const step = (now: number) => {
      const progress = Math.min((now - start) / duration, 1)
      const eased = 1 - Math.pow(1 - progress, 3) // ease-out cubic
      setCount(Math.floor(eased * target))
      if (progress < 1) raf.current = requestAnimationFrame(step)
      else setCount(target)
    }
    raf.current = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf.current)
  }, [target, duration])

  return count
}

export default function KpiCard({ title, value, icon, accentColor, suffix }: Props) {
  const displayValue = useCountUp(value)

  return (
    <div style={{
      background: 'var(--dam-shell-surface)',
      border: '1px solid var(--dam-shell-border)',
      borderRadius: 'var(--dam-radius-lg)',
      padding: '20px 20px 20px 0',
      display: 'flex',
      alignItems: 'center',
      gap: 16,
      overflow: 'hidden',
      position: 'relative',
      flex: 1,
      minWidth: 140,
    }}>
      {/* Left accent bar */}
      <div style={{ width: 4, height: '100%', background: accentColor, position: 'absolute', left: 0, top: 0, borderRadius: '12px 0 0 12px' }} />

      {/* Icon */}
      <div style={{
        marginLeft: 16,
        width: 40,
        height: 40,
        borderRadius: 'var(--dam-radius-md)',
        background: `${accentColor}22`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: 20,
        color: accentColor,
        flexShrink: 0,
      }}>
        {icon}
      </div>

      {/* Content */}
      <div>
        <div style={{ fontSize: 'var(--dam-font-2xl)', fontWeight: 700, color: 'var(--dam-shell-text)', lineHeight: 1.1 }}>
          {displayValue}{suffix}
        </div>
        <div style={{ fontSize: 'var(--dam-font-sm)', color: 'var(--dam-shell-text-muted)', marginTop: 4 }}>
          {title}
        </div>
      </div>
    </div>
  )
}
```

- [ ] **Step 3: TypeScript 检查**

```bash
cd C:/Users/EDY/digital-asset-manager/dam-web && npx tsc --noEmit
```

- [ ] **Step 4: Commit**

```bash
git add dam-web/src/api/dashboard.ts dam-web/src/pages/Dashboard/KpiCard.tsx
git commit -m "feat: add dashboard API client and KpiCard component"
```

---

## Task 11: Dashboard 图表组件

**Files:**
- Create: `dam-web/src/pages/Dashboard/EntityDistributionChart.tsx`
- Create: `dam-web/src/pages/Dashboard/RelationDistributionChart.tsx`
- Create: `dam-web/src/pages/Dashboard/GrowthTrendChart.tsx`

- [ ] **Step 1: EntityDistributionChart.tsx（Donut）**

```typescript
// dam-web/src/pages/Dashboard/EntityDistributionChart.tsx
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from 'recharts'
import type { EntityCount } from '../../api/dashboard'
import { ENTITY_COLORS, ENTITY_LABELS } from '../../constants/entityColors'

interface Props { data: EntityCount[] }

export default function EntityDistributionChart({ data }: Props) {
  const chartData = data.map(d => ({ name: ENTITY_LABELS[d.type] ?? d.type, value: d.count, type: d.type }))

  return (
    <div style={{ background: 'var(--dam-shell-surface)', border: '1px solid var(--dam-shell-border)', borderRadius: 'var(--dam-radius-lg)', padding: 20 }}>
      <div style={{ fontSize: 'var(--dam-font-base)', fontWeight: 600, color: 'var(--dam-shell-text)', marginBottom: 16 }}>实体类型分布</div>
      <ResponsiveContainer width="100%" height={220}>
        <PieChart>
          <Pie data={chartData} cx="50%" cy="50%" innerRadius={55} outerRadius={85} paddingAngle={3} dataKey="value">
            {chartData.map((entry) => (
              <Cell key={entry.type} fill={ENTITY_COLORS[entry.type] ?? '#64748B'} />
            ))}
          </Pie>
          <Tooltip
            contentStyle={{ background: '#1E293B', border: '1px solid #334155', color: '#F1F5F9', borderRadius: 8 }}
            formatter={(value: number, name: string) => [`${value} 个`, name]}
          />
          <Legend iconSize={10} wrapperStyle={{ color: 'var(--dam-shell-text-muted)', fontSize: 11 }} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  )
}
```

- [ ] **Step 2: RelationDistributionChart.tsx（Bar）**

```typescript
// dam-web/src/pages/Dashboard/RelationDistributionChart.tsx
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts'
import type { RelationCount } from '../../api/dashboard'

interface Props { data: RelationCount[] }

export default function RelationDistributionChart({ data }: Props) {
  return (
    <div style={{ background: 'var(--dam-shell-surface)', border: '1px solid var(--dam-shell-border)', borderRadius: 'var(--dam-radius-lg)', padding: 20 }}>
      <div style={{ fontSize: 'var(--dam-font-base)', fontWeight: 600, color: 'var(--dam-shell-text)', marginBottom: 16 }}>关联类型分布</div>
      <ResponsiveContainer width="100%" height={220}>
        <BarChart data={data} margin={{ bottom: 20 }}>
          <XAxis dataKey="type" tick={{ fill: '#94A3B8', fontSize: 11 }} angle={-30} textAnchor="end" />
          <YAxis tick={{ fill: '#94A3B8', fontSize: 11 }} />
          <Tooltip
            contentStyle={{ background: '#1E293B', border: '1px solid #334155', color: '#F1F5F9', borderRadius: 8 }}
            formatter={(value: number) => [`${value} 条`, '数量']}
          />
          <Bar dataKey="count" radius={[4,4,0,0]}>
            {data.map((_, i) => (
              <Cell key={i} fill={i % 2 === 0 ? '#3B82F6' : '#2563EB'} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
```

- [ ] **Step 3: GrowthTrendChart.tsx（Line + Area）**

```typescript
// dam-web/src/pages/Dashboard/GrowthTrendChart.tsx
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'
import type { DailyGrowth } from '../../api/dashboard'

interface Props { data: DailyGrowth[] }

export default function GrowthTrendChart({ data }: Props) {
  const chartData = data.map(d => ({ ...d, date: d.date.slice(5) })) // "04-07" shortform

  return (
    <div style={{ background: 'var(--dam-shell-surface)', border: '1px solid var(--dam-shell-border)', borderRadius: 'var(--dam-radius-lg)', padding: 20 }}>
      <div style={{ fontSize: 'var(--dam-font-base)', fontWeight: 600, color: 'var(--dam-shell-text)', marginBottom: 16 }}>7日增长趋势</div>
      <ResponsiveContainer width="100%" height={220}>
        <AreaChart data={chartData}>
          <defs>
            <linearGradient id="growthGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#22C55E" stopOpacity={0.3} />
              <stop offset="95%" stopColor="#22C55E" stopOpacity={0} />
            </linearGradient>
          </defs>
          <XAxis dataKey="date" tick={{ fill: '#94A3B8', fontSize: 11 }} />
          <YAxis tick={{ fill: '#94A3B8', fontSize: 11 }} allowDecimals={false} />
          <Tooltip
            contentStyle={{ background: '#1E293B', border: '1px solid #334155', color: '#F1F5F9', borderRadius: 8 }}
            formatter={(value: number) => [`${value} 个`, '新增']}
          />
          <Area type="monotone" dataKey="count" stroke="#22C55E" strokeWidth={2} fill="url(#growthGrad)" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}
```

- [ ] **Step 4: TypeScript 检查**

```bash
cd C:/Users/EDY/digital-asset-manager/dam-web && npx tsc --noEmit
```

- [ ] **Step 5: Commit**

```bash
git add dam-web/src/pages/Dashboard/EntityDistributionChart.tsx dam-web/src/pages/Dashboard/RelationDistributionChart.tsx dam-web/src/pages/Dashboard/GrowthTrendChart.tsx
git commit -m "feat: add Dashboard chart components (donut, bar, area)"
```

---

## Task 12: Dashboard HotGraphMini

**Files:**
- Create: `dam-web/src/pages/Dashboard/HotGraphMini.tsx`

- [ ] **Step 1: 创建 HotGraphMini.tsx**

```typescript
// dam-web/src/pages/Dashboard/HotGraphMini.tsx
import { useEffect, useRef } from 'react'
import { Empty, Spin, message as antMessage } from 'antd'
import { useNavigate } from 'react-router-dom'
import type { HotNode, HotEdge } from '../../api/dashboard'
import { ENTITY_COLORS } from '../../constants/entityColors'

interface Props {
  nodes: HotNode[]
  edges: HotEdge[]
  loading: boolean
}

export default function HotGraphMini({ nodes, edges, loading }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const graphRef = useRef<any>(null)
  const navigate = useNavigate()

  useEffect(() => {
    if (loading || !containerRef.current || nodes.length === 0) return

    let G6: any
    let graph: any

    const initGraph = async () => {
      G6 = await import('@antv/g6')

      const container = containerRef.current!
      const width = container.clientWidth || 800
      const height = container.clientHeight || 360

      // Destroy previous instance
      if (graphRef.current) {
        graphRef.current.destroy()
        graphRef.current = null
      }

      const g6Nodes = nodes.map(n => ({
        id: `${n.entityType}_${n.id}`,
        data: {
          label: n.name.length > 12 ? n.name.slice(0, 12) + '…' : n.name,
          entityType: n.entityType,
          pgId: n.id,
          size: Math.min(12 + n.connectionCount * 2, 40),
          color: ENTITY_COLORS[n.entityType] ?? '#64748B',
        },
      }))

      const g6Edges = edges.map((e, i) => ({
        id: `e_${i}`,
        source: e.source,
        target: e.target,
        data: { label: e.type },
      }))

      graph = new G6.Graph({
        container,
        width,
        height,
        background: '#0F172A',
        layout: { type: 'force', preventOverlap: true, nodeSpacing: 20 },
        node: {
          style: (d: any) => ({
            fill: d.data.color,
            r: d.data.size / 2,
            label: d.data.label,
            labelFill: '#F1F5F9',
            labelFontSize: 10,
            labelPlacement: 'bottom',
            cursor: 'pointer',
          }),
        },
        edge: {
          style: {
            stroke: '#334155',
            lineWidth: 1,
            endArrow: true,
            endArrowSize: 6,
          },
        },
        behaviors: ['zoom-canvas', 'drag-canvas'],
        plugins: [],
      })

      graph.setData({ nodes: g6Nodes, edges: g6Edges })
      await graph.render()
      graphRef.current = graph

      graph.on('node:click', (evt: any) => {
        // G6 v5: evt.target is the graph element; evt.target.id is the node ID string
        // Node IDs are stored as "ENTITY_TYPE_pgId" (e.g. "SERVICE_1", "DB_TABLE_2")
        // We can't split on '_' because entity types contain underscores.
        // Instead, read entityType and pgId from node model data.
        const nodeId: string = evt.target?.id ?? ''
        if (!nodeId) { antMessage.error('节点数据异常'); return }

        // Retrieve node data from graph model
        let nodeData: any = null
        try { nodeData = graph.getNodeData(nodeId) } catch { /* ignore */ }

        const entityType: string = nodeData?.data?.entityType ?? ''
        const pgId: string = nodeData?.data?.pgId ?? ''

        if (!entityType || !pgId || isNaN(Number(pgId))) {
          antMessage.error('节点数据异常')
          return
        }
        navigate(`/assets/${entityType.toLowerCase().replace(/_/g, '_')}/${pgId}`)
      })
    }

    initGraph().catch(console.error)

    return () => {
      if (graphRef.current) {
        graphRef.current.destroy()
        graphRef.current = null
      }
    }
  }, [nodes, edges, loading, navigate])

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', gap: 12 }}>
        <Spin /><span style={{ color: 'var(--dam-shell-text-muted)' }}>图谱加载中...</span>
      </div>
    )
  }

  if (nodes.length === 0) {
    return (
      <Empty
        description={<span style={{ color: 'var(--dam-shell-text-muted)' }}>添加资产后图谱将自动呈现</span>}
        style={{ color: 'var(--dam-shell-text-muted)', paddingTop: 40 }}
      />
    )
  }

  return <div ref={containerRef} style={{ width: '100%', height: '100%' }} />
}
```

- [ ] **Step 2: TypeScript 检查**

```bash
cd C:/Users/EDY/digital-asset-manager/dam-web && npx tsc --noEmit
```

- [ ] **Step 3: Commit**

```bash
git add dam-web/src/pages/Dashboard/HotGraphMini.tsx
git commit -m "feat: add HotGraphMini component with G6 force layout"
```

---

## Task 13: Dashboard 主页面组装

**Files:**
- Modify: `dam-web/src/pages/Dashboard/index.tsx`（完整替换）
- Create: `dam-web/src/pages/Dashboard/Dashboard.module.css`

- [ ] **Step 1: 创建 Dashboard.module.css**

```css
/* dam-web/src/pages/Dashboard/Dashboard.module.css */
.container {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: var(--dam-shell-bg);
  overflow-y: auto;
  padding: 20px 24px;
  gap: 20px;
  box-sizing: border-box;
}

.header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.headerTitle {
  font-size: var(--dam-font-lg);
  font-weight: 700;
  color: var(--dam-shell-text);
}

.lastUpdated {
  font-size: var(--dam-font-sm);
  color: var(--dam-shell-text-muted);
}

.kpiRow {
  display: flex;
  gap: 16px;
  flex-wrap: wrap;
}

.chartsRow {
  display: grid;
  grid-template-columns: 1fr 1fr 1fr;
  gap: 16px;
}

.hotGraphSection {
  display: flex;
  flex-direction: column;
  gap: 12px;
  flex: 1;
  min-height: 400px;
}

.sectionTitle {
  font-size: var(--dam-font-base);
  font-weight: 600;
  color: var(--dam-shell-text);
}

.hotGraphContainer {
  flex: 1;
  background: var(--dam-shell-surface);
  border: 1px solid var(--dam-shell-border);
  border-radius: var(--dam-radius-lg);
  overflow: hidden;
  min-height: 360px;
}

.skeletonCard {
  background: var(--dam-shell-surface);
  border: 1px solid var(--dam-shell-border);
  border-radius: var(--dam-radius-lg);
  padding: 20px;
  flex: 1;
  min-width: 140px;
}

.errorContainer {
  display: flex;
  align-items: center;
  justify-content: center;
  flex: 1;
  min-height: 300px;
}
```

- [ ] **Step 2: 完整替换 Dashboard/index.tsx**

```typescript
// dam-web/src/pages/Dashboard/index.tsx
import { useState, useCallback } from 'react'
import { Button, Result, Skeleton, Spin } from 'antd'
import { ReloadOutlined, AppstoreOutlined, ShareAltOutlined, ApiOutlined,
         CodeOutlined, RiseOutlined, ClusterOutlined } from '@ant-design/icons'
import { useQuery } from '@tanstack/react-query'
import { getDashboardStats } from '../../api/dashboard'
import KpiCard from './KpiCard'
import EntityDistributionChart from './EntityDistributionChart'
import RelationDistributionChart from './RelationDistributionChart'
import GrowthTrendChart from './GrowthTrendChart'
import HotGraphMini from './HotGraphMini'
import styles from './Dashboard.module.css'

const KPI_CONFIG = [
  { key: 'totalAssets',     title: '资产总数',   icon: <AppstoreOutlined />, color: '#3B82F6' },
  { key: 'totalRelations',  title: '关联关系',   icon: <ShareAltOutlined />, color: '#06B6D4' },
  { key: 'serviceCount',    title: '服务数量',   icon: <ApiOutlined />,      color: '#10B981' },
  { key: 'apiCount',        title: 'API 数量',   icon: <CodeOutlined />,     color: '#22C55E' },
  { key: 'recentAddedCount',title: '7日新增',    icon: <RiseOutlined />,     color: '#F59E0B', suffix: '+' },
  { key: 'domainCount',     title: '覆盖域数',   icon: <ClusterOutlined />,  color: '#8B5CF6' },
] as const

function formatTime(ts: number | null): string {
  if (!ts) return '—'
  const diff = Math.floor((Date.now() - ts) / 1000)
  if (diff < 60) return '刚刚'
  if (diff < 3600) return `${Math.floor(diff / 60)} 分钟前`
  return `${Math.floor(diff / 3600)} 小时前`
}

export default function DashboardPage() {
  const [lastUpdated, setLastUpdated] = useState<number | null>(null)

  const { data, isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: ['dashboard-stats'],
    queryFn: async () => {
      const result = await getDashboardStats()
      setLastUpdated(Date.now())
      return result
    },
    retry: 1,
  })

  const handleRefresh = useCallback(() => {
    refetch()
  }, [refetch])

  if (isError && !data) {
    return (
      <div className={styles.container}>
        <div className={styles.errorContainer}>
          <Result
            status="error"
            title="数据加载失败"
            subTitle="请检查后端服务连接"
            extra={<Button type="primary" onClick={handleRefresh}>重试</Button>}
          />
        </div>
      </div>
    )
  }

  return (
    <div className={styles.container}>
      {/* Header */}
      <div className={styles.header}>
        <span className={styles.headerTitle}>
          <span style={{ color: 'var(--dam-accent)' }}>◆</span> 资产大屏
        </span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span className={styles.lastUpdated}>最后更新：{formatTime(lastUpdated)}</span>
          <Button
            size="small"
            icon={<ReloadOutlined spin={isFetching} />}
            onClick={handleRefresh}
            style={{ background: 'var(--dam-shell-surface)', borderColor: 'var(--dam-shell-border)', color: 'var(--dam-shell-text)' }}
          >
            刷新
          </Button>
        </div>
      </div>

      {/* KPI Row */}
      <div className={styles.kpiRow}>
        {isLoading
          ? KPI_CONFIG.map(cfg => (
              <div key={cfg.key} className={styles.skeletonCard}>
                <Skeleton active paragraph={{ rows: 1 }} title={{ width: '60%' }} />
              </div>
            ))
          : KPI_CONFIG.map(cfg => (
              <KpiCard
                key={cfg.key}
                title={cfg.title}
                value={data?.[cfg.key] ?? 0}
                icon={cfg.icon}
                accentColor={cfg.color}
                suffix={'suffix' in cfg ? cfg.suffix : undefined}
              />
            ))
        }
      </div>

      {/* Charts Row */}
      <div className={styles.chartsRow}>
        {isLoading ? (
          <>
            {[0,1,2].map(i => (
              <div key={i} style={{ background: 'var(--dam-shell-surface)', border: '1px solid var(--dam-shell-border)', borderRadius: 'var(--dam-radius-lg)', padding: 20, height: 280 }}>
                <Skeleton active paragraph={{ rows: 4 }} />
              </div>
            ))}
          </>
        ) : (
          <>
            <EntityDistributionChart data={data?.entityDistribution ?? []} />
            <RelationDistributionChart data={data?.relationDistribution ?? []} />
            <GrowthTrendChart data={data?.dailyGrowth ?? []} />
          </>
        )}
      </div>

      {/* Hot Graph */}
      <div className={styles.hotGraphSection}>
        <div className={styles.sectionTitle}>热点关系图 <span style={{ color: 'var(--dam-shell-text-muted)', fontWeight: 400, fontSize: 'var(--dam-font-sm)' }}>（连接最多的 Top 20 节点）</span></div>
        <div className={styles.hotGraphContainer}>
          {isLoading ? (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', gap: 12 }}>
              <Spin /><span style={{ color: 'var(--dam-shell-text-muted)' }}>图谱加载中...</span>
            </div>
          ) : (
            <HotGraphMini
              nodes={data?.hotNodes ?? []}
              edges={data?.hotEdges ?? []}
              loading={false}
            />
          )}
        </div>
      </div>
    </div>
  )
}
```

- [ ] **Step 3: TypeScript 检查**

```bash
cd C:/Users/EDY/digital-asset-manager/dam-web && npx tsc --noEmit
```
Expected: 无报错。

- [ ] **Step 4: 目视全量验证**

确保前后端均已启动（`docker-compose up -d`、后端 Spring Boot、前端 `npm run dev`）：

1. 访问 `http://localhost:5173/dashboard`
2. 验证 KPI 卡片显示并有计数动画
3. 验证 3 张图表渲染（Donut / Bar / Area）
4. 验证热点图谱显示节点（如数据不足，显示空态）
5. 点击热点图谱节点，应跳转到资产详情
6. 点击"刷新"按钮，时间戳更新

- [ ] **Step 5: Commit**

```bash
git add dam-web/src/pages/Dashboard/
git commit -m "feat: complete Dashboard page with KPI, charts, and hot graph"
```

---

## Task 14: 回归验证

- [ ] **Step 1: 验证 Shell**

访问任意内容页（产品视角），确认：
- TopBar 深色，显示页面名称，有搜索/铃铛/头像
- Sidebar 深色，激活项有蓝色竖线
- 内容区浅色（白色背景）

- [ ] **Step 2: 验证现有功能无回归**

| 功能 | 操作 | 预期 |
|------|------|------|
| 树形结构 | 展开产品视角树节点 | 正常展开，可创建子节点 |
| 资产详情 | 点击资产，查看详情 Tab | 正常显示字段和关联 |
| 全局图谱 | 访问 `/graph`，确认加载 | 深色背景，节点可见 |
| Skill 中心 | 访问 `/skill`，输入文字匹配 | 左侧深色 Sider 正常 |
| 登录页 | 退出后访问 `/login` | 深色背景毛玻璃卡片 |
| 大屏 | 访问 `/dashboard` | 6 KPI + 3 图 + 热点图谱 |

- [ ] **Step 3: 最终 Commit**

```bash
git add -A
git commit -m "feat: complete DAM UI redesign (dark shell) and asset dashboard"
```
