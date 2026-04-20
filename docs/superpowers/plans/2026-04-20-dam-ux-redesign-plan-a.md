# DAM UX 重设计 Plan A — 导航修复

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 修复研发视角和产品视角的导航断链问题，重构 Service 详情页为 Tab 布局，简化 API 详情页，新增父级实体子资产列表。

**Architecture:** 新建 `ApiDetailPage`、`ChildAssetList` 组件；重构 `ServiceDetail` 为 4 Tab 结构；`AssetDetailPage` 按实体类型分发到专属页面；DOMAIN/APPLICATION 页新增子资产列表。

**Tech Stack:** React 18, TypeScript, Ant Design 5, React Query v5, React Router v6

**Spec:** `docs/superpowers/specs/2026-04-20-dam-ux-redesign.md`

---

### Task 1：新建 `ChildAssetList.tsx` 通用子资产列表组件

**Files:**
- Create: `dam-web/src/components/ChildAssetList.tsx`
- Test: `dam-web/src/components/__tests__/ChildAssetList.test.tsx`

- [ ] **Step 1: 确认现有 Asset 类型定义**

  检查 `dam-web/src/types/index.ts`，找到 Asset / EntityType 的定义，确认可用字段（id, name, description, entityType 等）。

- [ ] **Step 2: 写失败测试**

  新建 `dam-web/src/components/__tests__/ChildAssetList.test.tsx`：
  ```tsx
  import { render, screen } from '@testing-library/react';
  import ChildAssetList from '../ChildAssetList';

  const makeItems = (n: number) =>
    Array.from({ length: n }, (_, i) => ({
      id: i + 1, name: `Item ${i + 1}`, description: 'desc', entityType: 'SERVICE',
    }));

  it('renders card grid when items <= 6', () => {
    render(<ChildAssetList title="服务列表" items={makeItems(6)} onNavigate={jest.fn()} onCreateSuccess={jest.fn()} createType="SERVICE" parentId={1} />);
    expect(screen.getByText('服务列表（6）')).toBeInTheDocument();
    expect(screen.getByTestId('child-asset-grid')).toBeInTheDocument();
  });

  it('renders table when items > 6', () => {
    render(<ChildAssetList title="服务列表" items={makeItems(7)} onNavigate={jest.fn()} onCreateSuccess={jest.fn()} createType="SERVICE" parentId={1} />);
    expect(screen.getByRole('table')).toBeInTheDocument();
  });
  ```

- [ ] **Step 3: 运行测试确认失败**

  ```powershell
  cd C:\Users\EDY\digital-asset-manager\dam-web
  npx vitest run src/components/__tests__/ChildAssetList.test.tsx
  ```
  Expected: FAIL — ChildAssetList not found

- [ ] **Step 4: 实现组件**

  新建 `dam-web/src/components/ChildAssetList.tsx`：
  ```tsx
  import { Button, Table, Tag } from 'antd';
  import { PlusOutlined } from '@ant-design/icons';
  import { useNavigate } from 'react-router-dom';

  interface Asset {
    id: number;
    name: string;
    description?: string;
    entityType: string;
  }

  interface Props {
    title: string;
    items: Asset[];
    onNavigate: (id: number, type: string) => void;
    onCreateSuccess: () => void;
    createType: string;
    parentId: number;
  }

  const CARD_THRESHOLD = 6;

  export default function ChildAssetList({ title, items, onNavigate, onCreateSuccess, createType, parentId }: Props) {
    const isGrid = items.length <= CARD_THRESHOLD;

    return (
      <div style={{ marginTop: 24 }}>
        {/* 标题行 */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <span style={{ fontWeight: 600, fontSize: 14 }}>{title}（{items.length}）</span>
          <Button size="small" icon={<PlusOutlined />} onClick={onCreateSuccess}>新建</Button>
        </div>

        {/* 卡片网格 */}
        {isGrid ? (
          <div data-testid="child-asset-grid"
            style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            {items.map(item => (
              <div key={item.id}
                onClick={() => onNavigate(item.id, item.entityType)}
                style={{
                  padding: '12px 16px', background: '#fff', border: '1px solid #e5e7eb',
                  borderRadius: 8, cursor: 'pointer', transition: 'box-shadow 0.2s',
                }}
                onMouseEnter={e => (e.currentTarget.style.boxShadow = '0 2px 8px rgba(0,0,0,0.1)')}
                onMouseLeave={e => (e.currentTarget.style.boxShadow = 'none')}
              >
                <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 4 }}>{item.name}</div>
                {item.description && (
                  <div style={{ fontSize: 12, color: '#6b7280', overflow: 'hidden',
                    textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {item.description}
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          /* 紧凑表格 */
          <Table
            size="small"
            dataSource={items}
            rowKey="id"
            pagination={false}
            onRow={record => ({ onClick: () => onNavigate(record.id, record.entityType), style: { cursor: 'pointer' } })}
            columns={[
              { title: '名称', dataIndex: 'name', key: 'name', render: (v) => <span style={{ fontWeight: 500 }}>{v}</span> },
              { title: '描述', dataIndex: 'description', key: 'description', ellipsis: true,
                render: (v) => <span style={{ color: '#6b7280' }}>{v || '—'}</span> },
            ]}
          />
        )}
      </div>
    );
  }
  ```

