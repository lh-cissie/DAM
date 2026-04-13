package com.dam.controller;

import com.dam.common.ApiResponse;
import com.dam.entity.BusinessGroup;
import com.dam.entity.GroupMember;
import com.dam.entity.enums.GroupRole;
import com.dam.exception.BusinessException;
import com.dam.repository.BusinessGroupRepository;
import com.dam.repository.GroupMemberRepository;
import com.dam.security.AuthUser;
import com.dam.service.PermissionService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@Tag(name = "Groups", description = "业务组管理")
@RestController
@RequestMapping("/groups")
@RequiredArgsConstructor
public class GroupController {

    private final BusinessGroupRepository groupRepo;
    private final GroupMemberRepository memberRepo;
    private final PermissionService permissionService;

    @Operation(summary = "列出所有业务组")
    @GetMapping
    public ApiResponse<List<BusinessGroup>> list() {
        return ApiResponse.ok(groupRepo.findAll());
    }

    @Operation(summary = "创建业务组（创建者自动成为 MAINTAINER）")
    @PostMapping
    public ApiResponse<BusinessGroup> create(@Valid @RequestBody CreateGroupRequest req,
                                              @AuthenticationPrincipal AuthUser authUser) {
        BusinessGroup group = BusinessGroup.builder()
                .name(req.getName())
                .description(req.getDescription())
                .build();
        group = groupRepo.save(group);

        GroupMember member = GroupMember.builder()
                .groupId(group.getId())
                .userId(authUser.getId())
                .groupRole(GroupRole.MAINTAINER)
                .build();
        memberRepo.save(member);
        return ApiResponse.ok(group);
    }

    @Operation(summary = "邀请成员（需 MAINTAINER）")
    @PostMapping("/{id}/members")
    public ApiResponse<GroupMember> addMember(@PathVariable Long id,
                                               @Valid @RequestBody AddMemberRequest req,
                                               @AuthenticationPrincipal AuthUser authUser) {
        if (!permissionService.isMaintainer(authUser.getId(), id)) {
            throw new AccessDeniedException("Only MAINTAINER can invite members");
        }
        if (memberRepo.findByGroupIdAndUserId(id, req.getUserId()).isPresent()) {
            throw BusinessException.badRequest("User already in group");
        }
        GroupMember member = GroupMember.builder()
                .groupId(id)
                .userId(req.getUserId())
                .groupRole(req.getGroupRole() != null ? req.getGroupRole() : GroupRole.COLLABORATOR)
                .invitedBy(authUser.getId())
                .build();
        return ApiResponse.ok(memberRepo.save(member));
    }

    @Operation(summary = "移除成员（需 MAINTAINER）")
    @DeleteMapping("/{id}/members/{userId}")
    public ApiResponse<Void> removeMember(@PathVariable Long id,
                                           @PathVariable Long userId,
                                           @AuthenticationPrincipal AuthUser authUser) {
        if (!permissionService.isMaintainer(authUser.getId(), id)) {
            throw new AccessDeniedException("Only MAINTAINER can remove members");
        }
        memberRepo.deleteByGroupIdAndUserId(id, userId);
        return ApiResponse.ok();
    }

    @Operation(summary = "调整成员角色（需 MAINTAINER）")
    @PatchMapping("/{id}/members/{userId}/role")
    public ApiResponse<GroupMember> updateRole(@PathVariable Long id,
                                                @PathVariable Long userId,
                                                @RequestBody Map<String, String> body,
                                                @AuthenticationPrincipal AuthUser authUser) {
        if (!permissionService.isMaintainer(authUser.getId(), id)) {
            throw new AccessDeniedException("Only MAINTAINER can change roles");
        }
        GroupMember member = memberRepo.findByGroupIdAndUserId(id, userId)
                .orElseThrow(() -> BusinessException.notFound("Member not found"));
        member.setGroupRole(GroupRole.valueOf(body.get("groupRole")));
        return ApiResponse.ok(memberRepo.save(member));
    }

    @Data
    public static class CreateGroupRequest {
        @NotBlank
        private String name;
        private String description;
    }

    @Data
    public static class AddMemberRequest {
        private Long userId;
        private GroupRole groupRole;
    }
}
