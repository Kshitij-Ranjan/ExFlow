import type { CurrencyCode } from '../types/dashboard';
import {
  formatFixedDecimal,
  multiplyDecimalMoney,
  toMinorUnits,
  type DecimalInput,
} from './decimal';

export interface CurrencyMeta {
  code: CurrencyCode;
  name: string;
  symbol: string;
  locale: string;
}

export interface TransactionCurrencyMeta {
  code: string;
  name: string;
  minorUnitDigits: 0 | 2 | 3;
  baseSelectable: boolean;
  symbol?: string;
  locale: string;
}

export const SUPPORTED_CURRENCIES: Record<CurrencyCode, CurrencyMeta> = {
  INR: { code: 'INR', name: 'Indian Rupee', symbol: '₹', locale: 'en-IN' },
  USD: { code: 'USD', name: 'US Dollar', symbol: '$', locale: 'en-US' },
  EUR: { code: 'EUR', name: 'Euro', symbol: '€', locale: 'de-DE' },
  GBP: { code: 'GBP', name: 'British Pound', symbol: '£', locale: 'en-GB' },
  SGD: { code: 'SGD', name: 'Singapore Dollar', symbol: 'S$', locale: 'en-SG' },
  AED: { code: 'AED', name: 'UAE Dirham', symbol: 'AED', locale: 'en-AE' },
};

/**
 * Curated ISO 4217 transaction currency catalog synchronized with backend CurrencyRegistry.
 * V1 base-selectable currencies are INR, USD, EUR, GBP, SGD, AED; additional currencies
 * below are valid for recording foreign-currency original transactions with exact minor-unit scale.
 */
const RAW_TRANSACTION_CURRENCIES: ReadonlyArray<
  readonly [code: string, name: string, minorUnitDigits: 0 | 2 | 3, baseSelectable?: boolean]
