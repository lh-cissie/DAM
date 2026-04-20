import { useState, useRef } from 'react'
import { Button, Input, Select, Spin, message, Tag, Checkbox, Modal } from 'antd'
import { PlusOutlined, DeleteOutlined, CloudUploadOutlined, FileTextOutlined, LinkOutlined } from '@ant-design/icons'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  listApis, listDbTables, listRelations, listTechDocsByService,
  getDbTable, getApi,
  createApi, deleteApi,
  createDbTable, deleteDbTable,
  createTechDoc, deleteTechDoc,
} from '../../api/assets'
import type { ApiAsset, DbTable } from '../../types'

const HTTP_METHODS = ['GET', 'POST', 'PUT', 'DELETE', 'PATCH']
const METHOD_COLORS: Record<string, string> = {
  GET: '#1677ff', POST: '#52c41a', PUT: '#fa8c16', DELETE: '#ff4d4f', PATCH: '#722ed1',
}

// ── API row: shows method + path + table context ─────────────

function ApiRelationContext({ apiId }: { apiId: number }) {
  const { data: relations = [] } = useQuery({
    queryKey: ['api-table-relations', apiId],
    queryFn: () => listRelations({ sourceType: 'API', sourceId: apiId }),
  })
  const tableRels = relations.filter(r => r.targetType === 'DB_TABLE')

  if (tableRels.length === 0) return null

  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 3 }}>
      {tableRels.map(rel => (
        <TableChip key={rel.id} tableId={rel.targetId} relType={rel.relationType} />
      ))}
    </div>
  )
}

function TableChip({ tableId, relType }: { tableId: number; relType: string }) {
  const { data: table } = useQuery({
    queryKey: ['dbtable', tableId],
    queryFn: () => getDbTable(tableId),
  })
  const label = relType === 'WRITES' ? '写' : relType === 'READS' ? '读' : relType.toLowerCase()
  const color = relType === 'WRITES' ? '#ff7875' : '#85c1e9'
  return (
    <span style={{ fontSize: 9, color: '#666', background: '#f5f5f5', border: '1px solid #e0e0e0', borderRadius: 3, padding: '1px 5px' }}>
      {label}: {table?.name ?? `#${tableId}`}
    </span>
  )
}

// ── DB Table row: shows which APIs touched it ─────────────────

function TableApiContext({ tableId }: { tableId: number }) {
  const { data: relations = [] } = useQuery({
    queryKey: ['table-api-relations', tableId],
    queryFn: () => listRelations({ targetType: 'DB_TABLE', targetId: tableId }),
  })
  const apiRels = relations.filter(r => r.sourceType === 'API')

  if (apiRels.length === 0) return null

  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 3 }}>
      {apiRels.map(rel => (
        <ApiChip key={rel.id} apiId={rel.sourceId} relType={rel.relationType} />
      ))}
    </div>
  )
}

function ApiChip({ apiId, relType }: { apiId: number; relType: string }) {
  const { data: api } = useQuery({
    queryKey: ['api', apiId],
    queryFn: () => getApi(apiId),
  })
  if (!api) return null
  return (
    <span style={{ fontSize: 9, color: '#666', background: '#f5f5f5', border: '1px solid #e0e0e0', borderRadius: 3, padding: '1px 5px' }}>
      {relType === 'WRITES' ? '写' : '读'}: {api.httpMethod} {api.path}
    </span>
  )
}

// ── Main component ───────────────────────────────────────────

interface Props {
  serviceId: number
  onSwaggerImport: () => void
  activeSection?: 'apis' | 'tables' | 'techDocs'
}

