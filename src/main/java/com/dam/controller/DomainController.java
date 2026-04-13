package com.dam.controller;

import com.dam.common.ApiResponse;
import com.dam.entity.Domain;
import com.dam.security.AuthUser;
import com.dam.service.DomainService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@Tag(name = "Domains", description = "领域管理")
@RestController
@RequestMapping("/api/v1/domains")
@RequiredArgsConstructor
public class DomainController {
    private final DomainService service;

    @GetMapping
    public ApiResponse<Page<Domain>> list(@RequestParam(required = false) String q, Pageable pageable) {
        return ApiResponse.ok(service.list(q, pageable));
    }

    @GetMapping("/{id}")
    public ApiResponse<Domain> get(@PathVariable Long id) {
        return ApiResponse.ok(service.get(id));
    }

    @PostMapping
    public ApiResponse<Domain> create(@RequestBody Domain entity, @AuthenticationPrincipal AuthUser authUser) {
        return ApiResponse.ok(service.create(entity, authUser.getId()));
    }

    @PutMapping("/{id}")
    public ApiResponse<Domain> update(@PathVariable Long id, @RequestBody Domain patch, @AuthenticationPrincipal AuthUser authUser) {
        return ApiResponse.ok(service.update(id, patch, authUser.getId()));
    }

    @DeleteMapping("/{id}")
    public ApiResponse<Void> delete(@PathVariable Long id, @AuthenticationPrincipal AuthUser authUser) {
        service.delete(id, authUser.getId());
        return ApiResponse.ok();
    }
}
