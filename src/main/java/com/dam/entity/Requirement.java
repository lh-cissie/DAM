package com.dam.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.Where;

@Entity
@Table(name = "requirements")
@Where(clause = "is_deleted = false")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Requirement extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "feature_id")
    private Long featureId;

    @Column(nullable = false, length = 256)
    private String title;

    @Column(columnDefinition = "TEXT")
    private String content;

    @Column(name = "source_url", length = 512)
    private String sourceUrl;

    @Column(name = "group_id")
    private Long groupId;

    @Column(name = "status", length = 20, nullable = false)
    private String status = "TODO";

    @Column(name = "priority", length = 4, nullable = false)
    private String priority = "P1";
}
