package com.dam.service.sync;

import com.dam.entity.CodePath;
import com.dam.entity.CodeSyncLog;
import com.dam.repository.CodePathRepository;
import com.dam.repository.CodeSyncLogRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

import java.util.List;

@Slf4j
@Service
@RequiredArgsConstructor
public class CodeSyncService {

    private final CodePathRepository codePathRepo;
    private final CodeSyncLogRepository codeSyncLogRepo;
    private final GitHubApiClient githubApiClient;
    private final CommentExtractionService commentExtractionService;

    @Async("codeSyncExecutor")
    public void processFiles(String repoFullName, String commitSha, List<String> javaFiles) {
        log.info("CodeSyncService.processFiles: repo={}, sha={}, files={}", repoFullName, commitSha, javaFiles.size());

        // Extract short repo name (last segment after '/')
        String shortRepoName = repoFullName.contains("/")
                ? repoFullName.substring(repoFullName.lastIndexOf('/') + 1)
                : repoFullName;

        for (String filePath : javaFiles) {
            try {
                processFile(repoFullName, shortRepoName, commitSha, filePath);
            } catch (Exception e) {
                log.error("Unexpected error processing file {}: {}", filePath, e.getMessage(), e);
                saveLog(repoFullName, commitSha, filePath, "FAILED", null, e.getMessage());
            }
        }
    }

    private void processFile(String repoFullName, String shortRepoName, String commitSha, String filePath) {
        // 1. Idempotency check
        if (codeSyncLogRepo.existsByCommitShaAndFilePath(commitSha, filePath)) {
            log.debug("Already processed: commitSha={}, filePath={}", commitSha, filePath);
            return;
        }

        // 2. Find matching CodePath from DB
        // Extract file name (last segment)
        String fileName = filePath.contains("/")
                ? filePath.substring(filePath.lastIndexOf('/') + 1)
                : filePath;

        CodePath matchedCodePath = findMatchingCodePath(repoFullName, shortRepoName, filePath, fileName);

        // 3. No match -> SKIPPED
        if (matchedCodePath == null) {
            log.debug("No matching CodePath for {}/{}", repoFullName, filePath);
            saveLog(repoFullName, commitSha, filePath, "SKIPPED", null, "No matching CodePath");
            return;
        }

        String matchedNodeInfo = "CodePath#" + matchedCodePath.getId();

        // 4. Fetch file content from GitHub
        String content = githubApiClient.fetchFileContent(repoFullName, filePath, commitSha);

        // 5. Content is null -> FAILED
        if (content == null) {
            log.warn("Failed to fetch content for {}/{}", repoFullName, filePath);
            saveLog(repoFullName, commitSha, filePath, "FAILED", matchedNodeInfo, "Failed to fetch file content");
            return;
        }

        // 6. Count comment characters (rough estimate: lines starting with // or containing /* ... */)
        int commentChars = countCommentChars(content);
        if (commentChars < 200) {
            log.debug("Insufficient comments in {}/{}, skipping", repoFullName, filePath);
            saveLog(repoFullName, commitSha, filePath, "SKIPPED", matchedNodeInfo, "Insufficient comment content");
            return;
        }

        // 7. Extract comments via Claude
        commentExtractionService.extract(content, matchedCodePath.getId());

        // 8. Record success
        saveLog(repoFullName, commitSha, filePath, "SUCCESS", matchedNodeInfo, null);
        log.info("Successfully processed {}/{}", repoFullName, filePath);
    }

    private CodePath findMatchingCodePath(String repoFullName, String shortRepoName, String filePath, String fileName) {
        // Try full repo name match first
        List<CodePath> byFullName = codePathRepo.findByRepoName(repoFullName);
        for (CodePath cp : byFullName) {
            if (cp.getFilePath() != null && (cp.getFilePath().equals(filePath) || cp.getFilePath().contains(fileName))) {
                return cp;
            }
        }

        // Try short name match
        if (!shortRepoName.equals(repoFullName)) {
            List<CodePath> byShortName = codePathRepo.findByRepoName(shortRepoName);
            for (CodePath cp : byShortName) {
                if (cp.getFilePath() != null && (cp.getFilePath().equals(filePath) || cp.getFilePath().contains(fileName))) {
                    return cp;
                }
            }

            // Try partial repo name match
            List<CodePath> byContaining = codePathRepo.findByRepoNameContaining(shortRepoName);
            for (CodePath cp : byContaining) {
                if (cp.getFilePath() != null && (cp.getFilePath().equals(filePath) || cp.getFilePath().contains(fileName))) {
                    return cp;
                }
            }
        }

        return null;
    }

    private int countCommentChars(String content) {
        if (content == null) return 0;
        int count = 0;
        boolean inBlockComment = false;
        for (String line : content.split("\n")) {
            String trimmed = line.trim();
            if (inBlockComment) {
                count += trimmed.length();
                if (trimmed.contains("*/")) {
                    inBlockComment = false;
                }
            } else if (trimmed.startsWith("//")) {
                count += trimmed.length();
            } else if (trimmed.startsWith("/*") || trimmed.startsWith("/**")) {
                inBlockComment = true;
                count += trimmed.length();
                if (trimmed.contains("*/") && trimmed.indexOf("*/") > trimmed.indexOf("/*")) {
                    inBlockComment = false;
                }
            }
        }
        return count;
    }

    private void saveLog(String repo, String commitSha, String filePath,
                         String status, String matchedNode, String errorMsg) {
        try {
            CodeSyncLog logEntry = CodeSyncLog.builder()
                    .repo(repo)
                    .commitSha(commitSha)
                    .filePath(filePath)
                    .status(status)
                    .matchedNode(matchedNode)
                    .errorMsg(errorMsg)
                    .build();
            codeSyncLogRepo.save(logEntry);
        } catch (Exception e) {
            log.warn("Failed to save sync log for {}: {}", filePath, e.getMessage());
        }
    }
}
