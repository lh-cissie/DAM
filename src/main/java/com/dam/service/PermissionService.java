package com.dam.service;

import com.dam.entity.enums.EntityType;
import com.dam.entity.enums.GroupRole;
import com.dam.entity.enums.SystemRole;
import com.dam.repository.GroupMemberRepository;
import com.dam.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
@RequiredArgsConstructor
public class PermissionService {

    private final UserRepository userRepository;
    private final GroupMemberRepository groupMemberRepository;

    public boolean canEdit(Long userId, Long groupId) {
        return groupMemberRepository.existsByGroupIdAndUserIdAndGroupRoleIn(
                groupId, userId, List.of(GroupRole.MAINTAINER, GroupRole.COLLABORATOR));
    }

    public boolean canDelete(Long userId, Long groupId) {
        return groupMemberRepository.existsByGroupIdAndUserIdAndGroupRoleIn(
                groupId, userId, List.of(GroupRole.MAINTAINER));
    }

    public boolean isAdmin(Long userId) {
        return userRepository.findById(userId)
                .map(u -> u.getSystemRole() == SystemRole.SYSTEM_ADMIN)
                .orElse(false);
    }

    public boolean isMaintainer(Long userId, Long groupId) {
        return groupMemberRepository.existsByGroupIdAndUserIdAndGroupRoleIn(
                groupId, userId, List.of(GroupRole.MAINTAINER));
    }
}
