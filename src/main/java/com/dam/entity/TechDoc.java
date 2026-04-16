package com.dam.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.Where;

@Entity
@Table(name = "tech_docs")
@Where(clause = "is_deleted = false")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class TechDoc extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(length = 200)
    private String title;

    @Column(name = "doc_url", length = 500)
    private String docUrl;

    @Column(columnDefinition = "TEXT")
    private String content;

    @Column(name = "feature_id")
    private Long featureId;

    @Column(name = "service_id")
    private Long serviceId;
}
