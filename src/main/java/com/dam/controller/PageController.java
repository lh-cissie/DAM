package com.dam.controller;

import com.dam.common.ApiResponse;
import com.dam.security.AuthUser;
import com.dam.service.PageService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@Tag(name = "Pages", description = "页面管理")
@RestController
@RequestMapping("/api/v1/pages")
@RequiredArgsConstructor
public class PageController {
    private final PageService service;

    @GetMapping
    public ApiResponse<org.springframework.data.domain.Page<com.dam.entity.Page>> list(@RequestParam(required = false) String q, Pageable pageable) {
        return ApiResponse.ok(service.list(q, pageable));
    }

    @GetMapping("/{id}")
    public ApiResponse<com.dam.entity.Page> get(@PathVariable Long id) {
        return ApiResponse.ok(service.get(id));
    }

    @PostMapping
    public ApiResponse<com.dam.entity.Page> create(@RequestBody com.dam.entity.Page entity, @AuthenticationPrincipal AuthUser authUser) {
        return ApiResponse.ok(service.create(entity, authUser.getId()));
    }

    @PutMapping("/{id}")
    public ApiResponse<com.dam.entity.Page> update(@PathVariable Long id, @RequestBody com.dam.entity.Page patch, @AuthenticationPrincipal AuthUser authUser) {
        return ApiResponse.ok(service.update(id, patch, authUser.getId()));
    }

    @DeleteMapping("/{id}")
    public ApiResponse<Void> delete(@PathVariable Long id, @AuthenticationPrincipal AuthUser authUser) {
        service.delete(id, authUser.getId());
        return ApiResponse.ok();
    }
}
