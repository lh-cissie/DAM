package com.dam.repository;

import com.dam.entity.ProductLine;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ProductLineRepository extends JpaRepository<ProductLine, Long> {
    Page<ProductLine> findByNameContainingIgnoreCase(String name, Pageable pageable);
}
