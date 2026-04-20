# DAM UX 重设计 Plan B — 数据增强

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 增强 Requirement 为卡片式管理（状态/优先级/content/sourceUrl），并为资产树和详情页列表新增批量删除能力。

**Architecture:** 后端 Flyway v8 迁移加两列；前端 ProductZone 重构为卡片网格；AssetTree 新增 checkable 多选模式；列表组件统一加 Checkbox 批量删除。

**Tech Stack:** React 18, TypeScript, Ant Design 5, React Query v5, Spring Boot, Flyway

**Spec:** `docs/superpowers/specs/2026-04-20-dam-ux-redesign.md`

**前置条件:** Plan A 已完成

---

### Task 1：后端 — Requirement 新增 status/priority 字段

**Files:**
- Create: `src/main/resources/db/migration/V8__add_requirement_status_priority.sql`
- Modify: `src/main/java/com/dam/entity/Requirement.java`
- Modify: 对应 DTO 文件（RequirementCreateDto 或 RequirementDto）
- Modify: `src/main/java/com/dam/service/RequirementService.java`

- [ ] **Step 1: 检查当前 Flyway 版本**

  ```powershell
  Get-ChildItem "src/main/resources/db/migration" | Sort-Object Name | Select-Object -Last 3
  ```
  确认下一个版本号（应为 V8，若已有 V8 则用 V9）。

- [ ] **Step 2: 新建迁移文件**

  新建 `src/main/resources/db/migration/V8__add_requirement_status_priority.sql`：
  ```sql
  ALTER TABLE requirements ADD COLUMN status VARCHAR(20) NOT NULL DEFAULT 'TODO';
  ALTER TABLE requirements ADD COLUMN priority VARCHAR(4) NOT NULL DEFAULT 'P1';
  ```

- [ ] **Step 3: 修改 Requirement.java**

  在现有字段后新增：
  ```java
  @Column(name = "status", length = 20, nullable = false)
  private String status = "TODO";

  @Column(name = "priority", length = 4, nullable = false)
  private String priority = "P1";
  ```
  同时在 getter/setter 或 Lombok 注解覆盖范围内确认两字段被包含。

- [ ] **Step 4: 修改 DTO 和 Service**

  在 RequirementCreateDto（或对应 DTO）中新增：
  ```java
  private String status = "TODO";
  private String priority = "P1";
  ```
  在 RequirementService 的 create/update 方法中赋值：
  ```java
  requirement.setStatus(dto.getStatus() != null ? dto.getStatus() : "TODO");
  requirement.setPriority(dto.getPriority() != null ? dto.getPriority() : "P1");
  ```

- [ ] **Step 5: 确认 PATCH 端点存在**

  搜索 RequirementController 是否有 PATCH 或 PUT 单条更新端点：
  ```powershell
  Select-String -Path "src/main/java/com/dam/controller/RequirementController.java" -Pattern "PatchMapping|PutMapping"
  ```
  若无 PATCH 端点，新增：
  ```java
  @PatchMapping("/{id}")
  public ResponseEntity<RequirementDto> patch(@PathVariable Long id, @RequestBody RequirementUpdateDto dto) {
      return ResponseEntity.ok(requirementService.update(id, dto));
  }
  ```

- [ ] **Step 6: 启动后端验证迁移**

  ```powershell
  $env:JAVA_HOME = "C:\Program Files\Eclipse Adoptium\jdk-17.0.18.8-hotspot"
  mvn -f "C:\Users\EDY\digital-asset-manager\pom.xml" spring-boot:run "-Dspring-boot.run.profiles=dev"
  ```
  验证：`curl -X POST http://localhost:8082/api/v1/requirements -H "Content-Type: application/json" -d "{\"featureId\":1,\"title\":\"测试\",\"priority\":\"P0\",\"status\":\"IN_PROGRESS\"}"` 返回含 priority/status 字段。

- [ ] **Step 7: Commit**

  ```powershell
  cd C:\Users\EDY\digital-asset-manager
  git add src/
  git commit -m "feat: add status and priority fields to Requirement (V8 migration)"
  ```

---

### Task 2：前端类型和 API 同步

