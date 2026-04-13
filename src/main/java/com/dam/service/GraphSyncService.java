package com.dam.service;

import com.dam.entity.enums.EntityType;

public interface GraphSyncService {
    void syncNode(EntityType type, Long pgId);
    void deleteNode(EntityType type, Long pgId);
    void syncRelation(Long pgRelationId);
    void deleteRelation(Long pgRelationId);
    void rebuildAll();
}
