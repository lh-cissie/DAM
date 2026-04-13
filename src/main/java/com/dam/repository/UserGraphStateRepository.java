package com.dam.repository;

import com.dam.entity.UserGraphState;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface UserGraphStateRepository extends JpaRepository<UserGraphState, Long> {
    Optional<UserGraphState> findByUserId(Long userId);
}
