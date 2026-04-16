package com.dam.service;

import com.dam.dto.SwaggerImportDto.*;
import com.dam.entity.Api;
import com.dam.entity.AssetRelation;
import com.dam.entity.enums.EntityType;
import com.dam.entity.enums.RelationType;
import com.dam.repository.ApiRepository;
import com.dam.repository.AssetRelationRepository;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.PathItem;
import io.swagger.v3.parser.OpenAPIV3Parser;
import io.swagger.v3.parser.core.models.ParseOptions;
import io.swagger.v3.parser.core.models.SwaggerParseResult;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.util.*;

@Slf4j
@Service
@RequiredArgsConstructor
public class SwaggerImportService {

    private final ApiRepository apiRepository;
    private final AssetRelationRepository relationRepository;

    /**
     * 解析 OpenAPI 规范，返回接口列表（不写库）
     */
    public PreviewResponse preview(PreviewRequest req) {
        OpenAPI openAPI = parse(req.getSourceType(), req.getContent());

        List<ApiItem> items = new ArrayList<>();
        int idx = 0;
        for (Map.Entry<String, PathItem> entry : openAPI.getPaths().entrySet()) {
            String path = entry.getKey();
            PathItem pathItem = entry.getValue();

            for (Map.Entry<PathItem.HttpMethod, io.swagger.v3.oas.models.Operation> opEntry
                    : pathItem.readOperationsMap().entrySet()) {
                String method = opEntry.getKey().name();
                io.swagger.v3.oas.models.Operation op = opEntry.getValue();
                String desc = op.getSummary() != null ? op.getSummary() : "";

                boolean exists = apiRepository
                        .findByServiceIdAndHttpMethodIgnoreCaseAndPath(req.getServiceId(), method, path)
                        .isPresent();

                ApiItem item = new ApiItem();
                item.setIndex(idx++);
                item.setHttpMethod(method);
                item.setPath(path);
                item.setDescription(desc);
                item.setAlreadyExists(exists);
                items.add(item);
            }
        }

        int existsCount = (int) items.stream().filter(ApiItem::isAlreadyExists).count();
        PreviewResponse resp = new PreviewResponse();
        resp.setApis(items);
        resp.setTotal(items.size());
        resp.setNewCount(items.size() - existsCount);
        resp.setExistsCount(existsCount);
        return resp;
    }

    /**
     * 确认导入：批量创建 API，建立关联关系
     */
    public ConfirmResponse confirm(ConfirmRequest req, Long userId) {
        List<CreatedItem> created = new ArrayList<>();
        List<Integer> skipped = new ArrayList<>();
        List<String> failed = new ArrayList<>();

        for (ConfirmApiItem item : req.getApis()) {
            try {
                if (apiRepository.findByServiceIdAndHttpMethodIgnoreCaseAndPath(
                        req.getServiceId(), item.getHttpMethod(), item.getPath()).isPresent()) {
                    skipped.add(item.getIndex());
                    continue;
                }
                Api api = Api.builder()
                        .serviceId(req.getServiceId())
                        .httpMethod(item.getHttpMethod().toUpperCase())
                        .path(item.getPath())
                        .name(item.getPath())
                        .description(item.getDescription())
                        .build();
                Api saved = apiRepository.save(api);

                CreatedItem ci = new CreatedItem();
                ci.setIndex(item.getIndex());
                ci.setApiId(saved.getId());
                ci.setPath(saved.getPath());
                created.add(ci);
            } catch (Exception e) {
                log.error("Failed to create API index={} path={}", item.getIndex(), item.getPath(), e);
                failed.add("index=" + item.getIndex() + " path=" + item.getPath() + ": " + e.getMessage());
            }
        }

        // 建立 Feature 关联（仅对成功创建的接口）
        int relationsCreated = 0;
        if (req.getAssociations() != null) {
            Map<Integer, Long> createdIdByIndex = new HashMap<>();
            for (CreatedItem ci : created) createdIdByIndex.put(ci.getIndex(), ci.getApiId());

            for (var assoc : req.getAssociations()) {
                Long apiId = createdIdByIndex.get(assoc.getApiIndex());
                if (apiId == null) continue;
                try {
                    AssetRelation rel = AssetRelation.builder()
                            .sourceType(EntityType.FEATURE)
                            .sourceId(assoc.getFeatureId())
                            .relationType(RelationType.DESCRIBES)
                            .targetType(EntityType.API)
                            .targetId(apiId)
                            .createdBy(userId)
                            .build();
                    relationRepository.save(rel);
                    relationsCreated++;
                } catch (Exception e) {
                    log.warn("Failed to create relation for apiIndex={}", assoc.getApiIndex(), e);
                }
            }
        }

        ConfirmResponse resp = new ConfirmResponse();
        resp.setCreated(created);
        resp.setSkipped(skipped);
        resp.setFailed(failed);
        resp.setRelationsCreated(relationsCreated);
        return resp;
    }

    private OpenAPI parse(String sourceType, String content) {
        ParseOptions opts = new ParseOptions();
        opts.setResolve(true);

        SwaggerParseResult result;
        if ("url".equalsIgnoreCase(sourceType)) {
            result = new OpenAPIV3Parser().readLocation(content, null, opts);
        } else {
            result = new OpenAPIV3Parser().readContents(content, null, opts);
        }

        if (result.getOpenAPI() == null) {
            throw new IllegalArgumentException(
                "Failed to parse OpenAPI spec: " + String.join(", ", result.getMessages()));
        }
        return result.getOpenAPI();
    }
}