- [ ] **Step 5: 运行测试确认通过**

  ```powershell
  npx vitest run src/components/__tests__/ChildAssetList.test.tsx
  ```
  Expected: PASS

- [ ] **Step 6: Commit**

  ```powershell
  cd C:\Users\EDY\digital-asset-manager
  git add dam-web/src/components/ChildAssetList.tsx dam-web/src/components/__tests__/ChildAssetList.test.tsx
  git commit -m "feat: add ChildAssetList component (card grid + compact table)"
  ```

---

### Task 2：后端 — 子资产查询端点确认/新增

**Files:**
- Check/Modify: `src/main/java/com/dam/controller/ApplicationController.java`
- Check/Modify: `src/main/java/com/dam/controller/DomainController.java`
- Check/Modify: `src/main/java/com/dam/service/ApplicationService.java`
- Check/Modify: `src/main/java/com/dam/service/DomainService.java`

- [ ] **Step 1: 检查现有端点**

  搜索 ApplicationController 中是否有按 applicationId 查询子 FeatureGroup 的接口：
  ```powershell
  Select-String -Path "src/main/java/com/dam/controller/ApplicationController.java" -Pattern "children|featureGroup|getBy"
  ```

- [ ] **Step 2: 若 ApplicationController 无子列表端点，新增**

  在 `ApplicationController.java` 中添加：
  ```java
  @GetMapping("/{id}/feature-groups")
  public ResponseEntity<List<FeatureGroupDto>> getFeatureGroups(@PathVariable Long id) {
      return ResponseEntity.ok(applicationService.getFeatureGroups(id));
  }
  ```
  在 `ApplicationService.java` 中添加：
  ```java
  public List<FeatureGroupDto> getFeatureGroups(Long applicationId) {
      return featureGroupRepository.findByApplicationIdAndIsDeletedFalse(applicationId)
          .stream().map(featureGroupMapper::toDto).collect(Collectors.toList());
  }
  ```

- [ ] **Step 3: 若 DomainController 无子列表端点，新增**

  在 `DomainController.java` 中添加：
  ```java
  @GetMapping("/{id}/services")
  public ResponseEntity<List<ServiceDto>> getServices(@PathVariable Long id) {
      return ResponseEntity.ok(domainService.getServices(id));
  }
  ```
  在 `DomainService.java` 中添加：
  ```java
  public List<ServiceDto> getServices(Long domainId) {
      return serviceRepository.findByDomainIdAndIsDeletedFalse(domainId)
          .stream().map(serviceMapper::toDto).collect(Collectors.toList());
  }
  ```

- [ ] **Step 4: 前端 api 层新增调用**

  在 `dam-web/src/api/assets.ts` 中新增：
  ```ts
  export const listFeatureGroupsByApplication = (applicationId: number) =>
    apiClient.get<FeatureGroup[]>(`/applications/${applicationId}/feature-groups`).then(r => r.data);

  export const listServicesByDomain = (domainId: number) =>
    apiClient.get<Service[]>(`/domains/${domainId}/services`).then(r => r.data);
  ```

