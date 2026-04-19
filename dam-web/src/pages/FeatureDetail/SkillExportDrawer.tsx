import { useState, useEffect } from 'react'
import { Drawer, Button, Checkbox, Radio, Spin, Collapse, message, Divider } from 'antd'
import { ExportOutlined } from '@ant-design/icons'
import { skillApi, downloadBlob } from '../../api/skill'
import type { SkillPreview } from '../../api/skill'

type DepthMode = 'LAYER1' | 'LAYER2' | 'LAYER3'

const DEPTH_OPTIONS = [
  { value: 'LAYER1', label: 'L1 — 产品层（需求 / 接口 / 页面）' },
  { value: 'LAYER2', label: 'L1+L2 — 含开发层（数据表 / 服务 / 技术文档）' },
  { value: 'LAYER3', label: '全部（含依赖功能）' },
]

interface CheckState {
  requirementIds: Set<number>
  apiIds: Set<number>
  pageIds: Set<number>
  tableIds: Set<number>
  serviceIds: Set<number>
  techDocIds: Set<number>
  codePathIds: Set<number>
}

function initChecks(preview: SkillPreview): CheckState {
  return {
    requirementIds: new Set(preview.layer1.requirements.filter(r => r.included).map(r => r.id)),
    apiIds: new Set(preview.layer1.apis.filter(a => a.included).map(a => a.id)),
    pageIds: new Set(preview.layer1.pages.filter(p => p.included).map(p => p.id)),
    tableIds: new Set(preview.layer2.tables.filter(t => t.included).map(t => t.id)),
    serviceIds: new Set(preview.layer2.services.filter(s => s.included).map(s => s.id)),
    techDocIds: new Set(preview.layer2.techDocs.filter(d => d.included).map(d => d.id)),
    codePathIds: new Set(preview.layer2.codePaths.filter(c => c.included).map(c => c.id)),
  }
}

function toggleSet(prev: Set<number>, id: number): Set<number> {
  const next = new Set(prev)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  return next
}

interface Props {
  featureId: number
  featureName?: string
  open: boolean
  onClose: () => void
}

