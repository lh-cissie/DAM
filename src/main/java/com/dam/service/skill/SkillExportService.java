package com.dam.service.skill;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.util.Set;

@Slf4j
@Service
@RequiredArgsConstructor
public class SkillExportService {

    private final SkillTraversalService traversalService;
    private final SkillRenderService renderService;

    public String exportFeatureSkill(Long featureId, Set<Long> includedApiIds, Set<Long> includedTableIds) {
        SkillContext ctx = traversalService.buildContext(featureId);
        // Filter by included sets
        SkillContext filtered = ctx.withFilter(includedApiIds, includedTableIds);
        return renderService.render(filtered);
    }
}