- [ ] **Step 5: 启动后端验证**

  ```powershell
  $env:JAVA_HOME = "C:\Program Files\Eclipse Adoptium\jdk-17.0.18.8-hotspot"
  mvn -f "C:\Users\EDY\digital-asset-manager\pom.xml" spring-boot:run "-Dspring-boot.run.profiles=dev"
  ```
  验证：`curl http://localhost:8082/api/v1/applications/1/feature-groups`，返回 JSON 数组

- [ ] **Step 6: Commit**

  ```powershell
  git add src/
  git commit -m "feat: add children endpoints for Application and Domain"
  ```

---

### Task 3：DOMAIN 详情页新增服务列表

**Files:**
- Create: `dam-web/src/pages/DomainDetail/index.tsx`
- Modify: `dam-web/src/pages/AssetDetailPage.tsx`

- [ ] **Step 1: 写失败测试**

  新建 `dam-web/src/pages/DomainDetail/__tests__/DomainDetail.test.tsx`：
  ```tsx
  import { render, screen } from '@testing-library/react';
  import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
  import { MemoryRouter } from 'react-router-dom';
  import DomainDetail from '../index';

  // mock api
  jest.mock('../../../api/assets', () => ({
    listServicesByDomain: jest.fn(() => Promise.resolve([
      { id: 1, name: 'order-facade', description: '订单外观服务', entityType: 'SERVICE' },
    ])),
  }));

  it('renders domain name and service list', async () => {
    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <DomainDetail domainId={1} domain={{ id: 1, name: '订单域', description: '订单相关业务' }} />
        </MemoryRouter>
      </QueryClientProvider>
    );
    expect(screen.getByText('订单域')).toBeInTheDocument();
    expect(await screen.findByText('服务列表（1）')).toBeInTheDocument();
    expect(screen.getByText('order-facade')).toBeInTheDocument();
  });
  ```

- [ ] **Step 2: 运行测试确认失败**

  ```powershell
  npx vitest run src/pages/DomainDetail/__tests__/DomainDetail.test.tsx
  ```

- [ ] **Step 3: 实现 DomainDetail**

  新建 `dam-web/src/pages/DomainDetail/index.tsx`：
  ```tsx
  import { useQuery, useQueryClient } from '@tanstack/react-query';
  import { useNavigate } from 'react-router-dom';
  import ChildAssetList from '../../components/ChildAssetList';
  import { listServicesByDomain } from '../../api/assets';

  interface Props {
    domainId: number;
    domain: { id: number; name: string; description?: string };
  }

  export default function DomainDetail({ domainId, domain }: Props) {
    const navigate = useNavigate();
    const queryClient = useQueryClient();

    const { data: services = [] } = useQuery({
      queryKey: ['domain-services', domainId],
      queryFn: () => listServicesByDomain(domainId),
    });

    return (
      <div style={{ padding: '24px' }}>
        {/* 基本信息 */}
        <div style={{ marginBottom: 24 }}>
          <h2 style={{ margin: 0 }}>{domain.name}</h2>
          {domain.description && (
            <p style={{ color: '#6b7280', marginTop: 4 }}>{domain.description}</p>
          )}
        </div>

        {/* 子资产列表 */}
        <ChildAssetList
          title="服务列表"
          items={services.map(s => ({ id: s.id, name: s.name, description: s.description, entityType: 'SERVICE' }))}
          onNavigate={(id, type) => navigate(`/assets/${type.toLowerCase()}/${id}`)}
          onCreateSuccess={() => queryClient.invalidateQueries({ queryKey: ['domain-services', domainId] })}
          createType="SERVICE"
          parentId={domainId}
        />
      </div>
    );
  }
  ```

- [ ] **Step 4: 在 AssetDetailPage.tsx 中接入**

  找到 DOMAIN 类型的处理分支，替换为 DomainDetail：
  ```tsx
  // 在 import 区添加
  import DomainDetail from './DomainDetail';

  // 在渲染逻辑中，DOMAIN 类型分支：
  if (entityType === 'DOMAIN') {
    return <DomainDetail domainId={Number(id)} domain={asset} />;
  }
  ```

- [ ] **Step 5: 运行测试确认通过**

  ```powershell
  npx vitest run src/pages/DomainDetail/__tests__/DomainDetail.test.tsx
  ```

- [ ] **Step 6: Commit**

  ```powershell
  git add dam-web/src/pages/DomainDetail/ dam-web/src/pages/AssetDetailPage.tsx
  git commit -m "feat: DomainDetail with child service list"
  ```