export default function DevAssetsZone({ serviceId, onSwaggerImport, activeSection }: Props) {
  const qc = useQueryClient()

  // API inline form
  const [showApiForm, setShowApiForm] = useState(false)
  const [apiMethod, setApiMethod] = useState('POST')
  const [apiPath, setApiPath] = useState('')

  // DbTable inline form
  const [showTableForm, setShowTableForm] = useState(false)
  const [tableName, setTableName] = useState('')

  // Batch selection
  const [selectedApiIds, setSelectedApiIds] = useState<number[]>([])
  const [selectedTableIds, setSelectedTableIds] = useState<number[]>([])

  // TechDoc inline form
  const [showTdForm, setShowTdForm] = useState(false)
  const [tdTitle, setTdTitle] = useState('')
  const [tdDocUrl, setTdDocUrl] = useState('')
  const [tdContent, setTdContent] = useState('')

  const { data: apis = { content: [] }, isLoading: apisLoading } = useQuery({
    queryKey: ['service-apis', serviceId],
    queryFn: () => listApis({ serviceId, size: 200 }),
  })

  const { data: tables = { content: [] }, isLoading: tablesLoading } = useQuery({
    queryKey: ['service-tables', serviceId],
    queryFn: () => listDbTables({ serviceId, size: 200 }),
  })

  const { data: techDocs = [], isLoading: tdLoading } = useQuery({
    queryKey: ['service-techdocs', serviceId],
    queryFn: () => listTechDocsByService(serviceId),
  })

  const createApiMutation = useMutation({
    mutationFn: () => createApi({ httpMethod: apiMethod, path: apiPath.trim(), serviceId }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['service-apis', serviceId] })
      setApiPath('')
      setShowApiForm(false)
    },
    onError: () => message.error('创建接口失败'),
  })

  const deleteApiMutation = useMutation({
    mutationFn: (id: number) => deleteApi(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['service-apis', serviceId] }),
    onError: () => message.error('删除失败'),
  })

  const createTableMutation = useMutation({
    mutationFn: () => createDbTable({ name: tableName.trim(), serviceId }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['service-tables', serviceId] })
      setTableName('')
      setShowTableForm(false)
    },
    onError: () => message.error('创建数据表失败'),
  })

  const deleteTableMutation = useMutation({
    mutationFn: (id: number) => deleteDbTable(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['service-tables', serviceId] }),
    onError: () => message.error('删除失败'),
  })

  const createTdMutation = useMutation({
    mutationFn: () => createTechDoc({
      title: tdTitle.trim() || undefined,
      docUrl: tdDocUrl.trim() || undefined,
      content: tdContent.trim() || undefined,
      serviceId,
    }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['service-techdocs', serviceId] })
      setTdTitle(''); setTdDocUrl(''); setTdContent('')
      setShowTdForm(false)
    },
    onError: () => message.error('创建技术实现失败'),
  })

  const deleteTdMutation = useMutation({
    mutationFn: (id: number) => deleteTechDoc(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['service-techdocs', serviceId] }),
    onError: () => message.error('删除失败'),
  })

  const subStyle = {
    fontSize: 12, fontWeight: 600, color: '#6B7280',
    textTransform: 'uppercase' as const, letterSpacing: '0.04em',
  }

  return (
    <div>
      {/* ── 接口列表 ── */}
      {(!activeSection || activeSection === 'apis') && (
      <div style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Checkbox
              checked={selectedApiIds.length === apis.content.length && apis.content.length > 0}
              indeterminate={selectedApiIds.length > 0 && selectedApiIds.length < apis.content.length}
              onChange={e => setSelectedApiIds(e.target.checked ? apis.content.map((a: ApiAsset) => a.id) : [])}
            />
            <span style={subStyle}>接口 {apis.content.length > 0 && <span style={{ color: '#3B82F6' }}>({apis.content.length})</span>}</span>
            {selectedApiIds.length > 0 && (
              <Button danger size="small" onClick={() => Modal.confirm({
                title: `确认删除选中的 ${selectedApiIds.length} 个接口？`,
                okText: '确认删除', okButtonProps: { danger: true }, cancelText: '取消',
                onOk: async () => {
                  await Promise.all(selectedApiIds.map(id => deleteApi(id)))
                  setSelectedApiIds([])
                  qc.invalidateQueries({ queryKey: ['service-apis', serviceId] })
                },
              })}>删除选中({selectedApiIds.length})</Button>
            )}
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            <Button size="small" type="text" onClick={onSwaggerImport} icon={<CloudUploadOutlined />}>导入接口</Button>
            <Button size="small" type="text" icon={<PlusOutlined />} onClick={() => setShowApiForm(s => !s)}>新建</Button>
          </div>
        </div>
        {apisLoading ? <Spin size="small" /> : (
          <>
            {apis.content.length === 0 && !showApiForm && <div style={{ fontSize: 12, color: '#9CA3AF' }}>暂无接口</div>}
            {apis.content.map((api: ApiAsset) => (
              <div key={api.id} style={{
                padding: '6px 10px', marginBottom: 4,
                background: '#FAFAFA', border: '1px solid #E5E7EB', borderRadius: 4,
              }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Checkbox
                      checked={selectedApiIds.includes(api.id)}
                      onChange={e => setSelectedApiIds(e.target.checked
                        ? [...selectedApiIds, api.id]
                        : selectedApiIds.filter(i => i !== api.id)
                      )}
                    />
                    <Tag style={{ margin: 0, fontSize: 10, padding: '0 5px', lineHeight: '18px', color: '#fff', background: METHOD_COLORS[api.httpMethod] ?? '#999', border: 'none' }}>
                      {api.httpMethod}
                    </Tag>
                    <span style={{ fontFamily: 'monospace', fontSize: 12, color: '#374151' }}>{api.path}</span>
                  </div>
                  <Button type="text" size="small" icon={<DeleteOutlined />} danger onClick={() => deleteApiMutation.mutate(api.id)} />
                </div>
                <ApiRelationContext apiId={api.id} />
              </div>
            ))}
            {showApiForm && (
              <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginTop: 4 }}>
                <Select size="small" value={apiMethod} onChange={setApiMethod} style={{ width: 90 }}
                  options={HTTP_METHODS.map(m => ({ value: m, label: m }))} />
                <Input size="small" placeholder="接口路径" value={apiPath}
                  onChange={e => setApiPath(e.target.value)}
                  onPressEnter={() => { if (apiPath.trim()) createApiMutation.mutate() }}
                  style={{ flex: 1 }} />
                <Button size="small" type="primary" loading={createApiMutation.isPending} disabled={!apiPath.trim()} onClick={() => createApiMutation.mutate()}>保存</Button>
                <Button size="small" onClick={() => { setShowApiForm(false); setApiPath('') }}>取消</Button>
              </div>
            )}
          </>
        )}
      </div>
      )}

      {(!activeSection || activeSection === 'apis') && <div style={{ height: 1, background: '#F1F5F9', margin: '16px 0' }} />}

      {/* ── 数据表列表 ── */}
      {(!activeSection || activeSection === 'tables') && (
      <div style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Checkbox
              checked={selectedTableIds.length === tables.content.length && tables.content.length > 0}
              indeterminate={selectedTableIds.length > 0 && selectedTableIds.length < tables.content.length}
              onChange={e => setSelectedTableIds(e.target.checked ? tables.content.map((t: DbTable) => t.id) : [])}
            />
            <span style={subStyle}>数据表 {tables.content.length > 0 && <span style={{ color: '#3B82F6' }}>({tables.content.length})</span>}</span>
            {selectedTableIds.length > 0 && (
              <Button danger size="small" onClick={() => Modal.confirm({
                title: `确认删除选中的 ${selectedTableIds.length} 个数据表？`,
                okText: '确认删除', okButtonProps: { danger: true }, cancelText: '取消',
                onOk: async () => {
                  await Promise.all(selectedTableIds.map(id => deleteDbTable(id)))
                  setSelectedTableIds([])
                  qc.invalidateQueries({ queryKey: ['service-tables', serviceId] })
                },
              })}>删除选中({selectedTableIds.length})</Button>
            )}
          </div>
          <Button size="small" type="text" icon={<PlusOutlined />} onClick={() => setShowTableForm(s => !s)}>新建</Button>
        </div>
        {tablesLoading ? <Spin size="small" /> : (
          <>
            {tables.content.length === 0 && !showTableForm && <div style={{ fontSize: 12, color: '#9CA3AF' }}>暂无数据表</div>}
            {tables.content.map((table: DbTable) => (
              <div key={table.id} style={{
                padding: '6px 10px', marginBottom: 4,
                background: '#FAFAFA', border: '1px solid #FEF3C7', borderLeft: '3px solid #F59E0B', borderRadius: 4,
              }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Checkbox
                      checked={selectedTableIds.includes(table.id)}
                      onChange={e => setSelectedTableIds(e.target.checked
                        ? [...selectedTableIds, table.id]
                        : selectedTableIds.filter(i => i !== table.id)
                      )}
                    />
                    <span style={{ fontFamily: 'monospace', fontSize: 12, fontWeight: 600, color: '#374151' }}>{table.name}</span>
                  </div>
                  <Button type="text" size="small" icon={<DeleteOutlined />} danger onClick={() => deleteTableMutation.mutate(table.id)} />
                </div>
                <TableApiContext tableId={table.id} />
              </div>
            ))}
            {showTableForm && (
              <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
                <Input size="small" placeholder="表名" value={tableName} onChange={e => setTableName(e.target.value)}
                  onPressEnter={() => { if (tableName.trim()) createTableMutation.mutate() }}
                  style={{ flex: 1 }} />
                <Button size="small" type="primary" loading={createTableMutation.isPending} disabled={!tableName.trim()} onClick={() => createTableMutation.mutate()}>保存</Button>
                <Button size="small" onClick={() => { setShowTableForm(false); setTableName('') }}>取消</Button>
              </div>
            )}
          </>
        )}
      </div>
      )}

      {(!activeSection || activeSection === 'tables') && <div style={{ height: 1, background: '#F1F5F9', margin: '16px 0' }} />}

      {/* ── 技术实现 ── */}
      {(!activeSection || activeSection === 'techDocs') && (
      <div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
          <span style={subStyle}>技术实现 {techDocs.length > 0 && <span style={{ color: '#10B981' }}>({techDocs.length})</span>}</span>
          <Button size="small" type="text" icon={<PlusOutlined />} onClick={() => setShowTdForm(s => !s)}>新增</Button>
        </div>
        {tdLoading ? <Spin size="small" /> : (
          <>
            {techDocs.length === 0 && !showTdForm && <div style={{ fontSize: 12, color: '#9CA3AF' }}>暂无技术实现</div>}
            {techDocs.map(doc => (
              <div key={doc.id} style={{
                marginBottom: 10, padding: '10px 12px',
                border: '1px solid #D1FAE5', borderLeft: '3px solid #10B981',
                borderRadius: 6, background: '#fff',
              }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    {doc.title && <div style={{ fontSize: 13, fontWeight: 600, color: '#374151', marginBottom: 3 }}><FileTextOutlined style={{ marginRight: 5, color: '#10B981' }} />{doc.title}</div>}
                    {doc.docUrl && <a href={doc.docUrl} target="_blank" rel="noreferrer" style={{ fontSize: 11, color: '#3B82F6', display: 'block', marginBottom: 3 }}><LinkOutlined style={{ marginRight: 4 }} />{doc.docUrl}</a>}
                    {doc.content && <div style={{ fontSize: 12, color: '#6B7280', lineHeight: 1.6, maxHeight: 72, overflow: 'hidden', borderTop: '1px solid #D1FAE5', paddingTop: 5, marginTop: 3 }}>{doc.content}</div>}
                  </div>
                  <Button type="text" size="small" icon={<DeleteOutlined />} danger onClick={() => deleteTdMutation.mutate(doc.id)} />
                </div>
              </div>
            ))}
            {showTdForm && (
              <div style={{ marginTop: 8, padding: '10px 12px', border: '1px dashed #D1FAE5', borderRadius: 6, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <Input size="small" placeholder="标题（选填）" value={tdTitle} onChange={e => setTdTitle(e.target.value)} />
                <Input size="small" placeholder="方案文档链接（选填）" value={tdDocUrl} onChange={e => setTdDocUrl(e.target.value)} />
                <Input.TextArea size="small" placeholder="实现说明（选填）" autoSize={{ minRows: 2, maxRows: 5 }} value={tdContent} onChange={e => setTdContent(e.target.value)} />
                <div style={{ display: 'flex', gap: 6 }}>
                  <Button size="small" type="primary" loading={createTdMutation.isPending} disabled={!tdTitle.trim() && !tdDocUrl.trim() && !tdContent.trim()} onClick={() => createTdMutation.mutate()}>保存</Button>
                  <Button size="small" onClick={() => { setShowTdForm(false); setTdTitle(''); setTdDocUrl(''); setTdContent('') }}>取消</Button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
      )}
    </div>
  )
}
