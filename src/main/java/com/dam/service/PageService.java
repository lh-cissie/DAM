package com.dam.service;

import com.dam.entity.Page;
import com.dam.entity.enums.EntityType;
import com.dam.event.AssetChangedEvent;
import com.dam.exception.BusinessException;
import com.dam.repository.PageRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

@Service
@RequiredArgsConstructor
public class PageService {
    private final PageRepository repository;
    private final PermissionService permissionService;
    private final OperationLogService logService;
    private final ApplicationEventPublisher eventPublisher;

    public org.springframework.data.domain.Page<Page> list(String q, Pageable pageable) {
        if (StringUtils.hasText(q)) return repository.findByNameContainingIgnoreCase(q, pageable);
        return repository.findAll(pageable);
    }

    public Page get(Long id) {
        return repository.findById(id).orElseThrow(() -> BusinessException.notFound("Page not found: " + id));
    }

    public Page create(Page entity, Long userId) {
        Page saved = repository.save(entity);
        logService.log(userId, "CREATE", "PAGE", saved.getId(), saved.getName());
        eventPublisher.publishEvent(new AssetChangedEvent(EntityType.PAGE, saved.getId(), "CREATE"));
        return saved;
    }

    public Page update(Long id, Page patch, Long userId) {
        Page existing = get(id);
        checkEdit(userId, existing.getGroupId());
        if (StringUtils.hasText(patch.getName())) existing.setName(patch.getName());
        if (patch.getDescription() != null) existing.setDescription(patch.getDescription());
        if (patch.getGroupId() != null) existing.setGroupId(patch.getGroupId());
        if (patch.getApplicationId() != null) existing.setApplicationId(patch.getApplicationId());
        if (patch.getRoutePath() != null) existing.setRoutePath(patch.getRoutePath());
        Page saved = repository.save(existing);
        logService.log(userId, "UPDATE", "PAGE", saved.getId(), saved.getName());
        eventPublisher.publishEvent(new AssetChangedEvent(EntityType.PAGE, saved.getId(), "UPDATE"));
        return saved;
    }

    public void delete(Long id, Long userId) {
        Page existing = get(id);
        checkDelete(userId, existing.getGroupId());
        existing.setIsDeleted(true);
        repository.save(existing);
        logService.log(userId, "DELETE", "PAGE", id, existing.getName());
        eventPublisher.publishEvent(new AssetChangedEvent(EntityType.PAGE, id, "DELETE"));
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