---

### Task 4：APPLICATION 详情页新增功能组列表

**Files:**
- Create: `dam-web/src/pages/ApplicationDetail/index.tsx`
- Modify: `dam-web/src/pages/AssetDetailPage.tsx`

- [ ] **Step 1: 写失败测试**

  新建 `dam-web/src/pages/ApplicationDetail/__tests__/ApplicationDetail.test.tsx`：
  ```tsx
  import { render, screen } from '@testing-library/react';
  import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
  import { MemoryRouter } from 'react-router-dom';
  import ApplicationDetail from '../index';

  jest.mock('../../../api/assets', () => ({
    listFeatureGroupsByApplication: jest.fn(() => Promise.resolve([
      { id: 1, name: '接单偏好功能组', description: '', entityType: 'FEATURE_GROUP' },
    ])),
  }));

  it('renders application name and feature group list', async () => {
    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <ApplicationDetail applicationId={1} application={{ id: 1, name: '灵工端', description: '' }} />
        </MemoryRouter>
      </QueryClientProvider>
    );
    expect(screen.getByText('灵工端')).toBeInTheDocument();
    expect(await screen.findByText('功能组列表（1）')).toBeInTheDocument();
  });
  ```

- [ ] **Step 2: 运行测试确认失败**

  ```powershell
  npx vitest run src/pages/ApplicationDetail/__tests__/ApplicationDetail.test.tsx
  ```

- [ ] **Step 3: 实现 ApplicationDetail**

  新建 `dam-web/src/pages/ApplicationDetail/index.tsx`：
  ```tsx
  import { useQuery, useQueryClient } from '@tanstack/react-query';
  import { useNavigate } from 'react-router-dom';
  import ChildAssetList from '../../components/ChildAssetList';
  import { listFeatureGroupsByApplication } from '../../api/assets';

  interface Props {
    applicationId: number;
    application: { id: number; name: string; description?: string };
  }

  export default function ApplicationDetail({ applicationId, application }: Props) {
    const navigate = useNavigate();
    const queryClient = useQueryClient();

    const { data: featureGroups = [] } = useQuery({
      queryKey: ['app-feature-groups', applicationId],
      queryFn: () => listFeatureGroupsByApplication(applicationId),
    });

    return (
      <div style={{ padding: '24px' }}>
        <div style={{ marginBottom: 24 }}>
          <h2 style={{ margin: 0 }}>{application.name}</h2>
          {application.description && (
            <p style={{ color: '#6b7280', marginTop: 4 }}>{application.description}</p>
          )}
        </div>
        <ChildAssetList
          title="功能组列表"
          items={featureGroups.map(fg => ({ id: fg.id, name: fg.name, description: fg.description, entityType: 'FEATURE_GROUP' }))}
          onNavigate={(id, type) => navigate(`/assets/${type.toLowerCase()}/${id}`)}
          onCreateSuccess={() => queryClient.invalidateQueries({ queryKey: ['app-feature-groups', applicationId] })}
          createType="FEATURE_GROUP"
          parentId={applicationId}
        />
      </div>
    );
  }
  ```

- [ ] **Step 4: 在 AssetDetailPage.tsx 中接入**

  ```tsx
  import ApplicationDetail from './ApplicationDetail';

  // APPLICATION 类型分支：
  if (entityType === 'APPLICATION') {
    return <ApplicationDetail applicationId={Number(id)} application={asset} />;
  }
  ```

- [ ] **Step 5: 运行测试确认通过**

  ```powershell
  npx vitest run src/pages/ApplicationDetail/__tests__/ApplicationDetail.test.tsx
  ```

- [ ] **Step 6: Commit**

  ```powershell
  git add dam-web/src/pages/ApplicationDetail/ dam-web/src/pages/AssetDetailPage.tsx
  git commit -m "feat: ApplicationDetail with child feature group list"
  ```

---

### Task 5：Service 详情页重构为 4 Tab 布局

