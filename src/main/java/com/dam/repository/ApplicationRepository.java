package com.dam.repository;

import com.dam.entity.Application;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ApplicationRepository extends JpaRepository<Application, Long> {
    Page<Application> findByNameContainingIgnoreCase(String name, Pageable pageable);
    List<Application> findByProductLineId(Long productLineId);
}
