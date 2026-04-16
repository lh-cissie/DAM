package com.dam.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.Where;

@Entity
@Table(name = "documents")
@Where(clause = "is_deleted = false")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Document extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(name = "doc_url", nullable = false, length = 500)
    private String docUrl;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(name = "feature_id", nullable = false)
    private Long featureId;
}
