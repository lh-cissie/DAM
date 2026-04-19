package com.dam.service.skill;

import com.dam.entity.*;
import com.dam.entity.enums.EntityType;
import com.dam.entity.enums.RelationType;
import com.dam.repository.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.util.*;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class SkillTraversalService {

    private final FeatureRepository featureRepo;
    private final RequirementRepository requirementRepo;
    private final ApiRepository apiRepo;
    private final ServiceRepository serviceRepo;
    private final TechDocRepository techDocRepo;
    private final CodePathRepository codePathRepo;
    private final DbTableRepository dbTableRepo;
    private final PageRepository pageRepo;
    private final AssetRelationRepository assetRelationRepo;

    public SkillContext buildContext(Long featureId) {
        // Fetch the feature
        Feature feature = featureRepo.findById(featureId)
                .orElseThrow(() -> new com.dam.exception.BusinessException(404, "Feature not found: " + featureId, org.springframework.http.HttpStatus.NOT_FOUND));

        // ── 一次性加载所有出发自 FEATURE 的关系 ─────────────────────────────
        List<AssetRelation> outgoing = assetRelationRepo.findBySourceTypeAndSourceId(EntityType.FEATURE, featureId);

        // ── Requirements：优先从父子关系（requirement.featureId FK）加载，
        //    兼容旧式 REQUIREMENT -DEFINES-> FEATURE 关系
        List<Requirement> requirements = requirementRepo.findByFeatureId(featureId);
        if (requirements.isEmpty()) {
            // fallback: 找 REQUIREMENT -DEFINES-> FEATURE 入向关系
            requirements = assetRelationRepo.findByTargetTypeAndTargetId(EntityType.FEATURE, featureId)
                    .stream()
                    .filter(r -> r.getSourceType() == EntityType.REQUIREMENT
                            && r.getRelationType() == RelationType.DEFINES)
                    .map(r -> requirementRepo.findById(r.getSourceId()).orElse(null))
                    .filter(Objects::nonNull)
                    .collect(Collectors.toList());
        }

        // ── APIs：FEATURE -DESCRIBES-> API  OR  FEATURE -CALLS-> API ─────────
        Set<Long> apiIdSet = outgoing.stream()
                .filter(r -> r.getTargetType() == EntityType.API
                        && (r.getRelationType() == RelationType.DESCRIBES
                         || r.getRelationType() == RelationType.CALLS))
                .map(AssetRelation::getTargetId)
                .collect(Collectors.toSet());

        List<Api> apis = apiIdSet.stream()
                .map(id -> apiRepo.findById(id).orElse(null))
                .filter(Objects::nonNull)
                .collect(Collectors.toList());

        // ── DB Tables：FEATURE -DESCRIBES/READS/WRITES-> DB_TABLE（直链）
        //    + API -READS/WRITES-> DB_TABLE（间接链）
        Set<Long> dbTableIds = outgoing.stream()
                .filter(r -> r.getTargetType() == EntityType.DB_TABLE
                        && (r.getRelationType() == RelationType.DESCRIBES
                         || r.getRelationType() == RelationType.READS
                         || r.getRelationType() == RelationType.WRITES))
                .map(AssetRelation::getTargetId)
                .collect(Collectors.toSet());

        for (Long apiId : apiIdSet) {
            assetRelationRepo.findBySourceTypeAndSourceId(EntityType.API, apiId)
                    .stream()
                    .filter(r -> r.getTargetType() == EntityType.DB_TABLE
                            && (r.getRelationType() == RelationType.READS
                             || r.getRelationType() == RelationType.WRITES))
                    .forEach(r -> dbTableIds.add(r.getTargetId()));
        }

        List<DbTable> dbTables = dbTableIds.stream()
                .map(id -> dbTableRepo.findById(id).orElse(null))
                .filter(Objects::nonNull)
                .collect(Collectors.toList());

        // ── Services：FEATURE -DESCRIBES/DEPENDS_ON/CALLS-> SERVICE（直链）
        //    + 从 API.serviceId 间接推导
        Set<Long> serviceIds = outgoing.stream()
                .filter(r -> r.getTargetType() == EntityType.SERVICE)
                .map(AssetRelation::getTargetId)
                .collect(Collectors.toSet());

        apis.stream()
                .map(Api::getServiceId)
                .filter(Objects::nonNull)
                .forEach(serviceIds::add);

        List<com.dam.entity.Service> services = serviceIds.stream()
                .map(id -> serviceRepo.findById(id).orElse(null))
                .filter(Objects::nonNull)
                .collect(Collectors.toList());

        // ── Pages：PAGE -CALLS-> API（间接） ─────────────────────────────────
        List<Page> pages = new ArrayList<>();
        if (!apiIdSet.isEmpty()) {
            Set<Long> pageIds = new HashSet<>();
            for (Long apiId : apiIdSet) {
                assetRelationRepo.findByTargetTypeAndTargetId(EntityType.API, apiId)
                        .stream()
                        .filter(r -> r.getSourceType() == EntityType.PAGE
                                && r.getRelationType() == RelationType.CALLS)
                        .forEach(r -> pageIds.add(r.getSourceId()));
            }
            for (Long pageId : pageIds) {
                pageRepo.findById(pageId).ifPresent(pages::add);
            }
        }

        // ── TechDocs：TECH_DOC -DESCRIBES-> FEATURE（直接描述本 Feature）
        //    + TECH_DOC -DESCRIBES-> SERVICE（间接，通过关联服务）
        Set<Long> techDocIds = new HashSet<>();
        // 直接描述 FEATURE
        assetRelationRepo.findByTargetTypeAndTargetId(EntityType.FEATURE, featureId)
                .stream()
                .filter(r -> r.getSourceType() == EntityType.TECH_DOC
                        && r.getRelationType() == RelationType.DESCRIBES)
                .forEach(r -> techDocIds.add(r.getSourceId()));
        // 通过关联服务
        for (Long serviceId : serviceIds) {
            assetRelationRepo.findByTargetTypeAndTargetId(EntityType.SERVICE, serviceId)
                    .stream()
                    .filter(r -> r.getSourceType() == EntityType.TECH_DOC
                            && r.getRelationType() == RelationType.DESCRIBES)
                    .forEach(r -> techDocIds.add(r.getSourceId()));
        }
        List<TechDoc> techDocs = techDocIds.stream()
                .map(id -> techDocRepo.findById(id).orElse(null))
                .filter(Objects::nonNull)
                .collect(Collectors.toList());

        // ── CodePaths：MAPPED_TO 或归属于关联服务 ─────────────────────────────
        List<CodePath> codePaths = new ArrayList<>();
        for (Long serviceId : serviceIds) {
            codePaths.addAll(codePathRepo.findByServiceId(serviceId));
        }

        // ── Dependency Features：FEATURE -DEPENDS_ON-> FEATURE ────────────────
        List<SkillContext.DependencyFeatureSummary> dependencyFeatures = outgoing.stream()
                .filter(r -> r.getTargetType() == EntityType.FEATURE
                        && r.getRelationType() == RelationType.DEPENDS_ON)
                .map(r -> featureRepo.findById(r.getTargetId()).orElse(null))
                .filter(Objects::nonNull)
                .map(f -> SkillContext.DependencyFeatureSummary.builder()
                        .featureId(f.getId())
                        .featureName(f.getName())
                        .description(f.getDescription())
                        .build())
                .collect(Collectors.toList());

        return SkillContext.builder()
                .feature(feature)
                .requirements(requirements)
                .apis(apis)
                .services(services)
                .techDocs(techDocs)
                .codePaths(codePaths)
                .dbTables(dbTables)
                .pages(pages)
                .dependencyFeatures(dependencyFeatures)
                .build();
    }
}
