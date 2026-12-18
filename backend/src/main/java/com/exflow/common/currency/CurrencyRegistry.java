package com.exflow.common.currency;

import com.exflow.exception.ApiErrorResponse;
import com.exflow.exception.ExFlowException;
import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import java.util.Collection;
import java.util.Collections;
import java.util.Currency;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * Explicit, versioned ISO 4217 currency registry separating V1 selectable Business Base / Display
 * currencies from the broader active ISO 4217 foreign-currency transaction catalog.
 *
 * <p>Application validation treats this maintained registry as authoritative. JDK currency tables
 * are inspected only for non-blocking startup diagnostics so JDK version differences cannot halt boot.
 */
@Component
public class CurrencyRegistry {

    private static final Logger log = LoggerFactory.getLogger(CurrencyRegistry.class);

    private static final Map<String, CurrencyDefinition> DEFINITIONS;

    static {
        Map<String, CurrencyDefinition> map = new LinkedHashMap<>();

        // V1 Selectable Business Base & Display Currencies (baseSelectable = true)
        register(map, "INR", "Indian Rupee", 2, true);
        register(map, "USD", "US Dollar", 2, true);
        register(map, "EUR", "Euro", 2, true);
        register(map, "GBP", "British Pound Sterling", 2, true);
        register(map, "SGD", "Singapore Dollar", 2, true);
        register(map, "AED", "UAE Dirham", 2, true);

        // Zero-decimal active ISO 4217 transaction currencies (minorUnitDigits = 0)
        register(map, "JPY", "Japanese Yen", 0, false);
        register(map, "KRW", "South Korean Won", 0, false);
        register(map, "VND", "Vietnamese Dong", 0, false);
        register(map, "CLP", "Chilean Peso", 0, false);
        register(map, "ISK", "Icelandic Krona", 0, false);
        register(map, "PYG", "Paraguayan Guarani", 0, false);
        register(map, "RWF", "Rwandan Franc", 0, false);
        register(map, "UGX", "Ugandan Shilling", 0, false);
        register(map, "GNF", "Guinean Franc", 0, false);
        register(map, "DJF", "Djiboutian Franc", 0, false);
        register(map, "KMF", "Comorian Franc", 0, false);
        register(map, "BIF", "Burundian Franc", 0, false);
        register(map, "VUV", "Vanuatu Vatu", 0, false);
        register(map, "XAF", "Central African CFA Franc", 0, false);
        register(map, "XOF", "West African CFA Franc", 0, false);
        register(map, "XPF", "CFP Franc", 0, false);

        // Three-decimal active ISO 4217 transaction currencies (minorUnitDigits = 3)
        register(map, "KWD", "Kuwaiti Dinar", 3, false);
        register(map, "BHD", "Bahraini Dinar", 3, false);
        register(map, "OMR", "Omani Rial", 3, false);
        register(map, "JOD", "Jordanian Dinar", 3, false);
        register(map, "TND", "Tunisian Dinar", 3, false);
        register(map, "LYD", "Libyan Dinar", 3, false);
        register(map, "IQD", "Iraqi Dinar", 3, false);

        // Additional active two-decimal ISO 4217 transaction currencies (minorUnitDigits = 2)
        register(map, "AFN", "Afghan Afghani", 2, false);
        register(map, "ALL", "Albanian Lek", 2, false);
        register(map, "AMD", "Armenian Dram", 2, false);
        register(map, "ANG", "Netherlands Antillean Guilder", 2, false);
        register(map, "AOA", "Angolan Kwanza", 2, false);
        register(map, "ARS", "Argentine Peso", 2, false);
        register(map, "AUD", "Australian Dollar", 2, false);
        register(map, "AWG", "Aruban Florin", 2, false);
        register(map, "AZN", "Azerbaijani Manat", 2, false);
        register(map, "BAM", "Bosnia-Herzegovina Convertible Mark", 2, false);
        register(map, "BBD", "Barbadian Dollar", 2, false);
        register(map, "BDT", "Bangladeshi Taka", 2, false);
        register(map, "BGN", "Bulgarian Lev", 2, false);
        register(map, "BMD", "Bermudian Dollar", 2, false);
        register(map, "BND", "Brunei Dollar", 2, false);
        register(map, "BOB", "Bolivian Boliviano", 2, false);
        register(map, "BRL", "Brazilian Real", 2, false);
        register(map, "BSD", "Bahamian Dollar", 2, false);
        register(map, "BTN", "Bhutanese Ngultrum", 2, false);
        register(map, "BWP", "Botswana Pula", 2, false);
        register(map, "BYN", "Belarusian Ruble", 2, false);
        register(map, "BZD", "Belize Dollar", 2, false);
        register(map, "CAD", "Canadian Dollar", 2, false);
        register(map, "CDF", "Congolese Franc", 2, false);
        register(map, "CHF", "Swiss Franc", 2, false);
        register(map, "CNY", "Chinese Yuan", 2, false);
        register(map, "COP", "Colombian Peso", 2, false);
        register(map, "CRC", "Costa Rican Colon", 2, false);
        register(map, "CUP", "Cuban Peso", 2, false);
        register(map, "CVE", "Cape Verdean Escudo", 2, false);
        register(map, "CZK", "Czech Koruna", 2, false);
        register(map, "DKK", "Danish Krone", 2, false);
        register(map, "DOP", "Dominican Peso", 2, false);
        register(map, "DZD", "Algerian Dinar", 2, false);
        register(map, "EGP", "Egyptian Pound", 2, false);
        register(map, "ERN", "Eritrean Nakfa", 2, false);
        register(map, "ETB", "Ethiopian Birr", 2, false);
        register(map, "FJD", "Fijian Dollar", 2, false);
        register(map, "FKP", "Falkland Islands Pound", 2, false);
        register(map, "GEL", "Georgian Lari", 2, false);
        register(map, "GHS", "Ghanaian Cedi", 2, false);
        register(map, "GIP", "Gibraltar Pound", 2, false);
        register(map, "GMD", "Gambian Dalasi", 2, false);
        register(map, "GTQ", "Guatemalan Quetzal", 2, false);
        register(map, "GYD", "Guyanaese Dollar", 2, false);
        register(map, "HKD", "Hong Kong Dollar", 2, false);
        register(map, "HNL", "Honduran Lempira", 2, false);
        register(map, "HTG", "Haitian Gourde", 2, false);
        register(map, "HUF", "Hungarian Forint", 2, false);
        register(map, "IDR", "Indonesian Rupiah", 2, false);
        register(map, "ILS", "Israeli New Shekel", 2, false);
        register(map, "IRR", "Iranian Rial", 2, false);
        register(map, "JMD", "Jamaican Dollar", 2, false);
        register(map, "KES", "Kenyan Shilling", 2, false);
        register(map, "KGS", "Kyrgystani Som", 2, false);
        register(map, "KHR", "Cambodian Riel", 2, false);
        register(map, "KYD", "Cayman Islands Dollar", 2, false);
        register(map, "KZT", "Kazakhstani Tenge", 2, false);
        register(map, "LAK", "Laotian Kip", 2, false);
        register(map, "LBP", "Lebanese Pound", 2, false);
        register(map, "LKR", "Sri Lankan Rupee", 2, false);
        register(map, "LRD", "Liberian Dollar", 2, false);
        register(map, "LSL", "Lesotho Loti", 2, false);
        register(map, "MAD", "Moroccan Dirham", 2, false);
        register(map, "MDL", "Moldovan Leu", 2, false);
        register(map, "MGA", "Malagasy Ariary", 2, false);
        register(map, "MKD", "Macedonian Denar", 2, false);
        register(map, "MMK", "Myanmar Kyat", 2, false);
        register(map, "MNT", "Mongolian Tugrik", 2, false);
        register(map, "MOP", "Macanese Pataca", 2, false);
        register(map, "MRU", "Mauritanian Ouguiya", 2, false);
        register(map, "MUR", "Mauritian Rupee", 2, false);
        register(map, "MVR", "Maldivian Rufiyaa", 2, false);
        register(map, "MWK", "Malawian Kwacha", 2, false);
        register(map, "MXN", "Mexican Peso", 2, false);
        register(map, "MYR", "Malaysian Ringgit", 2, false);
        register(map, "MZN", "Mozambican Metical", 2, false);
        register(map, "NAD", "Namibian Dollar", 2, false);
        register(map, "NGN", "Nigerian Naira", 2, false);
        register(map, "NIO", "Nicaraguan Cordoba", 2, false);
        register(map, "NOK", "Norwegian Krone", 2, false);
        register(map, "NPR", "Nepalese Rupee", 2, false);
        register(map, "NZD", "New Zealand Dollar", 2, false);
        register(map, "PAB", "Panamanian Balboa", 2, false);
        register(map, "PEN", "Peruvian Sol", 2, false);
        register(map, "PGK", "Papua New Guinean Kina", 2, false);
        register(map, "PHP", "Philippine Peso", 2, false);
        register(map, "PKR", "Pakistani Rupee", 2, false);
        register(map, "PLN", "Polish Zloty", 2, false);
        register(map, "QAR", "Qatari Riyal", 2, false);
        register(map, "RON", "Romanian Leu", 2, false);
        register(map, "RSD", "Serbian Dinar", 2, false);
        register(map, "RUB", "Russian Ruble", 2, false);
        register(map, "SAR", "Saudi Riyal", 2, false);
        register(map, "SBD", "Solomon Islands Dollar", 2, false);
        register(map, "SCR", "Seychellois Rupee", 2, false);
        register(map, "SDG", "Sudanese Pound", 2, false);
        register(map, "SEK", "Swedish Krona", 2, false);
        register(map, "SHP", "Saint Helena Pound", 2, false);
        register(map, "SLE", "Sierra Leonean Leone", 2, false);
        register(map, "SOS", "Somali Shilling", 2, false);
        register(map, "SRD", "Surinamese Dollar", 2, false);
        register(map, "SSP", "South Sudanese Pound", 2, false);
        register(map, "STN", "Sao Tome and Principe Dobra", 2, false);
        register(map, "SYP", "Syrian Pound", 2, false);
        register(map, "SZL", "Swazi Lilangeni", 2, false);
        register(map, "THB", "Thai Baht", 2, false);
        register(map, "TJS", "Tajikistani Somoni", 2, false);
        register(map, "TMT", "Turkmenistani Manat", 2, false);
        register(map, "TOP", "Tongan Pa'anga", 2, false);
        register(map, "TRY", "Turkish Lira", 2, false);
        register(map, "TTD", "Trinidad and Tobago Dollar", 2, false);
        register(map, "TWD", "New Taiwan Dollar", 2, false);
        register(map, "TZS", "Tanzanian Shilling", 2, false);
        register(map, "UAH", "Ukrainian Hryvnia", 2, false);
        register(map, "UYU", "Uruguayan Peso", 2, false);
        register(map, "UZS", "Uzbekistani Som", 2, false);
        register(map, "VES", "Venezuelan Bolivar Soberano", 2, false);
        register(map, "WST", "Samoan Tala", 2, false);
        register(map, "XCD", "East Caribbean Dollar", 2, false);
        register(map, "YER", "Yemeni Rial", 2, false);
        register(map, "ZAR", "South African Rand", 2, false);
        register(map, "ZMW", "Zambian Kwacha", 2, false);
        register(map, "ZWG", "Zimbabwe Gold", 2, false);

        DEFINITIONS = Collections.unmodifiableMap(map);
    }

