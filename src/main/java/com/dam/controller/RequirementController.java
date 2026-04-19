package com.dam.controller;

import com.dam.common.ApiResponse;
import com.dam.entity.Requirement;
import com.dam.security.AuthUser;
import com.dam.service.RequirementService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@Tag(name = "Requirements", description = "需求管理")
@RestController
@RequestMapping("/api/v1/requirements")
@RequiredArgsConstructor
public class RequirementController {
    private final RequirementService service;

    @GetMapping
    public ApiResponse<Page<Requirement>> list(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) Long featureId,
            Pageable pageable) {
        return ApiResponse.ok(service.list(q, featureId, pageable));
    }

    @GetMapping("/{id}")
    public ApiResponse<Requirement> get(@PathVariable Long id) {
        return ApiResponse.ok(service.get(id));
    }

    @PostMapping
    public ApiResponse<Requirement> create(@RequestBody Requirement entity, @AuthenticationPrincipal AuthUser authUser) {
        return ApiResponse.ok(service.create(entity, authUser.getId()));
    }

    @PutMapping("/{id}")
    public ApiResponse<Requirement> update(@PathVariable Long id, @RequestBody Requirement patch, @AuthenticationPrincipal AuthUser authUser) {
        return ApiResponse.ok(service.update(id, patch, authUser.getId()));
    }

    @DeleteMapping("/{id}")
    public ApiResponse<Void> delete(@PathVariable Long id, @AuthenticationPrincipal AuthUser authUser) {
        service.delete(id, authUser.getId());
        return ApiResponse.ok();
    }
}
