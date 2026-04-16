package com.dam.dto;

import lombok.Data;
import java.util.List;

public class SwaggerImportDto {

    /** preview 请求体 */
    @Data
    public static class PreviewRequest {
        /** "url" | "json" | "yaml" */
        private String sourceType;
        /** URL 或 JSON/YAML 文本内容 */
        private String content;
        private Long serviceId;
    }

    /** preview 响应中的单条接口 */
    @Data
    public static class ApiItem {
        private int index;
        private String httpMethod;
        private String path;
        private String description;
        private boolean alreadyExists;
        private Long existingId;
    }

    /** preview 响应体 */
    @Data
    public static class PreviewResponse {
        private List<ApiItem> apis;
        private int total;
        private int newCount;
        private int existsCount;
    }

    /** confirm 请求体中单条要导入的接口 */
    @Data
    public static class ConfirmApiItem {
        private int index;
        private String httpMethod;
        private String path;
        private String description;
    }

    /** confirm 请求体中接口与功能的关联 */
    @Data
    public static class Association {
        private int apiIndex;
        private Long featureId;
    }

    /** confirm 请求体 */
    @Data
    public static class ConfirmRequest {
        private Long serviceId;
        private List<ConfirmApiItem> apis;
        private List<Association> associations;
    }

    /** confirm 响应中单条创建结果 */
    @Data
    public static class CreatedItem {
        private int index;
        private Long apiId;
        private String path;
    }

    /** confirm 响应体 */
    @Data
    public static class ConfirmResponse {
        private List<CreatedItem> created;
        private List<Integer> skipped;     // 已存在而跳过的 index 列表
        private List<String> failed;       // 创建失败的描述列表
        private int relationsCreated;
    }
}
