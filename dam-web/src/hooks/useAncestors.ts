import { useQuery } from '@tanstack/react-query'
import type { EntityType } from '../types'
import {
  getProductLine,
  getApplication,
  getFeature,
  getPage,
  getRequirement,
  getDomain,
  getService,
  getApi,
  getDbTable,
  getTechDoc,
  getCodePath,
} from '../api/assets'

export interface AncestorItem {
  entityType: EntityType
  id: number
  name: string
  routeType: string
}

type AnyEntity = { id: number; [key: string]: unknown }

const GET_FN: Partial<Record<EntityType, (id: number) => Promise<AnyEntity>>> = {
  PRODUCT_LINE: id => getProductLine(id) as unknown as Promise<AnyEntity>,
  APPLICATION:  id => getApplication(id) as unknown as Promise<AnyEntity>,
  FEATURE:      id => getFeature(id) as unknown as Promise<AnyEntity>,
  PAGE:         id => getPage(id) as unknown as Promise<AnyEntity>,
  REQUIREMENT:  id => getRequirement(id) as unknown as Promise<AnyEntity>,
  DOMAIN:       id => getDomain(id) as unknown as Promise<AnyEntity>,
  SERVICE:      id => getService(id) as unknown as Promise<AnyEntity>,
  API:          id => getApi(id) as unknown as Promise<AnyEntity>,
  DB_TABLE:     id => getDbTable(id) as unknown as Promise<AnyEntity>,
  TECH_DOC:     id => getTechDoc(id) as unknown as Promise<AnyEntity>,
  CODE_PATH:    id => getCodePath(id) as unknown as Promise<AnyEntity>,
}

interface ParentMeta {
  parentType: EntityType
  getParentId: (entity: AnyEntity) => number | undefined
}

const PARENT_META: Partial<Record<EntityType, ParentMeta>> = {
  APPLICATION: { parentType: 'PRODUCT_LINE', getParentId: e => e.productLineId as number | undefined },
  FEATURE:     { parentType: 'APPLICATION',  getParentId: e => e.applicationId as number | undefined },
  PAGE:        { parentType: 'APPLICATION',  getParentId: e => e.applicationId as number | undefined },
  REQUIREMENT: { parentType: 'FEATURE',      getParentId: e => e.featureId as number | undefined },
  SERVICE:     { parentType: 'DOMAIN',       getParentId: e => e.domainId as number | undefined },
  API:         { parentType: 'SERVICE',      getParentId: e => e.serviceId as number | undefined },
  DB_TABLE:    { parentType: 'SERVICE',      getParentId: e => e.serviceId as number | undefined },
  CODE_PATH:   { parentType: 'SERVICE',      getParentId: e => e.serviceId as number | undefined },
}

function getEntityName(entityType: EntityType, entity: AnyEntity): string {
  if (entityType === 'API') {
    const method = entity.httpMethod as string | undefined
    const path = entity.path as string | undefined
    return [method, path].filter(Boolean).join(' ') || `#${entity.id}`
  }
  return (entity.title as string) || (entity.name as string) || `#${entity.id}`
}

async function fetchAncestorChain(entityType: EntityType, id: number): Promise<AncestorItem[]> {
  const chain: AncestorItem[] = []
  let currentType: EntityType = entityType
  let currentId = id

  while (true) {
    const getFn = GET_FN[currentType]
    if (!getFn) break
    const entity = await getFn(currentId)
    chain.push({
      entityType: currentType,
      id: currentId,
      name: getEntityName(currentType, entity),
      routeType: currentType.toLowerCase(),
    })
    const meta = PARENT_META[currentType]
    if (!meta) break
    const parentId = meta.getParentId(entity)
    if (!parentId) break
    currentType = meta.parentType
    currentId = parentId
  }

  return chain.reverse()
}

export function useAncestors(entityType: EntityType, id: number) {
  return useQuery({
    queryKey: ['ancestors', entityType, id],
    queryFn: () => fetchAncestorChain(entityType, id),
    enabled: !!entityType && !!id,
    staleTime: 30_000,
  })
}
