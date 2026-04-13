package com.dam.security;

import com.dam.exception.BusinessException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.web.reactive.function.client.WebClient;

import java.util.Map;

@Slf4j
@Component
@RequiredArgsConstructor
public class FeishuOAuthClient {

    private static final String FEISHU_BASE = "https://open.feishu.cn";

    private final FeishuProperties props;
    private final WebClient webClient = WebClient.create(FEISHU_BASE);

    public FeishuTokenResponse exchangeCodeForToken(String code) {
        Map<String, Object> body = Map.of(
                "grant_type", "authorization_code",
                "client_id", props.getAppId(),
                "client_secret", props.getAppSecret(),
                "code", code,
                "redirect_uri", props.getRedirectUri()
        );
        Map<?, ?> resp = webClient.post()
                .uri("/open-apis/authen/v2/oauth/token")
                .bodyValue(body)
                .retrieve()
                .bodyToMono(Map.class)
                .block();

        if (resp == null || !"0".equals(String.valueOf(resp.get("code")))) {
            log.error("Feishu token exchange failed: {}", resp);
            throw BusinessException.badRequest("Feishu OAuth failed");
        }
        Map<?, ?> data = (Map<?, ?>) resp.get("data");
        FeishuTokenResponse result = new FeishuTokenResponse();
        result.setAccessToken(String.valueOf(data.get("access_token")));
        return result;
    }

    public FeishuUserInfo getUserInfo(String accessToken) {
        Map<?, ?> resp = webClient.get()
                .uri("/open-apis/authen/v1/user_info")
                .header("Authorization", "Bearer " + accessToken)
                .retrieve()
                .bodyToMono(Map.class)
                .block();

        if (resp == null || !"0".equals(String.valueOf(resp.get("code")))) {
            log.error("Feishu user info failed: {}", resp);
            throw BusinessException.badRequest("Failed to get Feishu user info");
        }
        Map<?, ?> data = (Map<?, ?>) resp.get("data");
        FeishuUserInfo info = new FeishuUserInfo();
        info.setOpenId(String.valueOf(data.get("open_id")));
        info.setName(String.valueOf(data.get("name")));
        Object email = data.get("enterprise_email");
        info.setEmail(email != null ? String.valueOf(email) : null);
        Object avatar = data.get("avatar_url");
        info.setAvatarUrl(avatar != null ? String.valueOf(avatar) : null);
        return info;
    }

    @lombok.Data
    public static class FeishuTokenResponse {
        private String accessToken;
    }

    @lombok.Data
    public static class FeishuUserInfo {
        private String openId;
        private String name;
        private String email;
        private String avatarUrl;
    }
}
