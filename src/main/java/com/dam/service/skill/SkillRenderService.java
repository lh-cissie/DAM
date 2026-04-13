package com.dam.service.skill;

import freemarker.template.Configuration;
import freemarker.template.Template;
import freemarker.template.TemplateException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.io.StringWriter;
import java.util.HashMap;
import java.util.Map;

@Slf4j
@Service
@RequiredArgsConstructor
public class SkillRenderService {

    private final Configuration freemarkerConfig;

    public String render(SkillContext context) {
        try {
            Template template = freemarkerConfig.getTemplate("skill/feature-skill.md.ftl");
            Map<String, Object> model = new HashMap<>();
            model.put("feature", context.getFeature());
            model.put("requirements", context.getRequirements());
            model.put("apis", context.getApis());
            model.put("services", context.getServices());
            model.put("techDocs", context.getTechDocs());
            model.put("codePaths", context.getCodePaths());
            model.put("dbTables", context.getDbTables());
            model.put("pages", context.getPages());
            model.put("dependencyFeatures", context.getDependencyFeatures());

            StringWriter writer = new StringWriter();
            template.process(model, writer);
            return writer.toString();
        } catch (IOException | TemplateException e) {
            log.error("Failed to render feature-skill template: {}", e.getMessage(), e);
            throw new RuntimeException("Template rendering failed", e);
        }
    }
}
