package com.dam.graph;

import lombok.*;
import org.springframework.data.neo4j.core.schema.Id;
import org.springframework.data.neo4j.core.schema.Node;
import org.springframework.data.neo4j.core.schema.Property;

@Node
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class AssetNode {

    @Id
    private String nodeId;    // "{entityType}_{pgId}" 如 "FEATURE_42"

    @Property
    private Long pgId;

    @Property
    private String entityType;

    @Property
    private String name;

    @Property
    private String summary;   // description 前100字

    @Property
    private Long groupId;
}