export default function SkillExportDrawer({ featureId, featureName, open, onClose }: Props) {
  const [loadingPreview, setLoadingPreview] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [preview, setPreview] = useState<SkillPreview | null>(null)
  const [depthMode, setDepthMode] = useState<DepthMode>('LAYER2')
  const [checks, setChecks] = useState<CheckState | null>(null)

  useEffect(() => {
    if (open && featureId) {
      setLoadingPreview(true)
      skillApi.preview(featureId)
        .then(data => {
          setPreview(data)
          setChecks(initChecks(data))
        })
        .catch(() => message.error('加载预览失败'))
        .finally(() => setLoadingPreview(false))
    }
  }, [open, featureId])

  const handleExport = async () => {
    if (!checks) return
    setGenerating(true)
    try {
      const resp = await skillApi.generate(featureId, {
        depthMode,
        includedRequirementIds: depthMode !== 'LAYER1' || true ? [...checks.requirementIds] : undefined,
        includedApiIds: [...checks.apiIds],
        includedPageIds: [...checks.pageIds],
        ...(depthMode !== 'LAYER1' && {
          includedTableIds: [...checks.tableIds],
          includedServiceIds: [...checks.serviceIds],
          includedTechDocIds: [...checks.techDocIds],
          includedCodePathIds: [...checks.codePathIds],
        }),
      })
      downloadBlob(resp.data as Blob, `skill-${featureName ?? featureId}.md`)
      message.success('导出成功')
    } catch {
      message.error('导出失败')
    } finally {
      setGenerating(false)
    }
  }

  const subStyle = { fontSize: 12, fontWeight: 600 as const, color: '#6B7280', textTransform: 'uppercase' as const }

  const checklist = (
    label: string,
    items: Array<{ id: number; name?: string; title?: string; path?: string; included: boolean }>,
    getter: (c: CheckState) => Set<number>,
    setter: (c: CheckState, next: Set<number>) => CheckState,
  ) => {
    if (items.length === 0) return null
    return (
      <div style={{ marginBottom: 12 }}>
        <div style={{ ...subStyle, marginBottom: 6 }}>{label}</div>
        {items.map(item => (
          <div key={item.id} style={{ marginBottom: 3 }}>
            <Checkbox
              checked={checks ? getter(checks).has(item.id) : false}
              onChange={() => {
                if (checks) setChecks(setter(checks, toggleSet(getter(checks), item.id)))
              }}
            >
              <span style={{ fontSize: 12 }}>{item.name ?? item.title ?? item.path ?? `#${item.id}`}</span>
            </Checkbox>
          </div>
        ))}
      </div>
    )
  }

  return (
    <Drawer
      title={
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <ExportOutlined style={{ color: '#10B981' }} />
          <span>Skill 导出</span>
          {featureName && <span style={{ fontSize: 12, color: '#9CA3AF' }}>— {featureName}</span>}
        </div>
      }
      open={open}
      onClose={onClose}
      width={420}
      extra={
        <Button type="primary" icon={<ExportOutlined />} loading={generating} onClick={handleExport} disabled={!preview}>
          导出 .md
        </Button>
      }
    >
      {loadingPreview ? (
        <div style={{ textAlign: 'center', paddingTop: 40 }}><Spin /></div>
      ) : !preview ? (
        <div style={{ color: '#9CA3AF', textAlign: 'center', paddingTop: 40 }}>暂无数据</div>
      ) : (
        <>
          <div style={{ marginBottom: 20 }}>
            <div style={{ ...subStyle, marginBottom: 8 }}>导出深度</div>
            <Radio.Group value={depthMode} onChange={e => setDepthMode(e.target.value as DepthMode)}
              style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {DEPTH_OPTIONS.map(opt => (
                <Radio key={opt.value} value={opt.value} style={{ fontSize: 12 }}>{opt.label}</Radio>
              ))}
            </Radio.Group>
          </div>

          <Divider style={{ margin: '16px 0' }} />

          <Collapse
            defaultActiveKey={['layer1', 'layer2']}
            ghost
            items={[
              {
                key: 'layer1',
                label: <span style={subStyle}>L1 产品层内容</span>,
                children: (
                  <>
                    {checklist('需求', preview.layer1.requirements, c => c.requirementIds, (c, s) => ({ ...c, requirementIds: s }))}
                    {checklist('接口', preview.layer1.apis.map(a => ({ ...a, name: a.path })), c => c.apiIds, (c, s) => ({ ...c, apiIds: s }))}
                    {checklist('页面', preview.layer1.pages, c => c.pageIds, (c, s) => ({ ...c, pageIds: s }))}
                  </>
                ),
              },
              ...(depthMode !== 'LAYER1' ? [{
                key: 'layer2',
                label: <span style={subStyle}>L2 开发层内容</span>,
                children: (
                  <>
                    {checklist('数据表', preview.layer2.tables, c => c.tableIds, (c, s) => ({ ...c, tableIds: s }))}
                    {checklist('服务', preview.layer2.services, c => c.serviceIds, (c, s) => ({ ...c, serviceIds: s }))}
                    {checklist('技术文档', preview.layer2.techDocs, c => c.techDocIds, (c, s) => ({ ...c, techDocIds: s }))}
                    {checklist('代码路径', preview.layer2.codePaths.map(cp => ({ ...cp, name: cp.path })), c => c.codePathIds, (c, s) => ({ ...c, codePathIds: s }))}
                  </>
                ),
              }] : []),
              ...(depthMode === 'LAYER3' ? [{
                key: 'layer3',
                label: <span style={subStyle}>L3 依赖功能</span>,
                children: (
                  <div style={{ fontSize: 12, color: '#6B7280' }}>
                    {preview.layer3.dependencies.length === 0
                      ? '暂无依赖功能'
                      : preview.layer3.dependencies.map(d => <div key={d.id}>{d.name}</div>)}
                  </div>
                ),
              }] : []),
            ]}
          />
        </>
      )}
    </Drawer>
  )
}
