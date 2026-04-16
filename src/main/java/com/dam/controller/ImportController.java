package com.dam.controller;

import com.dam.common.ApiResponse;
import com.dam.dto.SwaggerImportDto;
import com.dam.entity.Api;
import com.dam.entity.AssetRelation;
import com.dam.entity.DbTable;
import com.dam.entity.enums.EntityType;
import com.dam.entity.enums.RelationType;
import com.dam.repository.ApiRepository;
import com.dam.repository.AssetRelationRepository;
import com.dam.repository.DbTableRepository;
import com.dam.security.AuthUser;
import com.dam.service.SwaggerImportService;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

@Slf4j
@Tag(name = "Import", description = "批量导入接口")
@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class ImportController {

    private final ApiRepository apiRepository;
    private final DbTableRepository dbTableRepository;
    private final AssetRelationRepository assetRelationRepository;
    private final ObjectMapper objectMapper;
    private final SwaggerImportService swaggerImportService;

    // 缓存 Swagger 预览数据（previewId -> items），使用 static 避免 @RequiredArgsConstructor 冲突
    private static final Map<String, List<SwaggerPreviewItemInternal>> previewCache = Collections.synchronizedMap(new HashMap<>());

    @Operation(summary = "解析 Swagger JSON，返回预览（不保存），生成 previewId 和 tempId")
    @PostMapping("/apis/import/swagger")
    public ApiResponse<SwaggerPreviewResult> previewSwagger(@RequestBody SwaggerPreviewRequest request) {
        try {
            // 解析 content 字符串为 Swagger JSON 对象
            Map<String, Object> swagger = objectMapper.readValue(request.getContent(), Map.class);

            List<SwaggerPreviewItemInternal> items = new ArrayList<>();
            Object paths = swagger.get("paths");
            if (paths instanceof Map<?, ?> pathMap) {
                pathMap.forEach((path, methods) -> {
                    if (methods instanceof Map<?, ?> methodMap) {
                        methodMap.forEach((method, operation) -> {
                            if (operation instanceof Map<?, ?> opMap) {
                                SwaggerPreviewItemInternal item = SwaggerPreviewItemInternal.builder()
                                        .tempId(UUID.randomUUID().toString())
                                        .httpMethod(method.toString().toUpperCase())
                                        .path(path.toString())
                                        .summary(Objects.toString(opMap.get("summary"), ""))
                                        .description(Objects.toString(opMap.get("description"), ""))
                                        .featureId(null)
                                        .build();
                                items.add(item);
                            }
                        });
                    }
                });
            }

            // 生成 previewId 并缓存
            String previewId = UUID.randomUUID().toString();
            previewCache.put(previewId, items);

            // 返回前端期望的格式
            SwaggerPreviewResult result = SwaggerPreviewResult.builder()
                    .previewId(previewId)
                    .items(items)
                    .build();

            return ApiResponse.ok(result);
        } catch (Exception e) {
            log.error("Failed to parse Swagger JSON", e);
            throw com.dam.exception.BusinessException.badRequest("Invalid Swagger JSON: " + e.getMessage());
        }
    }

    @Operation(summary = "确认 Swagger 导入（含 featureId 分配），执行保存")
    @PostMapping("/apis/import/swagger/confirm")
    public ApiResponse<Map<String, Object>> confirmSwagger(
            @RequestBody SwaggerConfirmRequest request,
            @AuthenticationPrincipal AuthUser authUser) {

        // 从缓存取预览数据
        List<SwaggerPreviewItemInternal> previewItems = previewCache.get(request.getPreviewId());
        if (previewItems == null) {
            throw com.dam.exception.BusinessException.badRequest("Preview session expired: " + request.getPreviewId());
        }

        // 按 tempId 建立映射
        Map<String, SwaggerPreviewItemInternal> itemMap = new HashMap<>();
        for (SwaggerPreviewItemInternal item : previewItems) {
            itemMap.put(item.getTempId(), item);
        }

        int created = 0;
        int skipped = 0;

        for (SwaggerConfirmItem item : request.getItems()) {
            SwaggerPreviewItemInternal previewItem = itemMap.get(item.getTempId());
            if (previewItem == null) {
                skipped++;
                continue;
            }

            // 重复检测：检查是否已存在相同 httpMethod + path 的 API
            Optional<Api> existing = apiRepository.findByHttpMethodIgnoreCaseAndPath(
                    previewItem.getHttpMethod(), previewItem.getPath());
            if (existing.isPresent()) {
                skipped++;
                continue;
            }

            // 创建 API
            Api api = Api.builder()
                    .serviceId(request.getServiceId())
                    .httpMethod(previewItem.getHttpMethod())
                    .path(previewItem.getPath())
                    .name(previewItem.getSummary())
                    .description(previewItem.getDescription())
                    .build();
            Api saved = apiRepository.save(api);
            created++;

            // 若指定了 featureId，创建 FEATURE -> API 的关系
            if (item.getFeatureId() != null && item.getFeatureId() > 0) {
                AssetRelation relation = AssetRelation.builder()
                        .sourceType(EntityType.FEATURE)
                        .sourceId(item.getFeatureId())
                        .relationType(RelationType.DEFINES)
                        .targetType(EntityType.API)
                        .targetId(saved.getId())
                        .createdBy(authUser.getId())
                        .build();
                assetRelationRepository.save(relation);
            }
        }

        // 清理缓存
        previewCache.remove(request.getPreviewId());

        return ApiResponse.ok(Map.of(
                "created", created,
                "skipped", skipped
        ));
    }

    @Operation(summary = "DDL SQL 导入，解析并创建数据表记录")
    @PostMapping("/db-tables/import/ddl")
    public ApiResponse<Map<String, Object>> importDdl(
            @RequestBody Map<String, String> body,
            @RequestParam Long serviceId,
            @AuthenticationPrincipal AuthUser authUser) {
        String ddl = body.get("ddl");
        if (ddl == null || ddl.isBlank()) {
            throw com.dam.exception.BusinessException.badRequest("DDL is required");
        }
        // 简单解析：提取 CREATE TABLE 语句的表名
        List<DbTable> saved = new ArrayList<>();
        String[] statements = ddl.split(";");
        for (String stmt : statements) {
            String trimmed = stmt.trim();
            if (trimmed.toUpperCase().startsWith("CREATE TABLE")) {
                String tableName = extractTableName(trimmed);
                if (tableName != null) {
                    DbTable table = DbTable.builder()
                            .serviceId(serviceId)
                            .name(tableName)
                            .ddl(trimmed + ";")
                            .build();
                    saved.add(dbTableRepository.save(table));
                }
            }
        }
        return ApiResponse.ok(Map.of("created", saved.size()));
    }

    private String extractTableName(String createTableStmt) {
        // CREATE TABLE [IF NOT EXISTS] table_name (
        String upper = createTableStmt.toUpperCase();
        int idx = upper.indexOf("CREATE TABLE");
        if (idx < 0) return null;
        String rest = createTableStmt.substring(idx + 12).trim();
        if (rest.toUpperCase().startsWith("IF NOT EXISTS")) {
            rest = rest.substring(13).trim();
        }
        // Remove schema prefix if any
        String[] parts = rest.split("\\s+|\\(");
        for (String part : parts) {
            if (!part.isBlank()) {
                return part.replace("\"", "").replace("`", "").toLowerCase();
            }
        }
        return null;
    }

    // ── Swagger / OpenAPI 接口导入 ─────────────────────────────────────────────

    @Operation(summary = "解析 Swagger/OpenAPI 规范，返回接口列表（不写库）")
    @PostMapping("/import/swagger/preview")
    public ApiResponse<SwaggerImportDto.PreviewResponse> swaggerPreview(
            @RequestBody SwaggerImportDto.PreviewRequest req) {
        return ApiResponse.ok(swaggerImportService.preview(req));
    }

    @Operation(summary = "确认导入选中的接口（批量创建 + 关联）")
    @PostMapping("/import/swagger/confirm")
    public ApiResponse<SwaggerImportDto.ConfirmResponse> swaggerConfirm(
            @RequestBody SwaggerImportDto.ConfirmRequest req,
            @AuthenticationPrincipal AuthUser authUser) {
        return ApiResponse.ok(swaggerImportService.confirm(req, authUser.getId()));
    }

    @Data
    public static class SwaggerImportItem {
        private String httpMethod;
        private String path;
        private String name;
        private String description;
        private Long featureId;
    }

    @Data
    public static class SwaggerPreviewRequest {
        private Long serviceId;
        private String content; // JSON string
    }

    @Data
    public static class SwaggerConfirmRequest {
        private String previewId;
        private Long serviceId;
        private List<SwaggerConfirmItem> items;
    }

    @Data
    public static class SwaggerConfirmItem {
        private String tempId;
        private Long featureId;
    }

    @lombok.Builder
    @Data
    public static class SwaggerPreviewItemInternal {
        private String tempId;
        private String httpMethod;
        private String path;
        private String summary;
        private String description;
        private Long featureId;
    }

    @lombok.Builder
    @Data
    public static class SwaggerPreviewResult {
        private String previewId;
        private List<SwaggerPreviewItemInternal> items;
    }
}