**Files:**
- Modify: `dam-web/src/types/index.ts`
- Modify: `dam-web/src/api/requirements.ts`

- [ ] **Step 1: 更新 Requirement 类型**

  在 `types/index.ts` 的 `Requirement` 接口中新增：
  ```ts
  status: 'TODO' | 'IN_PROGRESS' | 'DONE';
  priority: 'P0' | 'P1' | 'P2';
  ```

- [ ] **Step 2: 更新 requirements API**

  在 `api/requirements.ts` 中：
  - create 方法入参加 `status?: string; priority?: string`
  - 新增 patch 方法：
    ```ts
    export const patchRequirement = (id: number, data: Partial<Pick<Requirement, 'status' | 'priority' | 'content' | 'sourceUrl'>>) =>
      apiClient.patch<Requirement>(`/requirements/${id}`, data).then(r => r.data);
    ```

- [ ] **Step 3: 确认无 TypeScript 编译错误**

  ```powershell
  cd C:\Users\EDY\digital-asset-manager\dam-web
  npx tsc --noEmit
  ```

- [ ] **Step 4: Commit**

  ```powershell
  git add dam-web/src/types/index.ts dam-web/src/api/requirements.ts
  git commit -m "feat: sync Requirement type with status and priority fields"
  ```

---

### Task 3：ProductZone 重构为卡片网格

**Files:**
- Modify: `dam-web/src/pages/FeatureDetail/ProductZone.tsx`
- Test: `dam-web/src/pages/FeatureDetail/__tests__/ProductZone.test.tsx`

- [ ] **Step 1: 写失败测试**

  在 `dam-web/src/pages/FeatureDetail/__tests__/ProductZone.test.tsx` 中新增/修改：
  ```tsx
  import { render, screen, fireEvent } from '@testing-library/react';
  import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
  import ProductZone from '../ProductZone';

  jest.mock('../../../api/requirements', () => ({
    listRequirements: jest.fn(() => Promise.resolve([
      { id: 1, title: '需求A', status: 'TODO', priority: 'P0', content: '', sourceUrl: '' },
      { id: 2, title: '需求B', status: 'DONE', priority: 'P1', content: '详细内容', sourceUrl: 'http://jira.example.com' },
    ])),
    patchRequirement: jest.fn(() => Promise.resolve({})),
    deleteRequirement: jest.fn(() => Promise.resolve()),
  }));

  it('renders requirement cards with priority badge and status select', async () => {
    const qc = new QueryClient();
    render(<QueryClientProvider client={qc}><ProductZone featureId={1} /></QueryClientProvider>);
    expect(await screen.findByText('需求A')).toBeInTheDocument();
    expect(screen.getByText('P0')).toBeInTheDocument();
    expect(screen.getByText('需求B')).toBeInTheDocument();
  });

  it('shows external link icon when sourceUrl present', async () => {
    const qc = new QueryClient();
    render(<QueryClientProvider client={qc}><ProductZone featureId={1} /></QueryClientProvider>);
    await screen.findByText('需求B');
    expect(screen.getByTitle('来源链接')).toBeInTheDocument();
  });
  ```

- [ ] **Step 2: 运行测试确认失败**

  ```powershell
  npx vitest run src/pages/FeatureDetail/__tests__/ProductZone.test.tsx
  ```

