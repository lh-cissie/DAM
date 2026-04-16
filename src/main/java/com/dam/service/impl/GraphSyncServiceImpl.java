package com.dam.service.impl;

import com.dam.entity.*;
import com.dam.entity.enums.EntityType;
import com.dam.event.AssetChangedEvent;
import com.dam.graph.AssetNode;
import com.dam.graph.AssetNodeRepository;
import com.dam.repository.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.neo4j.driver.Driver;
import org.springframework.context.event.EventListener;
import org.springframework.data.neo4j.core.Neo4jClient;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.dam.service.GraphSyncService;

import java.util.List;

@Service
@RequiredArgsConstructor
@Slf4j
public class GraphSyncServiceImpl implements GraphSyncService {

    private final AssetNodeRepository assetNodeRepository;
    private final Neo4jClient neo4jClient;

    // JPA Repositories
    private final ProductLineRepository productLineRepository;
    private final ApplicationRepository applicationRepository;
    private final FeatureRepository featureRepository;
    private final RequirementRepository requirementRepository;
    private final ApiRepository apiRepository;
    private final PageRepository pageRepository;
    private final DomainRepository domainRepository;
    private final ServiceRepository serviceRepository;
    private final DbTableRepository dbTableRepository;
    private final TechDocRepository techDocRepository;
    private final CodePathRepository codePathRepository;
    private final AssetRelationRepository assetRelationRepository;
    private final FeatureGroupRepository featureGroupRepository;
    private final DocumentRepository documentRepository;

    @Override
    public void syncNode(EntityType type, Long pgId) {
        try {
            AssetNode node = buildNode(type, pgId);
            if (node != null) {
                assetNodeRepository.save(node);
                log.debug("Synced Neo4j node: {}", node.getNodeId());
            }
        } catch (Exception e) {
            log.warn("Failed to sync Neo4j node [{}_{}]: {}", type, pgId, e.getMessage());
        }
    }

    @Override
    public void deleteNode(EntityType type, Long pgId) {
        try {
            assetNodeRepository.deleteByPgIdAndEntityType(pgId, type.name());
            log.debug("Deleted Neo4j node: {}_{}", type, pgId);
        } catch (Exception e) {
            log.warn("Failed to delete Neo4j node [{}_{}]: {}", type, pgId, e.getMessage());
        }
    }

    @Override
    public void syncRelation(Long pgRelationId) {
        try {
            AssetRelation rel = assetRelationRepository.findById(pgRelationId).orElse(null);
            if (rel == null) {
                log.warn("AssetRelation not found: {}", pgRelationId);
                return;
            }
            String sourceNodeId = rel.getSourceType().name() + "_" + rel.getSourceId();
            String targetNodeId = rel.getTargetType().name() + "_" + rel.getTargetId();
            String relType = rel.getRelationType().name();

            String cypher = "MERGE (s:AssetNode {nodeId: $sourceId}) " +
                    "MERGE (t:AssetNode {nodeId: $targetId}) " +
                    "MERGE (s)-[r:RELATES {pgRelationId: $pgRelId}]->(t) " +
                    "SET r.relationType = $relType, r.note = $note";

            neo4jClient.query(cypher)
                    .bind(sourceNodeId).to("sourceId")
                    .bind(targetNodeId).to("targetId")
                    .bind(pgRelationId).to("pgRelId")
                    .bind(relType).to("relType")
                    .bind(rel.getNote()).to("note")
                    .run();
            log.debug("Synced Neo4j relation: {} -> {} [{}]", sourceNodeId, targetNodeId, relType);
        } catch (Exception e) {
            log.warn("Failed to sync Neo4j relation [{}]: {}", pgRelationId, e.getMessage());
        }
    }

    @Override
    public void deleteRelation(Long pgRelationId) {
        try {
            String cypher = "MATCH ()-[r:RELATES {pgRelationId: $pgRelId}]->() DELETE r";
            neo4jClient.query(cypher)
                    .bind(pgRelationId).to("pgRelId")
                    .run();
            log.debug("Deleted Neo4j relation with pgRelationId: {}", pgRelationId);
        } catch (Exception e) {
            log.warn("Failed to delete Neo4j relation [{}]: {}", pgRelationId, e.getMessage());
        }
    }

