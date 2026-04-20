package com.dam.service;

import com.dam.entity.enums.EntityType;
import com.dam.event.AssetChangedEvent;
import com.dam.exception.BusinessException;
import com.dam.repository.ServiceRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

@Service
@RequiredArgsConstructor
public class ServiceEntityService {
    private final ServiceRepository repository;
    private final PermissionService permissionService;
    private final OperationLogService logService;
    private final ApplicationEventPublisher eventPublisher;

    public Page<com.dam.entity.Service> list(String q, Pageable pageable) {
        if (StringUtils.hasText(q)) return repository.findByNameContainingIgnoreCase(q, pageable);
        return repository.findAll(pageable);
    }

    public java.util.List<com.dam.entity.Service> listByDomain(Long domainId) {
        return repository.findByDomainId(domainId);
    }

    public com.dam.entity.Service get(Long id) {
        return repository.findById(id).orElseThrow(() -> BusinessException.notFound("Service not found: " + id));
    }

    public com.dam.entity.Service create(com.dam.entity.Service entity, Long userId) {
        com.dam.entity.Service saved = repository.save(entity);
        logService.log(userId, "CREATE", "SERVICE", saved.getId(), saved.getName());
        eventPublisher.publishEvent(new AssetChangedEvent(EntityType.SERVICE, saved.getId(), "CREATE"));
        return saved;
    }

    public com.dam.entity.Service update(Long id, com.dam.entity.Service patch, Long userId) {
        com.dam.entity.Service existing = get(id);
        checkEdit(userId, existing.getGroupId());
        if (StringUtils.hasText(patch.getName())) existing.setName(patch.getName());
        if (patch.getDescription() != null) existing.setDescription(patch.getDescription());
        if (patch.getGroupId() != null) existing.setGroupId(patch.getGroupId());
        if (patch.getDomainId() != null) existing.setDomainId(patch.getDomainId());
        if (patch.getRepoUrl() != null) existing.setRepoUrl(patch.getRepoUrl());
        if (patch.getTechConstraints() != null) existing.setTechConstraints(patch.getTechConstraints());
        if (patch.getImplNotes() != null) existing.setImplNotes(patch.getImplNotes());
        com.dam.entity.Service saved = repository.save(existing);
        logService.log(userId, "UPDATE", "SERVICE", saved.getId(), saved.getName());
        eventPublisher.publishEvent(new AssetChangedEvent(EntityType.SERVICE, saved.getId(), "UPDATE"));
        return saved;
    }

    public void delete(Long id, Long userId) {
        com.dam.entity.Service existing = get(id);
        checkDelete(userId, existing.getGroupId());
        existing.setIsDeleted(true);
        repository.save(existing);
        logService.log(userId, "DELETE", "SERVICE", id, existing.getName());
        eventPublisher.publishEvent(new AssetChangedEvent(EntityType.SERVICE, id, "DELETE"));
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

