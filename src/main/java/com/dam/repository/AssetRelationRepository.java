package com.dam.repository;

import com.dam.entity.AssetRelation;
import com.dam.entity.enums.EntityType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;

public interface AssetRelationRepository extends JpaRepository<AssetRelation, Long> {
    List<AssetRelation> findBySourceTypeAndSourceId(EntityType sourceType, Long sourceId);
    List<AssetRelation> findByTargetTypeAndTargetId(EntityType targetType, Long targetId);

    @Query("SELECT r.relationType as type, COUNT(r) as cnt FROM AssetRelation r GROUP BY r.relationType")
    List<Object[]> countGroupByRelationType();

    @Query("SELECT COUNT(r) FROM AssetRelation r WHERE r.createdAt >= :since")
    long countCreatedSince(@Param("since") Instant since);

    @Query("SELECT COUNT(r) FROM AssetRelation r WHERE r.createdAt >= :from AND r.createdAt < :to")
    long countCreatedOnDay(@Param("from") Instant from, @Param("to") Instant to);

    @Query(value = """
        SELECT node_key, entity_type, pg_id, SUM(cnt) as connection_count
        FROM (
          SELECT CONCAT(source_type, '_', source_id) as node_key,
                 source_type as entity_type, source_id as pg_id, COUNT(*) as cnt
          FROM asset_relations GROUP BY source_type, source_id
          UNION ALL
          SELECT CONCAT(target_type, '_', target_id),
                 target_type, target_id, COUNT(*)
          FROM asset_relations GROUP BY target_type, target_id
        ) t
        GROUP BY node_key, entity_type, pg_id
        ORDER BY connection_count DESC
        LIMIT :limit
        """, nativeQuery = true)
    List<Object[]> findTopNodesByConnectionCount(@Param("limit") int limit);

    @Query(value = """
        SELECT source_type, source_id, target_type, target_id, relation_type
        FROM asset_relations
        LIMIT :limit
        """, nativeQuery = true)
    List<Object[]> findTopEdges(@Param("limit") int limit);
}