    @Override
    @Transactional(transactionManager = "transactionManager", readOnly = true)
    public void rebuildAll() {
        try {
            log.info("Starting full Neo4j graph rebuild...");
            // Clear existing graph
            neo4jClient.query("MATCH (n) DETACH DELETE n").run();

            // Sync all nodes for each entity type
            syncAllProductLines();
            syncAllApplications();
            syncAllFeatures();
            syncAllRequirements();
            syncAllApis();
            syncAllPages();
            syncAllDomains();
            syncAllServices();
            syncAllDbTables();
            syncAllTechDocs();
            syncAllCodePaths();

            // Sync all relationships
            List<AssetRelation> allRelations = assetRelationRepository.findAll();
            for (AssetRelation rel : allRelations) {
                syncRelation(rel.getId());
            }

            log.info("Neo4j graph rebuild complete. Synced {} relations.", allRelations.size());
        } catch (Exception e) {
            log.error("Neo4j graph rebuild failed: {}", e.getMessage(), e);
        }
    }

    @EventListener
    @Async
    public void onAssetChanged(AssetChangedEvent event) {
        if ("DELETE".equals(event.getAction())) {
            deleteNode(event.getEntityType(), event.getEntityId());
        } else {
            syncNode(event.getEntityType(), event.getEntityId());
        }
    }

    // ---- Private helpers ----

    private AssetNode buildNode(EntityType type, Long pgId) {
        return switch (type) {
            case PRODUCT_LINE -> productLineRepository.findById(pgId)
                    .map(e -> AssetNode.builder()
                            .nodeId(type.name() + "_" + pgId)
                            .pgId(pgId)
                            .entityType(type.name())
                            .name(e.getName())
                            .summary(truncate(e.getDescription(), 100))
                            .groupId(e.getGroupId())
                            .build())
                    .orElse(null);
            case APPLICATION -> applicationRepository.findById(pgId)
                    .map(e -> AssetNode.builder()
                            .nodeId(type.name() + "_" + pgId)
                            .pgId(pgId)
                            .entityType(type.name())
                            .name(e.getName())
                            .summary(truncate(e.getDescription(), 100))
                            .groupId(e.getGroupId())
                            .build())
                    .orElse(null);
            case FEATURE -> featureRepository.findById(pgId)
                    .map(e -> AssetNode.builder()
                            .nodeId(type.name() + "_" + pgId)
                            .pgId(pgId)
                            .entityType(type.name())
                            .name(e.getName())
                            .summary(truncate(e.getDescription(), 100))
                            .groupId(e.getGroupId())
                            .build())
                    .orElse(null);
            case REQUIREMENT -> requirementRepository.findById(pgId)
                    .map(e -> AssetNode.builder()
                            .nodeId(type.name() + "_" + pgId)
                            .pgId(pgId)
                            .entityType(type.name())
                            .name(e.getTitle())
                            .summary(truncate(e.getContent(), 100))
                            .groupId(e.getGroupId())
                            .build())
                    .orElse(null);
            case API -> apiRepository.findById(pgId)
                    .map(e -> AssetNode.builder()
                            .nodeId(type.name() + "_" + pgId)
                            .pgId(pgId)
                            .entityType(type.name())
                            .name(e.getName() != null ? e.getName() : e.getHttpMethod() + " " + e.getPath())
                            .summary(truncate(e.getDescription(), 100))
                            .groupId(e.getGroupId())
                            .build())
                    .orElse(null);
            case PAGE -> pageRepository.findById(pgId)
                    .map(e -> AssetNode.builder()
                            .nodeId(type.name() + "_" + pgId)
                            .pgId(pgId)
                            .entityType(type.name())
                            .name(e.getName())
                            .summary(truncate(e.getDescription(), 100))
                            .groupId(e.getGroupId())
                            .build())
                    .orElse(null);
            case DOMAIN -> domainRepository.findById(pgId)
                    .map(e -> AssetNode.builder()
                            .nodeId(type.name() + "_" + pgId)
                            .pgId(pgId)
                            .entityType(type.name())
                            .name(e.getName())
                            .summary(truncate(e.getDescription(), 100))
                            .groupId(e.getGroupId())
                            .build())
                    .orElse(null);
            case SERVICE -> serviceRepository.findById(pgId)
                    .map(e -> AssetNode.builder()
                            .nodeId(type.name() + "_" + pgId)
                            .pgId(pgId)
                            .entityType(type.name())
                            .name(e.getName())
                            .summary(truncate(e.getDescription(), 100))
                            .groupId(e.getGroupId())
                            .build())
                    .orElse(null);
            case DB_TABLE -> dbTableRepository.findById(pgId)
                    .map(e -> AssetNode.builder()
                            .nodeId(type.name() + "_" + pgId)
                            .pgId(pgId)
                            .entityType(type.name())
                            .name(e.getName())
                            .summary(truncate(e.getDescription(), 100))
                            .groupId(e.getGroupId())
                            .build())
                    .orElse(null);
            case FEATURE_GROUP -> featureGroupRepository.findById(pgId)
                    .map(e -> AssetNode.builder()
                            .nodeId(type.name() + "_" + pgId)
                            .pgId(pgId)
                            .entityType(type.name())
                            .name(e.getName())
                            .summary(truncate(e.getDescription(), 100))
                            .build())
                    .orElse(null);
            case DOCUMENT -> documentRepository.findById(pgId)
                    .map(e -> AssetNode.builder()
                            .nodeId(type.name() + "_" + pgId)
                            .pgId(pgId)
                            .entityType(type.name())
                            .name(e.getTitle())
                            .build())
                    .orElse(null);
            case TECH_DOC -> techDocRepository.findById(pgId)
                    .map(e -> AssetNode.builder()
                            .nodeId(type.name() + "_" + pgId)
                            .pgId(pgId)
                            .entityType(type.name())
                            .name(e.getTitle())
                            .summary(truncate(e.getContent(), 100))
                            .build())
                    .orElse(null);
            case CODE_PATH -> codePathRepository.findById(pgId)
                    .map(e -> AssetNode.builder()
                            .nodeId(type.name() + "_" + pgId)
                            .pgId(pgId)
                            .entityType(type.name())
                            .name(e.getRepoName() + "/" + e.getFilePath())
                            .summary(truncate(e.getDescription(), 100))
                            .groupId(e.getGroupId())
                            .build())
                    .orElse(null);
        };
    }

