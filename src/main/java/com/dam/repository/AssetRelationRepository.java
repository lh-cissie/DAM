package com.dam.repository;

import com.dam.entity.AssetRelation;
import com.dam.entity.enums.EntityType;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface AssetRelationRepository extends JpaRepository<AssetRelation, Long> {
    List<AssetRelation> findBySourceTypeAndSourceId(EntityType sourceType, Long sourceId);
    List<AssetRelation> findByTargetTypeAndTargetId(EntityType targetType, Long targetId);
}
