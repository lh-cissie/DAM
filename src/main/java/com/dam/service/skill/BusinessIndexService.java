package com.dam.service.skill;

import com.dam.entity.*;
import com.dam.entity.ProjectConfig;
import com.dam.event.AssetChangedEvent;
import com.dam.repository.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Service;

import jakarta.annotation.PostConstruct;
import jakarta.annotation.PreDestroy;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.ScheduledFuture;
import java.util.concurrent.TimeUnit;

@Slf4j
@Service
@RequiredArgsConstructor
public class BusinessIndexService {

    private final ProductLineRepository productLineRepo;
    private final ApplicationRepository applicationRepo;
    private final FeatureRepository featureRepo;
    private final DomainRepository domainRepo;
    private final ServiceRepository serviceRepo;
    private final ApiRepository apiRepo;
    private final DbTableRepository dbTableRepo;
    private final ProjectConfigRepository projectConfigRepo;

    private static final String CONFIG_KEY = "business_index_md";
    private static final int MAX_LINES_WARN = 500;

    // Debounce mechanism
    private final ScheduledExecutorService scheduler = Executors.newSingleThreadScheduledExecutor(
            r -> new Thread(r, "business-index-scheduler")
    );
    private ScheduledFuture<?> pendingTask;
    private final Object lock = new Object();

    @PreDestroy
    public void destroy() {
        scheduler.shutdownNow();
    }

    @EventListener
    public void onAssetChanged(AssetChangedEvent event) {
        scheduleRegenerate();
    }

    /**
     * Debounced regeneration: waits 5 seconds after last trigger before executing.
     */
    public void scheduleRegenerate() {
        synchronized (lock) {
            if (pendingTask != null && !pendingTask.isDone()) {
                pendingTask.cancel(false);
            }
            pendingTask = scheduler.schedule(() -> {
                try {
                    generateIndex();
                } catch (Exception e) {
                    log.error("Failed to regenerate business index: {}", e.getMessage(), e);
                }
            }, 5, TimeUnit.SECONDS);
        }
    }

