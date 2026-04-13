package com.dam.config;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

@Data
@Component
@ConfigurationProperties(prefix = "dam")
public class DamProperties {
    private Github github = new Github();
    private Claude claude = new Claude();

    @Data
    public static class Github {
        private String webhookSecret;
        private String token;
    }

    @Data
    public static class Claude {
        private String apiKey;
        private String model = "claude-sonnet-4-6";
    }
}
