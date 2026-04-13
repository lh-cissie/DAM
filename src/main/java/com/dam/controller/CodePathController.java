package com.dam.controller;

import com.dam.common.ApiResponse;
import com.dam.entity.CodePath;
import com.dam.security.AuthUser;
import com.dam.service.CodePathService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@Tag(name = "CodePaths", description = "代码路径管理")
@RestController
@RequestMapping("/api/v1/code-paths")
@RequiredArgsConstructor
public class CodePathController {
    private final CodePathService service;

    @GetMapping
    public ApiResponse<Page<CodePath>> list(@RequestParam(required = false) String q, Pageable pageable) {
        return ApiResponse.ok(service.list(q, pageable));
    }

    @GetMapping("/{id}")
    public ApiResponse<CodePath> get(@PathVariable Long id) {
        return ApiResponse.ok(service.get(id));
    }

    @PostMapping
    public ApiResponse<CodePath> create(@RequestBody CodePath entity, @AuthenticationPrincipal AuthUser authUser) {
        return ApiResponse.ok(service.create(entity, authUser.getId()));
    }

    @PutMapping("/{id}")
    public ApiResponse<CodePath> update(@PathVariable Long id, @RequestBody CodePath patch, @AuthenticationPrincipal AuthUser authUser) {
        return ApiResponse.ok(service.update(id, patch, authUser.getId()));
    }

    @DeleteMapping("/{id}")
    public ApiResponse<Void> delete(@PathVariable Long id, @AuthenticationPrincipal AuthUser authUser) {
        service.delete(id, authUser.getId());
        return ApiResponse.ok();
    }
}
