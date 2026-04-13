package com.dam.dto.graph;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class NodeRef {
    private String entityType;
    private Long pgId;
    private String nodeId; // entityType_pgId
    private String name;
}
