package com.dam.dto.graph;

import com.dam.entity.*;
import lombok.Data;

import java.util.List;

@Data
public class FeatureContextResult {

    // 第1层
    private Feature feature;
    private List<Requirement> requirements;
    private List<Api> apis;
    private List<Page> pages;

    // 第2层
    private List<DbTable> tables;
    private List<Service> services;
    private List<TechDoc> techDocs;
    private List<CodePath> codePaths;

    // 第3层
    private List<DependencyFeatureSummary> dependencyFeatures;
}
