import { useState, useEffect, useRef } from 'react'
import { Card, Input, Button, Checkbox, Progress, Tag, message } from 'antd'
import { SearchOutlined, PaperClipOutlined } from '@ant-design/icons'
import { skillApi } from '../../api/skill'
import type { MatchedNode } from '../../api/skill'

const ENTITY_COLORS: Record<string, string> = {
  FEATURE: 'orange',
  SERVICE: 'green',
  API: 'blue',
  DB_TABLE: 'red',
  APPLICATION: 'cyan',
  DOMAIN: 'gold',
}

interface Props {
  onSelectionChange: (featureIds: number[]) => void
}

export default function MatchPanel({ onSelectionChange }: Props) {
  const [text, setText] = useState('')
  const [pastedImage, setPastedImage] = useState<string | null>(null)
  const [isMatching, setIsMatching] = useState(false)
  const [results, setResults] = useState<MatchedNode[]>([])
  const [visibleCount, setVisibleCount] = useState(0)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleFileSelect = (file: File) => {
    const reader = new FileReader()
    reader.onload = ev => setPastedImage(ev.target?.result as string)
    reader.readAsDataURL(file)
  }
  const [selectedIds, setSelectedIds] = useState<number[]>([])

  // 逐条浮现动画
  useEffect(() => {
    if (!results.length) { setVisibleCount(0); return }
    setVisibleCount(0)
    let count = 0
    const timer = setInterval(() => {
      count++
      setVisibleCount(count)
      if (count >= results.length) clearInterval(timer)
    }, 200)
    return () => clearInterval(timer)
  }, [results])

  // 选中变化通知父组件（只传 FEATURE 类型）
  useEffect(() => {
    const featureIds = results
      .filter(r => selectedIds.includes(r.entity_id) && r.entity_type === 'FEATURE')
      .map(r => r.entity_id)
    onSelectionChange(featureIds)
  }, [selectedIds, results, onSelectionChange])

  // 全局截图粘贴监听（不需要 div focus 也能触发）
  useEffect(() => {
    const handleGlobalPaste = (e: ClipboardEvent) => {
      const item = Array.from(e.clipboardData?.items || []).find(i => i.type.startsWith('image'))
      if (!item) return
      const file = item.getAsFile()
      if (!file) return
      const reader = new FileReader()
      reader.onload = ev => setPastedImage(ev.target?.result as string)
      reader.readAsDataURL(file)
    }
    document.addEventListener('paste', handleGlobalPaste)
    return () => document.removeEventListener('paste', handleGlobalPaste)
  }, [])

  const handleMatch = async () => {
    if (!text.trim() && !pastedImage) { message.warning('请输入描述或粘贴截图'); return }
    setIsMatching(true)
    setSelectedIds([])
    setResults([])
    try {
      const result = await skillApi.match({ text, imageBase64: pastedImage || undefined })
      setResults(result.matched_nodes || [])
      // 自动选中推荐 feature
      if (result.suggested_entry_feature_id) {
        setSelectedIds([result.suggested_entry_feature_id])
      }
    } catch (err: any) {
      const msg = err?.response?.data?.error || err?.response?.data?.message || err?.message || '请求失败'
      console.error('Match error:', err)
      message.error(`匹配失败：${msg}`)
    } finally {
      setIsMatching(false)
    }
  }

  const toggleSelect = (id: number, checked: boolean) => {
    setSelectedIds(checked ? [...selectedIds, id] : selectedIds.filter(i => i !== id))
  }

  const featureResults = results.filter(r => r.entity_type === 'FEATURE')

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, height: '100%', overflow: 'auto' }}>
      {/* 输入区 */}
      <Card size="small" style={{ flexShrink: 0 }}>
        <Input.TextArea
          placeholder="例：实现灵工可接单时间段配置功能，需要前端页面和后端接口..."
          rows={4}
          value={text}
          onChange={e => setText(e.target.value)}
          style={{ marginBottom: 8 }}
        />
        {/* 隐藏 file input，用于点击上传图片 */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          style={{ display: 'none' }}
          onChange={e => { const f = e.target.files?.[0]; if (f) handleFileSelect(f); e.target.value = '' }}
        />
        {/* 截图粘贴区 — 全局 paste 监听 或 点击上传 */}
        <div
          onClick={() => fileInputRef.current?.click()}
          style={{
            border: `1px dashed ${pastedImage ? '#3b82f6' : '#d1d5db'}`, borderRadius: 6, padding: '10px',
            textAlign: 'center', color: '#9ca3af', marginBottom: 8,
            minHeight: 48, display: 'flex',
            alignItems: 'center', justifyContent: 'center',
            background: pastedImage ? '#eff6ff' : undefined,
            cursor: 'pointer',
          }}
        >
          {pastedImage
            ? <div style={{ position: 'relative', display: 'inline-block' }}>
                <img src={pastedImage} style={{ maxHeight: 80, borderRadius: 4 }} alt="截图" />
                <Button
                  type="text" size="small"
                  style={{ position: 'absolute', top: -8, right: -8, background: '#fff', border: '1px solid #e5e7eb', borderRadius: '50%', width: 18, height: 18, padding: 0, lineHeight: '16px', fontSize: 10 }}
                  onClick={(e) => { e.stopPropagation(); setPastedImage(null) }}
                >✕</Button>
              </div>
            : <span style={{ fontSize: 13 }}><PaperClipOutlined /> 点击上传图片，或 Ctrl+V 粘贴截图</span>
          }
        </div>
        <Button type="primary" block loading={isMatching} icon={<SearchOutlined />} onClick={handleMatch}>
          开始匹配
        </Button>
      </Card>

      {/* 匹配结果 */}
      {results.length > 0 && (
        <Card
          size="small"
          title={`匹配结果（${results.length}）`}
          extra={
            featureResults.length > 0 && (
              <Button type="link" size="small"
                onClick={() => setSelectedIds(featureResults.map(r => r.entity_id))}>
                全选 Feature
              </Button>
            )
          }
          style={{ flex: 1, overflow: 'auto' }}
          bodyStyle={{ overflow: 'auto', maxHeight: 'calc(100vh - 400px)' }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {results.slice(0, visibleCount).map(r => (
              <div
                key={`${r.entity_type}-${r.entity_id}`}
                style={{
                  display: 'flex', alignItems: 'center', gap: 8,
                  padding: '8px 10px', background: '#fafafa', borderRadius: 6,
                  border: `1px solid ${selectedIds.includes(r.entity_id) ? '#3b82f6' : '#e5e7eb'}`,
                  transition: 'border-color 0.15s',
                  animation: 'fadeInUp 0.2s ease',
                }}
              >
                <Checkbox
                  checked={selectedIds.includes(r.entity_id)}
                  onChange={e => toggleSelect(r.entity_id, e.target.checked)}
                  disabled={r.entity_type !== 'FEATURE'}
                />
                <Tag color={ENTITY_COLORS[r.entity_type] || 'default'} style={{ fontSize: 10, margin: 0 }}>
                  {r.entity_type}
                </Tag>
                <span style={{ flex: 1, fontSize: 13, fontWeight: 500 }}>{r.entity_name}</span>
                <Progress
                  percent={Math.round(r.confidence * 100)}
                  size="small"
                  style={{ width: 56, margin: 0 }}
                  showInfo={false}
                  strokeColor={r.confidence > 0.7 ? '#22c55e' : r.confidence > 0.4 ? '#f97316' : '#9ca3af'}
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
  )
}
