export type SystemRole = 'VISITOR' | 'SYSTEM_ADMIN'
export type GroupRole = 'MAINTAINER' | 'COLLABORATOR'
export type EntityType =
  | 'PRODUCT_LINE'
  | 'APPLICATION'
  | 'FEATURE_GROUP'
  | 'FEATURE'
  | 'PAGE'
  | 'REQUIREMENT'
  | 'DOCUMENT'
  | 'DOMAIN'
  | 'SERVICE'
  | 'API'
  | 'DB_TABLE'
  | 'TECH_DOC'
  | 'CODE_PATH'
export type RelationType =
  | 'CALLS'
  | 'DEPENDS_ON'
  | 'READS'
  | 'WRITES'
  | 'OWNS'
  | 'MAPPED_TO'
  | 'DEFINES'
  | 'DESCRIBES'
export type AppType = 'WEB' | 'MOBILE' | 'MINI_PROGRAM' | 'API'
export type DocType = 'ARCH' | 'API_SPEC' | 'RUNBOOK' | 'OTHER'

export interface PageResult<T> {
  content: T[]
  totalElements: number
  totalPages: number
  number: number
  size: number
}

export interface ApiResponse<T> {
  code: number
  message: string
  data: T
}

export interface User {
  id: number
  name: string
  email: string
  avatarUrl: string
  systemRole: SystemRole
}

export interface BusinessGroup {
  id: number
  name: string
  description: string
}

export interface ProductLine {
  id: number
  name: string
  description: string
  groupId?: number
}

export interface Application {
  id: number
  productLineId?: number
  name: string
  description: string
  appType?: AppType
  groupId?: number
}

export interface FeatureGroup {
  id: number
  applicationId?: number
  name: string
  description?: string
}

export interface Feature {
  id: number
  applicationId?: number
  featureGroupId?: number
  name: string
  description: string
  groupId?: number
}

export interface PageAsset {
  id: number
  applicationId?: number
  name: string
  routePath?: string
  description: string
  groupId?: number
}

export interface Requirement {
  id: number
  featureId?: number
  title: string
  content: string
  sourceUrl?: string
  groupId?: number
  status: 'TODO' | 'IN_PROGRESS' | 'DONE'
  priority: 'P0' | 'P1' | 'P2'
}

export interface Document {
  id: number
  featureId: number
  title: string
  docUrl: string
  description?: string
}

export interface Domain {
  id: number
  name: string
  description: string
  groupId?: number
}

export interface ServiceAsset {
  id: number
  domainId?: number
  name: string
  description: string
  repoUrl?: string
  techConstraints?: string
  implNotes?: string
  groupId?: number
}

export interface ApiAsset {
  id: number
  serviceId?: number
  httpMethod: string
  path: string
  name?: string
  description?: string
  requestSchema?: string
  responseSchema?: string
  techConstraints?: string
  groupId?: number
}

export interface DbTable {
  id: number
  serviceId?: number
  name: string
  description?: string
  ddl?: string
  groupId?: number
}

export interface TechDoc {
  id: number
  title?: string
  docUrl?: string
  content?: string
  featureId?: number
  serviceId?: number
}

export interface CodePath {
  id: number
  serviceId?: number
  repoName: string
  filePath: string
  description?: string
  groupId?: number
}

export interface AssetRelation {
  id: number
  sourceType: EntityType
  sourceId: number
  relationType: RelationType
  targetType: EntityType
  targetId: number
  note?: string
  description?: string
}

export interface SubgraphResult {
  nodes: Array<{ id: string; entityType: EntityType; name: string; pgId: number }>
  edges: Array<{ source: string; target: string; relationType: RelationType }>
}

export interface GroupMembership {
  groupId: number
  groupName: string
  role: GroupRole
}

// ── Swagger 导入 ──────────────────────────────────────────
export interface SwaggerApiItem {
  index: number
  httpMethod: string
  path: string
  description: string
  alreadyExists: boolean
  existingId?: number
}

export interface SwaggerPreviewResponse {
  apis: SwaggerApiItem[]
  total: number
  newCount: number
  existsCount: number
}

export interface SwaggerConfirmRequest {
  serviceId: number
  apis: Array<{ index: number; httpMethod: string; path: string; description: string }>
  associations: Array<{ apiIndex: number; featureId: number }>
}

export interface SwaggerConfirmResponse {
  created: Array<{ index: number; apiId: number; path: string }>
  skipped: number[]
  failed: string[]
  relationsCreated: number
}
