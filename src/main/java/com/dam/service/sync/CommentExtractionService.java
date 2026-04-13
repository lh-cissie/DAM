package com.dam.service.sync;

import com.dam.config.DamProperties;
import com.dam.entity.Api;
import com.dam.entity.CodePath;
import com.dam.entity.Service;
import com.dam.repository.ApiRepository;
import com.dam.repository.CodePathRepository;
import com.dam.repository.ServiceRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.MediaType;
import org.springframework.web.reactive.function.client.WebClient;

import java.time.Instant;
import java.util.*;

@Slf4j
@org.springframework.stereotype.Service
@RequiredArgsConstructor
public class CommentExtractionService {

    private final CodePathRepository codePathRepo;
    private final ServiceRepository serviceRepo;
    private final ApiRepository apiRepo;
    private final DamProperties props;
    private final WebClient.Builder webClientBuilder;
    private final ObjectMapper objectMapper;

    public void extract(String javaContent, Long codePathId) {
        try {
            // 1. Get CodePath and associated Service
            Optional<CodePath> codePathOpt = codePathRepo.findById(codePathId);
            if (codePathOpt.isEmpty()) {
                log.warn("CodePath not found: {}", codePathId);
                return;
            }
            CodePath codePath = codePathOpt.get();
            Long serviceId = codePath.getServiceId();

            // 2. Build and call Claude API
            String truncatedContent = javaContent.length() > 8000
                    ? javaContent.substring(0, 8000)
                    : javaContent;

            String claudeResponse = callClaudeApi(truncatedContent);
            if (claudeResponse == null) {
                log.warn("Claude API returned null response for codePathId={}", codePathId);
                return;
            }

            // 3. Parse response and find tool_use block
            JsonNode root = objectMapper.readTree(claudeResponse);
            JsonNode contentArray = root.path("content");

            JsonNode toolUseInput = null;
            if (contentArray.isArray()) {
                for (JsonNode block : contentArray) {
                    if ("tool_use".equals(block.path("type").asText())) {
                        toolUseInput = block.path("input");
                        break;
                    }
                }
            }

            if (toolUseInput == null) {
                log.warn("No tool_use block in Claude response for codePathId={}", codePathId);
                return;
            }

            // 4. Process api_annotations
            JsonNode apiAnnotations = toolUseInput.path("api_annotations");
            if (apiAnnotations.isArray()) {
                for (JsonNode annotation : apiAnnotations) {
                    processApiAnnotation(annotation, serviceId);
                }
            }

            // 5. Process service_annotations
            JsonNode serviceAnnotations = toolUseInput.path("service_annotations");
            if (serviceAnnotations.isArray() && serviceId != null) {
                for (JsonNode annotation : serviceAnnotations) {
                    processServiceAnnotation(annotation, serviceId);
                }
            }

        } catch (Exception e) {
            log.warn("CommentExtractionService.extract failed for codePathId={}: {}", codePathId, e.getMessage());
        }
    }

    private String callClaudeApi(String javaContent) {
        try {
            String apiKey = props.getClaude().getApiKey();
            if (apiKey == null || apiKey.isEmpty()) {
                log.warn("Claude API key not configured, skipping comment extraction");
                return null;
            }

            WebClient client = webClientBuilder
                    .baseUrl("https://api.anthropic.com")
                    .defaultHeader("x-api-key", apiKey)
                    .defaultHeader("anthropic-version", "2023-06-01")
                    .defaultHeader("Content-Type", MediaType.APPLICATION_JSON_VALUE)
                    .build();

            Map<String, Object> requestBody = buildClaudeRequestBody(javaContent);
            String requestJson = objectMapper.writeValueAsString(requestBody);

            return client.post()
                    .uri("/v1/messages")
                    .bodyValue(requestJson)
                    .retrieve()
                    .bodyToMono(String.class)
                    .block();
        } catch (Exception e) {
            log.warn("Claude API call failed: {}", e.getMessage());
            return null;
        }
    }

    private Map<String, Object> buildClaudeRequestBody(String javaContent) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("model", props.getClaude().getModel());
        body.put("max_tokens", 2048);
        body.put("system", "你是一个代码注释分析器。从给定 Java 文件中提取有业务价值的注释。" +
                "忽略废话注释、参数类型说明、自动生成注释、日志相关内容。" +
                "提取：业务规则、数量/时间/金额限制、异常触发条件、幂等/重试/限流说明、TODO、@param 中的业务含义。");

        // Tool definition
        Map<String, Object> methodSignatureProp = Map.of("type", "string");
        Map<String, Object> httpMethodProp = Map.of("type", "string");
        Map<String, Object> pathProp = Map.of("type", "string");
        Map<String, Object> extractedRulesProp = Map.of("type", "array", "items", Map.of("type", "string"));
        Map<String, Object> todosProp = Map.of("type", "array", "items", Map.of("type", "string"));

