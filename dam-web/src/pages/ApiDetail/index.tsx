import { useNavigate } from 'react-router-dom'
import { Button, Descriptions, Tag } from 'antd'
import { ArrowLeftOutlined } from '@ant-design/icons'
import type { ApiAsset } from '../../types'

interface Props {
  apiId: number
  api: ApiAsset
}

const METHOD_COLOR: Record<string, string> = {
  GET: 'green',
  POST: 'blue',
  PUT: 'orange',
  PATCH: 'gold',
  DELETE: 'red',
}

export default function ApiDetail({ api }: Props) {
  const navigate = useNavigate()
  const method = (api.httpMethod ?? 'GET').toUpperCase()

  return (
    <div style={{ padding: '20px 0' }}>
      <Descriptions
        column={1}
        size="small"
        bordered
        items={[
          {
            key: 'method',
            label: 'HTTP 方法',
            children: <Tag color={METHOD_COLOR[method] ?? 'default'}>{method}</Tag>,
          },
          {
            key: 'path',
            label: '路径',
            children: <code>{api.path}</code>,
          },
          api.description ? {
            key: 'desc',
            label: '描述',
            children: api.description,
          } : null,
          api.techConstraints ? {
            key: 'constraints',
            label: '技术约束',
            children: <pre style={{ margin: 0, whiteSpace: 'pre-wrap', fontSize: 12 }}>{api.techConstraints}</pre>,
          } : null,
          api.requestSchema ? {
            key: 'req',
            label: '请求 Schema',
            children: <pre style={{ margin: 0, whiteSpace: 'pre-wrap', fontSize: 12 }}>{api.requestSchema}</pre>,
          } : null,
          api.responseSchema ? {
            key: 'res',
            label: '响应 Schema',
            children: <pre style={{ margin: 0, whiteSpace: 'pre-wrap', fontSize: 12 }}>{api.responseSchema}</pre>,
          } : null,
        ].filter(Boolean) as { key: string; label: string; children: React.ReactNode }[]}
      />

      {api.serviceId && (
        <div style={{ marginTop: 24 }}>
          <Button
            icon={<ArrowLeftOutlined />}
            onClick={() => navigate(`/assets/service/${api.serviceId}`)}
          >
            在 Service 页管理 →
          </Button>
        </div>
      )}
    </div>
  )
}
