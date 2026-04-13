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

        // Layer 1: Requirements (DEFINES edge: REQUIREMENT -DEFINES-> FEATURE)
        List<AssetRelation> definesRelations = assetRelationRepo.findByTargetTypeAndTargetId(EntityType.FEATURE, featureId)
                .stream()
                .filter(r -> r.getSourceType() == EntityType.REQUIREMENT && r.getRelationType() == RelationType.DEFINES)
                .collect(Collectors.toList());

        List<Requirement> requirements = definesRelations.stream()
                .map(r -> requirementRepo.findById(r.getSourceId()).orElse(null))
                .filter(Objects::nonNull)
                .collect(Collectors.toList());

        // Layer 1: APIs called by this feature (FEATURE -CALLS-> API)
        List<AssetRelation> featureCallsApiRelations = assetRelationRepo.findBySourceTypeAndSourceId(EntityType.FEATURE, featureId)
                .stream()
                .filter(r -> r.getTargetType() == EntityType.API && r.getRelationType() == RelationType.CALLS)
                .collect(Collectors.toList());

        List<Long> apiIds = featureCallsApiRelations.stream()
                .map(AssetRelation::getTargetId)
                .distinct()
                .collect(Collectors.toList());

        List<Api> apis = apiIds.stream()
                .map(id -> apiRepo.findById(id).orElse(null))
                .filter(Objects::nonNull)
                .collect(Collectors.toList());

        // Layer 1: Pages that call these APIs (PAGE -CALLS-> API)
        Set<Long> apiIdSet = new HashSet<>(apiIds);
        List<Page> pages = new ArrayList<>();
        if (!apiIdSet.isEmpty()) {
            // Find all PAGE -> API CALLS relations
            Set<Long> pageIds = new HashSet<>();
            for (Long apiId : apiIds) {
                assetRelationRepo.findByTargetTypeAndTargetId(EntityType.API, apiId)
                        .stream()
                        .filter(r -> r.getSourceType() == EntityType.PAGE && r.getRelationType() == RelationType.CALLS)
                        .forEach(r -> pageIds.add(r.getSourceId()));
            }
            for (Long pageId : pageIds) {
                pageRepo.findById(pageId).ifPresent(pages::add);
            }
        }

        // Layer 2: Services owning those APIs + DbTables read/written by those APIs
        Set<Long> serviceIds = apis.stream()
                .map(Api::getServiceId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());

        List<com.dam.entity.Service> services = serviceIds.stream()
                .map(id -> serviceRepo.findById(id).orElse(null))
                .filter(Objects::nonNull)
                .collect(Collectors.toList());

        // DbTables: APIs -READS/WRITES-> DB_TABLE
        Set<Long> dbTableIds = new HashSet<>();
        for (Long apiId : apiIds) {
            assetRelationRepo.findBySourceTypeAndSourceId(EntityType.API, apiId)
                    .stream()
                    .filter(r -> r.getTargetType() == EntityType.DB_TABLE
                            && (r.getRelationType() == RelationType.READS || r.getRelationType() == RelationType.WRITES))
                    .forEach(r -> dbTableIds.add(r.getTargetId()));
        }
        List<DbTable> dbTables = dbTableIds.stream()
                .map(id -> dbTableRepo.findById(id).orElse(null))
                .filter(Objects::nonNull)
                .collect(Collectors.toList());

        // Layer 2: TechDocs DESCRIBES any of the services (SERVICE -DESCRIBES/DESCRIBED_BY relationship)
        Set<Long> techDocIds = new HashSet<>();
        for (Long serviceId : serviceIds) {
            // TECH_DOC -DESCRIBES-> SERVICE or SERVICE is target
            assetRelationRepo.findByTargetTypeAndTargetId(EntityType.SERVICE, serviceId)
                    .stream()
                    .filter(r -> r.getSourceType() == EntityType.TECH_DOC && r.getRelationType() == RelationType.DESCRIBES)
                    .forEach(r -> techDocIds.add(r.getSourceId()));
        }
        List<TechDoc> techDocs = techDocIds.stream()
                .map(id -> techDocRepo.findById(id).orElse(null))
                .filter(Objects::nonNull)
                .collect(Collectors.toList());

        // Layer 2: CodePaths MAPPED_TO any of the services
        List<CodePath> codePaths = new ArrayList<>();
        for (Long serviceId : serviceIds) {
            codePaths.addAll(codePathRepo.findByServiceId(serviceId));
        }

        // Layer 3: Dependency features (FEATURE -DEPENDS_ON-> FEATURE)
        List<AssetRelation> dependsOnRelations = assetRelationRepo.findBySourceTypeAndSourceId(EntityType.FEATURE, featureId)
                .stream()
                .filter(r -> r.getTargetType() == EntityType.FEATURE && r.getRelationType() == RelationType.DEPENDS_ON)
                .collect(Collectors.toList());

        List<SkillContext.DependencyFeatureSummary> dependencyFeatures = dependsOnRelations.stream()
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
