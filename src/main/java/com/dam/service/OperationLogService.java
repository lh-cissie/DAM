package com.dam.service;

import com.dam.entity.OperationLog;
import com.dam.repository.OperationLogRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class OperationLogService {

    private final OperationLogRepository logRepository;

    @Async
    public void log(Long userId, String action, String entityType, Long entityId, String entityName) {
        OperationLog entry = OperationLog.builder()
                .userId(userId)
                .action(action)
                .entityType(entityType)
                .entityId(entityId)
                .entityName(entityName)
                .build();
        logRepository.save(entry);
    }
}