    private static void register(
            Map<String, CurrencyDefinition> map,
            String code,
            String displayName,
            int minorUnitDigits,
            boolean baseSelectable
    ) {
        map.put(code, new CurrencyDefinition(code, displayName, minorUnitDigits, baseSelectable, true));
    }

    /**
     * Optional non-blocking diagnostic comparison with JDK ISO 4217 definitions at startup.
     */
    @PostConstruct
    void logOptionalJdkDiagnostics() {
        try {
            Map<String, Currency> jdkCurrencies = new LinkedHashMap<>();
            for (Currency c : Currency.getAvailableCurrencies()) {
                jdkCurrencies.put(c.getCurrencyCode(), c);
            }
            for (CurrencyDefinition def : DEFINITIONS.values()) {
                Currency jdk = jdkCurrencies.get(def.code());
                if (jdk == null) {
                    log.debug("CurrencyRegistry code {} is not present in JDK currency table (registry remains authoritative)", def.code());
                } else if (jdk.getDefaultFractionDigits() >= 0
                        && jdk.getDefaultFractionDigits() != def.minorUnitDigits()) {
                    log.debug(
                            "CurrencyRegistry minorUnitDigits for {} ({}) differs from JDK default ({}); registry remains authoritative",
                            def.code(),
                            def.minorUnitDigits(),
                            jdk.getDefaultFractionDigits()
                    );
                }
            }
        } catch (RuntimeException ex) {
            log.debug("Skipped optional JDK currency diagnostics: {}", ex.getMessage());
        }
    }

