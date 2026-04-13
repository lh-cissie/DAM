package com.dam.service;

import com.dam.entity.Api;
import com.dam.entity.enums.EntityType;
import com.dam.event.AssetChangedEvent;
import com.dam.exception.BusinessException;
import com.dam.repository.ApiRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

@Service
@RequiredArgsConstructor
public class ApiService {
    private final ApiRepository repository;
    private final PermissionService permissionService;
    private final OperationLogService logService;
    private final ApplicationEventPublisher eventPublisher;

    public Page<Api> list(String q, Pageable pageable) {
        if (StringUtils.hasText(q)) return repository.findByNameOrPathContainingIgnoreCase(q, pageable);
        return repository.findAll(pageable);
    }

    public Api get(Long id) {
        return repository.findById(id).orElseThrow(() -> BusinessException.notFound("Api not found: " + id));
    }

    public Api create(Api entity, Long userId) {
        Api saved = repository.save(entity);
        logService.log(userId, "CREATE", "API", saved.getId(), saved.getName());
        eventPublisher.publishEvent(new AssetChangedEvent(EntityType.API, saved.getId(), "CREATE"));
        return saved;
    }

    public Api update(Long id, Api patch, Long userId) {
        Api existing = get(id);
        checkEdit(userId, existing.getGroupId());
        if (StringUtils.hasText(patch.getName())) existing.setName(patch.getName());
        if (patch.getDescription() != null) existing.setDescription(patch.getDescription());
        if (patch.getGroupId() != null) existing.setGroupId(patch.getGroupId());
        if (patch.getServiceId() != null) existing.setServiceId(patch.getServiceId());
        if (patch.getHttpMethod() != null) existing.setHttpMethod(patch.getHttpMethod());
        if (patch.getPath() != null) existing.setPath(patch.getPath());
        if (patch.getRequestSchema() != null) existing.setRequestSchema(patch.getRequestSchema());
        if (patch.getResponseSchema() != null) existing.setResponseSchema(patch.getResponseSchema());
        if (patch.getTechConstraints() != null) existing.setTechConstraints(patch.getTechConstraints());
        Api saved = repository.save(existing);
        logService.log(userId, "UPDATE", "API", saved.getId(), saved.getName());
        eventPublisher.publishEvent(new AssetChangedEvent(EntityType.API, saved.getId(), "UPDATE"));
        return saved;
    }

    public void delete(Long id, Long userId) {
        Api existing = get(id);
        checkDelete(userId, existing.getGroupId());
        existing.setIsDeleted(true);
        repository.save(existing);
        logService.log(userId, "DELETE", "API", id, existing.getName());
        eventPublisher.publishEvent(new AssetChangedEvent(EntityType.API, id, "DELETE"));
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
