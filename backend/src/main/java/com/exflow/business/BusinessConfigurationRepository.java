package com.exflow.business;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface BusinessConfigurationRepository extends JpaRepository<BusinessConfiguration, Long> {

    Optional<BusinessConfiguration> findByBusinessId(Long businessId);
}