**Files:**
- Modify: `dam-web/src/pages/ServiceDetail/index.tsx`
- Create: `dam-web/src/pages/ServiceDetail/ApiTab.tsx`
- Create: `dam-web/src/pages/ServiceDetail/DbTableTab.tsx`
- Create: `dam-web/src/pages/ServiceDetail/TechDocTab.tsx`（从 DevAssetsZone 拆出）
- Create: `dam-web/src/pages/ServiceDetail/RelatedFeaturesTab.tsx`（从 CrossFeaturesZone 重构）
- Test: `dam-web/src/pages/ServiceDetail/__tests__/ServiceDetail.test.tsx`

- [ ] **Step 1: 写失败测试**

  ```tsx
  import { render, screen } from '@testing-library/react';
  import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
  import { MemoryRouter } from 'react-router-dom';
  import ServiceDetailPage from '../index';

  jest.mock('../../../api/assets', () => ({
    getAsset: jest.fn(() => Promise.resolve({ id: 1, name: 'order-facade', entityType: 'SERVICE' })),
  }));
  jest.mock('../../../api/relations', () => ({ listRelations: jest.fn(() => Promise.resolve([])) }));

  it('renders 4 tabs', async () => {
    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <ServiceDetailPage serviceId={1} service={{ id: 1, name: 'order-facade' }} />
        </MemoryRouter>
      </QueryClientProvider>
    );
    expect(await screen.findByRole('tab', { name: /接口/ })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /数据表/ })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /技术实现/ })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /关联功能/ })).toBeInTheDocument();
  });
  ```

- [ ] **Step 2: 运行测试确认失败**

  ```powershell
  npx vitest run src/pages/ServiceDetail/__tests__/ServiceDetail.test.tsx
  ```

