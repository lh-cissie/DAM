import http from './http'
import type {
  PageResult,
  ProductLine,
  Application,
  FeatureGroup,
  Feature,
  PageAsset,
  Requirement,
  Document,
  Domain,
  ServiceAsset,
  ApiAsset,
  DbTable,
  TechDoc,
  CodePath,
  AssetRelation,
  SubgraphResult,
  EntityType,
  SwaggerPreviewResponse,
  SwaggerConfirmRequest,
  SwaggerConfirmResponse,
} from '../types'

// ---- Product Lines ----
export const listProductLines = (params?: { q?: string; page?: number; size?: number }) =>
  http.get<PageResult<ProductLine>>('/api/v1/product-lines', { params }).then(r => r.data)

export const getProductLine = (id: number) =>
  http.get<ProductLine>(`/api/v1/product-lines/${id}`).then(r => r.data)

export const createProductLine = (data: Partial<ProductLine>) =>
  http.post<ProductLine>('/api/v1/product-lines', data).then(r => r.data)

export const updateProductLine = (id: number, data: Partial<ProductLine>) =>
  http.put<ProductLine>(`/api/v1/product-lines/${id}`, data).then(r => r.data)

export const deleteProductLine = (id: number) =>
  http.delete(`/api/v1/product-lines/${id}`).then(() => undefined)

// ---- Applications ----
export const listApplications = (params?: { q?: string; page?: number; size?: number; productLineId?: number }) =>
  http.get<PageResult<Application>>('/api/v1/applications', { params }).then(r => r.data)

export const getApplication = (id: number) =>
  http.get<Application>(`/api/v1/applications/${id}`).then(r => r.data)

export const createApplication = (data: Partial<Application>) =>
  http.post<Application>('/api/v1/applications', data).then(r => r.data)

export const updateApplication = (id: number, data: Partial<Application>) =>
  http.put<Application>(`/api/v1/applications/${id}`, data).then(r => r.data)

export const deleteApplication = (id: number) =>
  http.delete(`/api/v1/applications/${id}`).then(() => undefined)

// ---- Features ----
export const listFeatures = (params?: { q?: string; page?: number; size?: number; applicationId?: number }) =>
  http.get<PageResult<Feature>>('/api/v1/features', { params }).then(r => r.data)

export const getFeature = (id: number) =>
  http.get<Feature>(`/api/v1/features/${id}`).then(r => r.data)

export const createFeature = (data: Partial<Feature>) =>
  http.post<Feature>('/api/v1/features', data).then(r => r.data)

export const updateFeature = (id: number, data: Partial<Feature>) =>
  http.put<Feature>(`/api/v1/features/${id}`, data).then(r => r.data)

export const deleteFeature = (id: number) =>
  http.delete(`/api/v1/features/${id}`).then(() => undefined)

// ---- Pages ----
export const listPages = (params?: { q?: string; page?: number; size?: number; applicationId?: number }) =>
  http.get<PageResult<PageAsset>>('/api/v1/pages', { params }).then(r => r.data)

export const getPage = (id: number) =>
  http.get<PageAsset>(`/api/v1/pages/${id}`).then(r => r.data)

export const createPage = (data: Partial<PageAsset>) =>
  http.post<PageAsset>('/api/v1/pages', data).then(r => r.data)

export const updatePage = (id: number, data: Partial<PageAsset>) =>
  http.put<PageAsset>(`/api/v1/pages/${id}`, data).then(r => r.data)

export const deletePage = (id: number) =>
  http.delete(`/api/v1/pages/${id}`).then(() => undefined)

// ---- Requirements ----
export const listRequirements = (params?: { q?: string; page?: number; size?: number; featureId?: number }) =>
  http.get<PageResult<Requirement>>('/api/v1/requirements', { params }).then(r => r.data)

export const getRequirement = (id: number) =>
  http.get<Requirement>(`/api/v1/requirements/${id}`).then(r => r.data)

export const createRequirement = (data: Partial<Requirement>) =>
  http.post<Requirement>('/api/v1/requirements', data).then(r => r.data)

export const updateRequirement = (id: number, data: Partial<Requirement>) =>
  http.put<Requirement>(`/api/v1/requirements/${id}`, data).then(r => r.data)

