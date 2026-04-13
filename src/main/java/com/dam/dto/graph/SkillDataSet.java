package com.dam.dto.graph;

import com.dam.entity.*;
import lombok.Data;

import java.util.List;
import java.util.Map;

@Data
public class SkillDataSet {
    private List<Requirement> requirements;
    private List<Feature> features;
    private List<Api> apis;
    private Map<Long, String> serviceTechConstraints;
    private Map<Long, String> apiTechConstraints;
    private List<TechDoc> techDocs;
    private List<CodePath> codePaths;
    private List<DependencyFeatureSummary> dependencyFeatures;
}
