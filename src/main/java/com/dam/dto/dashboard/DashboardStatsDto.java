package com.dam.dto.dashboard;

import lombok.Builder;
import lombok.Data;
import java.util.List;

@Data
@Builder
public class DashboardStatsDto {
    private long totalAssets;
    private long totalRelations;
    private long serviceCount;
    private long apiCount;
    private long recentAddedCount;
    private long domainCount;
    private List<EntityCount> entityDistribution;
    private List<RelationCount> relationDistribution;
    private List<DailyGrowth> dailyGrowth;
    private List<HotNode> hotNodes;
    private List<HotEdge> hotEdges;

    @Data @Builder public static class EntityCount { private String type; private long count; }
    @Data @Builder public static class RelationCount { private String type; private long count; }
    @Data @Builder public static class DailyGrowth { private String date; private long count; }
    @Data @Builder public static class HotNode {
        private String id;
        private String entityType;
        private String name;
        private long connectionCount;
    }
    @Data @Builder public static class HotEdge {
        private String source;
        private String target;
        private String type;
    }
}
