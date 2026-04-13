package com.dam.service.sync;

import com.dam.config.DamProperties;
import com.dam.exception.BusinessException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.List;

@Slf4j
@Service
@RequiredArgsConstructor
public class WebhookService {

    private final DamProperties props;
    private final ObjectMapper objectMapper;
    private final CodeSyncService codeSyncService;

    public void verifyAndDispatch(String signature, String event, String rawBody) {
        // 1. HMAC-SHA256 signature verification
        verifySignature(signature, rawBody);

        // 2. Only handle push events
        if (!"push".equals(event)) {
            log.debug("Skipping non-push event: {}", event);
            return;
        }

        try {
            // 3. Parse JSON payload
            JsonNode root = objectMapper.readTree(rawBody);

            String repoFullName = root.path("repository").path("full_name").asText(null);
            String commitSha = root.path("after").asText(null);

            if (repoFullName == null || commitSha == null || commitSha.isEmpty()) {
                log.warn("Missing repo or commit sha in webhook payload");
                return;
            }

            // Collect all changed Java files from commits
            List<String> javaFiles = new ArrayList<>();
            JsonNode commits = root.path("commits");
            if (commits.isArray()) {
                for (JsonNode commit : commits) {
                    collectJavaFiles(commit.path("added"), javaFiles);
                    collectJavaFiles(commit.path("modified"), javaFiles);
                }
            }

            // 4. Filter only .java files
            javaFiles.removeIf(f -> !f.endsWith(".java"));

            // 5. No Java changes, return
            if (javaFiles.isEmpty()) {
                log.debug("No Java file changes in push event for repo: {}", repoFullName);
                return;
            }

            log.info("Processing {} Java files for repo: {}, commit: {}", javaFiles.size(), repoFullName, commitSha);

            // 6. Submit async task
            final String finalRepoFullName = repoFullName;
            final String finalCommitSha = commitSha;
            final List<String> finalJavaFiles = javaFiles;
            codeSyncService.processFiles(finalRepoFullName, finalCommitSha, finalJavaFiles);

        } catch (BusinessException e) {
            throw e;
        } catch (Exception e) {
            log.error("Failed to process webhook payload: {}", e.getMessage(), e);
        }
    }

    private void verifySignature(String signature, String rawBody) {
        String secret = props.getGithub().getWebhookSecret();
        if (secret == null || secret.isEmpty()) {
            log.warn("Webhook secret not configured, skipping signature verification");
            return;
        }

        if (signature == null || !signature.startsWith("sha256=")) {
            throw BusinessException.forbidden("Invalid webhook signature");
        }

        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            SecretKeySpec keySpec = new SecretKeySpec(
                    secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
            mac.init(keySpec);
            byte[] digest = mac.doFinal(rawBody.getBytes(StandardCharsets.UTF_8));
            String expectedSig = "sha256=" + HexFormat.of().formatHex(digest);

            if (!expectedSig.equals(signature)) {
                throw BusinessException.forbidden("Invalid webhook signature");
            }
        } catch (BusinessException e) {
            throw e;
        } catch (Exception e) {
            log.error("Signature verification error: {}", e.getMessage(), e);
            throw BusinessException.forbidden("Invalid webhook signature");
        }
    }

    private void collectJavaFiles(JsonNode fileArray, List<String> target) {
        if (fileArray != null && fileArray.isArray()) {
            for (JsonNode f : fileArray) {
                String path = f.asText();
                if (path != null && !path.isEmpty()) {
                    target.add(path);
                }
            }
        }
    }
}
