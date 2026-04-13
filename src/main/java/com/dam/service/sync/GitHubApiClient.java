package com.dam.service.sync;

import com.dam.config.DamProperties;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.web.reactive.function.client.WebClient;

import java.util.Base64;
import java.util.Map;

@Slf4j
@Component
@RequiredArgsConstructor
public class GitHubApiClient {

    private final DamProperties props;
    private final WebClient.Builder webClientBuilder;

    public String fetchFileContent(String repoFullName, String filePath, String commitSha) {
        try {
            WebClient client = webClientBuilder
                    .baseUrl("https://api.github.com")
                    .defaultHeader("Authorization", "Bearer " + props.getGithub().getToken())
                    .defaultHeader("Accept", "application/vnd.github.v3+json")
                    .build();

            Map<?, ?> resp = client.get()
                    .uri("/repos/{repo}/contents/{path}?ref={sha}", repoFullName, filePath, commitSha)
                    .retrieve()
                    .bodyToMono(Map.class)
                    .block();

            if (resp == null) return null;

            // Check file size (GitHub returns size field in bytes)
            Object sizeObj = resp.get("size");
            if (sizeObj instanceof Number && ((Number) sizeObj).longValue() > 1_000_000) {
                log.warn("File too large, skipping: {}/{}", repoFullName, filePath);
                return null;
            }

            String content = (String) resp.get("content");
            if (content == null) return null;
            // GitHub returns content as Base64 encoded (with newlines)
            return new String(Base64.getDecoder().decode(content.replaceAll("\\s", "")));
        } catch (Exception e) {
            log.warn("Failed to fetch file {}/{}: {}", repoFullName, filePath, e.getMessage());
            return null;
        }
    }
}
