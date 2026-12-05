import { HttpError } from "./errors.js";

const PHONE_PATTERN = /^\+[1-9]\d{7,14}$/;

export function normalizePhone(phone) {
  let normalized = phone.replace(/[\s()-]/g, "");
  if (normalized.startsWith("00")) normalized = `+${normalized.slice(2)}`;
  if (!PHONE_PATTERN.test(normalized)) {
    throw new HttpError(
      400,
      "Enter a valid phone number in international format, such as +447700900412.",
    );
  }
  return normalized;
}
