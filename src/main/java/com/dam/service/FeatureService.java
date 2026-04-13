package com.dam.service;

import com.dam.entity.Feature;
import com.dam.entity.enums.EntityType;
import com.dam.event.AssetChangedEvent;
import com.dam.exception.BusinessException;
import com.dam.repository.FeatureRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

@Service
@RequiredArgsConstructor
public class FeatureService {
    private final FeatureRepository repository;
    private final PermissionService permissionService;
    private final OperationLogService logService;
    private final ApplicationEventPublisher eventPublisher;

    public Page<Feature> list(String q, Pageable pageable) {
        if (StringUtils.hasText(q)) return repository.findByNameContainingIgnoreCase(q, pageable);
        return repository.findAll(pageable);
    }

    public Feature get(Long id) {
        return repository.findById(id).orElseThrow(() -> BusinessException.notFound("Feature not found: " + id));
    }

    public Feature create(Feature entity, Long userId) {
        Feature saved = repository.save(entity);
        logService.log(userId, "CREATE", "FEATURE", saved.getId(), saved.getName());
        eventPublisher.publishEvent(new AssetChangedEvent(EntityType.FEATURE, saved.getId(), "CREATE"));
        return saved;
    }

    public Feature update(Long id, Feature patch, Long userId) {
        Feature existing = get(id);
        checkEdit(userId, existing.getGroupId());
        if (StringUtils.hasText(patch.getName())) existing.setName(patch.getName());
        if (patch.getDescription() != null) existing.setDescription(patch.getDescription());
        if (patch.getGroupId() != null) existing.setGroupId(patch.getGroupId());
        if (patch.getApplicationId() != null) existing.setApplicationId(patch.getApplicationId());
        Feature saved = repository.save(existing);
        logService.log(userId, "UPDATE", "FEATURE", saved.getId(), saved.getName());
        eventPublisher.publishEvent(new AssetChangedEvent(EntityType.FEATURE, saved.getId(), "UPDATE"));
        return saved;
    }

    public void delete(Long id, Long userId) {
        Feature existing = get(id);
        checkDelete(userId, existing.getGroupId());
        existing.setIsDeleted(true);
        repository.save(existing);
        logService.log(userId, "DELETE", "FEATURE", id, existing.getName());
        eventPublisher.publishEvent(new AssetChangedEvent(EntityType.FEATURE, id, "DELETE"));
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

