package com.dam.controller;

import com.dam.entity.Api;
import com.dam.entity.CodePath;
import com.dam.entity.DbTable;
import com.dam.repository.ProjectConfigRepository;
import com.dam.service.skill.BusinessIndexService;
import com.dam.service.skill.SkillContext;
import com.dam.service.skill.SkillExportService;
import com.dam.service.skill.SkillTraversalService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.atomic.AtomicLong;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;
@Slf4j
@RestController
@RequestMapping("/api/v1/skill")
@RequiredArgsConstructor
public class SkillExportController {

    private final SkillTraversalService traversalService;
    private final SkillExportService skillExportService;
    private final BusinessIndexService businessIndexService;
    private final ProjectConfigRepository projectConfigRepo;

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
     * Local keyword-based node matching against business-index.md (no external AI).
     */
    @PostMapping("/match")
    public ResponseEntity<Map<String, Object>> matchNodes(@RequestBody MatchRequest request) {
        // 1. Get business-index.md
        Optional<String> indexOpt = businessIndexService.getIndex();
        if (indexOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                    .body(Map.of("error", "business-index.md not available"));
        }
        String businessIndex = indexOpt.get();
        String queryText = (request.text() != null ? request.text() : "").trim();
        if (queryText.isEmpty()) {
            return ResponseEntity.ok(Map.of("matched_nodes", List.of()));
        }

        // 2. Extract keywords from query (split on spaces/punctuation, min length 2)
        //    Also add Chinese 2-char bigrams so "接单偏好" → ["接单","单偏","偏好"]
        Set<String> kwSet = new LinkedHashSet<>();
        for (String token : queryText.split("[\\s，。、；：？！,.;:?! ]+")) {
            String t = token.toLowerCase();
            if (t.length() >= 2) kwSet.add(t);
            // Generate bigrams for tokens with Chinese chars
            if (t.length() > 2) {
                for (int i = 0; i < t.length() - 1; i++) {
                    String bigram = t.substring(i, i + 2);
                    if (bigram.chars().anyMatch(c -> c >= 0x4E00 && c <= 0x9FFF)) {
                        kwSet.add(bigram);
                    }
                }
            }
        }
        List<String> keywords = new ArrayList<>(kwSet);

        if (keywords.isEmpty()) {
            return ResponseEntity.ok(Map.of("matched_nodes", List.of()));
        }

        // 3. Parse nodes from business-index.md lines
        //    Patterns handled:
        //    ### Name [PL#1]
        //    - **Name** [APP#2]: desc
        //      - Feature: **Name** [FEAT#3]
        //    - **Name** [DOM#4]
        //    etc.
        List<Map<String, Object>> allMatchedNodes = new ArrayList<>();

        java.util.regex.Pattern nodePattern = java.util.regex.Pattern.compile(
                "\\[?(FEAT|APP|PL|DOM|SVC|API|TBL|CP|REQ)#(\\d+)\\]?");

        for (String line : businessIndex.split("\n")) {
            java.util.regex.Matcher m = nodePattern.matcher(line);
            if (!m.find()) continue;

            String typeCode = m.group(1);
            long nodeId = Long.parseLong(m.group(2));
            String entityType = switch (typeCode) {
                case "FEAT" -> "FEATURE";
                case "APP"  -> "APPLICATION";
                case "PL"   -> "PRODUCT_LINE";
                case "DOM"  -> "DOMAIN";
                case "SVC"  -> "SERVICE";
                case "API"  -> "API";
                case "TBL"  -> "DB_TABLE";
                default     -> typeCode;
            };

            // Extract human-readable name from the line (bold or plain text before the bracket ref)
            String lineLower = line.toLowerCase();
            String nodeName = extractName(line, typeCode, nodeId);

            // Score: count how many keywords appear in the line (name + desc)
            long hits = keywords.stream().filter(lineLower::contains).count();
            if (hits == 0) continue;

            double confidence = Math.min(0.95, 0.55 + (hits * 0.15));

            // Build matched reason
            List<String> matchedKws = keywords.stream().filter(lineLower::contains).toList();
            String reason = "关键词命中: " + String.join("、", matchedKws);

            Map<String, Object> node = new LinkedHashMap<>();
            node.put("entity_type", entityType);
            node.put("entity_id", nodeId);
            node.put("entity_name", nodeName);
            node.put("confidence", confidence);
            node.put("reason", reason);
            allMatchedNodes.add(node);
        }

        // 4. Sort by confidence desc, keep top 20
        allMatchedNodes.sort((a, b) -> Double.compare((double) b.get("confidence"), (double) a.get("confidence")));
        List<Map<String, Object>> topNodes = allMatchedNodes.stream().limit(20).toList();

        // 5. Suggest highest-confidence FEATURE
        Long suggestedFeatureId = topNodes.stream()
                .filter(n -> "FEATURE".equals(n.get("entity_type")))
                .map(n -> (Long) n.get("entity_id"))
                .findFirst()
                .orElse(null);

        Map<String, Object> matchResponse = new LinkedHashMap<>();
        matchResponse.put("matched_nodes", topNodes);
        if (suggestedFeatureId != null) {
            matchResponse.put("suggested_entry_feature_id", suggestedFeatureId);
        }
        return ResponseEntity.ok(matchResponse);
    }

    /** Extract a readable node name from the markdown line. */
    private String extractName(String line, String typeCode, long nodeId) {
        // Try **Name** pattern
        java.util.regex.Matcher bold = java.util.regex.Pattern.compile("\\*\\*([^*]+)\\*\\*").matcher(line);
        if (bold.find()) return bold.group(1).trim();
        // Try ### Name pattern
        java.util.regex.Matcher heading = java.util.regex.Pattern.compile("#+\\s+(.+?)\\s+\\[").matcher(line);
        if (heading.find()) return heading.group(1).trim();
        // Fallback: typeCode#id
        return typeCode + "#" + nodeId;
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
        String template = "# CLAUDE.md\n\n## Project Overview\n\nThis project uses DAM.\n\n" +
                "## Asset Types\n\n- `PL#` ProductLine\n- `APP#` Application\n- `FEAT#` Feature\n" +
                "- `DOM#` Domain\n- `SVC#` Service\n- `API#` API Endpoint\n- `TBL#` Database Table\n";
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.parseMediaType("text/markdown; charset=UTF-8"));
        headers.setContentDisposition(ContentDisposition.attachment()
                .filename("CLAUDE.md", StandardCharsets.UTF_8)
                .build());
        return new ResponseEntity<>(template.getBytes(StandardCharsets.UTF_8), headers, HttpStatus.OK);
    }

    // =========================================================================
    // Request/Response DTOs
    // =========================================================================

    public record GenerateRequest(Set<Long> includedApiIds, Set<Long> includedTableIds, Set<Long> includedServiceIds) {}

    public record BatchExportRequest(List<Long> featureIds) {}

    public record MatchRequest(String text, String imageBase64) {}
}
