package com.dam.config;

import com.dam.repository.ProjectConfigRepository;
import com.dam.service.skill.BusinessIndexService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

@Slf4j
@Component
@RequiredArgsConstructor
public class SkillEngineInitializer implements ApplicationRunner {

    private final ProjectConfigRepository configRepo;
    private final BusinessIndexService businessIndexService;

    @Override
    public void run(ApplicationArguments args) {
        configRepo.findByKey("business_index_md").ifPresentOrElse(
            c -> log.info("business-index.md already exists, skipping init"),
            () -> {
                log.info("Initializing business-index.md...");
                businessIndexService.generateIndex();
            }
        );
    }
}
