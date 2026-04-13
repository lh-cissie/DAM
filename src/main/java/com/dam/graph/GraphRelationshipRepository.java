package com.dam.graph;

/**
 * Placeholder interface for graph relationship queries.
 * Actual Cypher queries are executed via Neo4jClient in GraphTraversalServiceImpl
 * and GraphSyncServiceImpl to support complex multi-hop traversals.
 */
public interface GraphRelationshipRepository {
    // Custom Cypher queries are executed via Neo4jClient, not Neo4jRepository
}
