package com.dam.repository;

import com.dam.entity.TechDoc;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface TechDocRepository extends JpaRepository<TechDoc, Long> {
    Page<TechDoc> findByTitleContainingIgnoreCase(String title, Pageable pageable);
    List<TechDoc> findByFeatureId(Long featureId);
    List<TechDoc> findByServiceId(Long serviceId);
}
