package com.dam.controller;

import com.dam.common.ApiResponse;
import com.dam.dto.graph.NodeRef;
import com.dam.dto.graph.SkillDataSet;
import com.dam.entity.enums.EntityType;
import com.dam.graph.AssetNodeRepository;
import com.dam.security.AuthUser;
import com.dam.service.GraphTraversalService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@Tag(name = "Skill Data", description = "Skill 导出数据聚合接口")
@RestController
@RequestMapping("/api/v1/skill-data")
@RequiredArgsConstructor
public class SkillDataController {

    private final GraphTraversalService graphTraversalService;
    private final AssetNodeRepository assetNodeRepository;

    @Operation(summary = "收集 Skill 所需数据集", description = "传入节点列表，返回聚合后的 SkillDataSet")
    @PostMapping("/collect")
    public ApiResponse<SkillDataSet> collect(@RequestBody Map<String, Object> body) {
        List<NodeRef> nodeRefs = parseNodeRefs(body);
        SkillDataSet dataset = graphTraversalService.collectSkillData(nodeRefs);
        return ApiResponse.ok(dataset);
    }

    @Operation(summary = "关键词匹配相关节点（用于 Skill 节点建议）")
    @GetMapping("/suggest")
    public ApiResponse<List<NodeRef>> suggest(@RequestParam String q) {
        // Search Neo4j by name containing keyword
        List<NodeRef> results = new ArrayList<>();
        try {
            assetNodeRepository.findAll().stream()
                    .filter(node -> node.getName() != null
                            && node.getName().toLowerCase().contains(q.toLowerCase()))
                    .limit(50)
                    .forEach(node -> results.add(new NodeRef(
                            node.getEntityType(),
                            node.getPgId(),
                            node.getNodeId(),
                            node.getName())));
        } catch (Exception e) {
            // Fallback: return empty if Neo4j is not available
        }
        return ApiResponse.ok(results);
    }

    @SuppressWarnings("unchecked")
    private List<NodeRef> parseNodeRefs(Map<String, Object> body) {
        List<NodeRef> refs = new ArrayList<>();
        Object nodesRaw = body.get("nodes");
        if (nodesRaw instanceof List<?> nodeList) {
            for (Object item : nodeList) {
                if (item instanceof Map<?, ?> map) {
                    try {
                        String entityType = (String) ((Map<String, Object>) map).get("entityType");
                        Object idRaw = ((Map<String, Object>) map).get("id");
                        if (entityType != null && idRaw != null) {
                            Long pgId = Long.parseLong(idRaw.toString());
                            String nodeId = entityType + "_" + pgId;
                            refs.add(new NodeRef(entityType, pgId, nodeId, null));
                        }
                    } catch (Exception ignored) {
                        // skip malformed entries
                    }
                }
            }
        }
        return refs;
    }
}