- [ ] **Step 3: 新建 ApiTab.tsx**

  ```tsx
  // dam-web/src/pages/ServiceDetail/ApiTab.tsx
  import { useState } from 'react';
  import { Table, Tag, Button, Select, Radio, Space, Modal } from 'antd';
  import { PlusOutlined } from '@ant-design/icons';
  import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
  import { listApis, createApi, deleteApi } from '../../api/apis';
  import { listDbTables } from '../../api/dbTables';
  import { createRelation, deleteRelation, listRelations } from '../../api/relations';
  import SwaggerImportModal from '../../components/import/SwaggerImportModal';

  const METHOD_COLORS: Record<string, string> = {
    GET: 'green', POST: 'blue', PUT: 'orange', DELETE: 'red', PATCH: 'purple',
  };

  export default function ApiTab({ serviceId }: { serviceId: number }) {
    const qc = useQueryClient();
    const [showSwagger, setShowSwagger] = useState(false);
    const [addingTableForApi, setAddingTableForApi] = useState<number | null>(null);
    const [tableSelectVal, setTableSelectVal] = useState<number | null>(null);
    const [rwType, setRwType] = useState<'READ' | 'WRITE'>('READ');

    const { data: apis = [] } = useQuery({ queryKey: ['apis', serviceId], queryFn: () => listApis(serviceId) });
    const { data: allTables = [] } = useQuery({ queryKey: ['tables', serviceId], queryFn: () => listDbTables(serviceId) });
    const { data: apiTableRelations = [] } = useQuery({
      queryKey: ['api-table-relations', serviceId],
      queryFn: () => listRelations({ sourceType: 'API', sourceId: undefined, targetType: 'DB_TABLE' }),
    });

    const deleteMut = useMutation({ mutationFn: deleteApi, onSuccess: () => qc.invalidateQueries({ queryKey: ['apis', serviceId] }) });
    const addTableMut = useMutation({
      mutationFn: ({ apiId, tableId, rw }: { apiId: number; tableId: number; rw: string }) =>
        createRelation({ sourceType: 'API', sourceId: apiId, relationType: rw === 'READ' ? 'READS' : 'WRITES', targetType: 'DB_TABLE', targetId: tableId }),
      onSuccess: () => { qc.invalidateQueries({ queryKey: ['api-table-relations', serviceId] }); setAddingTableForApi(null); setTableSelectVal(null); },
    });
    const removeTableMut = useMutation({ mutationFn: deleteRelation, onSuccess: () => qc.invalidateQueries({ queryKey: ['api-table-relations', serviceId] }) });

    const getApiTables = (apiId: number) => apiTableRelations.filter(r => r.sourceId === apiId);

    const expandedRowRender = (api: any) => {
      const linked = getApiTables(api.id);
      return (
        <div style={{ padding: '8px 16px' }}>
          <div style={{ marginBottom: 8, fontWeight: 500, fontSize: 12, color: '#6b7280' }}>关联数据表</div>
          <Space wrap style={{ marginBottom: 8 }}>
            {linked.map(r => (
              <Tag key={r.id} closable onClose={() => removeTableMut.mutate(r.id)}
                color={r.relationType === 'READS' ? 'blue' : 'orange'}>
                {r.targetName} [{r.relationType === 'READS' ? 'READ' : 'WRITE'}]
              </Tag>
            ))}
          </Space>
          {addingTableForApi === api.id ? (
            <Space>
              <Select style={{ width: 200 }} placeholder="选择数据表" value={tableSelectVal} onChange={setTableSelectVal}
                options={allTables.filter(t => !linked.find(r => r.targetId === t.id)).map(t => ({ value: t.id, label: t.name }))} />
              <Radio.Group value={rwType} onChange={e => setRwType(e.target.value)}>
                <Radio.Button value="READ">READ</Radio.Button>
                <Radio.Button value="WRITE">WRITE</Radio.Button>
              </Radio.Group>
              <Button size="small" type="primary" onClick={() => tableSelectVal && addTableMut.mutate({ apiId: api.id, tableId: tableSelectVal, rw: rwType })}>添加</Button>
              <Button size="small" onClick={() => setAddingTableForApi(null)}>取消</Button>
            </Space>
          ) : (
            <Button size="small" icon={<PlusOutlined />} onClick={() => setAddingTableForApi(api.id)}>添加数据表</Button>
          )}
        </div>
      );
    };

    const columns = [
      { title: 'Method', dataIndex: 'method', width: 80, render: (v: string) => <Tag color={METHOD_COLORS[v] || 'default'}>{v}</Tag> },
      { title: '路径', dataIndex: 'path', ellipsis: true },
      { title: '名称', dataIndex: 'name', ellipsis: true },
      { title: '关联表', key: 'tables', width: 80, render: (_: any, r: any) => <Tag>{getApiTables(r.id).length}</Tag> },
      { title: '', key: 'actions', width: 60, render: (_: any, r: any) => (
        <Button type="text" danger size="small" onClick={() => Modal.confirm({ title: '确认删除此接口？', onOk: () => deleteMut.mutate(r.id) })}>删除</Button>
      )},
    ];

    return (
      <div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginBottom: 12 }}>
          <Button onClick={() => setShowSwagger(true)}>导入接口</Button>
          <Button type="primary" icon={<PlusOutlined />}>新建</Button>
        </div>
        <Table dataSource={apis} columns={columns} rowKey="id" size="small" pagination={false}
          expandable={{ expandedRowRender }} />
        {showSwagger && <SwaggerImportModal serviceId={serviceId} onClose={() => setShowSwagger(false)} onSuccess={() => { qc.invalidateQueries({ queryKey: ['apis', serviceId] }); setShowSwagger(false); }} />}
      </div>
    );
  }
  ```

