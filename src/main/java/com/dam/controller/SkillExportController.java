package com.dam.controller;

import com.dam.config.DamProperties;
import com.dam.entity.Api;
import com.dam.entity.CodePath;
import com.dam.entity.DbTable;
import com.dam.repository.ProjectConfigRepository;
import com.dam.service.skill.BusinessIndexService;
import com.dam.service.skill.SkillContext;
import com.dam.service.skill.SkillExportService;
import com.dam.service.skill.SkillTraversalService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.reactive.function.client.WebClient;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.atomic.AtomicLong;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;
import java.util.Comparator;

@Slf4j
@RestController
@RequestMapping("/api/v1/skill")
@RequiredArgsConstructor
public class SkillExportController {

    private final SkillTraversalService traversalService;
    private final SkillExportService skillExportService;
    private final BusinessIndexService businessIndexService;
    private final ProjectConfigRepository projectConfigRepo;
    private final DamProperties damProperties;
    private final WebClient.Builder webClientBuilder;
    private final ObjectMapper objectMapper;

    // Cooldown for manual business index refresh
    private final AtomicLong lastRefreshTime = new AtomicLong(0);
    private static final long REFRESH_COOLDOWN_MS = 10_000L;

    /**
     * GET /api/v1/skill/export/{featureId}/preview
     * Returns a three-layer node list with included=true flags.
     */
    @GetMapping("/export/{featureId}/preview")
    public ResponseEntity<Map<String, Object>> previewExport(@PathVariable Long featureId) {
        SkillContext ctx = traversalService.buildContext(featureId);

        List<Map<String, Object>> apiNodes = new ArrayList<>();
        for (Api api : ctx.getApis()) {
            Map<String, Object> node = new LinkedHashMap<>();
            node.put("id", api.getId());
            node.put("type", "API");
            node.put("httpMethod", api.getHttpMethod());
            node.put("path", api.getPath());
            node.put("name", api.getName());
            node.put("included", true);
            apiNodes.add(node);
        }

        List<Map<String, Object>> tableNodes = new ArrayList<>();
        for (DbTable table : ctx.getDbTables()) {
            Map<String, Object> node = new LinkedHashMap<>();
            node.put("id", table.getId());
            node.put("type", "DB_TABLE");
            node.put("name", table.getName());
            node.put("included", true);
            tableNodes.add(node);
        }

        List<Map<String, Object>> codePathNodes = new ArrayList<>();
        for (CodePath cp : ctx.getCodePaths()) {
            Map<String, Object> node = new LinkedHashMap<>();
            node.put("id", cp.getId());
            node.put("type", "CODE_PATH");
            node.put("repoName", cp.getRepoName());
            node.put("filePath", cp.getFilePath());
            node.put("included", true);
            codePathNodes.add(node);
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("featureId", featureId);
        result.put("featureName", ctx.getFeature().getName());
        result.put("apis", apiNodes);
        result.put("tables", tableNodes);
        result.put("codePaths", codePathNodes);
        result.put("requirementCount", ctx.getRequirements().size());
        result.put("serviceCount", ctx.getServices().size());

        return ResponseEntity.ok(result);
    }

    /**
     * POST /api/v1/skill/export/{featureId}/generate
     * Generates and downloads the .md file.
     */
    @PostMapping("/export/{featureId}/generate")
    public ResponseEntity<byte[]> generateExport(
            @PathVariable Long featureId,
            @RequestBody GenerateRequest request) {

        Set<Long> includedApiIds = request.includedApiIds() != null ? request.includedApiIds() : Set.of();
        Set<Long> includedTableIds = request.includedTableIds() != null ? request.includedTableIds() : Set.of();

        String markdown = skillExportService.exportFeatureSkill(featureId, includedApiIds, includedTableIds);

        // Build a safe filename
        SkillContext ctx = traversalService.buildContext(featureId);
        String featureName = ctx.getFeature().getName()
                .replaceAll("[^a-zA-Z0-9\\-_\\u4e00-\\u9fff]", "_");

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.parseMediaType("text/markdown; charset=UTF-8"));
        headers.setContentDisposition(ContentDisposition.attachment()
                .filename(featureName + "-skill.md", StandardCharsets.UTF_8)
                .build());

        return new ResponseEntity<>(markdown.getBytes(StandardCharsets.UTF_8), headers, HttpStatus.OK);
    }

