package com.dam.service;

import com.dam.dto.graph.FeatureContextResult;
import com.dam.dto.graph.NodeRef;
import com.dam.dto.graph.SkillDataSet;
import com.dam.dto.graph.SubgraphResult;
import com.dam.entity.enums.EntityType;

import java.util.List;

public interface GraphTraversalService {

    /**
     * Return a subgraph centered on the given node (React Flow compatible format).
     */
    SubgraphResult getSubgraph(EntityType type, Long id);

    /**
     * Return upstream nodes (nodes that point to this node) up to given depth.
     */
    List<NodeRef> getUpstream(EntityType type, Long id, int depth);

    /**
     * Return downstream nodes (nodes that this node points to) up to given depth.
     */
    List<NodeRef> getDownstream(EntityType type, Long id, int depth);

    /**
     * Return direct neighbors of the node up to given depth.
     */
    List<NodeRef> getNeighbors(EntityType type, Long id, int depth);

    /**
     * Return full graph filtered by groupIds and entityTypes up to maxNodes.
     */
    SubgraphResult getFullGraph(List<Long> groupIds, List<String> entityTypes, int maxNodes);

    /**
     * Assemble the full context for a Feature: requirements, APIs, pages,
     * tables, services, techDocs, codePaths, and dependency feature summaries.
     */
    FeatureContextResult traverseFromFeature(Long featureId);

    /**
     * Collect a SkillDataSet from the given set of node refs.
     */
    SkillDataSet collectSkillData(List<NodeRef> nodes);
}
