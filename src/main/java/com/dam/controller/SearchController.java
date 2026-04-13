package com.dam.controller;

import com.dam.common.ApiResponse;
import com.dam.repository.*;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.*;
import java.util.stream.Stream;

@Tag(name = "Search", description = "全局搜索")
@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class SearchController {

    private final ProductLineRepository productLineRepo;
    private final ApplicationRepository applicationRepo;
    private final FeatureRepository featureRepo;
    private final PageRepository pageRepo;
    private final RequirementRepository requirementRepo;
    private final DomainRepository domainRepo;
    private final ServiceRepository serviceRepo;
    private final ApiRepository apiRepo;
    private final DbTableRepository dbTableRepo;
    private final TechDocRepository techDocRepo;
    private final CodePathRepository codePathRepo;

    @Operation(summary = "跨实体关键词搜索")
    @GetMapping("/search")
    public ApiResponse<Map<String, Object>> search(@RequestParam String q,
                                                    @RequestParam(defaultValue = "ALL") String type) {
        PageRequest page = PageRequest.of(0, 20);
        List<Map<String, Object>> results = new ArrayList<>();

        productLineRepo.findByNameContainingIgnoreCase(q, page)
                .forEach(e -> results.add(Map.of("entityType", "PRODUCT_LINE", "id", e.getId(), "name", e.getName())));

        applicationRepo.findByNameContainingIgnoreCase(q, page)
                .forEach(e -> results.add(Map.of("entityType", "APPLICATION", "id", e.getId(), "name", e.getName())));

        featureRepo.findByNameContainingIgnoreCase(q, page)
                .forEach(e -> results.add(Map.of("entityType", "FEATURE", "id", e.getId(), "name", e.getName())));

        serviceRepo.findByNameContainingIgnoreCase(q, page)
                .forEach(e -> results.add(Map.of("entityType", "SERVICE", "id", e.getId(), "name", e.getName())));

        apiRepo.findByNameOrPathContainingIgnoreCase(q, page)
                .forEach(e -> results.add(Map.of("entityType", "API", "id", e.getId(),
                        "name", e.getPath(), "method", e.getHttpMethod() != null ? e.getHttpMethod() : "")));

        dbTableRepo.findByNameContainingIgnoreCase(q, page)
                .forEach(e -> results.add(Map.of("entityType", "DB_TABLE", "id", e.getId(), "name", e.getName())));

        techDocRepo.findByTitleContainingIgnoreCase(q, page)
                .forEach(e -> results.add(Map.of("entityType", "TECH_DOC", "id", e.getId(), "name", e.getTitle())));

        domainRepo.findByNameContainingIgnoreCase(q, page)
                .forEach(e -> results.add(Map.of("entityType", "DOMAIN", "id", e.getId(), "name", e.getName())));

        requirementRepo.findByTitleContainingIgnoreCase(q, page)
                .forEach(e -> results.add(Map.of("entityType", "REQUIREMENT", "id", e.getId(), "name", e.getTitle())));

        return ApiResponse.ok(Map.of("results", results, "total", results.size()));
    }

    @Operation(summary = "返回所有资产轻量摘要（供 Skill 导出引擎生成 business-index.md）")
    @GetMapping("/business-index")
    public ApiResponse<Map<String, Object>> businessIndex() {
        Map<String, Object> index = new LinkedHashMap<>();

        index.put("features", featureRepo.findAll().stream().map(e -> Map.of(
                "id", e.getId(), "name", e.getName(),
                "summary", e.getDescription() != null ? e.getDescription() : "",
                "applicationId", e.getApplicationId() != null ? e.getApplicationId() : ""
        )).toList());

        index.put("services", serviceRepo.findAll().stream().map(e -> Map.of(
                "id", e.getId(), "name", e.getName(),
                "summary", e.getDescription() != null ? e.getDescription() : ""
        )).toList());

        index.put("apis", apiRepo.findAll().stream().map(e -> Map.of(
                "id", e.getId(),
                "name", (e.getHttpMethod() != null ? e.getHttpMethod() : "") + " " + e.getPath(),
                "serviceId", e.getServiceId() != null ? e.getServiceId() : ""
        )).toList());

        index.put("domains", domainRepo.findAll().stream().map(e -> Map.of(
                "id", e.getId(), "name", e.getName()
        )).toList());

        index.put("productLines", productLineRepo.findAll().stream().map(e -> Map.of(
                "id", e.getId(), "name", e.getName()
        )).toList());

        index.put("applications", applicationRepo.findAll().stream().map(e -> Map.of(
                "id", e.getId(), "name", e.getName(),
                "productLineId", e.getProductLineId() != null ? e.getProductLineId() : ""
        )).toList());

        index.put("dbTables", dbTableRepo.findAll().stream().map(e -> Map.of(
                "id", e.getId(), "name", e.getName(),
                "serviceId", e.getServiceId() != null ? e.getServiceId() : ""
        )).toList());

        return ApiResponse.ok(index);
    }
}
