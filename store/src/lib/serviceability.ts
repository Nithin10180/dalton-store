import type { DeliveryZone } from "./types";

export const DEFAULT_DELIVERY_PIN = "560068";
export const DEFAULT_CITY = "Bengaluru";

export const SAMPLE_DELIVERY_ZONES: DeliveryZone[] = [
  {
    pinCode: "560068",
    city: "Bengaluru",
    state: "Karnataka",
    codEligible: true,
    etaDaysMin: 2,
    etaDaysMax: 4,
    note: "Example zone • Bommanahalli / HSR corridor",
  },
  {
    pinCode: "560102",
    city: "Bengaluru",
    state: "Karnataka",
    codEligible: true,
    etaDaysMin: 2,
    etaDaysMax: 4,
    note: "Example zone • HSR Layout",
  },
  {
    pinCode: "560001",
    city: "Bengaluru",
    state: "Karnataka",
    codEligible: true,
    etaDaysMin: 2,
    etaDaysMax: 3,
    note: "Example zone • Central Bengaluru",
  },
  {
    pinCode: "500081",
    city: "Hyderabad",
    state: "Telangana",
    codEligible: true,
    etaDaysMin: 3,
    etaDaysMax: 5,
    note: "Example zone • HITEC City",
  },
  {
    pinCode: "600001",
    city: "Chennai",
    state: "Tamil Nadu",
    codEligible: true,
    etaDaysMin: 3,
    etaDaysMax: 5,
    note: "Example zone • Central Chennai",
  },
  {
    pinCode: "400001",
    city: "Mumbai",
    state: "Maharashtra",
    codEligible: true,
    etaDaysMin: 3,
    etaDaysMax: 5,
    note: "Example zone • Fort / South Mumbai",
  },
  {
    pinCode: "110001",
    city: "New Delhi",
    state: "Delhi",
    codEligible: true,
    etaDaysMin: 4,
    etaDaysMax: 6,
    note: "Example zone • Connaught Place",
  },
  {
    pinCode: "411001",
    city: "Pune",
    state: "Maharashtra",
    codEligible: true,
    etaDaysMin: 3,
    etaDaysMax: 5,
    note: "Example zone • Central Pune",
  },
  {
    pinCode: "700001",
    city: "Kolkata",
    state: "West Bengal",
    codEligible: true,
    etaDaysMin: 4,
    etaDaysMax: 6,
    note: "Example zone • B.B.D. Bagh",
  },
];

export const INDIAN_PIN_REGEX = /^[1-9][0-9]{5}$/;
export const INDIAN_MOBILE_REGEX = /^[6-9][0-9]{9}$/;

export function lookupDeliveryZone(pinCodeRaw: string): {
  validFormat: boolean;
  serviceable: boolean;
  zone: DeliveryZone | null;
  message: string;
} {
  const pin = pinCodeRaw.trim();
  if (!INDIAN_PIN_REGEX.test(pin)) {
    return {
      validFormat: false,
      serviceable: false,
      zone: null,
      message: "Enter a valid 6-digit Indian PIN code starting with 1–9.",
    };
  }
  const zone = SAMPLE_DELIVERY_ZONES.find((z) => z.pinCode === pin);
  if (!zone) {
    return {
      validFormat: true,
      serviceable: false,
      zone: null,
      message: `PIN ${pin} is outside the example demo delivery zones. Try 560068, 560102, 500081, 600001, 400001, or 110001.`,
    };
  }
  return {
    validFormat: true,
    serviceable: true,
    zone,
    message: `Example estimate: ${zone.etaDaysMin}–${zone.etaDaysMax} days to ${zone.city} (${zone.pinCode}).`,
  };
}

export function formatEtaText(zone: DeliveryZone): string {
  return `Estimated ${zone.etaDaysMin}–${zone.etaDaysMax} days (simulated)`;
}
