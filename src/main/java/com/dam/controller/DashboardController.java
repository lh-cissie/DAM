package com.dam.controller;

import com.dam.common.ApiResponse;
import com.dam.dto.dashboard.DashboardStatsDto;
import com.dam.service.DashboardService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class DashboardController {

    private final DashboardService dashboardService;

    @GetMapping("/dashboard/stats")
    public ApiResponse<DashboardStatsDto> getStats() {
        return ApiResponse.ok(dashboardService.getStats());
    }
}
