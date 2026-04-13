package com.dam.service;

import com.dam.entity.Application;
import com.dam.entity.enums.EntityType;
import com.dam.event.AssetChangedEvent;
import com.dam.exception.BusinessException;
import com.dam.repository.ApplicationRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

@Service
@RequiredArgsConstructor
public class ApplicationService {
    private final ApplicationRepository repository;
    private final PermissionService permissionService;
    private final OperationLogService logService;
    private final ApplicationEventPublisher eventPublisher;

    public Page<Application> list(String q, Pageable pageable) {
        if (StringUtils.hasText(q)) return repository.findByNameContainingIgnoreCase(q, pageable);
        return repository.findAll(pageable);
    }

    public Application get(Long id) {
        return repository.findById(id).orElseThrow(() -> BusinessException.notFound("Application not found: " + id));
    }

    public Application create(Application entity, Long userId) {
        Application saved = repository.save(entity);
        logService.log(userId, "CREATE", "APPLICATION", saved.getId(), saved.getName());
        eventPublisher.publishEvent(new AssetChangedEvent(EntityType.APPLICATION, saved.getId(), "CREATE"));
        return saved;
    }

    public Application update(Long id, Application patch, Long userId) {
        Application existing = get(id);
        checkEdit(userId, existing.getGroupId());
        if (StringUtils.hasText(patch.getName())) existing.setName(patch.getName());
        if (patch.getDescription() != null) existing.setDescription(patch.getDescription());
        if (patch.getGroupId() != null) existing.setGroupId(patch.getGroupId());
        if (patch.getProductLineId() != null) existing.setProductLineId(patch.getProductLineId());
        if (patch.getAppType() != null) existing.setAppType(patch.getAppType());
        Application saved = repository.save(existing);
        logService.log(userId, "UPDATE", "APPLICATION", saved.getId(), saved.getName());
        eventPublisher.publishEvent(new AssetChangedEvent(EntityType.APPLICATION, saved.getId(), "UPDATE"));
        return saved;
    }

    public void delete(Long id, Long userId) {
        Application existing = get(id);
        checkDelete(userId, existing.getGroupId());
        existing.setIsDeleted(true);
        repository.save(existing);
        logService.log(userId, "DELETE", "APPLICATION", id, existing.getName());
        eventPublisher.publishEvent(new AssetChangedEvent(EntityType.APPLICATION, id, "DELETE"));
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

