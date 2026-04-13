package com.dam.repository;

import com.dam.entity.CodePath;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface CodePathRepository extends JpaRepository<CodePath, Long> {
    Page<CodePath> findByFilePathContainingIgnoreCase(String filePath, Pageable pageable);
    List<CodePath> findByServiceId(Long serviceId);
    List<CodePath> findByRepoName(String repoName);
    List<CodePath> findByRepoNameContaining(String repoName);
}
