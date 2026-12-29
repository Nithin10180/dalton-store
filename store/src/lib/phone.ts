export const INDIAN_MOBILE_10_REGEX = /^[6-9][0-9]{9}$/;

/**
 * Normalizes optional Indian delivery mobile input:
 * Accepts "9845012345", "+91 98450 12345", "+91-9845012345", "919845012345", "09845012345"
 * Returns a strict 10-digit string starting with 6-9, or null if invalid.
 * NOTE: Delivery phone numbers are UNVERIFIED contact details only.
 * Never use them for sign-in, password reset, account linking, or OTP.
 */
export function normalizeIndianMobile(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let digits = raw.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) {
    digits = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith("0")) {
    digits = digits.slice(1);
  }
  return INDIAN_MOBILE_10_REGEX.test(digits) ? digits : null;
}

export function maskIndianMobile(phone: string | null | undefined): string {
  const norm = normalizeIndianMobile(phone);
  if (!norm) return "Not provided";
  return `+91 ••••••${norm.slice(-4)}`;
}
