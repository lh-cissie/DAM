package com.dam.service;

import com.dam.entity.CodePath;
import com.dam.entity.enums.EntityType;
import com.dam.event.AssetChangedEvent;
import com.dam.exception.BusinessException;
import com.dam.repository.CodePathRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

@Service
@RequiredArgsConstructor
public class CodePathService {
    private final CodePathRepository repository;
    private final PermissionService permissionService;
    private final OperationLogService logService;
    private final ApplicationEventPublisher eventPublisher;

    public Page<CodePath> list(String q, Pageable pageable) {
        if (StringUtils.hasText(q)) return repository.findByFilePathContainingIgnoreCase(q, pageable);
        return repository.findAll(pageable);
    }

    public CodePath get(Long id) {
        return repository.findById(id).orElseThrow(() -> BusinessException.notFound("CodePath not found: " + id));
    }

    public CodePath create(CodePath entity, Long userId) {
        CodePath saved = repository.save(entity);
        logService.log(userId, "CREATE", "CODE_PATH", saved.getId(), saved.getFilePath());
        eventPublisher.publishEvent(new AssetChangedEvent(EntityType.CODE_PATH, saved.getId(), "CREATE"));
        return saved;
    }

    public CodePath update(Long id, CodePath patch, Long userId) {
        CodePath existing = get(id);
        checkEdit(userId, existing.getGroupId());
        if (patch.getDescription() != null) existing.setDescription(patch.getDescription());
        if (patch.getGroupId() != null) existing.setGroupId(patch.getGroupId());
        if (patch.getServiceId() != null) existing.setServiceId(patch.getServiceId());
        if (patch.getRepoName() != null) existing.setRepoName(patch.getRepoName());
        if (patch.getFilePath() != null) existing.setFilePath(patch.getFilePath());
        CodePath saved = repository.save(existing);
        logService.log(userId, "UPDATE", "CODE_PATH", saved.getId(), saved.getFilePath());
        eventPublisher.publishEvent(new AssetChangedEvent(EntityType.CODE_PATH, saved.getId(), "UPDATE"));
        return saved;
    }

    public void delete(Long id, Long userId) {
        CodePath existing = get(id);
        checkDelete(userId, existing.getGroupId());
        existing.setIsDeleted(true);
        repository.save(existing);
        logService.log(userId, "DELETE", "CODE_PATH", id, existing.getFilePath());
        eventPublisher.publishEvent(new AssetChangedEvent(EntityType.CODE_PATH, id, "DELETE"));
    }

    private void checkEdit(Long userId, Long groupId) {
        if (groupId != null && !permissionService.canEdit(userId, groupId)) {
            throw new org.springframework.security.access.AccessDeniedException("Edit permission required");
        }
    }

    private void checkDelete(Long userId, Long groupId) {
        if (groupId != null && !permissionService.canDelete(userId, groupId)) {
            throw new org.springframework.security.access.AccessDeniedException("MAINTAINER permission required");
        }
    }
}

