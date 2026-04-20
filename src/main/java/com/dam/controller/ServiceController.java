package com.dam.controller;

import com.dam.common.ApiResponse;
import com.dam.security.AuthUser;
import com.dam.service.ServiceEntityService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@Tag(name = "Services", description = "服务管理")
@RestController
@RequestMapping("/api/v1/services")
@RequiredArgsConstructor
public class ServiceController {
    private final ServiceEntityService service;

    @GetMapping
    public ApiResponse<Page<com.dam.entity.Service>> list(@RequestParam(required = false) String q, Pageable pageable) {
        return ApiResponse.ok(service.list(q, pageable));
    }

    @GetMapping("/by-domain/{domainId}")
    public ApiResponse<java.util.List<com.dam.entity.Service>> listByDomain(@PathVariable Long domainId) {
        return ApiResponse.ok(service.listByDomain(domainId));
    }

    @GetMapping("/{id}")
    public ApiResponse<com.dam.entity.Service> get(@PathVariable Long id) {
        return ApiResponse.ok(service.get(id));
    }

    @PostMapping
    public ApiResponse<com.dam.entity.Service> create(@RequestBody com.dam.entity.Service entity, @AuthenticationPrincipal AuthUser authUser) {
        return ApiResponse.ok(service.create(entity, authUser.getId()));
    }

    @PutMapping("/{id}")
    public ApiResponse<com.dam.entity.Service> update(@PathVariable Long id, @RequestBody com.dam.entity.Service patch, @AuthenticationPrincipal AuthUser authUser) {
        return ApiResponse.ok(service.update(id, patch, authUser.getId()));
    }

    @DeleteMapping("/{id}")
    public ApiResponse<Void> delete(@PathVariable Long id, @AuthenticationPrincipal AuthUser authUser) {
        service.delete(id, authUser.getId());
        return ApiResponse.ok();
    }
}
