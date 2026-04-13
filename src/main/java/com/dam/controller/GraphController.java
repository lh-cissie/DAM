package com.dam.controller;

import com.dam.common.ApiResponse;
import com.dam.dto.graph.NodeRef;
import com.dam.dto.graph.SubgraphResult;
import com.dam.entity.UserGraphState;
import com.dam.entity.enums.EntityType;
import com.dam.repository.UserGraphStateRepository;
import com.dam.security.AuthUser;
import com.dam.service.GraphSyncService;
import com.dam.service.GraphTraversalService;
import com.dam.service.PermissionService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Tag(name = "Graph", description = "资产图谱查询接口")
@RestController
@RequiredArgsConstructor
public class GraphController {

    private final GraphTraversalService graphTraversalService;
    private final GraphSyncService graphSyncService;
    private final UserGraphStateRepository userGraphStateRepository;
    private final PermissionService permissionService;

    @Operation(summary = "获取以指定节点为中心的子图（React Flow 兼容格式）")
    @GetMapping("/api/v1/graph/subgraph")
    public ApiResponse<SubgraphResult> subgraph(
            @RequestParam String type,
            @RequestParam Long id) {
        EntityType entityType = EntityType.valueOf(type.toUpperCase());
        SubgraphResult result = graphTraversalService.getSubgraph(entityType, id);
        return ApiResponse.ok(result);
    }

    @Operation(summary = "获取上游节点列表（影响此节点的所有节点）")
    @GetMapping("/api/v1/graph/upstream")
    public ApiResponse<List<NodeRef>> upstream(
            @RequestParam String type,
            @RequestParam Long id,
            @RequestParam(defaultValue = "3") int depth) {
        EntityType entityType = EntityType.valueOf(type.toUpperCase());
        List<NodeRef> result = graphTraversalService.getUpstream(entityType, id, depth);
        return ApiResponse.ok(result);
    }

    @Operation(summary = "获取下游节点列表（此节点影响的所有节点）")
    @GetMapping("/api/v1/graph/downstream")
    public ApiResponse<List<NodeRef>> downstream(
            @RequestParam String type,
            @RequestParam Long id,
            @RequestParam(defaultValue = "3") int depth) {
        EntityType entityType = EntityType.valueOf(type.toUpperCase());
        List<NodeRef> result = graphTraversalService.getDownstream(entityType, id, depth);
        return ApiResponse.ok(result);
    }

    @Operation(summary = "获取指定节点的直接邻居（双向）")
    @GetMapping("/api/v1/graph/neighbors")
    public ApiResponse<List<NodeRef>> neighbors(
            @RequestParam String type,
            @RequestParam Long id,
            @RequestParam(defaultValue = "2") int depth) {
        EntityType entityType = EntityType.valueOf(type.toUpperCase());
        List<NodeRef> result = graphTraversalService.getNeighbors(entityType, id, depth);
        return ApiResponse.ok(result);
    }

    @Operation(summary = "获取全图（按 groupIds 和 entityTypes 过滤）")
    @GetMapping("/api/v1/graph/full")
    public ApiResponse<SubgraphResult> fullGraph(
            @RequestParam(required = false) String groupIds,
            @RequestParam(required = false) String entityTypes,
            @RequestParam(defaultValue = "500") int maxNodes) {
        List<Long> groupIdList = parseIds(groupIds);
        List<String> entityTypeList = parseStrings(entityTypes);
        SubgraphResult result = graphTraversalService.getFullGraph(groupIdList, entityTypeList, maxNodes);
        return ApiResponse.ok(result);
    }

    @Operation(summary = "读取当前用户图谱状态")
    @GetMapping("/api/v1/graph/state")
    public ApiResponse<Map<String, Object>> getState(
            @AuthenticationPrincipal AuthUser authUser) {
        return userGraphStateRepository.findByUserId(authUser.getId())
                .map(s -> ApiResponse.<Map<String, Object>>ok(
                        Map.of("stateJson", s.getStateJson(), "updatedAt", s.getUpdatedAt())))
                .orElse(ApiResponse.ok(Collections.emptyMap()));
    }

    @Operation(summary = "保存当前用户图谱状态")
    @PutMapping("/api/v1/graph/state")
    public ApiResponse<Void> saveState(
            @RequestBody Map<String, Object> body,
            @AuthenticationPrincipal AuthUser authUser) {
        String stateJson;
        try {
            Object raw = body.get("stateJson");
            stateJson = raw != null ? raw.toString() : "{}";
        } catch (Exception e) {
            stateJson = "{}";
        }

        UserGraphState state = userGraphStateRepository.findByUserId(authUser.getId())
                .orElse(UserGraphState.builder().userId(authUser.getId()).build());
        state.setStateJson(stateJson);
        userGraphStateRepository.save(state);
        return ApiResponse.ok();
    }

    @Operation(summary = "全量重建图谱（SYSTEM_ADMIN）")
    @PostMapping("/admin/graph/rebuild")
    public ApiResponse<Void> rebuildGraph(@AuthenticationPrincipal AuthUser authUser) {
        if (!permissionService.isAdmin(authUser.getId())) {
            throw new AccessDeniedException("SYSTEM_ADMIN required");
        }
        graphSyncService.rebuildAll();
        return ApiResponse.ok();
    }

    // ---- Private helpers ----

    private List<Long> parseIds(String csv) {
        if (csv == null || csv.isBlank()) return Collections.emptyList();
        return Arrays.stream(csv.split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .map(Long::parseLong)
                .collect(Collectors.toList());
    }

    private List<String> parseStrings(String csv) {
        if (csv == null || csv.isBlank()) return Collections.emptyList();
        return Arrays.stream(csv.split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .collect(Collectors.toList());
    }
}
