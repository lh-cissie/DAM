package com.dam.controller;

import com.dam.common.ApiResponse;
import com.dam.entity.ProductLine;
import com.dam.security.AuthUser;
import com.dam.service.ProductLineService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@Tag(name = "ProductLines", description = "产品线管理")
@RestController
@RequestMapping("/api/v1/product-lines")
@RequiredArgsConstructor
public class ProductLineController {

    private final ProductLineService service;

    @Operation(summary = "列表（支持分页、关键词搜索）")
    @GetMapping
    public ApiResponse<Page<ProductLine>> list(@RequestParam(required = false) String q, Pageable pageable) {
        return ApiResponse.ok(service.list(q, pageable));
    }

    @Operation(summary = "详情")
    @GetMapping("/{id}")
    public ApiResponse<ProductLine> get(@PathVariable Long id) {
        return ApiResponse.ok(service.get(id));
    }

    @Operation(summary = "创建")
    @PostMapping
    public ApiResponse<ProductLine> create(@RequestBody ProductLine entity,
                                            @AuthenticationPrincipal AuthUser authUser) {
        return ApiResponse.ok(service.create(entity, authUser.getId()));
    }

    @Operation(summary = "更新")
    @PutMapping("/{id}")
    public ApiResponse<ProductLine> update(@PathVariable Long id,
                                            @RequestBody ProductLine patch,
                                            @AuthenticationPrincipal AuthUser authUser) {
        return ApiResponse.ok(service.update(id, patch, authUser.getId()));
    }

    @Operation(summary = "软删除")
    @DeleteMapping("/{id}")
    public ApiResponse<Void> delete(@PathVariable Long id,
                                     @AuthenticationPrincipal AuthUser authUser) {
        service.delete(id, authUser.getId());
        return ApiResponse.ok();
    }
}