    private String truncate(String text, int maxLen) {
        if (text == null) return null;
        return text.length() <= maxLen ? text : text.substring(0, maxLen);
    }

    private void syncAllProductLines() {
        productLineRepository.findAll().forEach(e -> syncNode(EntityType.PRODUCT_LINE, e.getId()));
    }

    private void syncAllApplications() {
        applicationRepository.findAll().forEach(e -> syncNode(EntityType.APPLICATION, e.getId()));
    }

    private void syncAllFeatures() {
        featureRepository.findAll().forEach(e -> syncNode(EntityType.FEATURE, e.getId()));
    }

    private void syncAllRequirements() {
        requirementRepository.findAll().forEach(e -> syncNode(EntityType.REQUIREMENT, e.getId()));
    }

    private void syncAllApis() {
        apiRepository.findAll().forEach(e -> syncNode(EntityType.API, e.getId()));
    }

    private void syncAllPages() {
        pageRepository.findAll().forEach(e -> syncNode(EntityType.PAGE, e.getId()));
    }

    private void syncAllDomains() {
        domainRepository.findAll().forEach(e -> syncNode(EntityType.DOMAIN, e.getId()));
    }

    private void syncAllServices() {
        serviceRepository.findAll().forEach(e -> syncNode(EntityType.SERVICE, e.getId()));
    }

    private void syncAllDbTables() {
        dbTableRepository.findAll().forEach(e -> syncNode(EntityType.DB_TABLE, e.getId()));
    }

    private void syncAllTechDocs() {
        techDocRepository.findAll().forEach(e -> syncNode(EntityType.TECH_DOC, e.getId()));
    }

    private void syncAllCodePaths() {
        codePathRepository.findAll().forEach(e -> syncNode(EntityType.CODE_PATH, e.getId()));
    }
}
