package com.dam.graph;

import org.springframework.data.neo4j.repository.Neo4jRepository;
import org.springframework.data.neo4j.repository.query.Query;

import java.util.List;
import java.util.Optional;

public interface AssetNodeRepository extends Neo4jRepository<AssetNode, String> {

    Optional<AssetNode> findByPgIdAndEntityType(Long pgId, String entityType);

    List<AssetNode> findByEntityType(String entityType);

    void deleteByPgIdAndEntityType(Long pgId, String entityType);

    @Query("MATCH (n {pgId: $pgId, entityType: $entityType}) RETURN n")
    Optional<AssetNode> findNode(Long pgId, String entityType);
}
