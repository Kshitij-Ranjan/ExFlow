package com.exflow.business;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface OpeningBalanceRepository extends JpaRepository<OpeningBalance, Long> {

    Optional<OpeningBalance> findByBusinessId(Long businessId);
}