- [ ] **Step 3: 重构 ProductZone.tsx 需求列表区域**

  在 ProductZone.tsx 中，找到需求列表部分，替换为以下结构：
  ```tsx
  // 在文件顶部引入新增 hooks 和 components
  import { Checkbox, Select, Tag } from 'antd';
  import { LinkOutlined } from '@ant-design/icons';
  import { patchRequirement } from '../../api/requirements';

  // 优先级颜色映射
  const PRIORITY_COLOR: Record<string, string> = {
    P0: '#ef4444', P1: '#f97316', P2: '#9ca3af',
  };

  // RequirementCard 内部组件（同文件内）
  function RequirementCard({ req, selectedIds, setSelectedIds, onDelete }: {
    req: Requirement;
    selectedIds: number[];
    setSelectedIds: (ids: number[]) => void;
    onDelete: (id: number) => void;
  }) {
    const [expanded, setExpanded] = useState(false);
    const [content, setContent] = useState(req.content || '');
    const qc = useQueryClient();

    const patch = (data: object) => patchRequirement(req.id, data)
      .then(() => qc.invalidateQueries({ queryKey: ['requirements', req.featureId] }));

    return (
      <div style={{ position: 'relative', padding: '10px 12px', background: '#fff',
        border: '1px solid #e5e7eb', borderRadius: 8 }}>
        {/* Checkbox */}
        <Checkbox
          style={{ position: 'absolute', top: 8, left: 8 }}
          checked={selectedIds.includes(req.id)}
          onChange={e => setSelectedIds(
            e.target.checked ? [...selectedIds, req.id] : selectedIds.filter(i => i !== req.id)
          )}
        />
        {/* 顶部行 */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginLeft: 24, marginBottom: 6 }}>
          <span style={{ background: PRIORITY_COLOR[req.priority], color: '#fff',
            borderRadius: 4, padding: '0 5px', fontSize: 11, fontWeight: 700 }}>
            {req.priority}
          </span>
          <Select
            size="small" value={req.status} style={{ width: 90 }}
            onChange={val => patch({ status: val })}
            options={[
              { value: 'TODO', label: '待办' },
              { value: 'IN_PROGRESS', label: '进行中' },
              { value: 'DONE', label: '已完成' },
            ]}
          />
          <Button type="text" size="small" danger icon={<DeleteOutlined />}
            style={{ marginLeft: 'auto' }}
            onClick={() => Modal.confirm({ title: '确认删除此需求？', onOk: () => onDelete(req.id) })} />
        </div>
        {/* 标题 */}
        <div style={{ fontWeight: 600, fontSize: 13, marginLeft: 24, marginBottom: 4 }}>{req.title}</div>
        {/* 底部行 */}
        <div style={{ display: 'flex', gap: 12, marginLeft: 24 }}>
          {req.sourceUrl && (
            <a href={req.sourceUrl} target="_blank" rel="noreferrer" title="来源链接"
              style={{ fontSize: 12, color: '#6b7280' }}>
              <LinkOutlined /> 来源
            </a>
          )}
          {req.content && (
            <span style={{ fontSize: 12, color: '#6b7280', cursor: 'pointer' }}
              onClick={() => setExpanded(!expanded)}>
              {expanded ? '收起 ▲' : '展开详情 ▼'}
            </span>
          )}
        </div>
        {/* 展开内容 */}
        {expanded && (
          <Input.TextArea
            value={content}
            onChange={e => setContent(e.target.value)}
            onBlur={() => patch({ content })}
            autoSize={{ minRows: 2 }}
            style={{ marginTop: 8, marginLeft: 24 }}
          />
        )}
      </div>
    );
  }
  ```

  需求列表区域标题行和网格：
  ```tsx
  // 标题行（含全选和批量删除）
  const [selectedReqIds, setSelectedReqIds] = useState<number[]>([]);

  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <Checkbox
        checked={selectedReqIds.length === requirements.length && requirements.length > 0}
        indeterminate={selectedReqIds.length > 0 && selectedReqIds.length < requirements.length}
        onChange={e => setSelectedReqIds(e.target.checked ? requirements.map(r => r.id) : [])}
      />
      <span style={{ fontWeight: 600 }}>需求（{requirements.length}）</span>
      {selectedReqIds.length > 0 && (
        <Button danger size="small" onClick={() => Modal.confirm({
          title: `确认删除选中的 ${selectedReqIds.length} 条需求？`,
          onOk: async () => {
            await Promise.all(selectedReqIds.map(id => deleteRequirement(id)));
            setSelectedReqIds([]);
            queryClient.invalidateQueries({ queryKey: ['requirements', featureId] });
          }
        })}>删除选中({selectedReqIds.length})</Button>
      )}
    </div>
    <Button size="small" icon={<PlusOutlined />} onClick={() => setAdding(true)}>新建</Button>
  </div>

  {/* 卡片网格 */}
  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
    {requirements.map(req => (
      <RequirementCard key={req.id} req={req}
        selectedIds={selectedReqIds} setSelectedIds={setSelectedReqIds}
        onDelete={id => delReqMutation.mutate(id)} />
    ))}
  </div>
  ```

  新建表单新增优先级选择：
  ```tsx
  // 在现有新建表单中加入
  <Select placeholder="优先级" defaultValue="P1" style={{ width: 80 }}
    options={[{ value: 'P0', label: 'P0' }, { value: 'P1', label: 'P1' }, { value: 'P2', label: 'P2' }]}
    onChange={val => setNewPriority(val)} />
  ```

