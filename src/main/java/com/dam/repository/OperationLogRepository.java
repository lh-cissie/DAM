package com.dam.repository;

import com.dam.entity.OperationLog;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.Instant;

public interface OperationLogRepository extends JpaRepository<OperationLog, Long> {
    Page<OperationLog> findByUserIdAndCreatedAtBetween(Long userId, Instant from, Instant to, Pageable pageable);
    Page<OperationLog> findByEntityType(String entityType, Pageable pageable);
}
