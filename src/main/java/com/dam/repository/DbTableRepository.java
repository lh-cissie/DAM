package com.dam.repository;

import com.dam.entity.DbTable;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface DbTableRepository extends JpaRepository<DbTable, Long> {
    Page<DbTable> findByNameContainingIgnoreCase(String name, Pageable pageable);
    List<DbTable> findByServiceId(Long serviceId);
}