- [ ] **Step 4: 运行测试确认通过**

  ```powershell
  npx vitest run src/pages/FeatureDetail/__tests__/ProductZone.test.tsx
  ```

- [ ] **Step 5: Commit**

  ```powershell
  git add dam-web/src/pages/FeatureDetail/ProductZone.tsx
  git commit -m "feat: refactor ProductZone requirements into card grid with status/priority"
  ```

---

### Task 4：AssetTree 批量删除

**Files:**
- Modify: `dam-web/src/components/tree/AssetTree.tsx`
- Test: `dam-web/src/components/tree/__tests__/AssetTree.test.tsx`

- [ ] **Step 1: 写失败测试**

  在 `dam-web/src/components/tree/__tests__/AssetTree.test.tsx` 中新增：
  ```tsx
  it('shows batch operation toolbar button', () => {
    render(<AssetTree treeType="product" />);
    expect(screen.getByTitle('批量操作')).toBeInTheDocument();
  });

  it('shows bottom float bar when batch mode active', async () => {
    render(<AssetTree treeType="product" />);
    await userEvent.click(screen.getByTitle('批量操作'));
    expect(screen.getByText(/已选/)).toBeInTheDocument();
    expect(screen.getByText('删除选中')).toBeInTheDocument();
    expect(screen.getByText('取消')).toBeInTheDocument();
  });
  ```

- [ ] **Step 2: 运行测试确认失败**

  ```powershell
  npx vitest run src/components/tree/__tests__/AssetTree.test.tsx
  ```

- [ ] **Step 3: 在 AssetTree.tsx 中新增 batch state**

  在现有 state 区域新增：
  ```tsx
  const [batchMode, setBatchMode] = useState(false);
  const [checkedKeys, setCheckedKeys] = useState<string[]>([]);
  ```

- [ ] **Step 4: 顶部工具栏新增批量操作按钮**

  找到工具栏区域（通常有"产品线"标题和"+"按钮的行），在该行右侧新增：
  ```tsx
  <Button
    type="text" size="small" title="批量操作"
    icon={<CheckSquareOutlined />}
    onClick={() => { setBatchMode(true); setCheckedKeys([]); }}
  />
  ```

- [ ] **Step 5: Tree 组件加 checkable 支持**

  在 `<Tree>` 组件的 props 中新增：
  ```tsx
  checkable={batchMode}
  checkedKeys={checkedKeys}
  onCheck={(keys) => setCheckedKeys(keys as string[])}
  // 批量模式下禁用右键菜单
  onRightClick={batchMode ? undefined : handleRightClick}
  ```

- [ ] **Step 6: 新增 handleBatchDelete 函数**

  ```tsx
  const handleBatchDelete = () => {
    Modal.confirm({
      title: `确认删除选中的 ${checkedKeys.length} 项资产？`,
      content: '此操作不可撤销，父节点被选中时不会自动删除子节点。',
      okText: '确认删除',
      okButtonProps: { danger: true },
      cancelText: '取消',
      onOk: async () => {
        // 找到选中节点对应的实体信息
        const selectedNodes = checkedKeys.map(key => findNodeByKey(treeData, key)).filter(Boolean);
        // 按 entityType 分组
        const grouped: Record<string, number[]> = {};
        for (const node of selectedNodes) {
          if (!node) continue;
          if (!grouped[node.entityType]) grouped[node.entityType] = [];
          grouped[node.entityType].push(node.id);
        }
        // 并行删除
        const deleteByType = (type: string, id: number) => {
          switch (type) {
            case 'FEATURE': return deleteFeature(id);
            case 'FEATURE_GROUP': return deleteFeatureGroup(id);
            case 'SERVICE': return deleteService(id);
            case 'API': return deleteApiAsset(id);
            case 'DB_TABLE': return deleteDbTable(id);
            default: return deleteAsset(id);
          }
        };
        await Promise.all(
          Object.entries(grouped).flatMap(([type, ids]) => ids.map(id => deleteByType(type, id)))
        );
        setBatchMode(false);
        setCheckedKeys([]);
        queryClient.invalidateQueries({ queryKey: ['tree'] });
      },
    });
  };
  ```

