package com.dam.dto.graph;

import lombok.Data;

@Data
public class DependencyFeatureSummary {
    private Long featureId;
    private String name;
    private String summary;
    private String keyConstraints;
    private String skillFilePath;
}
