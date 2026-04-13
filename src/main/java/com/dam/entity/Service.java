package com.dam.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.Where;

@Entity
@Table(name = "services")
@Where(clause = "is_deleted = false")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Service extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "domain_id")
    private Long domainId;

    @Column(nullable = false, length = 128)
    private String name;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(name = "repo_url", length = 512)
    private String repoUrl;

    @Column(name = "tech_constraints", columnDefinition = "TEXT")
    private String techConstraints;

    @Column(name = "impl_notes", columnDefinition = "TEXT")
    private String implNotes;

    @Column(name = "group_id")
    private Long groupId;
}
