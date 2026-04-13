package com.dam.service;

import com.dam.entity.DbTable;
import com.dam.entity.enums.EntityType;
import com.dam.event.AssetChangedEvent;
import com.dam.exception.BusinessException;
import com.dam.repository.DbTableRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

@Service
@RequiredArgsConstructor
public class DbTableService {
    private final DbTableRepository repository;
    private final PermissionService permissionService;
    private final OperationLogService logService;
    private final ApplicationEventPublisher eventPublisher;

    public Page<DbTable> list(String q, Pageable pageable) {
        if (StringUtils.hasText(q)) return repository.findByNameContainingIgnoreCase(q, pageable);
        return repository.findAll(pageable);
    }

    public DbTable get(Long id) {
        return repository.findById(id).orElseThrow(() -> BusinessException.notFound("DbTable not found: " + id));
    }

    public DbTable create(DbTable entity, Long userId) {
        DbTable saved = repository.save(entity);
        logService.log(userId, "CREATE", "DB_TABLE", saved.getId(), saved.getName());
        eventPublisher.publishEvent(new AssetChangedEvent(EntityType.DB_TABLE, saved.getId(), "CREATE"));
        return saved;
    }

    public DbTable update(Long id, DbTable patch, Long userId) {
        DbTable existing = get(id);
        checkEdit(userId, existing.getGroupId());
        if (StringUtils.hasText(patch.getName())) existing.setName(patch.getName());
        if (patch.getDescription() != null) existing.setDescription(patch.getDescription());
        if (patch.getGroupId() != null) existing.setGroupId(patch.getGroupId());
        if (patch.getServiceId() != null) existing.setServiceId(patch.getServiceId());
        if (patch.getDdl() != null) existing.setDdl(patch.getDdl());
        DbTable saved = repository.save(existing);
        logService.log(userId, "UPDATE", "DB_TABLE", saved.getId(), saved.getName());
        eventPublisher.publishEvent(new AssetChangedEvent(EntityType.DB_TABLE, saved.getId(), "UPDATE"));
        return saved;
    }

    public void delete(Long id, Long userId) {
        DbTable existing = get(id);
        checkDelete(userId, existing.getGroupId());
        existing.setIsDeleted(true);
        repository.save(existing);
        logService.log(userId, "DELETE", "DB_TABLE", id, existing.getName());
        eventPublisher.publishEvent(new AssetChangedEvent(EntityType.DB_TABLE, id, "DELETE"));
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

