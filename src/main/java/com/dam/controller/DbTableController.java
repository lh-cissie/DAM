package com.dam.controller;

import com.dam.common.ApiResponse;
import com.dam.entity.DbTable;
import com.dam.security.AuthUser;
import com.dam.service.DbTableService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@Tag(name = "DbTables", description = "数据库表管理")
@RestController
@RequestMapping("/api/v1/db-tables")
@RequiredArgsConstructor
public class DbTableController {
    private final DbTableService service;

    @GetMapping
    public ApiResponse<Page<DbTable>> list(@RequestParam(required = false) String q, Pageable pageable) {
        return ApiResponse.ok(service.list(q, pageable));
    }

    @GetMapping("/{id}")
    public ApiResponse<DbTable> get(@PathVariable Long id) {
        return ApiResponse.ok(service.get(id));
    }

    @PostMapping
    public ApiResponse<DbTable> create(@RequestBody DbTable entity, @AuthenticationPrincipal AuthUser authUser) {
        return ApiResponse.ok(service.create(entity, authUser.getId()));
    }

    @PutMapping("/{id}")
    public ApiResponse<DbTable> update(@PathVariable Long id, @RequestBody DbTable patch, @AuthenticationPrincipal AuthUser authUser) {
        return ApiResponse.ok(service.update(id, patch, authUser.getId()));
    }

    @DeleteMapping("/{id}")
    public ApiResponse<Void> delete(@PathVariable Long id, @AuthenticationPrincipal AuthUser authUser) {
        service.delete(id, authUser.getId());
        return ApiResponse.ok();
    }
}
