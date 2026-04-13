package com.dam.service.impl;

import com.dam.dto.dashboard.DashboardStatsDto;
import com.dam.repository.*;
import com.dam.service.DashboardService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.ZoneOffset;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class DashboardServiceImpl implements DashboardService {

    private final ProductLineRepository productLineRepository;
    private final ApplicationRepository applicationRepository;
    private final FeatureRepository featureRepository;
    private final ServiceRepository serviceRepository;
    private final ApiRepository apiRepository;
    private final DbTableRepository dbTableRepository;
    private final DomainRepository domainRepository;
    private final TechDocRepository techDocRepository;
    private final AssetRelationRepository assetRelationRepository;

    @Override
    public DashboardStatsDto getStats() {
        long serviceCount = serviceRepository.count();
        long apiCount = apiRepository.count();
        long domainCount = domainRepository.count();

        long totalAssets =
            productLineRepository.count() +
            applicationRepository.count() +
            featureRepository.count() +
            serviceCount + apiCount +
            dbTableRepository.count() +
            domainCount +
            techDocRepository.count();

        long totalRelations = assetRelationRepository.count();

        java.time.Instant sevenDaysAgo = LocalDate.now().minusDays(7).atStartOfDay(ZoneOffset.UTC).toInstant();
        long recentAdded = assetRelationRepository.countCreatedSince(sevenDaysAgo);

        List<DashboardStatsDto.EntityCount> entityDistribution = buildEntityDistribution();
        List<DashboardStatsDto.RelationCount> relationDistribution = buildRelationDistribution();
        List<DashboardStatsDto.DailyGrowth> dailyGrowth = buildDailyGrowth();
        List<DashboardStatsDto.HotNode> hotNodes = buildHotNodes();
        List<DashboardStatsDto.HotEdge> hotEdges = buildHotEdges(hotNodes);

        return DashboardStatsDto.builder()
            .totalAssets(totalAssets)
            .totalRelations(totalRelations)
            .serviceCount(serviceCount)
            .apiCount(apiCount)
            .recentAddedCount(recentAdded)
            .domainCount(domainCount)
            .entityDistribution(entityDistribution)
            .relationDistribution(relationDistribution)
            .dailyGrowth(dailyGrowth)
            .hotNodes(hotNodes)
            .hotEdges(hotEdges)
            .build();
    }

    private List<DashboardStatsDto.EntityCount> buildEntityDistribution() {
        Map<String, Long> counts = new LinkedHashMap<>();
        counts.put("PRODUCT_LINE", productLineRepository.count());
        counts.put("APPLICATION", applicationRepository.count());
        counts.put("FEATURE", featureRepository.count());
        counts.put("SERVICE", serviceRepository.count());
        counts.put("API", apiRepository.count());
        counts.put("DB_TABLE", dbTableRepository.count());
        counts.put("DOMAIN", domainRepository.count());
        counts.put("TECH_DOC", techDocRepository.count());
        return counts.entrySet().stream()
            .filter(e -> e.getValue() > 0)
            .map(e -> DashboardStatsDto.EntityCount.builder().type(e.getKey()).count(e.getValue()).build())
            .collect(Collectors.toList());
    }

    private List<DashboardStatsDto.RelationCount> buildRelationDistribution() {
        return assetRelationRepository.countGroupByRelationType()
            .stream()
            .map(r -> DashboardStatsDto.RelationCount.builder()
                .type(r[0].toString()).count(((Number) r[1]).longValue()).build())
            .collect(Collectors.toList());
    }

    private List<DashboardStatsDto.DailyGrowth> buildDailyGrowth() {
        DateTimeFormatter fmt = DateTimeFormatter.ofPattern("yyyy-MM-dd");
        List<DashboardStatsDto.DailyGrowth> result = new ArrayList<>();
        for (int i = 6; i >= 0; i--) {
            LocalDate day = LocalDate.now().minusDays(i);
            java.time.Instant from = day.atStartOfDay(ZoneOffset.UTC).toInstant();
            java.time.Instant to = day.plusDays(1).atStartOfDay(ZoneOffset.UTC).toInstant();
            long count = assetRelationRepository.countCreatedOnDay(from, to);
            result.add(DashboardStatsDto.DailyGrowth.builder().date(day.format(fmt)).count(count).build());
        }
        return result;
    }

    private List<DashboardStatsDto.HotNode> buildHotNodes() {
        return assetRelationRepository.findTopNodesByConnectionCount(20)
            .stream()
            .map(r -> DashboardStatsDto.HotNode.builder()
                .id(r[2].toString())
                .entityType(r[1].toString())
                .name(r[0].toString())
                .connectionCount(((Number) r[3]).longValue())
                .build())
            .collect(Collectors.toList());
    }

    private List<DashboardStatsDto.HotEdge> buildHotEdges(List<DashboardStatsDto.HotNode> hotNodes) {
        Set<String> hotNodeIds = hotNodes.stream()
            .map(n -> n.getEntityType() + "_" + n.getId())
            .collect(Collectors.toSet());
        return assetRelationRepository.findAll().stream()
            .filter(r -> {
                String src = r.getSourceType() + "_" + r.getSourceId();
                String tgt = r.getTargetType() + "_" + r.getTargetId();
                return hotNodeIds.contains(src) && hotNodeIds.contains(tgt);
            })
            .limit(50)
            .map(r -> DashboardStatsDto.HotEdge.builder()
                .source(r.getSourceType() + "_" + r.getSourceId())
                .target(r.getTargetType() + "_" + r.getTargetId())
                .type(r.getRelationType().name())
                .build())
            .collect(Collectors.toList());
    }
}