> = [
  // Base-selectable currencies
  ['INR', 'Indian Rupee', 2, true],
  ['USD', 'US Dollar', 2, true],
  ['EUR', 'Euro', 2, true],
  ['GBP', 'British Pound Sterling', 2, true],
  ['SGD', 'Singapore Dollar', 2, true],
  ['AED', 'UAE Dirham', 2, true],

  // Zero-decimal ISO 4217 currencies (minorUnitDigits = 0)
  ['JPY', 'Japanese Yen', 0],
  ['KRW', 'South Korean Won', 0],
  ['VND', 'Vietnamese Dong', 0],
  ['CLP', 'Chilean Peso', 0],
  ['ISK', 'Icelandic Krona', 0],
  ['PYG', 'Paraguayan Guarani', 0],
  ['RWF', 'Rwandan Franc', 0],
  ['UGX', 'Ugandan Shilling', 0],
  ['GNF', 'Guinean Franc', 0],
  ['DJF', 'Djiboutian Franc', 0],
  ['KMF', 'Comorian Franc', 0],
  ['BIF', 'Burundian Franc', 0],
  ['VUV', 'Vanuatu Vatu', 0],
  ['XAF', 'Central African CFA Franc', 0],
  ['XOF', 'West African CFA Franc', 0],
  ['XPF', 'CFP Franc', 0],

  // Three-decimal ISO 4217 currencies (minorUnitDigits = 3)
  ['KWD', 'Kuwaiti Dinar', 3],
  ['BHD', 'Bahraini Dinar', 3],
  ['OMR', 'Omani Rial', 3],
  ['JOD', 'Jordanian Dinar', 3],
  ['TND', 'Tunisian Dinar', 3],
  ['LYD', 'Libyan Dinar', 3],
  ['IQD', 'Iraqi Dinar', 3],

  // Additional two-decimal ISO 4217 currencies (minorUnitDigits = 2)
  ['AFN', 'Afghan Afghani', 2],
  ['ALL', 'Albanian Lek', 2],
  ['AMD', 'Armenian Dram', 2],
  ['ANG', 'Netherlands Antillean Guilder', 2],
  ['AOA', 'Angolan Kwanza', 2],
  ['ARS', 'Argentine Peso', 2],
  ['AUD', 'Australian Dollar', 2],
  ['AWG', 'Aruban Florin', 2],
  ['AZN', 'Azerbaijani Manat', 2],
  ['BAM', 'Bosnia-Herzegovina Convertible Mark', 2],
  ['BBD', 'Barbadian Dollar', 2],
  ['BDT', 'Bangladeshi Taka', 2],
  ['BGN', 'Bulgarian Lev', 2],
  ['BMD', 'Bermudian Dollar', 2],
  ['BND', 'Brunei Dollar', 2],
  ['BOB', 'Bolivian Boliviano', 2],
  ['BRL', 'Brazilian Real', 2],
  ['BSD', 'Bahamian Dollar', 2],
  ['BTN', 'Bhutanese Ngultrum', 2],
  ['BWP', 'Botswana Pula', 2],
  ['BYN', 'Belarusian Ruble', 2],
  ['BZD', 'Belize Dollar', 2],
  ['CAD', 'Canadian Dollar', 2],
  ['CDF', 'Congolese Franc', 2],
  ['CHF', 'Swiss Franc', 2],
  ['CNY', 'Chinese Yuan', 2],
  ['COP', 'Colombian Peso', 2],
  ['CRC', 'Costa Rican Colon', 2],
  ['CUP', 'Cuban Peso', 2],
  ['CVE', 'Cape Verdean Escudo', 2],
  ['CZK', 'Czech Koruna', 2],
  ['DKK', 'Danish Krone', 2],
  ['DOP', 'Dominican Peso', 2],
  ['DZD', 'Algerian Dinar', 2],
  ['EGP', 'Egyptian Pound', 2],
  ['ERN', 'Eritrean Nakfa', 2],
  ['ETB', 'Ethiopian Birr', 2],
  ['FJD', 'Fijian Dollar', 2],
  ['FKP', 'Falkland Islands Pound', 2],
  ['GEL', 'Georgian Lari', 2],
  ['GHS', 'Ghanaian Cedi', 2],
  ['GIP', 'Gibraltar Pound', 2],
  ['GMD', 'Gambian Dalasi', 2],
  ['GTQ', 'Guatemalan Quetzal', 2],
  ['GYD', 'Guyanaese Dollar', 2],
  ['HKD', 'Hong Kong Dollar', 2],
  ['HNL', 'Honduran Lempira', 2],
  ['HTG', 'Haitian Gourde', 2],
  ['HUF', 'Hungarian Forint', 2],
  ['IDR', 'Indonesian Rupiah', 2],
  ['ILS', 'Israeli New Shekel', 2],
  ['IRR', 'Iranian Rial', 2],
  ['JMD', 'Jamaican Dollar', 2],
  ['KES', 'Kenyan Shilling', 2],
  ['KGS', 'Kyrgystani Som', 2],
  ['KHR', 'Cambodian Riel', 2],
  ['KYD', 'Cayman Islands Dollar', 2],
  ['KZT', 'Kazakhstani Tenge', 2],
  ['LAK', 'Laotian Kip', 2],
  ['LBP', 'Lebanese Pound', 2],
  ['LKR', 'Sri Lankan Rupee', 2],
  ['LRD', 'Liberian Dollar', 2],
  ['LSL', 'Lesotho Loti', 2],
  ['MAD', 'Moroccan Dirham', 2],
  ['MDL', 'Moldovan Leu', 2],
  ['MGA', 'Malagasy Ariary', 2],
  ['MKD', 'Macedonian Denar', 2],
  ['MMK', 'Myanmar Kyat', 2],
  ['MNT', 'Mongolian Tugrik', 2],
  ['MOP', 'Macanese Pataca', 2],
  ['MRU', 'Mauritanian Ouguiya', 2],
  ['MUR', 'Mauritian Rupee', 2],
  ['MVR', 'Maldivian Rufiyaa', 2],
  ['MWK', 'Malawian Kwacha', 2],
  ['MXN', 'Mexican Peso', 2],
  ['MYR', 'Malaysian Ringgit', 2],
  ['MZN', 'Mozambican Metical', 2],
  ['NAD', 'Namibian Dollar', 2],
  ['NGN', 'Nigerian Naira', 2],
  ['NIO', 'Nicaraguan Cordoba', 2],
  ['NOK', 'Norwegian Krone', 2],
  ['NPR', 'Nepalese Rupee', 2],
  ['NZD', 'New Zealand Dollar', 2],
  ['PAB', 'Panamanian Balboa', 2],
  ['PEN', 'Peruvian Sol', 2],
  ['PGK', 'Papua New Guinean Kina', 2],
  ['PHP', 'Philippine Peso', 2],
  ['PKR', 'Pakistani Rupee', 2],
  ['PLN', 'Polish Zloty', 2],
  ['QAR', 'Qatari Riyal', 2],
  ['RON', 'Romanian Leu', 2],
  ['RSD', 'Serbian Dinar', 2],
  ['RUB', 'Russian Ruble', 2],
  ['SAR', 'Saudi Riyal', 2],
  ['SBD', 'Solomon Islands Dollar', 2],
  ['SCR', 'Seychellois Rupee', 2],
  ['SDG', 'Sudanese Pound', 2],
  ['SEK', 'Swedish Krona', 2],
  ['SHP', 'Saint Helena Pound', 2],
  ['SLE', 'Sierra Leonean Leone', 2],
  ['SOS', 'Somali Shilling', 2],
  ['SRD', 'Surinamese Dollar', 2],
  ['SSP', 'South Sudanese Pound', 2],
  ['STN', 'Sao Tome and Principe Dobra', 2],
  ['SYP', 'Syrian Pound', 2],
  ['SZL', 'Swazi Lilangeni', 2],
  ['THB', 'Thai Baht', 2],
  ['TJS', 'Tajikistani Somoni', 2],
  ['TMT', 'Turkmenistani Manat', 2],
  ['TOP', 'Tongan Pa\'anga', 2],
  ['TRY', 'Turkish Lira', 2],
  ['TTD', 'Trinidad and Tobago Dollar', 2],
  ['TWD', 'New Taiwan Dollar', 2],
  ['TZS', 'Tanzanian Shilling', 2],
  ['UAH', 'Ukrainian Hryvnia', 2],
  ['UYU', 'Uruguayan Peso', 2],
  ['UZS', 'Uzbekistani Som', 2],
  ['VES', 'Venezuelan Bolivar Soberano', 2],
  ['WST', 'Samoan Tala', 2],
  ['XCD', 'East Caribbean Dollar', 2],
  ['YER', 'Yemeni Rial', 2],
  ['ZAR', 'South African Rand', 2],
  ['ZMW', 'Zambian Kwacha', 2],
  ['ZWG', 'Zimbabwe Gold', 2],
];

