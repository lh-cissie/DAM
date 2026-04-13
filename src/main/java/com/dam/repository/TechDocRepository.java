package com.dam.repository;

import com.dam.entity.TechDoc;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TechDocRepository extends JpaRepository<TechDoc, Long> {
    Page<TechDoc> findByTitleContainingIgnoreCase(String title, Pageable pageable);
}
