package com.dam.service;

import com.dam.entity.TechDoc;
import com.dam.entity.enums.EntityType;
import com.dam.event.AssetChangedEvent;
import com.dam.exception.BusinessException;
import com.dam.repository.TechDocRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

@Service
@RequiredArgsConstructor
public class TechDocService {
    private final TechDocRepository repository;
    private final PermissionService permissionService;
    private final OperationLogService logService;
    private final ApplicationEventPublisher eventPublisher;

    public Page<TechDoc> list(String q, Pageable pageable) {
        if (StringUtils.hasText(q)) return repository.findByTitleContainingIgnoreCase(q, pageable);
        return repository.findAll(pageable);
    }

    public TechDoc get(Long id) {
        return repository.findById(id).orElseThrow(() -> BusinessException.notFound("TechDoc not found: " + id));
    }

    public TechDoc create(TechDoc entity, Long userId) {
        TechDoc saved = repository.save(entity);
        logService.log(userId, "CREATE", "TECH_DOC", saved.getId(), saved.getTitle());
        eventPublisher.publishEvent(new AssetChangedEvent(EntityType.TECH_DOC, saved.getId(), "CREATE"));
        return saved;
    }

    public TechDoc update(Long id, TechDoc patch, Long userId) {
        TechDoc existing = get(id);
        checkEdit(userId, existing.getGroupId());
        if (StringUtils.hasText(patch.getTitle())) existing.setTitle(patch.getTitle());
        if (patch.getGroupId() != null) existing.setGroupId(patch.getGroupId());
        if (patch.getContent() != null) existing.setContent(patch.getContent());
        if (patch.getDocType() != null) existing.setDocType(patch.getDocType());
        TechDoc saved = repository.save(existing);
        logService.log(userId, "UPDATE", "TECH_DOC", saved.getId(), saved.getTitle());
        eventPublisher.publishEvent(new AssetChangedEvent(EntityType.TECH_DOC, saved.getId(), "UPDATE"));
        return saved;
    }

    public void delete(Long id, Long userId) {
        TechDoc existing = get(id);
        checkDelete(userId, existing.getGroupId());
        existing.setIsDeleted(true);
        repository.save(existing);
        logService.log(userId, "DELETE", "TECH_DOC", id, existing.getTitle());
        eventPublisher.publishEvent(new AssetChangedEvent(EntityType.TECH_DOC, id, "DELETE"));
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

