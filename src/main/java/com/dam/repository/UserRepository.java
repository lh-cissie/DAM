package com.dam.repository;

import com.dam.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long> {
    Optional<User> findByFeishuUserId(String feishuUserId);
}