export const TRANSACTION_CURRENCIES: Readonly<Record<string, TransactionCurrencyMeta>> =
  Object.freeze(
    RAW_TRANSACTION_CURRENCIES.reduce<Record<string, TransactionCurrencyMeta>>(
      (acc, [code, name, minorUnitDigits, baseSelectable]) => {
        const baseMeta = (SUPPORTED_CURRENCIES as Record<string, CurrencyMeta | undefined>)[code];
        acc[code] = {
          code,
          name: baseMeta?.name ?? name,
          minorUnitDigits,
          baseSelectable: Boolean(baseSelectable),
          symbol: baseMeta?.symbol,
          locale: baseMeta?.locale ?? 'en-US',
        };
        return acc;
      },
      {}
    )
  );

export const BASE_CURRENCY_OPTIONS: ReadonlyArray<TransactionCurrencyMeta> =
  RAW_TRANSACTION_CURRENCIES.filter(([, , , baseSelectable]) => Boolean(baseSelectable)).map(
    ([code]) => TRANSACTION_CURRENCIES[code]
  );

export const FOREIGN_TRANSACTION_CURRENCY_OPTIONS: ReadonlyArray<TransactionCurrencyMeta> =
  RAW_TRANSACTION_CURRENCIES.filter(([, , , baseSelectable]) => !baseSelectable)
    .map(([code]) => TRANSACTION_CURRENCIES[code])
    .sort((a, b) => a.code.localeCompare(b.code));

export function getCurrencyMeta(currency: string): TransactionCurrencyMeta {
  const normalized = currency.trim().toUpperCase();
  return (
    TRANSACTION_CURRENCIES[normalized] ?? {
      code: normalized || 'INR',
      name: normalized || 'Unknown Currency',
      minorUnitDigits: 2,
      baseSelectable: false,
      locale: 'en-US',
    }
  );
}

export function getCurrencyMinorUnitDigits(currency: string): 0 | 2 | 3 {
  return getCurrencyMeta(currency).minorUnitDigits;
}

/**
 * Approved display-rate contract for future FX provider or workspace rate configuration.
 * V1 does not integrate external FX providers or manual workspace display-rate management.
 */
export interface ApprovedDisplayRate {
  fromCurrency: CurrencyCode;
  toCurrency: CurrencyCode;
  rate: string;
  source: string;
  timestamp: string;
}

export type DisplayRateProvider = (
  fromCurrency: CurrencyCode,
  toCurrency: CurrencyCode
) => ApprovedDisplayRate | null;

export type DisplayConversionResult =
  | {
      status: 'matched';
      effectiveCurrency: CurrencyCode;
      requestedCurrency: CurrencyCode;
      amount: string;
      baseAmount: string;
      conversionApplied: false;
    }
  | {
      status: 'converted';
      effectiveCurrency: CurrencyCode;
      requestedCurrency: CurrencyCode;
      amount: string;
      baseAmount: string;
      rate: string;
      source: string;
      timestamp: string;
      conversionApplied: true;
    }
  | {
      status: 'unavailable';
      effectiveCurrency: CurrencyCode;
      requestedCurrency: CurrencyCode;
      amount: string;
      baseAmount: string;
      reason: string;
      conversionApplied: false;
    };

/**
 * V1 Display Currency Policy (Option 3: Unavailable-by-Default Until Configured):
 * Never fabricates, estimates, or reuses exchange rates when no approved rate source exists.
 */
export const defaultDisplayRateProvider: DisplayRateProvider = () => null;

