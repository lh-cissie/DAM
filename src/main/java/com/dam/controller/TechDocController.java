package com.dam.controller;

import com.dam.common.ApiResponse;
import com.dam.entity.TechDoc;
import com.dam.security.AuthUser;
import com.dam.service.TechDocService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@Tag(name = "TechDocs", description = "技术文档管理")
@RestController
@RequestMapping("/api/v1/tech-docs")
@RequiredArgsConstructor
public class TechDocController {
    private final TechDocService service;

    @GetMapping
    public ApiResponse<?> list(
            @RequestParam(required = false) Long featureId,
            @RequestParam(required = false) Long serviceId,
            @RequestParam(required = false) String q,
            Pageable pageable) {
        if (featureId != null) {
            return ApiResponse.ok(service.listByFeature(featureId));
        }
        if (serviceId != null) {
            return ApiResponse.ok(service.listByService(serviceId));
        }
        return ApiResponse.ok(service.list(q, pageable));
    }

    @GetMapping("/{id}")
    public ApiResponse<TechDoc> get(@PathVariable Long id) {
        return ApiResponse.ok(service.get(id));
    }

    @PostMapping
    public ApiResponse<TechDoc> create(@RequestBody TechDoc entity, @AuthenticationPrincipal AuthUser authUser) {
        return ApiResponse.ok(service.create(entity, authUser.getId()));
    }

    @PutMapping("/{id}")
    public ApiResponse<TechDoc> update(@PathVariable Long id, @RequestBody TechDoc patch, @AuthenticationPrincipal AuthUser authUser) {
        return ApiResponse.ok(service.update(id, patch, authUser.getId()));
    }

    @DeleteMapping("/{id}")
    public ApiResponse<Void> delete(@PathVariable Long id, @AuthenticationPrincipal AuthUser authUser) {
        service.delete(id, authUser.getId());
        return ApiResponse.ok();
    }
}
