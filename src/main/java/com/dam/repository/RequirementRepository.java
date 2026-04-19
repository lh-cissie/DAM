package com.dam.repository;

import com.dam.entity.Requirement;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface RequirementRepository extends JpaRepository<Requirement, Long> {
    Page<Requirement> findByTitleContainingIgnoreCase(String title, Pageable pageable);
    Page<Requirement> findByFeatureId(Long featureId, Pageable pageable);
    Page<Requirement> findByFeatureIdAndTitleContainingIgnoreCase(Long featureId, String title, Pageable pageable);
    List<Requirement> findByFeatureId(Long featureId);
}