- [ ] **Step 4: 新建 RelatedFeaturesTab.tsx**

  ```tsx
  // dam-web/src/pages/ServiceDetail/RelatedFeaturesTab.tsx
  import { Table, Tag } from 'antd';
  import { useQuery } from '@tanstack/react-query';
  import { useNavigate } from 'react-router-dom';
  import { listRelations } from '../../api/relations';
  import { getAsset } from '../../api/assets';

  const RELATION_COLORS: Record<string, string> = {
    CALLS: 'blue', DEPENDS_ON: 'orange', DESCRIBES: 'green',
  };

  export default function RelatedFeaturesTab({ serviceId }: { serviceId: number }) {
    const navigate = useNavigate();
    const { data: relations = [] } = useQuery({
      queryKey: ['service-features', serviceId],
      queryFn: () => listRelations({ targetType: 'SERVICE', targetId: serviceId }),
    });

    const columns = [
      { title: '功能名称', dataIndex: 'sourceName', key: 'name',
        render: (v: string, r: any) => (
          <span style={{ cursor: 'pointer', color: '#3b82f6' }}
            onClick={() => navigate(`/assets/feature/${r.sourceId}`)}>
            {v || `Feature #${r.sourceId}`}
          </span>
        )
      },
      { title: '关系类型', dataIndex: 'relationType', key: 'type', width: 120,
        render: (v: string) => <Tag color={RELATION_COLORS[v] || 'default'}>{v}</Tag> },
    ];

    return <Table dataSource={relations} columns={columns} rowKey="id" size="small" pagination={false} />;
  }
  ```

- [ ] **Step 5: 重构 ServiceDetail/index.tsx**

  ```tsx
  // dam-web/src/pages/ServiceDetail/index.tsx
  import { Tabs } from 'antd';
  import { useQuery } from '@tanstack/react-query';
  import { listApis } from '../../api/apis';
  import { listDbTables } from '../../api/dbTables';
  import { listTechDocs } from '../../api/techDocs';
  import { listRelations } from '../../api/relations';
  import ApiTab from './ApiTab';
  import DbTableTab from './DbTableTab';
  import TechDocTab from './TechDocTab';
  import RelatedFeaturesTab from './RelatedFeaturesTab';

  interface Props {
    serviceId: number;
    service: { id: number; name: string; description?: string };
  }

  export default function ServiceDetailPage({ serviceId, service }: Props) {
    const { data: apis = [] } = useQuery({ queryKey: ['apis', serviceId], queryFn: () => listApis(serviceId) });
    const { data: tables = [] } = useQuery({ queryKey: ['tables', serviceId], queryFn: () => listDbTables(serviceId) });
    const { data: techDocs = [] } = useQuery({ queryKey: ['techDocs', serviceId], queryFn: () => listTechDocs(serviceId) });
    const { data: relations = [] } = useQuery({ queryKey: ['service-features', serviceId], queryFn: () => listRelations({ targetType: 'SERVICE', targetId: serviceId }) });

    const tabItems = [
      { key: 'apis', label: `接口(${apis.length})`, children: <ApiTab serviceId={serviceId} /> },
      { key: 'tables', label: `数据表(${tables.length})`, children: <DbTableTab serviceId={serviceId} /> },
      { key: 'techDocs', label: `技术实现(${techDocs.length})`, children: <TechDocTab serviceId={serviceId} /> },
      { key: 'features', label: `关联功能(${relations.length})`, children: <RelatedFeaturesTab serviceId={serviceId} /> },
    ];

    return (
      <div>
        {/* Header */}
        <div style={{ background: 'linear-gradient(135deg, #d1fae5, #1e293b)', padding: '20px 24px', marginBottom: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ background: '#22c55e', color: '#fff', padding: '2px 10px', borderRadius: 4, fontSize: 11, fontWeight: 700 }}>SERVICE</span>
            <h2 style={{ margin: 0, color: '#fff' }}>{service.name}</h2>
          </div>
        </div>
        {/* Tabs */}
        <div style={{ padding: '0 24px' }}>
          <Tabs items={tabItems} />
        </div>
      </div>
    );
  }
  ```

- [ ] **Step 6: 运行测试确认通过**

  ```powershell
  npx vitest run src/pages/ServiceDetail/__tests__/ServiceDetail.test.tsx
  ```

- [ ] **Step 7: Commit**

  ```powershell
  git add dam-web/src/pages/ServiceDetail/
  git commit -m "feat: refactor ServiceDetail into 4-tab layout"
  ```

---

### Task 6：新建轻量 API 详情页

**Files:**
- Create: `dam-web/src/pages/ApiDetail/index.tsx`
- Modify: `dam-web/src/pages/AssetDetailPage.tsx`
- Test: `dam-web/src/pages/ApiDetail/__tests__/ApiDetail.test.tsx`

- [ ] **Step 1: 写失败测试**

  ```tsx
  it('renders api info and service link, no relation sidebar', async () => {
    render(<ApiDetail apiId={1} api={{ id: 1, name: '保存可接单时间', method: 'POST', path: '/partial-side/save', serviceId: 1, serviceName: 'order-facade' }} />);
    expect(screen.getByText('保存可接单时间')).toBeInTheDocument();
    expect(screen.getByText('在 Service 页管理关联')).toBeInTheDocument();
    expect(screen.queryByText('关联关系')).not.toBeInTheDocument();
  });
  ```

- [ ] **Step 2: 运行测试确认失败**

  ```powershell
  npx vitest run src/pages/ApiDetail/__tests__/ApiDetail.test.tsx
  ```

- [ ] **Step 3: 实现 ApiDetail**

  新建 `dam-web/src/pages/ApiDetail/index.tsx`：
  ```tsx
  import { Card, Button, Tag } from 'antd';
  import { ArrowRightOutlined } from '@ant-design/icons';
  import { useNavigate } from 'react-router-dom';

  const METHOD_COLORS: Record<string, string> = {
    GET: 'green', POST: 'blue', PUT: 'orange', DELETE: 'red', PATCH: 'purple',
  };

  interface Props {
    apiId: number;
    api: {
      id: number; name: string; method?: string; path?: string;
      description?: string; serviceId?: number; serviceName?: string;
      technicalConstraints?: string;
    };
  }

  export default function ApiDetail({ api }: Props) {
    const navigate = useNavigate();
    return (
      <div style={{ padding: '24px', maxWidth: 800 }}>
        {/* 基本信息 */}
        <Card style={{ marginBottom: 16 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px 24px' }}>
            <div>
              <div style={{ fontSize: 12, color: '#6b7280', marginBottom: 4 }}>名称</div>
              <div style={{ fontWeight: 600 }}>{api.name}</div>
            </div>
            <div>
              <div style={{ fontSize: 12, color: '#6b7280', marginBottom: 4 }}>HTTP 方法</div>
              <Tag color={METHOD_COLORS[api.method || ''] || 'default'}>{api.method || '—'}</Tag>
            </div>
            <div>
              <div style={{ fontSize: 12, color: '#6b7280', marginBottom: 4 }}>路径</div>
              <code style={{ fontSize: 12 }}>{api.path || '—'}</code>
            </div>
            <div>
              <div style={{ fontSize: 12, color: '#6b7280', marginBottom: 4 }}>描述</div>
              <div>{api.description || '—'}</div>
            </div>
            {api.technicalConstraints && (
              <div style={{ gridColumn: '1 / -1' }}>
                <div style={{ fontSize: 12, color: '#6b7280', marginBottom: 4 }}>技术约束</div>
                <div>{api.technicalConstraints}</div>
              </div>
            )}
          </div>
        </Card>

        {/* 所属服务 */}
        {api.serviceId && (
          <Card size="small" title="所属服务" style={{ background: '#f0fdf4' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontWeight: 500 }}>{api.serviceName || `Service #${api.serviceId}`}</span>
              <Button type="link" icon={<ArrowRightOutlined />}
                onClick={() => navigate(`/assets/service/${api.serviceId}`)}>
                在 Service 页管理关联
              </Button>
            </div>
          </Card>
        )}
      </div>
    );
  }
  ```

- [ ] **Step 4: 在 AssetDetailPage.tsx 中接入**

  ```tsx
  import ApiDetail from './ApiDetail';
  // API 类型分支:
  if (entityType === 'API') {
    return <ApiDetail apiId={Number(id)} api={asset} />;
  }
  ```

- [ ] **Step 5: 运行测试确认通过**

  ```powershell
  npx vitest run src/pages/ApiDetail/__tests__/ApiDetail.test.tsx
  ```

- [ ] **Step 6: Commit**

  ```powershell
  git add dam-web/src/pages/ApiDetail/ dam-web/src/pages/AssetDetailPage.tsx
  git commit -m "feat: simplified ApiDetail page with service link"
  ```

---

### Task 7：手动验收

- [ ] 启动前后端（见 SKILL.md 启动命令）
- [ ] 研发视角：点击 DOMAIN 节点 → 页面显示「服务列表」→ 点击服务卡片进入 ServiceDetail
- [ ] ServiceDetail：4 个 Tab 可切换，接口 Tab 中展开一行显示关联数据表管理区，可搜索添加表并选 READ/WRITE
- [ ] 关联功能 Tab：显示完整 Feature 名称（非 ID），点击跳转 Feature 详情页
- [ ] 研发视角：点击 API 节点 → 进入简化 ApiDetail 页，底部有「在 Service 页管理关联」链接
- [ ] 产品视角：点击 APPLICATION 节点 → 显示功能组列表 → 点击跳转（注意 FEATURE_GROUP 仍不可导航）
- [ ] `git commit -m "chore: Plan A complete — navigation fixed"`
