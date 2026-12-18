package com.exflow.owner;

import com.exflow.business.Business;
import com.exflow.business.BusinessConfiguration;
import org.springframework.stereotype.Component;

import java.util.Optional;

@Component
public class OwnerMapper {

    public OwnerProfileResponse toProfileResponse(
            Owner owner,
            Optional<Business> businessOpt,
            Optional<BusinessConfiguration> configOpt
    ) {
        if (businessOpt.isEmpty() || configOpt.isEmpty()) {
            return new OwnerProfileResponse(
                    owner.getId(),
                    owner.getFullName(),
                    owner.getEmail(),
                    false,
                    null
            );
        }

        Business biz = businessOpt.get();
        BusinessConfiguration cfg = configOpt.get();

        return new OwnerProfileResponse(
                owner.getId(),
                owner.getFullName(),
                owner.getEmail(),
                true,
                new OwnerProfileResponse.BusinessSummary(
                        biz.getId(),
                        biz.getBusinessName(),
                        biz.getBusinessType(),
                        biz.getLocation(),
                        cfg.getBaseCurrency(),
                        cfg.getDisplayCurrency()
                )
        );
    }
}
