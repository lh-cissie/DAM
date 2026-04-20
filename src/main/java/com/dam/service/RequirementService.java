package com.dam.service;

import com.dam.entity.Requirement;
import com.dam.entity.enums.EntityType;
import com.dam.event.AssetChangedEvent;
import com.dam.exception.BusinessException;
import com.dam.repository.RequirementRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

@Service
@RequiredArgsConstructor
public class RequirementService {
    private final RequirementRepository repository;
    private final PermissionService permissionService;
    private final OperationLogService logService;
    private final ApplicationEventPublisher eventPublisher;

    public Page<Requirement> list(String q, Long featureId, Pageable pageable) {
        if (featureId != null) {
            if (StringUtils.hasText(q)) return repository.findByFeatureIdAndTitleContainingIgnoreCase(featureId, q, pageable);
            return repository.findByFeatureId(featureId, pageable);
        }
        if (StringUtils.hasText(q)) return repository.findByTitleContainingIgnoreCase(q, pageable);
        return repository.findAll(pageable);
    }

    public Requirement get(Long id) {
        return repository.findById(id).orElseThrow(() -> BusinessException.notFound("Requirement not found: " + id));
    }

    public Requirement create(Requirement entity, Long userId) {
        Requirement saved = repository.save(entity);
        logService.log(userId, "CREATE", "REQUIREMENT", saved.getId(), saved.getTitle());
        eventPublisher.publishEvent(new AssetChangedEvent(EntityType.REQUIREMENT, saved.getId(), "CREATE"));
        return saved;
    }

    public Requirement update(Long id, Requirement patch, Long userId) {
        Requirement existing = get(id);
        checkEdit(userId, existing.getGroupId());
        if (StringUtils.hasText(patch.getTitle())) existing.setTitle(patch.getTitle());
        if (patch.getGroupId() != null) existing.setGroupId(patch.getGroupId());
        if (patch.getFeatureId() != null) existing.setFeatureId(patch.getFeatureId());
        if (patch.getContent() != null) existing.setContent(patch.getContent());
        if (patch.getSourceUrl() != null) existing.setSourceUrl(patch.getSourceUrl());
        if (patch.getStatus() != null) existing.setStatus(patch.getStatus());
        if (patch.getPriority() != null) existing.setPriority(patch.getPriority());
        Requirement saved = repository.save(existing);
        logService.log(userId, "UPDATE", "REQUIREMENT", saved.getId(), saved.getTitle());
        eventPublisher.publishEvent(new AssetChangedEvent(EntityType.REQUIREMENT, saved.getId(), "UPDATE"));
        return saved;
    }

    public void delete(Long id, Long userId) {
        Requirement existing = get(id);
        checkDelete(userId, existing.getGroupId());
        existing.setIsDeleted(true);
        repository.save(existing);
        logService.log(userId, "DELETE", "REQUIREMENT", id, existing.getTitle());
        eventPublisher.publishEvent(new AssetChangedEvent(EntityType.REQUIREMENT, id, "DELETE"));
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