        Map<String, Object> apiItemProps = new LinkedHashMap<>();
        apiItemProps.put("method_signature", methodSignatureProp);
        apiItemProps.put("http_method", httpMethodProp);
        apiItemProps.put("path", pathProp);
        apiItemProps.put("extracted_rules", extractedRulesProp);
        apiItemProps.put("todos", todosProp);

        Map<String, Object> apiItemSchema = Map.of("type", "object", "properties", apiItemProps);

        Map<String, Object> serviceItemProps = new LinkedHashMap<>();
        serviceItemProps.put("method_signature", methodSignatureProp);
        serviceItemProps.put("extracted_rules", extractedRulesProp);
        serviceItemProps.put("todos", todosProp);

        Map<String, Object> serviceItemSchema = Map.of("type", "object", "properties", serviceItemProps);

        Map<String, Object> inputSchemaProps = new LinkedHashMap<>();
        inputSchemaProps.put("api_annotations", Map.of(
                "type", "array",
                "description", "Controller/Facade 层对外接口方法的业务注释",
                "items", apiItemSchema
        ));
        inputSchemaProps.put("service_annotations", Map.of(
                "type", "array",
                "description", "Service 层内部方法的业务注释",
                "items", serviceItemSchema
        ));

        Map<String, Object> inputSchema = Map.of(
                "type", "object",
                "properties", inputSchemaProps
        );

        Map<String, Object> tool = new LinkedHashMap<>();
        tool.put("name", "extract_comments");
        tool.put("description", "提取 Java 文件中的业务注释");
        tool.put("input_schema", inputSchema);

        body.put("tools", List.of(tool));
        body.put("tool_choice", Map.of("type", "any"));

        Map<String, String> userMessage = Map.of(
                "role", "user",
                "content", "请分析以下 Java 文件:\n\n" + javaContent
        );
        body.put("messages", List.of(userMessage));

        return body;
    }

    private void processApiAnnotation(JsonNode annotation, Long serviceId) {
        try {
            String httpMethod = annotation.path("http_method").asText(null);
            String path = annotation.path("path").asText(null);

            if (httpMethod == null || path == null || path.isEmpty()) {
                // Fall back to service node
                if (serviceId != null) {
                    mergeToService(annotation, serviceId);
                }
                return;
            }

            Optional<Api> apiOpt = apiRepo.findByHttpMethodIgnoreCaseAndPath(httpMethod, path);
            if (apiOpt.isPresent()) {
                Api api = apiOpt.get();
                String existing = api.getTechConstraints();
                String newConstraints = buildConstraintText(annotation);
                if (!newConstraints.isEmpty()) {
                    String timestamp = "[" + Instant.now() + "]";
                    api.setTechConstraints(existing != null
                            ? existing + "\n\n" + timestamp + "\n" + newConstraints
                            : timestamp + "\n" + newConstraints);
                    apiRepo.save(api);
                }
            } else {
                // API not found, merge to service node
                if (serviceId != null) {
                    mergeToService(annotation, serviceId);
                }
            }
        } catch (Exception e) {
            log.warn("Failed to process api annotation: {}", e.getMessage());
        }
    }

    private void processServiceAnnotation(JsonNode annotation, Long serviceId) {
        try {
            mergeToService(annotation, serviceId);
        } catch (Exception e) {
            log.warn("Failed to process service annotation: {}", e.getMessage());
        }
    }

    private void mergeToService(JsonNode annotation, Long serviceId) {
        Optional<Service> serviceOpt = serviceRepo.findById(serviceId);
        if (serviceOpt.isEmpty()) {
            log.warn("Service not found: {}", serviceId);
            return;
        }

        Service service = serviceOpt.get();
        String newConstraints = buildConstraintText(annotation);
        if (!newConstraints.isEmpty()) {
            String existing = service.getTechConstraints();
            String timestamp = "[" + Instant.now() + "]";
            service.setTechConstraints(existing != null
                    ? existing + "\n\n" + timestamp + "\n" + newConstraints
                    : timestamp + "\n" + newConstraints);
            serviceRepo.save(service);
        }
    }

    private String buildConstraintText(JsonNode annotation) {
        StringBuilder sb = new StringBuilder();

        String methodSig = annotation.path("method_signature").asText(null);
        if (methodSig != null && !methodSig.isEmpty()) {
            sb.append("方法: ").append(methodSig).append("\n");
        }

        JsonNode rules = annotation.path("extracted_rules");
        if (rules.isArray() && rules.size() > 0) {
            sb.append("规则:\n");
            for (JsonNode rule : rules) {
                sb.append("- ").append(rule.asText()).append("\n");
            }
        }

        JsonNode todos = annotation.path("todos");
        if (todos.isArray() && todos.size() > 0) {
            sb.append("TODO:\n");
            for (JsonNode todo : todos) {
                sb.append("- ").append(todo.asText()).append("\n");
            }
        }

        return sb.toString().trim();
    }
}
