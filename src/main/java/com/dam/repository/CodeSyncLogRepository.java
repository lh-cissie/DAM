package com.dam.repository;

import com.dam.entity.CodeSyncLog;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface CodeSyncLogRepository extends JpaRepository<CodeSyncLog, Long> {
    Optional<CodeSyncLog> findByCommitShaAndFilePath(String commitSha, String filePath);
    boolean existsByCommitShaAndFilePath(String commitSha, String filePath);
}
