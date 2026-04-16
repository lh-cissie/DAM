package com.dam.controller;

import com.dam.common.ApiResponse;
import com.dam.entity.FeatureGroup;
import com.dam.security.AuthUser;
import com.dam.service.FeatureGroupService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@Tag(name = "FeatureGroups", description = "大功能分组管理")
@RestController
@RequestMapping("/api/v1/feature-groups")
@RequiredArgsConstructor
public class FeatureGroupController {

    private final FeatureGroupService service;

    @Operation(summary = "查询大功能列表")
    @GetMapping
    public ApiResponse<List<FeatureGroup>> list(
            @RequestParam(required = false) Long applicationId,
            @RequestParam(required = false) String q) {
        return ApiResponse.ok(service.list(applicationId, q));
    }

    @Operation(summary = "获取单个大功能")
    @GetMapping("/{id}")
    public ApiResponse<FeatureGroup> get(@PathVariable Long id) {
        return ApiResponse.ok(service.get(id));
    }

    @Operation(summary = "创建大功能")
    @PostMapping
    public ApiResponse<FeatureGroup> create(
            @RequestBody FeatureGroup entity,
            @AuthenticationPrincipal AuthUser authUser) {
        return ApiResponse.ok(service.create(entity, authUser.getId()));
    }

    @Operation(summary = "更新大功能")
    @PutMapping("/{id}")
    public ApiResponse<FeatureGroup> update(
            @PathVariable Long id,
            @RequestBody FeatureGroup patch,
            @AuthenticationPrincipal AuthUser authUser) {
        return ApiResponse.ok(service.update(id, patch, authUser.getId()));
    }

    @Operation(summary = "删除大功能（软删除）")
    @DeleteMapping("/{id}")
    public ApiResponse<Void> delete(
            @PathVariable Long id,
            @AuthenticationPrincipal AuthUser authUser) {
        service.delete(id, authUser.getId());
        return ApiResponse.ok();
    }
}
