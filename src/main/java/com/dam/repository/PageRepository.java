package com.dam.repository;

import com.dam.entity.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface PageRepository extends JpaRepository<Page, Long> {
    org.springframework.data.domain.Page<Page> findByNameContainingIgnoreCase(String name, Pageable pageable);
    List<Page> findByApplicationId(Long applicationId);
}
