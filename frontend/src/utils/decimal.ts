/**
 * Decimal-safe monetary arithmetic helpers using BigInt scaled integers.
 * Avoids IEEE-754 binary floating-point drift on the frontend while keeping
 * backend BigDecimal / DECIMAL calculations authoritative once integrated.
 */

export type DecimalInput = string | number;

const DECIMAL_PATTERN = /^(-)?(\d+)(?:\.(\d+))?$/;

interface ParsedScaled {
  sign: -1 | 1;
  digits: bigint;
  scale: number;
}

function normalizeInputString(input: DecimalInput): string | null {
  if (typeof input === 'number') {
    if (!Number.isFinite(input)) return null;
    // Convert finite JS number cleanly without scientific notation artifacts where possible
    const raw = input.toString();
    if (/[eE]/.test(raw)) {
      return input.toFixed(8).replace(/\.?0+$/, '');
    }
    return raw;
  }

  const trimmed = input.trim();
  if (!trimmed) return null;
  // Support leading dot like ".50" or "-.50"
  if (/^-?\.\d+$/.test(trimmed)) {
    return trimmed.startsWith('-')
      ? `-0${trimmed.slice(1)}`
      : `0${trimmed}`;
  }
  return trimmed;
}

function parseScaled(input: DecimalInput): ParsedScaled | null {
  const str = normalizeInputString(input);
  if (str === null) return null;

  const match = DECIMAL_PATTERN.exec(str);
  if (!match) return null;

  const sign: -1 | 1 = match[1] ? -1 : 1;
  const intPart = match[2];
  const fracPart = match[3] ?? '';
  const combined = `${intPart}${fracPart}`;
  const digits = BigInt(combined);

  return {
    sign: digits === 0n ? 1 : sign,
    digits,
    scale: fracPart.length,
  };
}

function pow10(exp: number): bigint {
  return exp <= 0 ? 1n : 10n ** BigInt(exp);
}

/**
 * Rescales an unsigned BigInt value from `fromScale` to `toScale` using ROUND_HALF_UP.
 */
function rescaleUnsignedHalfUp(value: bigint, fromScale: number, toScale: number): bigint {
  if (fromScale === toScale) return value;
  if (fromScale < toScale) {
    return value * pow10(toScale - fromScale);
  }
  const diff = fromScale - toScale;
  const divisor = pow10(diff);
  const quotient = value / divisor;
  const remainder = value % divisor;
  return remainder * 2n >= divisor ? quotient + 1n : quotient;
}

function formatScaledUnits(signedUnits: bigint, scale: number): string {
  const isNegative = signedUnits < 0n;
  const abs = isNegative ? -signedUnits : signedUnits;
  if (scale === 0) {
    return `${isNegative ? '-' : ''}${abs.toString()}`;
  }
  const str = abs.toString().padStart(scale + 1, '0');
  const intPart = str.slice(0, str.length - scale);
  const fracPart = str.slice(str.length - scale);
  return `${isNegative ? '-' : ''}${intPart}.${fracPart}`;
}

/**
 * Parses and validates a user-entered decimal string.
 * Returns normalized BigDecimal-ready string or null if invalid.
 */
export function parseValidDecimal(
  input: DecimalInput,
  options?: { maxDecimals?: number; allowZero?: boolean; allowNegative?: boolean }
): string | null {
  const parsed = parseScaled(input);
  if (!parsed) return null;

  const maxDecimals = options?.maxDecimals ?? 6;
  if (parsed.scale > maxDecimals) return null;

  if (!options?.allowNegative && parsed.sign < 0) return null;
  if (!options?.allowZero && parsed.digits === 0n) return null;

  const signed = parsed.sign < 0 ? -parsed.digits : parsed.digits;
  return formatScaledUnits(signed, parsed.scale);
}

/**
 * Converts a decimal value to scaled integer minor units (default scale = 2, e.g. paise/cents).
 */
export function toMinorUnits(input: DecimalInput, scale = 2): bigint {
  const parsed = parseScaled(input);
  if (!parsed) return 0n;
  const rescaled = rescaleUnsignedHalfUp(parsed.digits, parsed.scale, scale);
  return parsed.sign < 0 ? -rescaled : rescaled;
}

/**
 * Normalizes any decimal input to a fixed-scale decimal string (default 2 decimals, ROUND_HALF_UP).
 */
export function formatFixedDecimal(input: DecimalInput, scale = 2): string {
  const units = toMinorUnits(input, scale);
  return formatScaledUnits(units, scale);
}

/**
 * Sums monetary values cleanly using scaled BigInt integer arithmetic.
 */
export function sumDecimalMoney(values: ReadonlyArray<DecimalInput>, scale = 2): string {
  let total = 0n;
  for (const val of values) {
    total += toMinorUnits(val, scale);
  }
  return formatScaledUnits(total, scale);
}

/**
 * Subtracts b from a (a - b) using scaled BigInt integer arithmetic.
 */
export function subtractDecimalMoney(
  a: DecimalInput,
  b: DecimalInput,
  scale = 2
): string {
  const diff = toMinorUnits(a, scale) - toMinorUnits(b, scale);
  return formatScaledUnits(diff, scale);
}

/**
 * Adds b to a (a + b) using scaled BigInt integer arithmetic.
 */
export function addDecimalMoney(
  a: DecimalInput,
  b: DecimalInput,
  scale = 2
): string {
  const total = toMinorUnits(a, scale) + toMinorUnits(b, scale);
  return formatScaledUnits(total, scale);
}

/**
 * Multiplies an original monetary amount by a transaction/display exchange rate
 * using exact integer arithmetic and ROUND_HALF_UP to target scale (default 2).
 */
export function multiplyDecimalMoney(
  amount: DecimalInput,
  rate: DecimalInput,
  targetScale = 2
): string {
  const parsedAmount = parseScaled(amount);
  const parsedRate = parseScaled(rate);
  if (!parsedAmount || !parsedRate) {
    return formatScaledUnits(0n, targetScale);
  }
  const productDigits = parsedAmount.digits * parsedRate.digits;
  const combinedScale = parsedAmount.scale + parsedRate.scale;
  const rescaled = rescaleUnsignedHalfUp(productDigits, combinedScale, targetScale);
  const sign = parsedAmount.sign * parsedRate.sign < 0 ? -1n : 1n;
  return formatScaledUnits(sign * rescaled, targetScale);
}

/**
 * Compares two decimal monetary values (-1 if a < b, 0 if equal, 1 if a > b).
 */
export function compareDecimalMoney(a: DecimalInput, b: DecimalInput, scale = 2): number {
  const ua = toMinorUnits(a, scale);
  const ub = toMinorUnits(b, scale);
  if (ua < ub) return -1;
  if (ua > ub) return 1;
  return 0;
}

/**
 * Checks whether a decimal value is strictly negative (< 0).
 */
export function isNegativeDecimal(value: DecimalInput, scale = 2): boolean {
  return toMinorUnits(value, scale) < 0n;
}

/**
 * Checks whether a decimal value is strictly positive (> 0).
 */
export function isPositiveDecimal(value: DecimalInput, scale = 2): boolean {
  return toMinorUnits(value, scale) > 0n;
}
