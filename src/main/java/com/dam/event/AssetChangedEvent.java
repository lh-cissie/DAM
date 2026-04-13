package com.dam.event;

import com.dam.entity.enums.EntityType;
import lombok.Getter;

@Getter
public class AssetChangedEvent {

    private final EntityType entityType;
    private final Long entityId;
    private final String action; // CREATE | UPDATE | DELETE

    public AssetChangedEvent(EntityType entityType, Long entityId, String action) {
        this.entityType = entityType;
        this.entityId = entityId;
        this.action = action;
    }
}