    /**
     * POST /api/v1/skill/export/batch
     * Generates a ZIP archive with all feature skill files.
     */
    @PostMapping("/export/batch")
    public ResponseEntity<byte[]> batchExport(@RequestBody BatchExportRequest request) throws IOException {
        List<Long> featureIds = request.featureIds();
        if (featureIds == null || featureIds.isEmpty()) {
            return ResponseEntity.badRequest().build();
        }

        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        try (ZipOutputStream zos = new ZipOutputStream(baos, StandardCharsets.UTF_8)) {
            for (Long featureId : featureIds) {
                try {
                    String markdown = skillExportService.exportFeatureSkill(featureId, Set.of(), Set.of());
                    SkillContext ctx = traversalService.buildContext(featureId);
                    String featureName = ctx.getFeature().getName()
                            .replaceAll("[^a-zA-Z0-9\\-_\\u4e00-\\u9fff]", "_");

                    ZipEntry entry = new ZipEntry(featureName + "-skill.md");
                    zos.putNextEntry(entry);
                    zos.write(markdown.getBytes(StandardCharsets.UTF_8));
                    zos.closeEntry();
                } catch (Exception e) {
                    log.warn("Failed to generate skill for featureId={}: {}", featureId, e.getMessage());
                }
            }
        }

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.parseMediaType("application/zip"));
        headers.setContentDisposition(ContentDisposition.attachment()
                .filename("skills.zip", StandardCharsets.UTF_8)
                .build());

