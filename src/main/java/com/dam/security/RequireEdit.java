package com.dam.security;

import com.dam.entity.enums.EntityType;

import java.lang.annotation.*;

@Target(ElementType.METHOD)
@Retention(RetentionPolicy.RUNTIME)
@Documented
public @interface RequireEdit {
    String groupIdParam() default "groupId";
}
