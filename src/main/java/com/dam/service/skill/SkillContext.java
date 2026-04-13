package com.dam.service.skill;

import com.dam.entity.*;
import lombok.Builder;
import lombok.Data;

import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

@Data
@Builder
public class SkillContext {

    private Feature feature;
    private List<Requirement> requirements;
    private List<Api> apis;
    private List<com.dam.entity.Service> services;
    private List<TechDoc> techDocs;
    private List<CodePath> codePaths;
    private List<DbTable> dbTables;
    private List<Page> pages;
    private List<DependencyFeatureSummary> dependencyFeatures;

    @Data
    @Builder
    public static class DependencyFeatureSummary {
        private Long featureId;
        private String featureName;
        private String description;
    }

    /**
     * Filter context by included API and table IDs.
     */
    public SkillContext withFilter(Set<Long> includedApiIds, Set<Long> includedTableIds) {
        List<Api> filteredApis = (includedApiIds == null || includedApiIds.isEmpty())
                ? apis
                : apis.stream().filter(a -> includedApiIds.contains(a.getId())).collect(Collectors.toList());

        List<DbTable> filteredTables = (includedTableIds == null || includedTableIds.isEmpty())
                ? dbTables
                : dbTables.stream().filter(t -> includedTableIds.contains(t.getId())).collect(Collectors.toList());

        return SkillContext.builder()
                .feature(this.feature)
                .requirements(this.requirements)
                .apis(filteredApis)
                .services(this.services)
                .techDocs(this.techDocs)
                .codePaths(this.codePaths)
                .dbTables(filteredTables)
                .pages(this.pages)
                .dependencyFeatures(this.dependencyFeatures)
                .build();
    }
}
