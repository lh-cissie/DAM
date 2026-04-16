package com.dam.service;

import com.dam.entity.FeatureGroup;
import com.dam.exception.BusinessException;
import com.dam.repository.FeatureGroupRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import java.util.List;

@Service
@RequiredArgsConstructor
public class FeatureGroupService {

    private final FeatureGroupRepository repository;

    public List<FeatureGroup> list(Long applicationId, String q) {
        if (applicationId == null) return repository.findAll();
        if (q != null && !q.isBlank()) {
            return repository.findByApplicationIdAndNameContainingIgnoreCase(applicationId, q);
        }
        return repository.findByApplicationId(applicationId);
    }

    public FeatureGroup get(Long id) {
        return repository.findById(id)
                .orElseThrow(() -> BusinessException.notFound("FeatureGroup not found: " + id));
    }

    public FeatureGroup create(FeatureGroup entity, Long userId) {
        return repository.save(entity);
    }

    public FeatureGroup update(Long id, FeatureGroup patch, Long userId) {
        FeatureGroup existing = get(id);
        if (patch.getName() != null) existing.setName(patch.getName());
        if (patch.getDescription() != null) existing.setDescription(patch.getDescription());
        if (patch.getApplicationId() != null) existing.setApplicationId(patch.getApplicationId());
        return repository.save(existing);
    }

    public void delete(Long id, Long userId) {
        FeatureGroup existing = get(id);
        existing.setIsDeleted(true);
        repository.save(existing);
    }
}
