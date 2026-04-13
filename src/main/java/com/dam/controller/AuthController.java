package com.dam.controller;

import com.dam.common.ApiResponse;
import com.dam.entity.User;
import com.dam.entity.enums.SystemRole;
import com.dam.repository.UserRepository;
import com.dam.security.AuthUser;
import com.dam.security.FeishuOAuthClient;
import com.dam.security.FeishuOAuthClient.FeishuUserInfo;
import com.dam.security.FeishuProperties;
import com.dam.security.JwtTokenProvider;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@Tag(name = "Auth", description = "飞书 OAuth 登录")
@RestController
@RequestMapping("/auth")
@RequiredArgsConstructor
public class AuthController {

    private final FeishuOAuthClient feishuClient;
    private final FeishuProperties feishuProps;
    private final JwtTokenProvider tokenProvider;
    private final UserRepository userRepository;

    @Operation(summary = "Dev 环境快速登录（仅 placeholder 配置下可用）")
    @PostMapping("/dev-login")
    public ApiResponse<Map<String, Object>> devLogin() {
        if (!"placeholder".equals(feishuProps.getAppId())) {
            throw com.dam.exception.BusinessException.forbidden("Dev login not available");
        }
        User user = userRepository.findByFeishuUserId("dev-user")
                .orElseGet(() -> userRepository.save(User.builder()
                        .feishuUserId("dev-user")
                        .name("Dev Admin")
                        .email("dev@dam.local")
                        .systemRole(SystemRole.SYSTEM_ADMIN)
                        .build()));
        String token = tokenProvider.generateToken(user.getId(), user.getSystemRole().name());
        return ApiResponse.ok(Map.of(
                "token", token,
                "user", Map.of("id", user.getId(), "name", user.getName(), "systemRole", user.getSystemRole())
        ));
    }

    @Operation(summary = "获取飞书授权页 URL")
    @GetMapping("/feishu/login")
    public ApiResponse<Map<String, String>> getLoginUrl() {
        String url = "https://open.feishu.cn/open-apis/authen/v1/authorize"
                + "?client_id=" + feishuProps.getAppId()
                + "&redirect_uri=" + feishuProps.getRedirectUri()
                + "&response_type=code"
                + "&scope=contact:user.base:readonly";
        return ApiResponse.ok(Map.of("url", url));
    }

    @Operation(summary = "飞书 OAuth 回调，返回 JWT")
    @GetMapping("/feishu/callback")
    public ApiResponse<Map<String, Object>> callback(@RequestParam String code) {
        var tokenResp = feishuClient.exchangeCodeForToken(code);
        FeishuUserInfo userInfo = feishuClient.getUserInfo(tokenResp.getAccessToken());

        User user = userRepository.findByFeishuUserId(userInfo.getOpenId())
                .orElseGet(() -> {
                    User newUser = User.builder()
                            .feishuUserId(userInfo.getOpenId())
                            .name(userInfo.getName())
                            .email(userInfo.getEmail())
                            .avatarUrl(userInfo.getAvatarUrl())
                            .systemRole(SystemRole.VISITOR)
                            .build();
                    return userRepository.save(newUser);
                });

        // Update profile if changed
        user.setName(userInfo.getName());
        if (userInfo.getAvatarUrl() != null) {
            user.setAvatarUrl(userInfo.getAvatarUrl());
        }
        userRepository.save(user);

        String token = tokenProvider.generateToken(user.getId(), user.getSystemRole().name());
        return ApiResponse.ok(Map.of(
                "token", token,
                "user", Map.of(
                        "id", user.getId(),
                        "name", user.getName(),
                        "systemRole", user.getSystemRole()
                )
        ));
    }

    @Operation(summary = "获取当前登录用户信息")
    @GetMapping("/me")
    public ApiResponse<Map<String, Object>> me(@AuthenticationPrincipal AuthUser authUser) {
        User user = userRepository.findById(authUser.getId())
                .orElseThrow(() -> com.dam.exception.BusinessException.notFound("User not found"));
        return ApiResponse.ok(Map.of(
                "id", user.getId(),
                "name", user.getName(),
                "email", user.getEmail() != null ? user.getEmail() : "",
                "avatarUrl", user.getAvatarUrl() != null ? user.getAvatarUrl() : "",
                "systemRole", user.getSystemRole()
        ));
    }
}
