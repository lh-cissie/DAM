package com.dam.controller;

import com.dam.common.ApiResponse;
import com.dam.entity.Document;
import com.dam.exception.BusinessException;
import com.dam.repository.DocumentRepository;
import com.dam.security.AuthUser;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@Tag(name = "Documents", description = "产品文档管理")
@RestController
@RequestMapping("/api/v1/documents")
@RequiredArgsConstructor
public class DocumentController {

    private final DocumentRepository repository;

    @Operation(summary = "查询 Feature 下的产品文档")
    @GetMapping
    public ApiResponse<List<Document>> list(@RequestParam Long featureId) {
        return ApiResponse.ok(repository.findByFeatureId(featureId));
    }

    @Operation(summary = "创建产品文档")
    @PostMapping
    public ApiResponse<Document> create(
            @RequestBody Document entity,
            @AuthenticationPrincipal AuthUser authUser) {
        return ApiResponse.ok(repository.save(entity));
    }

    @Operation(summary = "更新产品文档")
    @PutMapping("/{id}")
    public ApiResponse<Document> update(
            @PathVariable Long id,
            @RequestBody Document patch,
            @AuthenticationPrincipal AuthUser authUser) {
        Document existing = repository.findById(id)
                .orElseThrow(() -> BusinessException.notFound("Document not found: " + id));
        if (patch.getTitle() != null) existing.setTitle(patch.getTitle());
        if (patch.getDocUrl() != null) existing.setDocUrl(patch.getDocUrl());
        if (patch.getDescription() != null) existing.setDescription(patch.getDescription());
        return ApiResponse.ok(repository.save(existing));
    }

    @Operation(summary = "删除产品文档（软删除）")
    @DeleteMapping("/{id}")
    public ApiResponse<Void> delete(
            @PathVariable Long id,
            @AuthenticationPrincipal AuthUser authUser) {
        Document existing = repository.findById(id)
                .orElseThrow(() -> BusinessException.notFound("Document not found: " + id));
        existing.setIsDeleted(true);
        repository.save(existing);
        return ApiResponse.ok();
    }
}
