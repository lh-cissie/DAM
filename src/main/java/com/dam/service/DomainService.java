package com.dam.service;

import com.dam.entity.Domain;
import com.dam.entity.enums.EntityType;
import com.dam.event.AssetChangedEvent;
import com.dam.exception.BusinessException;
import com.dam.repository.DomainRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

@Service
@RequiredArgsConstructor
public class DomainService {
    private final DomainRepository repository;
    private final PermissionService permissionService;
    private final OperationLogService logService;
    private final ApplicationEventPublisher eventPublisher;

    public Page<Domain> list(String q, Pageable pageable) {
        if (StringUtils.hasText(q)) return repository.findByNameContainingIgnoreCase(q, pageable);
        return repository.findAll(pageable);
    }

    public Domain get(Long id) {
        return repository.findById(id).orElseThrow(() -> BusinessException.notFound("Domain not found: " + id));
    }

    public Domain create(Domain entity, Long userId) {
        Domain saved = repository.save(entity);
        logService.log(userId, "CREATE", "DOMAIN", saved.getId(), saved.getName());
        eventPublisher.publishEvent(new AssetChangedEvent(EntityType.DOMAIN, saved.getId(), "CREATE"));
        return saved;
    }

    public Domain update(Long id, Domain patch, Long userId) {
        Domain existing = get(id);
        checkEdit(userId, existing.getGroupId());
        if (StringUtils.hasText(patch.getName())) existing.setName(patch.getName());
        if (patch.getDescription() != null) existing.setDescription(patch.getDescription());
        if (patch.getGroupId() != null) existing.setGroupId(patch.getGroupId());
        Domain saved = repository.save(existing);
        logService.log(userId, "UPDATE", "DOMAIN", saved.getId(), saved.getName());
        eventPublisher.publishEvent(new AssetChangedEvent(EntityType.DOMAIN, saved.getId(), "UPDATE"));
        return saved;
    }

    public void delete(Long id, Long userId) {
        Domain existing = get(id);
        checkDelete(userId, existing.getGroupId());
        existing.setIsDeleted(true);
        repository.save(existing);
        logService.log(userId, "DELETE", "DOMAIN", id, existing.getName());
        eventPublisher.publishEvent(new AssetChangedEvent(EntityType.DOMAIN, id, "DELETE"));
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

