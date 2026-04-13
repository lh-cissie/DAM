package com.dam.controller;

import com.dam.common.ApiResponse;
import com.dam.entity.Feature;
import com.dam.security.AuthUser;
import com.dam.service.FeatureService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@Tag(name = "Features", description = "功能特性管理")
@RestController
@RequestMapping("/api/v1/features")
@RequiredArgsConstructor
public class FeatureController {
    private final FeatureService service;

    @GetMapping
    public ApiResponse<Page<Feature>> list(@RequestParam(required = false) String q, Pageable pageable) {
        return ApiResponse.ok(service.list(q, pageable));
    }

    @GetMapping("/{id}")
    public ApiResponse<Feature> get(@PathVariable Long id) {
        return ApiResponse.ok(service.get(id));
    }

    @PostMapping
    public ApiResponse<Feature> create(@RequestBody Feature entity, @AuthenticationPrincipal AuthUser authUser) {
        return ApiResponse.ok(service.create(entity, authUser.getId()));
    }

    @PutMapping("/{id}")
    public ApiResponse<Feature> update(@PathVariable Long id, @RequestBody Feature patch, @AuthenticationPrincipal AuthUser authUser) {
        return ApiResponse.ok(service.update(id, patch, authUser.getId()));
    }

    @DeleteMapping("/{id}")
    public ApiResponse<Void> delete(@PathVariable Long id, @AuthenticationPrincipal AuthUser authUser) {
        service.delete(id, authUser.getId());
        return ApiResponse.ok();
    }
}
