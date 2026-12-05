import { createLocalVerify } from "./localVerify.js";
import { createTwilioVerify } from "./twilioVerify.js";

export function createOtpVerify(env = process.env) {
  const provider =
    env.OTP_PROVIDER ?? (env.NODE_ENV === "production" ? "twilio" : "local");

  if (provider === "local") {
    if (env.NODE_ENV === "production") {
      throw new Error("The local OTP provider cannot be used in production.");
    }
    return createLocalVerify();
  }
  if (provider === "twilio") return createTwilioVerify(env);

  throw new Error('OTP_PROVIDER must be either "local" or "twilio".');
}
