package com.dam.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.Where;

@Entity
@Table(name = "group_members")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class GroupMember {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "group_id", nullable = false)
    private Long groupId;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "group_role", nullable = false, length = 32)
    @Enumerated(EnumType.STRING)
    private com.dam.entity.enums.GroupRole groupRole = com.dam.entity.enums.GroupRole.COLLABORATOR;

    @Column(name = "invited_by")
    private Long invitedBy;

    @Column(name = "joined_at", nullable = false)
    private java.time.Instant joinedAt;

    @PrePersist
    void prePersist() {
        joinedAt = java.time.Instant.now();
    }
}