- [ ] **Step 7: 底部浮层**

  在组件 return 语句的根 div 末尾新增：
  ```tsx
  {batchMode && (
    <div style={{
      position: 'fixed', bottom: 16,
      left: '50%', transform: 'translateX(-50%)',
      background: '#fff', border: '1px solid #e5e7eb',
      borderRadius: 8, padding: '8px 16px',
      boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
      display: 'flex', gap: 8, alignItems: 'center', zIndex: 1000,
    }}>
      <span style={{ fontSize: 13 }}>已选 {checkedKeys.length} 项</span>
      <Button danger size="small" disabled={checkedKeys.length === 0} onClick={handleBatchDelete}>
        删除选中
      </Button>
      <Button size="small" onClick={() => { setBatchMode(false); setCheckedKeys([]); }}>
        取消
      </Button>
    </div>
  )}
  ```

- [ ] **Step 8: 运行测试确认通过**

  ```powershell
  npx vitest run src/components/tree/__tests__/AssetTree.test.tsx
  ```

- [ ] **Step 9: Commit**

  ```powershell
  git add dam-web/src/components/tree/AssetTree.tsx
  git commit -m "feat: add batch delete mode to AssetTree"
  ```

---

### Task 5：Service ApiTab 批量删除

**Files:**
- Modify: `dam-web/src/pages/ServiceDetail/ApiTab.tsx`
- Modify: `dam-web/src/pages/ServiceDetail/DbTableTab.tsx`

- [ ] **Step 1: ApiTab.tsx 加 rowSelection**

  在 ApiTab.tsx 中新增：
  ```tsx
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);

  const rowSelection = {
    selectedRowKeys,
    onChange: (keys: React.Key[]) => setSelectedRowKeys(keys),
  };

  const handleBatchDeleteApis = () => {
    Modal.confirm({
      title: `确认删除选中的 ${selectedRowKeys.length} 个接口？`,
      okText: '确认删除', okButtonProps: { danger: true }, cancelText: '取消',
      onOk: async () => {
        await Promise.all(selectedRowKeys.map(id => deleteApi(Number(id))));
        setSelectedRowKeys([]);
        qc.invalidateQueries({ queryKey: ['apis', serviceId] });
      },
    });
  };
  ```

  在表头操作区新增批量删除按钮（selectedRowKeys.length > 0 时显示）：
  ```tsx
  {selectedRowKeys.length > 0 && (
    <Button danger size="small" onClick={handleBatchDeleteApis}>
      删除选中({selectedRowKeys.length})
    </Button>
  )}
  ```

  Table 加 `rowSelection={rowSelection}` prop。

- [ ] **Step 2: DbTableTab.tsx 同上模式**

  复用 ApiTab 的 rowSelection + handleBatchDelete 模式，调用 `deleteDbTable(id)`。

- [ ] **Step 3: Commit**

  ```powershell
  git add dam-web/src/pages/ServiceDetail/ApiTab.tsx dam-web/src/pages/ServiceDetail/DbTableTab.tsx
  git commit -m "feat: batch delete for API and DbTable tabs in ServiceDetail"
  ```

---

### Task 6：手动验收

- [ ] 启动前后端
- [ ] Feature 详情页：需求列表显示卡片网格，P0 显示红色标签，可切换状态下拉
- [ ] 需求卡片：有 sourceUrl 的卡片显示外链图标，有 content 的卡片可展开编辑，失焦自动保存
- [ ] 需求列表：勾选多个卡片 → 出现「删除选中(N)」→ 确认后批量删除
- [ ] 资产树：点击批量操作图标 → 节点出现 checkbox → 勾选 3 个 → 底部浮层出现 → 确认删除
- [ ] Service 接口 Tab：勾选多行 → 出现「删除选中」按钮
- [ ] `git commit -m "chore: Plan B complete — data enhancement and batch delete"`
