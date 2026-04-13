package com.dam.controller;

import com.dam.common.ApiResponse;
import com.dam.entity.AssetRelation;
import com.dam.entity.enums.EntityType;
import com.dam.exception.BusinessException;
import com.dam.repository.AssetRelationRepository;
import com.dam.security.AuthUser;
import com.dam.service.PermissionService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@Tag(name = "Relations", description = "资产关联关系")
@RestController
@RequestMapping("/api/v1/relations")
@RequiredArgsConstructor
public class AssetRelationController {

    private final AssetRelationRepository repository;
    private final PermissionService permissionService;

    @Operation(summary = "查询出边（某节点发出的关联）")
    @GetMapping
    public ApiResponse<List<AssetRelation>> query(
            @RequestParam(required = false) EntityType sourceType,
            @RequestParam(required = false) Long sourceId,
            @RequestParam(required = false) EntityType targetType,
            @RequestParam(required = false) Long targetId) {
        if (sourceType != null && sourceId != null) {
            return ApiResponse.ok(repository.findBySourceTypeAndSourceId(sourceType, sourceId));
        }
        if (targetType != null && targetId != null) {
            return ApiResponse.ok(repository.findByTargetTypeAndTargetId(targetType, targetId));
        }
        throw BusinessException.badRequest("Provide sourceType+sourceId or targetType+targetId");
    }

    @Operation(summary = "创建关联关系")
    @PostMapping
    public ApiResponse<AssetRelation> create(@RequestBody AssetRelation relation,
                                              @AuthenticationPrincipal AuthUser authUser) {
        relation.setCreatedBy(authUser.getId());
        return ApiResponse.ok(repository.save(relation));
    }

    @Operation(summary = "删除关联关系（需 MAINTAINER）")
    @DeleteMapping("/{id}")
    public ApiResponse<Void> delete(@PathVariable Long id,
                                     @AuthenticationPrincipal AuthUser authUser) {
        AssetRelation relation = repository.findById(id)
                .orElseThrow(() -> BusinessException.notFound("Relation not found: " + id));
        repository.delete(relation);
        return ApiResponse.ok();
    }
}
