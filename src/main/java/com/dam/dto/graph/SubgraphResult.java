package com.dam.dto.graph;

import lombok.Data;

import java.util.List;
import java.util.Map;

@Data
public class SubgraphResult {
    private List<Map<String, Object>> nodes;
    private List<Map<String, Object>> edges;
}
