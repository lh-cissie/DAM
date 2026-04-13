package com.dam.graph;

import lombok.*;
import org.springframework.data.neo4j.core.schema.RelationshipId;
import org.springframework.data.neo4j.core.schema.RelationshipProperties;
import org.springframework.data.neo4j.core.schema.TargetNode;

@RelationshipProperties
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class AssetRelationship {

    @RelationshipId
    private Long id;

    private String relationType;
    private String note;
    private Long pgRelationId;

    @TargetNode
    private AssetNode target;
}
