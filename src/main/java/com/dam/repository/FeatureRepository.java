package com.dam.repository;

import com.dam.entity.Feature;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface FeatureRepository extends JpaRepository<Feature, Long> {
    Page<Feature> findByNameContainingIgnoreCase(String name, Pageable pageable);
    List<Feature> findByApplicationId(Long applicationId);
}
