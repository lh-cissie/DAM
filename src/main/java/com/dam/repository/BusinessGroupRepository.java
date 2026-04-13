package com.dam.repository;

import com.dam.entity.BusinessGroup;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface BusinessGroupRepository extends JpaRepository<BusinessGroup, Long> {
    Page<BusinessGroup> findByNameContainingIgnoreCase(String name, Pageable pageable);
}
