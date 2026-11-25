package com.project.companion.infrastructure.persistence.repository;

import com.project.companion.infrastructure.persistence.entity.CompanionAvailableSlotEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface CompanionAvailableSlotRepository extends JpaRepository<CompanionAvailableSlotEntity, Long> {
    List<CompanionAvailableSlotEntity> findAllByCompanionIdOrderByDayOfWeekAsc(Long companionId);
    void deleteAllByCompanionId(Long companionId);
}
