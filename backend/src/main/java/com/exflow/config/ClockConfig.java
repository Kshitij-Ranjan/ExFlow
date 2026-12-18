package com.exflow.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.time.Clock;

@Configuration
public class ClockConfig {

    /**
     * Authoritative UTC clock for all V1 timestamps, date-preset resolutions,
     * and opening-balance / transaction cutoff checks.
     */
    @Bean
    public Clock utcClock() {
        return Clock.systemUTC();
    }
}