        return new ResponseEntity<>(baos.toByteArray(), headers, HttpStatus.OK);
    }

    /**
     * POST /api/v1/skill/match
     * AI-assisted node matching using business-index.md and Claude.
     */
    @PostMapping("/match")
    public ResponseEntity<Map<String, Object>> matchNodes(@RequestBody MatchRequest request) {
        // 1. Get latest business-index.md
        Optional<String> indexOpt = businessIndexService.getIndex();
        if (indexOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                    .body(Map.of("error", "business-index.md not available"));
        }
        String businessIndex = indexOpt.get();

        try {
            // 2. Build Claude API request
            String apiKey = damProperties.getClaude().getApiKey();
            if (apiKey == null || apiKey.isEmpty()) {
                return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                        .body(Map.of("error", "Claude API key not configured"));
            }

            WebClient client = webClientBuilder
                    .baseUrl("https://api.anthropic.com")
                    .defaultHeader("x-api-key", apiKey)
                    .defaultHeader("anthropic-version", "2023-06-01")
                    .defaultHeader("Content-Type", MediaType.APPLICATION_JSON_VALUE)
                    .build();

            Map<String, Object> requestBody = buildMatchRequestBody(request, businessIndex);
            String requestJson = objectMapper.writeValueAsString(requestBody);

            String responseBody = client.post()
                    .uri("/v1/messages")
                    .bodyValue(requestJson)
                    .retrieve()
                    .bodyToMono(String.class)
                    .block();

            if (responseBody == null) {
                return ResponseEntity.ok(Map.of("matchedNodes", List.of()));
            }

            // 3. Parse response
            JsonNode root = objectMapper.readTree(responseBody);
            JsonNode contentArray = root.path("content");

            List<Map<String, Object>> allMatchedNodes = new ArrayList<>();
            if (contentArray.isArray()) {
                for (JsonNode block : contentArray) {
                    if ("tool_use".equals(block.path("type").asText())) {
                        JsonNode input = block.path("input");
                        JsonNode matchedNodes = input.path("matched_nodes");
                        if (matchedNodes.isArray()) {
                            for (JsonNode node : matchedNodes) {
                                double confidence = node.path("confidence").asDouble(0.0);
                                // 4. Filter by confidence >= 0.6
                                if (confidence >= 0.6) {
                                    Map<String, Object> nodeMap = new LinkedHashMap<>();
                                    nodeMap.put("entity_type", node.path("node_type").asText());
                                    // Parse numeric ID from strings like "FEAT#10" → 10
                                    String rawId = node.path("node_id").asText();
                                    long numericId = parseNumericId(rawId);
                                    nodeMap.put("entity_id", numericId);
                                    nodeMap.put("entity_name", node.path("node_name").asText());
                                    nodeMap.put("confidence", confidence);
                                    nodeMap.put("reason", node.path("reason").asText());
                                    allMatchedNodes.add(nodeMap);
                                }
                            }
                        }
                    }
                }
            }

            // Find highest-confidence FEATURE as suggested entry point
            Long suggestedFeatureId = allMatchedNodes.stream()
                    .filter(m -> "FEATURE".equals(m.get("entity_type")))
                    .max(Comparator.comparingDouble(m -> (double) m.get("confidence")))
                    .map(m -> (Long) m.get("entity_id"))
                    .orElse(null);

            Map<String, Object> matchResponse = new LinkedHashMap<>();
            matchResponse.put("matched_nodes", allMatchedNodes);
            if (suggestedFeatureId != null) {
                matchResponse.put("suggested_entry_feature_id", suggestedFeatureId);
            }
            return ResponseEntity.ok(matchResponse);

        } catch (Exception e) {
            log.warn("Match nodes failed: {}", e.getMessage(), e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of("error", e.getMessage()));
        }
    }

    /**
     * GET /api/v1/skill/business-index
     * Download business-index.md.
     */
    @GetMapping("/business-index")
    public ResponseEntity<byte[]> downloadBusinessIndex() {
        Optional<String> indexOpt = businessIndexService.getIndex();
        if (indexOpt.isEmpty()) {
            return ResponseEntity.notFound().build();
        }

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.parseMediaType("text/markdown; charset=UTF-8"));
        headers.setContentDisposition(ContentDisposition.attachment()
                .filename("business-index.md", StandardCharsets.UTF_8)
                .build());

        return new ResponseEntity<>(indexOpt.get().getBytes(StandardCharsets.UTF_8), headers, HttpStatus.OK);
    }

    /**
     * POST /api/v1/skill/business-index/refresh
     * Manually trigger business-index.md regeneration (with 10s cooldown).
     */
    @PostMapping("/business-index/refresh")
    public ResponseEntity<Map<String, Object>> refreshBusinessIndex() {
        long now = Instant.now().toEpochMilli();
        long last = lastRefreshTime.get();

        if (now - last < REFRESH_COOLDOWN_MS) {
            long waitSeconds = (REFRESH_COOLDOWN_MS - (now - last)) / 1000;
            return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                    .body(Map.of("message", "Please wait " + waitSeconds + " seconds before refreshing again"));
        }

        lastRefreshTime.set(now);
        businessIndexService.scheduleRegenerate();

        return ResponseEntity.ok(Map.of("message", "Business index regeneration scheduled"));
    }

    /**
     * GET /api/v1/skill/claude-md-template
     * Download CLAUDE.md template.
     */
    @GetMapping("/claude-md-template")
    public ResponseEntity<byte[]> downloadClaudeMdTemplate() {
        String template = buildClaudeMdTemplate();

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.parseMediaType("text/markdown; charset=UTF-8"));
        headers.setContentDisposition(ContentDisposition.attachment()
                .filename("CLAUDE.md", StandardCharsets.UTF_8)
                .build());

        return new ResponseEntity<>(template.getBytes(StandardCharsets.UTF_8), headers, HttpStatus.OK);
    }

    // =========================================================================
    // Private helpers
    // =========================================================================

    private Map<String, Object> buildMatchRequestBody(MatchRequest request, String businessIndex) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("model", damProperties.getClaude().getModel());
        body.put("max_tokens", 2048);
        body.put("system", "你是一个数字资产管理系统的智能匹配助手。根据用户提供的文字描述或截图，" +
                "在 business-index.md 中找到最相关的资产节点（ProductLine、Application、Feature、Domain、Service、API、DbTable）。" +
                "返回置信度 >= 0.6 的匹配结果。");

        // Tool definition
        Map<String, Object> nodeItemProps = new LinkedHashMap<>();
        nodeItemProps.put("node_type", Map.of("type", "string", "description", "节点类型: PRODUCT_LINE/APPLICATION/FEATURE/DOMAIN/SERVICE/API/DB_TABLE"));
        nodeItemProps.put("node_id", Map.of("type", "string", "description", "节点ID，如 FEAT#10"));
        nodeItemProps.put("node_name", Map.of("type", "string", "description", "节点名称"));
        nodeItemProps.put("confidence", Map.of("type", "number", "description", "置信度 0.0~1.0"));
        nodeItemProps.put("reason", Map.of("type", "string", "description", "匹配原因"));

        Map<String, Object> inputSchema = Map.of(
                "type", "object",
                "properties", Map.of(
                        "matched_nodes", Map.of(
                                "type", "array",
                                "description", "匹配到的节点列表",
                                "items", Map.of("type", "object", "properties", nodeItemProps)
                        )
                )
        );

        Map<String, Object> tool = new LinkedHashMap<>();
        tool.put("name", "match_assets");
        tool.put("description", "在 business-index.md 中匹配最相关的资产节点");
        tool.put("input_schema", inputSchema);

        body.put("tools", List.of(tool));
        body.put("tool_choice", Map.of("type", "any"));

        // Build user message
        String systemContext = "以下是系统资产索引：\n\n" + businessIndex + "\n\n请根据以下内容匹配相关节点：\n\n";

        if (request.imageBase64() != null && !request.imageBase64().isEmpty()) {
            // Image + text message
            List<Map<String, Object>> contentParts = new ArrayList<>();

            if (request.text() != null && !request.text().isEmpty()) {
                contentParts.add(Map.of("type", "text", "text", systemContext + request.text()));
            }

            contentParts.add(Map.of(
                    "type", "image",
                    "source", Map.of(
                            "type", "base64",
                            "media_type", "image/png",
                            "data", request.imageBase64()
                    )
            ));

            body.put("messages", List.of(Map.of("role", "user", "content", contentParts)));
        } else {
            // Text only
            String userText = systemContext + (request.text() != null ? request.text() : "");
            body.put("messages", List.of(Map.of("role", "user", "content", userText)));
        }

        return body;
    }

    private String buildClaudeMdTemplate() {
        return "# CLAUDE.md\n\n" +
                "## Project Overview\n\n" +
                "This project uses Digital Asset Manager (DAM) as the knowledge base.\n\n" +
                "## How to Use business-index.md\n\n" +
                "1. Load `business-index.md` at the start of each conversation\n" +
                "2. Use node IDs (e.g., FEAT#10, API#5) when referencing assets\n" +
                "3. For detailed feature context, fetch the skill export via `/api/v1/skill/export/{featureId}/generate`\n\n" +
                "## Asset Types\n\n" +
                "- `PL#` — ProductLine\n" +
                "- `APP#` — Application\n" +
                "- `FEAT#` — Feature\n" +
                "- `DOM#` — Domain\n" +
                "- `SVC#` — Service\n" +
                "- `API#` — API Endpoint\n" +
                "- `TBL#` — Database Table\n" +
                "- `DOC#` — TechDoc\n" +
                "- `CP#` — CodePath\n" +
                "- `REQ#` — Requirement\n\n" +
                "## Common Commands\n\n" +
                "```bash\n" +
                "# Get business index\n" +
                "curl -H 'Authorization: Bearer $TOKEN' http://localhost:8080/api/v1/skill/business-index\n\n" +
                "# Export feature skill\n" +
                "curl -X POST -H 'Authorization: Bearer $TOKEN' -H 'Content-Type: application/json' \\\n" +
                "     -d '{\"includedApiIds\":[], \"includedTableIds\":[]}' \\\n" +
                "     http://localhost:8080/api/v1/skill/export/{featureId}/generate\n" +
                "```\n";
    }

    // =========================================================================
    // Request/Response DTOs
    // =========================================================================

    public record GenerateRequest(Set<Long> includedApiIds, Set<Long> includedTableIds, Set<Long> includedServiceIds) {}

    public record BatchExportRequest(List<Long> featureIds) {}

    public record MatchRequest(String text, String imageBase64) {}

    /**
     * Parse numeric ID from strings like "FEAT#10" → 10, or plain "10" → 10.
     */
    private long parseNumericId(String rawId) {
        if (rawId == null || rawId.isEmpty()) return 0;
        int hashIdx = rawId.indexOf('#');
        String numPart = hashIdx >= 0 ? rawId.substring(hashIdx + 1) : rawId;
        try {
            return Long.parseLong(numPart.trim());
        } catch (NumberFormatException e) {
            return 0;
        }
    }
}