export function resolveDisplayAmount(
  amountInBase: DecimalInput,
  baseCurrency: CurrencyCode,
  displayCurrency: CurrencyCode,
  rateProvider: DisplayRateProvider = defaultDisplayRateProvider
): DisplayConversionResult {
  const scaleDigits = getCurrencyMinorUnitDigits(baseCurrency);
  const normalizedBase = formatFixedDecimal(amountInBase, scaleDigits);

  if (displayCurrency === baseCurrency) {
    return {
      status: 'matched',
      effectiveCurrency: baseCurrency,
      requestedCurrency: displayCurrency,
      amount: normalizedBase,
      baseAmount: normalizedBase,
      conversionApplied: false,
    };
  }

  const approvedRate = rateProvider(baseCurrency, displayCurrency);
  if (!approvedRate) {
    return {
      status: 'unavailable',
      effectiveCurrency: baseCurrency,
      requestedCurrency: displayCurrency,
      amount: normalizedBase,
      baseAmount: normalizedBase,
      reason: `Display conversion from ${baseCurrency} to ${displayCurrency} is unavailable in V1. Showing stored ${baseCurrency} value.`,
      conversionApplied: false,
    };
  }

  const targetScaleDigits = getCurrencyMinorUnitDigits(displayCurrency);
  const convertedAmount = multiplyDecimalMoney(normalizedBase, approvedRate.rate, targetScaleDigits);
  return {
    status: 'converted',
    effectiveCurrency: displayCurrency,
    requestedCurrency: displayCurrency,
    amount: convertedAmount,
    baseAmount: normalizedBase,
    rate: approvedRate.rate,
    source: approvedRate.source,
    timestamp: approvedRate.timestamp,
    conversionApplied: true,
  };
}

/**
 * Formats an authoritative monetary decimal value without converting it through
 * binary floating-point arithmetic, honoring ISO 4217 currency minor-unit digits (0, 2, or 3).
 */
export function formatMoney(
  amount: DecimalInput,
  currency: string,
  options?: { compact?: boolean; showSign?: boolean }
): string {
  const meta = getCurrencyMeta(currency);
  const scaleDigits = meta.minorUnitDigits;
  const scaleFactor = 10n ** BigInt(scaleDigits);
  const minorUnits = toMinorUnits(amount, scaleDigits);
  const isNegative = minorUnits < 0n;
  const absUnits = isNegative ? -minorUnits : minorUnits;

  let formattedCore: string;

  if (options?.compact) {
    const approxNum = Number(
      formatFixedDecimal(absUnits === 0n ? '0' : amount, scaleDigits).replace('-', '')
    );
    try {
      formattedCore = new Intl.NumberFormat(meta.locale, {
        style: 'currency',
        currency: meta.code,
        notation: 'compact',
        minimumFractionDigits: 0,
        maximumFractionDigits: scaleDigits === 0 ? 0 : 1,
      }).format(approxNum);
    } catch {
      formattedCore = `${meta.code} ${approxNum}`;
    }
  } else {
    const intPart = absUnits / scaleFactor;
    const fracPart =
      scaleDigits > 0 ? (absUnits % scaleFactor).toString().padStart(scaleDigits, '0') : '';
    const groupedInt = new Intl.NumberFormat(meta.locale, {
      useGrouping: true,
    }).format(intPart);

    try {
      const templateParts = new Intl.NumberFormat(meta.locale, {
        style: 'currency',
        currency: meta.code,
        minimumFractionDigits: scaleDigits,
        maximumFractionDigits: scaleDigits,
      }).formatToParts(0);

      let sawInteger = false;
      formattedCore = templateParts
        .map((part) => {
          if (part.type === 'integer') {
            if (!sawInteger) {
              sawInteger = true;
              return groupedInt;
            }
            return '';
          }
          if (part.type === 'group' || part.type === 'decimal') {
            if (part.type === 'decimal') {
              return scaleDigits > 0 ? part.value : '';
            }
            return '';
          }
          if (part.type === 'fraction') {
            return fracPart;
          }
          return part.value;
        })
        .join('');
    } catch {
      formattedCore = scaleDigits > 0 ? `${meta.code} ${groupedInt}.${fracPart}` : `${meta.code} ${groupedInt}`;
    }
  }

  if (isNegative) {
    return `-${formattedCore}`;
  }
  if (options?.showSign && absUnits > 0n) {
    return `+${formattedCore}`;
  }
  return formattedCore;
}

export function formatShortDate(isoDate: string): string {
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) {
    return isoDate;
  }
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
}

export function formatTimestamp(isoTimestamp: string): string {
  const parsed = new Date(isoTimestamp);
  if (Number.isNaN(parsed.getTime())) {
    return isoTimestamp;
  }
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(parsed);
}
