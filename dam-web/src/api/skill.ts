import http from './http'

export interface MatchRequest {
  text?: string
  imageBase64?: string
}

export interface MatchedNode {
  entity_type: string
  entity_id: number
  entity_name: string
  confidence: number
  reason: string
}

export interface MatchResponse {
  matched_nodes: MatchedNode[]
  suggested_entry_feature_id?: number
}

// 后端 /api/v1/skill/export/{id}/preview 实际返回格式
export interface SkillPreview {
  featureId: number
  featureName: string
  apis: Array<{ id: number; httpMethod: string; path: string; name?: string; included: boolean }>
  tables: Array<{ id: number; name: string; included: boolean }>
  codePaths: Array<{ id: number; repoName: string; filePath: string; included: boolean }>
  requirementCount: number
  serviceCount: number
}

export const skillApi = {
  // AI 节点匹配
  match: (req: MatchRequest) =>
    http.post<MatchResponse>('/api/v1/skill/match', req).then(r => r.data),

  // 预览图遍历结果
  preview: (featureId: number) =>
    http.get<SkillPreview>(`/api/v1/skill/export/${featureId}/preview`).then(r => r.data),

  // 生成单个 .md 文件（触发下载）
  generate: (featureId: number, options: {
    includedApiIds?: number[]
    includedTableIds?: number[]
    includedServiceIds?: number[]
  }) =>
    http.post(`/api/v1/skill/export/${featureId}/generate`, options, { responseType: 'blob' }),

  // 批量生成 ZIP
  batch: (featureIds: number[]) =>
    http.post('/api/v1/skill/export/batch', { featureIds }, { responseType: 'blob' }),

  // 下载 business-index.md
  downloadIndex: () =>
    http.get('/api/v1/skill/business-index', { responseType: 'blob' }),

  // 下载 CLAUDE.md 模板
  downloadClaudeMd: () =>
    http.get('/api/v1/skill/claude-md-template', { responseType: 'blob' }),

  // 手动刷新索引
  refreshIndex: () =>
    http.post('/api/v1/skill/business-index/refresh'),
}

// 触发浏览器下载
export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}
