package com.dam.repository;

import com.dam.entity.GroupMember;
import com.dam.entity.enums.GroupRole;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface GroupMemberRepository extends JpaRepository<GroupMember, Long> {
    Optional<GroupMember> findByGroupIdAndUserId(Long groupId, Long userId);
    List<GroupMember> findByUserId(Long userId);
    List<GroupMember> findByGroupId(Long groupId);
    boolean existsByGroupIdAndUserIdAndGroupRoleIn(Long groupId, Long userId, List<GroupRole> roles);
    void deleteByGroupIdAndUserId(Long groupId, Long userId);
}
