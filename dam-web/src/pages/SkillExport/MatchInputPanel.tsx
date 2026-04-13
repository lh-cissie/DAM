import React, { useState } from 'react'
import { Button, Input, Upload, Typography, Image } from 'antd'
import { InboxOutlined, SendOutlined, ClearOutlined } from '@ant-design/icons'

const { TextArea } = Input
const { Text } = Typography

interface Props {
  onMatch: (req: { text?: string; imageBase64?: string }) => void
  loading: boolean
}

const MatchInputPanel: React.FC<Props> = ({ onMatch, loading }) => {
  const [text, setText] = useState('')
  const [imageBase64, setImageBase64] = useState<string | null>(null)
  const [imagePreview, setImagePreview] = useState<string | null>(null)

  const handleImageUpload = (file: File) => {
    const reader = new FileReader()
    reader.onload = (e) => {
      const result = e.target?.result as string
      // result 格式: "data:image/png;base64,xxxx"
      const base64 = result.split(',')[1]
      setImageBase64(base64)
      setImagePreview(result)
    }
    reader.readAsDataURL(file)
    return false // 阻止自动上传
  }

  const handlePaste = (e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items
    if (!items) return
    for (const item of Array.from(items)) {
      if (item.type.startsWith('image/')) {
        const blob = item.getAsFile()
        if (blob) handleImageUpload(blob)
        break
      }
    }
  }

  const handleSubmit = () => {
    if (!text && !imageBase64) return
    onMatch({ text: text || undefined, imageBase64: imageBase64 || undefined })
  }

  return (
    <div onPaste={handlePaste}>
      <Text strong>描述你的开发需求</Text>
      <TextArea
        value={text}
        onChange={e => setText(e.target.value)}
        placeholder="例如：实现灵工可接单时间段配置功能，需要前端页面和后端接口..."
        rows={6}
        style={{ marginTop: 8 }}
      />
      <div style={{ marginTop: 8 }}>
        <Upload.Dragger
          accept="image/*"
          showUploadList={false}
          beforeUpload={handleImageUpload}
          style={{ padding: '8px' }}
        >
          <p><InboxOutlined /> 拖拽或粘贴截图</p>
        </Upload.Dragger>
      </div>
      {imagePreview && (
        <div style={{ marginTop: 8, position: 'relative' }}>
          <Image src={imagePreview} style={{ maxHeight: 150, objectFit: 'contain' }} />
          <Button
            size="small"
            icon={<ClearOutlined />}
            style={{ position: 'absolute', top: 4, right: 4 }}
            onClick={() => {
              setImageBase64(null)
              setImagePreview(null)
            }}
          />
        </div>
      )}
      <Button
        type="primary"
        icon={<SendOutlined />}
        onClick={handleSubmit}
        loading={loading}
        disabled={!text && !imageBase64}
        style={{ marginTop: 12, width: '100%' }}
      >
        AI 智能匹配
      </Button>
    </div>
  )
}

export default MatchInputPanel
