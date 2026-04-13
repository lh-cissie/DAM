package com.dam.service;

import com.dam.entity.ProductLine;
import com.dam.entity.enums.EntityType;
import com.dam.event.AssetChangedEvent;
import com.dam.exception.BusinessException;
import com.dam.repository.ProductLineRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

@Service
@RequiredArgsConstructor
public class ProductLineService {

    private final ProductLineRepository repository;
    private final PermissionService permissionService;
    private final OperationLogService logService;
    private final ApplicationEventPublisher eventPublisher;

    public Page<ProductLine> list(String q, Pageable pageable) {
        if (StringUtils.hasText(q)) {
            return repository.findByNameContainingIgnoreCase(q, pageable);
        }
        return repository.findAll(pageable);
    }

    public ProductLine get(Long id) {
        return repository.findById(id)
                .orElseThrow(() -> BusinessException.notFound("ProductLine not found: " + id));
    }

    public ProductLine create(ProductLine entity, Long userId) {
        ProductLine saved = repository.save(entity);
        logService.log(userId, "CREATE", "PRODUCT_LINE", saved.getId(), saved.getName());
        eventPublisher.publishEvent(new AssetChangedEvent(EntityType.PRODUCT_LINE, saved.getId(), "CREATE"));
        return saved;
    }

    public ProductLine update(Long id, ProductLine patch, Long userId) {
        ProductLine existing = get(id);
        checkEdit(userId, existing.getGroupId());
        if (StringUtils.hasText(patch.getName())) existing.setName(patch.getName());
        if (patch.getDescription() != null) existing.setDescription(patch.getDescription());
        if (patch.getGroupId() != null) existing.setGroupId(patch.getGroupId());
        ProductLine saved = repository.save(existing);
        logService.log(userId, "UPDATE", "PRODUCT_LINE", saved.getId(), saved.getName());
        eventPublisher.publishEvent(new AssetChangedEvent(EntityType.PRODUCT_LINE, saved.getId(), "UPDATE"));
        return saved;
    }

    public void delete(Long id, Long userId) {
        ProductLine existing = get(id);
        checkDelete(userId, existing.getGroupId());
        existing.setIsDeleted(true);
        repository.save(existing);
        logService.log(userId, "DELETE", "PRODUCT_LINE", id, existing.getName());
        eventPublisher.publishEvent(new AssetChangedEvent(EntityType.PRODUCT_LINE, id, "DELETE"));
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