export const patchRequirement = (id: number, data: Partial<Pick<Requirement, 'status' | 'priority' | 'content' | 'sourceUrl' | 'title'>>) =>
  http.put<Requirement>(`/api/v1/requirements/${id}`, data).then(r => r.data)

export const deleteRequirement = (id: number) =>
  http.delete(`/api/v1/requirements/${id}`).then(() => undefined)

// ---- Domains ----
export const listDomains = (params?: { q?: string; page?: number; size?: number }) =>
  http.get<PageResult<Domain>>('/api/v1/domains', { params }).then(r => r.data)

export const getDomain = (id: number) =>
  http.get<Domain>(`/api/v1/domains/${id}`).then(r => r.data)

export const createDomain = (data: Partial<Domain>) =>
  http.post<Domain>('/api/v1/domains', data).then(r => r.data)

export const updateDomain = (id: number, data: Partial<Domain>) =>
  http.put<Domain>(`/api/v1/domains/${id}`, data).then(r => r.data)

export const deleteDomain = (id: number) =>
  http.delete(`/api/v1/domains/${id}`).then(() => undefined)

// ---- Services ----
export const listServices = (params?: { q?: string; page?: number; size?: number; domainId?: number }) =>
  http.get<PageResult<ServiceAsset>>('/api/v1/services', { params }).then(r => r.data)

export const getService = (id: number) =>
  http.get<ServiceAsset>(`/api/v1/services/${id}`).then(r => r.data)

export const createService = (data: Partial<ServiceAsset>) =>
  http.post<ServiceAsset>('/api/v1/services', data).then(r => r.data)

export const updateService = (id: number, data: Partial<ServiceAsset>) =>
  http.put<ServiceAsset>(`/api/v1/services/${id}`, data).then(r => r.data)

export const deleteService = (id: number) =>
  http.delete(`/api/v1/services/${id}`).then(() => undefined)

export const listServicesByDomain = (domainId: number) =>
  http.get<ServiceAsset[]>(`/api/v1/services/by-domain/${domainId}`).then(r => r.data)

// ---- APIs ----
export const listApis = (params?: { q?: string; page?: number; size?: number; serviceId?: number }) =>
  http.get<PageResult<ApiAsset>>('/api/v1/apis', { params }).then(r => r.data)

export const getApi = (id: number) =>
  http.get<ApiAsset>(`/api/v1/apis/${id}`).then(r => r.data)

export const createApi = (data: Partial<ApiAsset>) =>
  http.post<ApiAsset>('/api/v1/apis', data).then(r => r.data)

export const updateApi = (id: number, data: Partial<ApiAsset>) =>
  http.put<ApiAsset>(`/api/v1/apis/${id}`, data).then(r => r.data)

export const deleteApi = (id: number) =>
  http.delete(`/api/v1/apis/${id}`).then(() => undefined)

// ---- DB Tables ----
export const listDbTables = (params?: { q?: string; page?: number; size?: number; serviceId?: number }) =>
  http.get<PageResult<DbTable>>('/api/v1/db-tables', { params }).then(r => r.data)

export const getDbTable = (id: number) =>
  http.get<DbTable>(`/api/v1/db-tables/${id}`).then(r => r.data)

export const createDbTable = (data: Partial<DbTable>) =>
  http.post<DbTable>('/api/v1/db-tables', data).then(r => r.data)

export const updateDbTable = (id: number, data: Partial<DbTable>) =>
  http.put<DbTable>(`/api/v1/db-tables/${id}`, data).then(r => r.data)

export const deleteDbTable = (id: number) =>
  http.delete(`/api/v1/db-tables/${id}`).then(() => undefined)

// ---- Tech Docs ----
export const listTechDocs = (params?: { q?: string; page?: number; size?: number }) =>
  http.get<PageResult<TechDoc>>('/api/v1/tech-docs', { params }).then(r => r.data)

export const getTechDoc = (id: number) =>
  http.get<TechDoc>(`/api/v1/tech-docs/${id}`).then(r => r.data)

export const createTechDoc = (data: Partial<TechDoc>) =>
  http.post<TechDoc>('/api/v1/tech-docs', data).then(r => r.data)

export const updateTechDoc = (id: number, data: Partial<TechDoc>) =>
  http.put<TechDoc>(`/api/v1/tech-docs/${id}`, data).then(r => r.data)

