import React, { useEffect, useState } from 'react'
import { Button, Checkbox, Col, Divider, Modal, Radio, Row, Space, Typography } from 'antd'
import http from '../../api/http'
import type { RangeConfig } from './useGraphData'

const { Text } = Typography

type RangeType = 'all' | 'product-line' | 'domain'

interface ProductLine {
  id: number
  name: string
}

interface Domain {
  id: number
  name: string
}

interface Props {
  open: boolean
  onConfirm: (config: RangeConfig) => void
}

const RangeSelectorModal: React.FC<Props> = ({ open, onConfirm }) => {
  const [rangeType, setRangeType] = useState<RangeType>('all')
  const [productLines, setProductLines] = useState<ProductLine[]>([])
  const [domains, setDomains] = useState<Domain[]>([])
  const [selectedIds, setSelectedIds] = useState<number[]>([])
  const [loadingOptions, setLoadingOptions] = useState(false)

  useEffect(() => {
    if (!open) return
    setLoadingOptions(true)
    Promise.all([
      http.get('/api/v1/product-lines').catch(() => ({ data: { data: [] } })),
      http.get('/api/v1/domains').catch(() => ({ data: { data: [] } })),
    ])
      .then(([plRes, domRes]) => {
        setProductLines(plRes.data.data || [])
        setDomains(domRes.data.data || [])
      })
      .finally(() => setLoadingOptions(false))
  }, [open])

  const handleRangeTypeChange = (type: RangeType) => {
    setRangeType(type)
    setSelectedIds([])
  }

  const handleConfirm = () => {
    if (rangeType === 'all') {
      onConfirm({ type: 'all' })
    } else {
      onConfirm({ type: rangeType, ids: selectedIds })
    }
  }

  const currentList = rangeType === 'product-line' ? productLines : domains
  const allIds = currentList.map((item) => item.id)

  const isConfirmDisabled =
    rangeType !== 'all' && selectedIds.length === 0

  return (
    <Modal
      title="选择图谱范围"
      open={open}
      closable={false}
      maskClosable={false}
      footer={
        <Button type="primary" onClick={handleConfirm} disabled={isConfirmDisabled}>
          确认加载
        </Button>
      }
      width={480}
    >
      <Space direction="vertical" style={{ width: '100%' }} size="middle">
        <div>
          <Text type="secondary" style={{ fontSize: 13 }}>
            请选择要加载到全局图谱视图的数据范围。节点数超过 500 时将自动截断。
          </Text>
        </div>

        <Radio.Group
          value={rangeType}
          onChange={(e) => handleRangeTypeChange(e.target.value as RangeType)}
        >
          <Space direction="vertical">
            <Radio value="all">全部（最多 500 个节点）</Radio>
            <Radio value="product-line">按产品线筛选</Radio>
            <Radio value="domain">按业务域筛选</Radio>
          </Space>
        </Radio.Group>

        {rangeType !== 'all' && (
          <>
            <Divider style={{ margin: '4px 0' }} />
            <div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: 8,
                }}
              >
                <Text strong>
                  {rangeType === 'product-line' ? '选择产品线' : '选择业务域'}
                </Text>
                <Space size="small">
                  <Button
                    type="link"
                    size="small"
                    style={{ padding: 0 }}
                    onClick={() => setSelectedIds(allIds)}
                  >
                    全选
                  </Button>
                  <Button
                    type="link"
                    size="small"
                    style={{ padding: 0 }}
                    onClick={() => setSelectedIds([])}
                  >
                    取消
                  </Button>
                </Space>
              </div>
              {loadingOptions ? (
                <Text type="secondary">加载中...</Text>
              ) : currentList.length === 0 ? (
                <Text type="secondary">暂无数据</Text>
              ) : (
                <Checkbox.Group
                  value={selectedIds}
                  onChange={(values) => setSelectedIds(values as number[])}
                  style={{ width: '100%' }}
                >
                  <Row gutter={[8, 8]}>
                    {currentList.map((item) => (
                      <Col span={12} key={item.id}>
                        <Checkbox value={item.id}>{item.name}</Checkbox>
                      </Col>
                    ))}
                  </Row>
                </Checkbox.Group>
              )}
            </div>
          </>
        )}
      </Space>
    </Modal>
  )
}

export default RangeSelectorModal
