package com.dam.controller;

import com.dam.common.ApiResponse;
import com.dam.entity.Api;
import com.dam.entity.DbTable;
import com.dam.repository.ApiRepository;
import com.dam.repository.DbTableRepository;
import com.dam.security.AuthUser;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.*;

@Slf4j
@Tag(name = "Import", description = "批量导入接口")
@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class ImportController {

    private final ApiRepository apiRepository;
    private final DbTableRepository dbTableRepository;
    private final ObjectMapper objectMapper;

    @Operation(summary = "解析 Swagger JSON，返回预览（不保存）")
    @PostMapping("/apis/import/swagger")
    public ApiResponse<List<Map<String, Object>>> previewSwagger(@RequestBody Map<String, Object> swagger) {
        List<Map<String, Object>> preview = new ArrayList<>();
        Object paths = swagger.get("paths");
        if (paths instanceof Map<?, ?> pathMap) {
            pathMap.forEach((path, methods) -> {
                if (methods instanceof Map<?, ?> methodMap) {
                    methodMap.forEach((method, operation) -> {
                        if (operation instanceof Map<?, ?> opMap) {
                            Map<String, Object> item = new LinkedHashMap<>();
                            item.put("httpMethod", method.toString().toUpperCase());
                            item.put("path", path.toString());
                            item.put("name", Objects.toString(opMap.get("summary"), ""));
                            item.put("description", Objects.toString(opMap.get("description"), ""));
                            item.put("featureId", null);
                            preview.add(item);
                        }
                    });
                }
            });
        }
        return ApiResponse.ok(preview);
    }

    @Operation(summary = "确认 Swagger 导入（含 featureId 分配），执行保存")
    @PostMapping("/apis/import/swagger/confirm")
    public ApiResponse<Map<String, Object>> confirmSwagger(
            @RequestBody List<SwaggerImportItem> items,
            @RequestParam Long serviceId,
            @AuthenticationPrincipal AuthUser authUser) {
        List<Api> saved = new ArrayList<>();
        for (SwaggerImportItem item : items) {
            Api api = Api.builder()
                    .serviceId(serviceId)
                    .httpMethod(item.getHttpMethod())
                    .path(item.getPath())
                    .name(item.getName())
                    .description(item.getDescription())
                    .build();
            saved.add(apiRepository.save(api));
        }
        return ApiResponse.ok(Map.of("created", saved.size()));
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

    @Data
    public static class SwaggerImportItem {
        private String httpMethod;
        private String path;
        private String name;
        private String description;
        private Long featureId;
    }
}