    /**
     * Generate the business-index.md and save to project_configs.
     */
    public void generateIndex() {
        log.info("Generating business-index.md...");

        List<ProductLine> productLines = productLineRepo.findAll();
        List<Application> applications = applicationRepo.findAll();
        List<Feature> features = featureRepo.findAll();
        List<com.dam.entity.Domain> domains = domainRepo.findAll();
        List<com.dam.entity.Service> services = serviceRepo.findAll();
        List<Api> apis = apiRepo.findAll();
        List<DbTable> dbTables = dbTableRepo.findAll();

        StringBuilder md = new StringBuilder();
        md.append("# Business Index\n\n");
        md.append("> Auto-generated. Do not edit manually.\n\n");

        // Product Lines
        md.append("## Product Lines\n\n");
        for (ProductLine pl : productLines) {
            md.append("### ").append(pl.getName()).append(" [PL#").append(pl.getId()).append("]\n");
            if (pl.getDescription() != null && !pl.getDescription().isEmpty()) {
                md.append(pl.getDescription()).append("\n");
            }
            md.append("\n");

            // Applications under this product line
            List<Application> apps = applications.stream()
                    .filter(a -> pl.getId().equals(a.getProductLineId()))
                    .toList();
            if (!apps.isEmpty()) {
                md.append("#### Applications\n\n");
                for (Application app : apps) {
                    md.append("- **").append(app.getName()).append("** [APP#").append(app.getId()).append("]");
                    if (app.getDescription() != null && !app.getDescription().isEmpty()) {
                        md.append(": ").append(truncate(app.getDescription(), 80));
                    }
                    md.append("\n");

                    // Features under this application
                    List<Feature> appFeatures = features.stream()
                            .filter(f -> app.getId().equals(f.getApplicationId()))
                            .toList();
                    for (Feature feat : appFeatures) {
                        md.append("  - Feature: **").append(feat.getName())
                                .append("** [FEAT#").append(feat.getId()).append("]");
                        if (feat.getDescription() != null && !feat.getDescription().isEmpty()) {
                            md.append(": ").append(truncate(feat.getDescription(), 60));
                        }
                        md.append("\n");
                    }
                }
                md.append("\n");
            }
        }

        // Domains and Services
        md.append("## Domains & Services\n\n");
        for (com.dam.entity.Domain domain : domains) {
            md.append("### ").append(domain.getName()).append(" [DOM#").append(domain.getId()).append("]\n");
            if (domain.getDescription() != null && !domain.getDescription().isEmpty()) {
                md.append(domain.getDescription()).append("\n");
            }
            md.append("\n");

            List<com.dam.entity.Service> domainServices = services.stream()
                    .filter(s -> domain.getId().equals(s.getDomainId()))
                    .toList();
            for (com.dam.entity.Service svc : domainServices) {
                md.append("#### ").append(svc.getName()).append(" [SVC#").append(svc.getId()).append("]\n");
                if (svc.getDescription() != null && !svc.getDescription().isEmpty()) {
                    md.append(truncate(svc.getDescription(), 100)).append("\n");
                }
                if (svc.getTechConstraints() != null && !svc.getTechConstraints().isEmpty()) {
                    md.append("*Tech Constraints:* ").append(truncate(svc.getTechConstraints(), 100)).append("\n");
                }
                md.append("\n");

                // APIs under this service
                List<Api> svcApis = apis.stream()
                        .filter(a -> svc.getId().equals(a.getServiceId()))
                        .toList();
                if (!svcApis.isEmpty()) {
                    md.append("**APIs:**\n\n");
                    for (Api api : svcApis) {
                        String summary = buildApiSummary(api);
                        md.append("- `").append(api.getHttpMethod()).append(" ")
                                .append(api.getPath()).append("` [API#").append(api.getId()).append("]");
                        if (!summary.isEmpty()) {
                            md.append(" — ").append(summary);
                        }
                        md.append("\n");
                    }
                    md.append("\n");
                }

                // DbTables under this service
                List<DbTable> svcTables = dbTables.stream()
                        .filter(t -> svc.getId().equals(t.getServiceId()))
                        .toList();
                if (!svcTables.isEmpty()) {
                    md.append("**Tables:**\n\n");
                    for (DbTable table : svcTables) {
                        md.append("- `").append(table.getName()).append("` [TBL#").append(table.getId()).append("]");
                        if (table.getDescription() != null && !table.getDescription().isEmpty()) {
                            md.append(": ").append(truncate(table.getDescription(), 60));
                        }
                        md.append("\n");
                    }
                    md.append("\n");
                }
            }
        }

        String content = md.toString();

        // Count lines and warn if over limit
        long lineCount = content.chars().filter(c -> c == '\n').count();
        if (lineCount > MAX_LINES_WARN) {
            log.warn("business-index.md has {} lines, which exceeds the recommended {} lines limit", lineCount, MAX_LINES_WARN);
        }

        log.info("Generated business-index.md with {} lines", lineCount);

        // Save to project_configs
        ProjectConfig config = projectConfigRepo.findByKey(CONFIG_KEY)
                .orElse(ProjectConfig.builder().key(CONFIG_KEY).build());
        config.setValue(content);
        projectConfigRepo.save(config);
    }

    /**
     * Get the current business-index.md content from DB.
     */
    public Optional<String> getIndex() {
        return projectConfigRepo.findByKey(CONFIG_KEY).map(ProjectConfig::getValue);
    }

    private String buildApiSummary(Api api) {
        if (api.getName() != null && !api.getName().isEmpty()) {
            return truncate(api.getName(), 60);
        }
        if (api.getDescription() != null && !api.getDescription().isEmpty()) {
            return truncate(api.getDescription(), 60);
        }
        return "";
    }

    private String truncate(String text, int maxLength) {
        if (text == null) return "";
        return text.length() <= maxLength ? text : text.substring(0, maxLength) + "...";
    }
}
