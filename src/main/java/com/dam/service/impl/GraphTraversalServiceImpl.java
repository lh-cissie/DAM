package com.dam.service.impl;

import com.dam.dto.graph.*;
import com.dam.entity.*;
import com.dam.entity.enums.EntityType;
import com.dam.entity.enums.RelationType;
import com.dam.repository.*;
import com.dam.service.GraphTraversalService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.neo4j.core.Neo4jClient;
import org.springframework.stereotype.Service;

import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class GraphTraversalServiceImpl implements GraphTraversalService {

    private final Neo4jClient neo4jClient;
    private final AssetRelationRepository assetRelationRepository;
    private final ProductLineRepository productLineRepository;
    private final ApplicationRepository applicationRepository;
    private final DomainRepository domainRepository;
    private final FeatureRepository featureRepository;
    private final RequirementRepository requirementRepository;
    private final ApiRepository apiRepository;
    private final PageRepository pageRepository;
    private final ServiceRepository serviceRepository;
    private final DbTableRepository dbTableRepository;
    private final TechDocRepository techDocRepository;
    private final CodePathRepository codePathRepository;

    // ---- SubGraph ----

    @Override
    public SubgraphResult getSubgraph(EntityType type, Long id) {
        String nodeId = type.name() + "_" + id;
        Set<String> visitedNodes = new LinkedHashSet<>();
        List<Map<String, Object>> edges = new ArrayList<>();

        // Outgoing
        List<AssetRelation> outgoing = assetRelationRepository.findBySourceTypeAndSourceId(type, id);
        // Incoming
        List<AssetRelation> incoming = assetRelationRepository.findByTargetTypeAndTargetId(type, id);

        visitedNodes.add(nodeId);
        for (AssetRelation rel : outgoing) {
            String target = rel.getTargetType().name() + "_" + rel.getTargetId();
            visitedNodes.add(target);
            edges.add(buildEdge(nodeId, target, rel));
        }
        for (AssetRelation rel : incoming) {
            String source = rel.getSourceType().name() + "_" + rel.getSourceId();
            visitedNodes.add(source);
            edges.add(buildEdge(source, nodeId, rel));
        }

        List<Map<String, Object>> nodes = visitedNodes.stream()
                .map(this::buildNodeMap)
                .collect(Collectors.toList());

        SubgraphResult result = new SubgraphResult();
        result.setNodes(nodes);
        result.setEdges(edges);
        return result;
    }

    // ---- Upstream (who points to this node) ----

    @Override
    public List<NodeRef> getUpstream(EntityType type, Long id, int depth) {
        int safeDepth = Math.min(depth, 3);
        try {
            String nodeId = type.name() + "_" + id;
            String cypher = """
                    MATCH path = (upstream)-[:RELATES*1..%d]->(n {nodeId: $nodeId})
                    UNWIND nodes(path) AS node
                    RETURN DISTINCT node.nodeId AS nodeId, node.entityType AS entityType,
                           node.pgId AS pgId, node.name AS name
                    LIMIT 200
                    """.formatted(safeDepth);

            return neo4jClient.query(cypher)
                    .bind(nodeId).to("nodeId")
                    .fetch().all()
                    .stream()
                    .map(row -> new NodeRef(
                            (String) row.get("entityType"),
                            toLong(row.get("pgId")),
                            (String) row.get("nodeId"),
                            (String) row.get("name")))
                    .collect(Collectors.toList());
        } catch (Exception e) {
            log.warn("Neo4j upstream query failed for [{}_{}]: {}", type, id, e.getMessage());
            return Collections.emptyList();
        }
    }

    // ---- Downstream (this node points to whom) ----

    @Override
    public List<NodeRef> getDownstream(EntityType type, Long id, int depth) {
        int safeDepth = Math.min(depth, 3);
        try {
            String nodeId = type.name() + "_" + id;
            String cypher = """
                    MATCH path = (n {nodeId: $nodeId})-[:RELATES*1..%d]->(downstream)
                    UNWIND nodes(path) AS node
                    RETURN DISTINCT node.nodeId AS nodeId, node.entityType AS entityType,
                           node.pgId AS pgId, node.name AS name
                    LIMIT 200
                    """.formatted(safeDepth);

            return neo4jClient.query(cypher)
                    .bind(nodeId).to("nodeId")
                    .fetch().all()
                    .stream()
                    .map(row -> new NodeRef(
                            (String) row.get("entityType"),
                            toLong(row.get("pgId")),
                            (String) row.get("nodeId"),
                            (String) row.get("name")))
                    .collect(Collectors.toList());
        } catch (Exception e) {
            log.warn("Neo4j downstream query failed for [{}_{}]: {}", type, id, e.getMessage());
            return Collections.emptyList();
        }
    }

    // ---- Neighbors ----

    @Override
    public List<NodeRef> getNeighbors(EntityType type, Long id, int depth) {
        int safeDepth = Math.min(depth, 3);
        try {
            String nodeId = type.name() + "_" + id;
            String cypher = """
                    MATCH path = (n {nodeId: $nodeId})-[:RELATES*1..%d]-(neighbor)
                    UNWIND nodes(path) AS node
                    RETURN DISTINCT node.nodeId AS nodeId, node.entityType AS entityType,
                           node.pgId AS pgId, node.name AS name
                    LIMIT 200
                    """.formatted(safeDepth);

            return neo4jClient.query(cypher)
                    .bind(nodeId).to("nodeId")
                    .fetch().all()
                    .stream()
                    .map(row -> new NodeRef(
                            (String) row.get("entityType"),
                            toLong(row.get("pgId")),
                            (String) row.get("nodeId"),
                            (String) row.get("name")))
                    .collect(Collectors.toList());
        } catch (Exception e) {
            log.warn("Neo4j neighbors query failed for [{}_{}]: {}", type, id, e.getMessage());
            return Collections.emptyList();
        }
    }

    // ---- Full Graph ----

    @Override
    public SubgraphResult getFullGraph(List<Long> groupIds, List<String> entityTypes, int maxNodes) {
        List<AssetRelation> allRelations = assetRelationRepository.findAll();

        Set<String> nodeIdSet = new LinkedHashSet<>();
        List<Map<String, Object>> edges = new ArrayList<>();

        for (AssetRelation rel : allRelations) {
            String sType = rel.getSourceType().name();
            String tType = rel.getTargetType().name();

            boolean sourceMatch = (entityTypes == null || entityTypes.isEmpty() || entityTypes.contains(sType));
            boolean targetMatch = (entityTypes == null || entityTypes.isEmpty() || entityTypes.contains(tType));

            if (!sourceMatch && !targetMatch) continue;

            String sourceNodeId = sType + "_" + rel.getSourceId();
            String targetNodeId = tType + "_" + rel.getTargetId();
            nodeIdSet.add(sourceNodeId);
            nodeIdSet.add(targetNodeId);
            edges.add(buildEdge(sourceNodeId, targetNodeId, rel));

            if (nodeIdSet.size() >= maxNodes) break;
        }

        List<Map<String, Object>> nodes = nodeIdSet.stream()
                .map(this::buildNodeMap)
                .collect(Collectors.toList());

        SubgraphResult result = new SubgraphResult();
        result.setNodes(nodes);
        result.setEdges(edges);
        return result;
    }

    // ---- Feature Context (multi-layer traversal) ----

    @Override
    public FeatureContextResult traverseFromFeature(Long featureId) {
        FeatureContextResult result = new FeatureContextResult();

        // Layer 1: Feature itself
        Feature feature = featureRepository.findById(featureId).orElse(null);
        result.setFeature(feature);

        // Layer 1: Requirements - find relations where source=REQUIREMENT, target=FEATURE, targetId=featureId
        List<AssetRelation> reqRels = assetRelationRepository
                .findByTargetTypeAndTargetId(EntityType.FEATURE, featureId)
                .stream()
                .filter(r -> r.getSourceType() == EntityType.REQUIREMENT)
                .collect(Collectors.toList());
        List<Long> reqIds = reqRels.stream().map(AssetRelation::getSourceId).distinct().collect(Collectors.toList());
        List<Requirement> requirements = reqIds.isEmpty()
                ? requirementRepository.findByFeatureId(featureId)
                : requirementRepository.findAllById(reqIds);
        result.setRequirements(requirements);

        // Layer 1: APIs - find FEATURE CALLS API
        List<AssetRelation> apiRels = assetRelationRepository
                .findBySourceTypeAndSourceId(EntityType.FEATURE, featureId)
                .stream()
                .filter(r -> r.getTargetType() == EntityType.API)
                .collect(Collectors.toList());
        List<Long> apiIds = apiRels.stream().map(AssetRelation::getTargetId).distinct().collect(Collectors.toList());
        List<Api> apis = apiIds.isEmpty()
                ? Collections.emptyList()
                : apiRepository.findAllById(apiIds);
        result.setApis(apis);

        // Layer 1: Pages - find PAGE CALLS API where the API is also linked to this Feature
        Set<Long> apiIdSet = new HashSet<>(apiIds);
        List<Long> pageIds = new ArrayList<>();
        for (Long apiId : apiIds) {
            assetRelationRepository.findByTargetTypeAndTargetId(EntityType.API, apiId)
                    .stream()
                    .filter(r -> r.getSourceType() == EntityType.PAGE)
                    .map(AssetRelation::getSourceId)
                    .forEach(pageIds::add);
        }
        List<Page> pages = pageIds.isEmpty()
                ? Collections.emptyList()
                : pageRepository.findAllById(pageIds.stream().distinct().collect(Collectors.toList()));
        result.setPages(pages);

        // Layer 2: Services (APIs belong to services via serviceId)
        List<Long> serviceIds = apis.stream()
                .map(Api::getServiceId)
                .filter(Objects::nonNull)
                .distinct()
                .collect(Collectors.toList());
        List<com.dam.entity.Service> services = serviceIds.isEmpty()
                ? Collections.emptyList()
                : serviceRepository.findAllById(serviceIds);
        result.setServices(services);

        // Layer 2: DbTables - APIs READS/WRITES DB_TABLE
        List<Long> tableIds = new ArrayList<>();
        for (Long apiId : apiIds) {
            assetRelationRepository.findBySourceTypeAndSourceId(EntityType.API, apiId)
                    .stream()
                    .filter(r -> r.getTargetType() == EntityType.DB_TABLE)
                    .map(AssetRelation::getTargetId)
                    .forEach(tableIds::add);
        }
        List<DbTable> tables = tableIds.isEmpty()
                ? Collections.emptyList()
                : dbTableRepository.findAllById(tableIds.stream().distinct().collect(Collectors.toList()));
        result.setTables(tables);

        // Layer 2: TechDocs - DESCRIBES edge (source=TECH_DOC, target=SERVICE or FEATURE)
        List<Long> techDocIds = new ArrayList<>();
        for (Long svcId : serviceIds) {
            assetRelationRepository.findByTargetTypeAndTargetId(EntityType.SERVICE, svcId)
                    .stream()
                    .filter(r -> r.getSourceType() == EntityType.TECH_DOC)
                    .map(AssetRelation::getSourceId)
                    .forEach(techDocIds::add);
        }
        assetRelationRepository.findByTargetTypeAndTargetId(EntityType.FEATURE, featureId)
                .stream()
                .filter(r -> r.getSourceType() == EntityType.TECH_DOC)
                .map(AssetRelation::getSourceId)
                .forEach(techDocIds::add);
        List<TechDoc> techDocs = techDocIds.isEmpty()
                ? Collections.emptyList()
                : techDocRepository.findAllById(techDocIds.stream().distinct().collect(Collectors.toList()));
        result.setTechDocs(techDocs);

        // Layer 2: CodePaths - service MAPPED_TO code paths
        List<Long> codePathIds = new ArrayList<>();
        for (Long svcId : serviceIds) {
            codePathRepository.findByServiceId(svcId)
                    .stream()
                    .map(CodePath::getId)
                    .forEach(codePathIds::add);
        }
        List<CodePath> codePaths = codePathIds.isEmpty()
                ? Collections.emptyList()
                : codePathRepository.findAllById(codePathIds.stream().distinct().collect(Collectors.toList()));
        result.setCodePaths(codePaths);

        // Layer 3: Dependency Features - FEATURE DEPENDS_ON FEATURE
        List<AssetRelation> depRels = assetRelationRepository
                .findBySourceTypeAndSourceId(EntityType.FEATURE, featureId)
                .stream()
                .filter(r -> r.getTargetType() == EntityType.FEATURE)
                .collect(Collectors.toList());
        List<DependencyFeatureSummary> depSummaries = new ArrayList<>();
        for (AssetRelation depRel : depRels) {
            featureRepository.findById(depRel.getTargetId()).ifPresent(depFeature -> {
                DependencyFeatureSummary summary = new DependencyFeatureSummary();
                summary.setFeatureId(depFeature.getId());
                summary.setName(depFeature.getName());
                summary.setSummary(truncate(depFeature.getDescription(), 100));
                depSummaries.add(summary);
            });
        }
        result.setDependencyFeatures(depSummaries);

        return result;
    }

    // ---- SkillDataSet collection ----

    @Override
    public SkillDataSet collectSkillData(List<NodeRef> nodes) {
        SkillDataSet dataset = new SkillDataSet();

        List<Long> featureIds = filterIds(nodes, "FEATURE");
        List<Long> reqIds = filterIds(nodes, "REQUIREMENT");
        List<Long> apiIds = filterIds(nodes, "API");
        List<Long> serviceIds = filterIds(nodes, "SERVICE");
        List<Long> techDocIds = filterIds(nodes, "TECH_DOC");
        List<Long> codePathIds = filterIds(nodes, "CODE_PATH");

        dataset.setFeatures(featureIds.isEmpty() ? Collections.emptyList() : featureRepository.findAllById(featureIds));
        dataset.setRequirements(reqIds.isEmpty() ? Collections.emptyList() : requirementRepository.findAllById(reqIds));
        dataset.setApis(apiIds.isEmpty() ? Collections.emptyList() : apiRepository.findAllById(apiIds));
        dataset.setTechDocs(techDocIds.isEmpty() ? Collections.emptyList() : techDocRepository.findAllById(techDocIds));
        dataset.setCodePaths(codePathIds.isEmpty() ? Collections.emptyList() : codePathRepository.findAllById(codePathIds));

        // Service tech constraints map
        Map<Long, String> serviceTechMap = new LinkedHashMap<>();
        if (!serviceIds.isEmpty()) {
            serviceRepository.findAllById(serviceIds).forEach(svc ->
                    serviceTechMap.put(svc.getId(), svc.getTechConstraints()));
        }
        dataset.setServiceTechConstraints(serviceTechMap);

        // API tech constraints map
        Map<Long, String> apiTechMap = new LinkedHashMap<>();
        dataset.getApis().forEach(api -> apiTechMap.put(api.getId(), api.getTechConstraints()));
        dataset.setApiTechConstraints(apiTechMap);

        // Dependency feature summaries for all features
        List<DependencyFeatureSummary> depSummaries = new ArrayList<>();
        for (Long fId : featureIds) {
            assetRelationRepository.findBySourceTypeAndSourceId(EntityType.FEATURE, fId)
                    .stream()
                    .filter(r -> r.getTargetType() == EntityType.FEATURE)
                    .forEach(rel -> featureRepository.findById(rel.getTargetId()).ifPresent(depF -> {
                        DependencyFeatureSummary s = new DependencyFeatureSummary();
                        s.setFeatureId(depF.getId());
                        s.setName(depF.getName());
                        s.setSummary(truncate(depF.getDescription(), 100));
                        depSummaries.add(s);
                    }));
        }
        dataset.setDependencyFeatures(depSummaries);

        return dataset;
    }

    // ---- Private helpers ----

    private Map<String, Object> buildNodeMap(String nodeId) {
        // nodeId format: "ENTITY_TYPE_<id>", e.g. "PRODUCT_LINE_3", "DB_TABLE_1"
        // Must split at the LAST underscore to handle multi-word entity types
        int lastUnderscore = nodeId.lastIndexOf('_');
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", nodeId);
        if (lastUnderscore < 0) {
            map.put("entityType", nodeId);
            map.put("name", nodeId);
            return map;
        }
        String entityType = nodeId.substring(0, lastUnderscore);
        String idStr = nodeId.substring(lastUnderscore + 1);
        map.put("entityType", entityType);
        try {
            long pgId = Long.parseLong(idStr);
            map.put("pgId", pgId);
            map.put("name", resolveAssetName(entityType, pgId));
        } catch (NumberFormatException ignored) {
            map.put("pgId", idStr);
        }
        return map;
    }

    private String resolveAssetName(String entityType, long pgId) {
        try {
            String name = switch (entityType) {
                case "PRODUCT_LINE" -> productLineRepository.findById(pgId).map(ProductLine::getName).orElse(null);
                case "APPLICATION"  -> applicationRepository.findById(pgId).map(Application::getName).orElse(null);
                case "DOMAIN"       -> domainRepository.findById(pgId).map(Domain::getName).orElse(null);
                case "SERVICE"      -> serviceRepository.findById(pgId).map(com.dam.entity.Service::getName).orElse(null);
                case "FEATURE"      -> featureRepository.findById(pgId).map(Feature::getName).orElse(null);
                case "PAGE"         -> pageRepository.findById(pgId).map(Page::getName).orElse(null);
                case "REQUIREMENT"  -> requirementRepository.findById(pgId).map(Requirement::getTitle).orElse(null);
                case "API"          -> apiRepository.findById(pgId).map(a -> a.getName() != null ? a.getName() : a.getHttpMethod() + " " + a.getPath()).orElse(null);
                case "DB_TABLE"     -> dbTableRepository.findById(pgId).map(DbTable::getName).orElse(null);
                case "TECH_DOC"     -> techDocRepository.findById(pgId).map(TechDoc::getTitle).orElse(null);
                case "CODE_PATH"    -> codePathRepository.findById(pgId).map(c -> c.getRepoName() + "/" + c.getFilePath()).orElse(null);
                default             -> null;
            };
            return name != null ? name : entityType + "#" + pgId;
        } catch (Exception e) {
            return entityType + "#" + pgId;
        }
    }

    private Map<String, Object> buildEdge(String source, String target, AssetRelation rel) {
        Map<String, Object> edge = new LinkedHashMap<>();
        edge.put("id", "edge_" + rel.getId());
        edge.put("source", source);
        edge.put("target", target);
        edge.put("relationType", rel.getRelationType().name());
        if (rel.getNote() != null) edge.put("note", rel.getNote());
        return edge;
    }

    private List<Long> filterIds(List<NodeRef> nodes, String entityType) {
        return nodes.stream()
                .filter(n -> entityType.equals(n.getEntityType()))
                .map(NodeRef::getPgId)
                .filter(Objects::nonNull)
                .distinct()
                .collect(Collectors.toList());
    }

    private String truncate(String text, int maxLen) {
        if (text == null) return null;
        return text.length() <= maxLen ? text : text.substring(0, maxLen);
    }

    private Long toLong(Object val) {
        if (val == null) return null;
        if (val instanceof Long l) return l;
        if (val instanceof Number n) return n.longValue();
        try {
            return Long.parseLong(val.toString());
        } catch (Exception e) {
            return null;
        }
    }
}
