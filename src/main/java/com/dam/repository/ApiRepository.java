package com.dam.repository;

import com.dam.entity.Api;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;

public interface ApiRepository extends JpaRepository<Api, Long> {
    @Query("SELECT a FROM Api a WHERE LOWER(a.name) LIKE LOWER(CONCAT('%', :name, '%')) OR LOWER(a.path) LIKE LOWER(CONCAT('%', :name, '%'))")
    Page<Api> findByNameOrPathContainingIgnoreCase(String name, Pageable pageable);
    List<Api> findByServiceId(Long serviceId);
    Optional<Api> findByHttpMethodIgnoreCaseAndPath(String httpMethod, String path);
    Optional<Api> findByServiceIdAndHttpMethodIgnoreCaseAndPath(Long serviceId, String httpMethod, String path);
}