    public Optional<CurrencyDefinition> find(String code) {
        if (code == null || code.isEmpty()) {
            return Optional.empty();
        }
        return Optional.ofNullable(DEFINITIONS.get(code));
    }

    public boolean isSupportedBaseCurrency(String code) {
        return find(code).filter(CurrencyDefinition::baseSelectable).isPresent();
    }

    public boolean isSupportedDisplayCurrency(String code) {
        return find(code).filter(CurrencyDefinition::baseSelectable).isPresent();
    }

    public boolean isSupportedTransactionCurrency(String code) {
        return find(code).filter(CurrencyDefinition::transactionSelectable).isPresent();
    }

    public CurrencyDefinition requireBaseCurrency(String code, String fieldName) {
        return find(code)
                .filter(CurrencyDefinition::baseSelectable)
                .orElseThrow(() -> ExFlowException.badRequest(
                        "UNSUPPORTED_BASE_CURRENCY",
                        "Unsupported business base currency '" + code + "'. Supported base currencies: INR, USD, EUR, GBP, SGD, AED.",
                        List.of(new ApiErrorResponse.FieldErrorDetail(fieldName, "Must be one of INR, USD, EUR, GBP, SGD, AED."))
                ));
    }

    public CurrencyDefinition requireDisplayCurrency(String code, String fieldName) {
        return find(code)
                .filter(CurrencyDefinition::baseSelectable)
                .orElseThrow(() -> ExFlowException.badRequest(
                        "UNSUPPORTED_DISPLAY_CURRENCY",
                        "Unsupported display currency '" + code + "'. Supported display currencies: INR, USD, EUR, GBP, SGD, AED.",
                        List.of(new ApiErrorResponse.FieldErrorDetail(fieldName, "Must be one of INR, USD, EUR, GBP, SGD, AED."))
                ));
    }

    public CurrencyDefinition requireTransactionCurrency(String code, String fieldName) {
        return find(code)
                .filter(CurrencyDefinition::transactionSelectable)
                .orElseThrow(() -> ExFlowException.badRequest(
                        "UNSUPPORTED_TRANSACTION_CURRENCY",
                        "Unsupported ISO 4217 transaction currency '" + code + "'.",
                        List.of(new ApiErrorResponse.FieldErrorDetail(fieldName, "Must be an active ISO 4217 uppercase currency code."))
                ));
    }

    public Collection<CurrencyDefinition> getAllCurrencies() {
        return DEFINITIONS.values();
    }

    public List<CurrencyDefinition> getBaseSelectableCurrencies() {
        return DEFINITIONS.values().stream()
                .filter(CurrencyDefinition::baseSelectable)
                .toList();
    }

    public List<CurrencyDefinition> getTransactionSelectableCurrencies() {
        return DEFINITIONS.values().stream()
                .filter(CurrencyDefinition::transactionSelectable)
                .toList();
    }
}
