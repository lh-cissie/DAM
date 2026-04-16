package com.dam.repository;

import com.dam.entity.FeatureGroup;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface FeatureGroupRepository extends JpaRepository<FeatureGroup, Long> {
    List<FeatureGroup> findByApplicationId(Long applicationId);
    List<FeatureGroup> findByApplicationIdAndNameContainingIgnoreCase(Long applicationId, String name);
}
