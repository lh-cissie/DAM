package com.dam.controller;

import com.dam.common.ApiResponse;
import com.dam.entity.User;
import com.dam.entity.enums.SystemRole;
import com.dam.exception.BusinessException;
import com.dam.repository.OperationLogRepository;
import com.dam.repository.UserRepository;
import com.dam.security.AuthUser;
import com.dam.service.PermissionService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@Tag(name = "Admin", description = "系统管理员接口")
@RestController
@RequestMapping("/admin")
@RequiredArgsConstructor
public class AdminController {

    private final UserRepository userRepository;
    private final OperationLogRepository logRepository;
    private final PermissionService permissionService;

    @Operation(summary = "用户列表（SYSTEM_ADMIN）")
    @GetMapping("/users")
    public ApiResponse<Page<User>> listUsers(Pageable pageable,
                                              @AuthenticationPrincipal AuthUser authUser) {
        requireAdmin(authUser.getId());
        return ApiResponse.ok(userRepository.findAll(pageable));
    }

    @Operation(summary = "设置用户系统角色（SYSTEM_ADMIN）")
    @PatchMapping("/users/{id}/role")
    public ApiResponse<User> updateRole(@PathVariable Long id,
                                         @RequestBody Map<String, String> body,
                                         @AuthenticationPrincipal AuthUser authUser) {
        requireAdmin(authUser.getId());
        User user = userRepository.findById(id)
                .orElseThrow(() -> BusinessException.notFound("User not found"));
        user.setSystemRole(SystemRole.valueOf(body.get("systemRole")));
        return ApiResponse.ok(userRepository.save(user));
    }

    @Operation(summary = "操作日志（SYSTEM_ADMIN）")
    @GetMapping("/operation-logs")
    public ApiResponse<Page<com.dam.entity.OperationLog>> listLogs(
            Pageable pageable,
            @RequestParam(required = false) String entityType,
            @AuthenticationPrincipal AuthUser authUser) {
        requireAdmin(authUser.getId());
        if (entityType != null) {
            return ApiResponse.ok(logRepository.findByEntityType(entityType, pageable));
        }
        return ApiResponse.ok(logRepository.findAll(pageable));
    }

    private void requireAdmin(Long userId) {
        if (!permissionService.isAdmin(userId)) {
            throw new AccessDeniedException("SYSTEM_ADMIN required");
        }
    }
}
