package com.dam.repository;

import com.dam.entity.Service;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ServiceRepository extends JpaRepository<Service, Long> {
    Page<Service> findByNameContainingIgnoreCase(String name, Pageable pageable);
    List<Service> findByDomainId(Long domainId);
}