export const deleteTechDoc = (id: number) =>
  http.delete(`/api/v1/tech-docs/${id}`).then(() => undefined)

// ---- Code Paths ----
export const listCodePaths = (params?: { q?: string; page?: number; size?: number; serviceId?: number }) =>
  http.get<PageResult<CodePath>>('/api/v1/code-paths', { params }).then(r => r.data)

export const getCodePath = (id: number) =>
  http.get<CodePath>(`/api/v1/code-paths/${id}`).then(r => r.data)

export const createCodePath = (data: Partial<CodePath>) =>
  http.post<CodePath>('/api/v1/code-paths', data).then(r => r.data)

export const updateCodePath = (id: number, data: Partial<CodePath>) =>
  http.put<CodePath>(`/api/v1/code-paths/${id}`, data).then(r => r.data)

export const deleteCodePath = (id: number) =>
  http.delete(`/api/v1/code-paths/${id}`).then(() => undefined)

// ---- Relations ----
export const listRelations = (params: {
  sourceType?: EntityType
  sourceId?: number
  targetType?: EntityType
  targetId?: number
}) => http.get<AssetRelation[]>('/api/v1/relations', { params }).then(r => r.data)

export const createRelation = (data: Partial<AssetRelation>) =>
  http.post<AssetRelation>('/api/v1/relations', data).then(r => r.data)

export const deleteRelation = (id: number) =>
  http.delete(`/api/v1/relations/${id}`).then(() => undefined)

// ---- Search ----
export const search = (q: string) =>
  http
    .get<{ results: Array<{ entityType: EntityType; id: number; name: string }> }>('/api/v1/search', { params: { q } })
    .then(r => r.data)

// ---- Subgraph ----
export const getSubgraph = (type: EntityType, id: number) =>
  http.get<SubgraphResult>('/api/v1/graph/subgraph', { params: { type, id } }).then(r => r.data)

// ---- FeatureGroups ----
export const listFeatureGroups = (params?: { applicationId?: number; q?: string }) =>
  http.get<FeatureGroup[]>('/api/v1/feature-groups', { params }).then(r => r.data)

export const getFeatureGroup = (id: number) =>
  http.get<FeatureGroup>(`/api/v1/feature-groups/${id}`).then(r => r.data)

export const createFeatureGroup = (data: Partial<FeatureGroup>) =>
  http.post<FeatureGroup>('/api/v1/feature-groups', data).then(r => r.data)

export const updateFeatureGroup = (id: number, data: Partial<FeatureGroup>) =>
  http.put<FeatureGroup>(`/api/v1/feature-groups/${id}`, data).then(r => r.data)

export const deleteFeatureGroup = (id: number) =>
  http.delete(`/api/v1/feature-groups/${id}`).then(() => undefined)

// ---- Documents ----
export const listDocuments = (featureId: number) =>
  http.get<Document[]>('/api/v1/documents', { params: { featureId } }).then(r => r.data)

export const createDocument = (data: Partial<Document>) =>
  http.post<Document>('/api/v1/documents', data).then(r => r.data)

export const updateDocument = (id: number, data: Partial<Document>) =>
  http.put<Document>(`/api/v1/documents/${id}`, data).then(r => r.data)

export const deleteDocument = (id: number) =>
  http.delete(`/api/v1/documents/${id}`).then(() => undefined)

// ---- TechDocs (supports featureId / serviceId filter) ----
export const listTechDocsByFeature = (featureId: number) =>
  http.get<TechDoc[]>('/api/v1/tech-docs', { params: { featureId } }).then(r => r.data)

export const listTechDocsByService = (serviceId: number) =>
  http.get<TechDoc[]>('/api/v1/tech-docs', { params: { serviceId } }).then(r => r.data)

// ---- Swagger Import ----
export const swaggerPreview = (data: {
  sourceType: 'url' | 'json' | 'yaml'
  content: string
  serviceId: number
}) => http.post<SwaggerPreviewResponse>('/api/v1/import/swagger/preview', data).then(r => r.data)

export const swaggerConfirm = (data: SwaggerConfirmRequest) =>
  http.post<SwaggerConfirmResponse>('/api/v1/import/swagger/confirm', data).then(r => r.data)
