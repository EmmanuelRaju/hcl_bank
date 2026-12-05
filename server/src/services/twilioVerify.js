import twilio from "twilio";
import { HttpError } from "../errors.js";

export function createTwilioVerify(env = process.env) {
  let client;

  function getVerifyService() {
    const { TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_VERIFY_SERVICE_SID } =
      env;
    if (
      !TWILIO_ACCOUNT_SID ||
      !TWILIO_AUTH_TOKEN ||
      !TWILIO_VERIFY_SERVICE_SID
    ) {
      throw new HttpError(
        503,
        "Twilio Verify is not configured. Set its credentials in server/.env.",
      );
    }

    client ??= twilio(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN);
    return client.verify.v2.services(TWILIO_VERIFY_SERVICE_SID);
  }

  return {
    async send(phoneNumber) {
      const verification = await getVerifyService().verifications.create({
        to: phoneNumber,
        channel: "sms",
      });
      return verification.sid;
    },
    async check(phoneNumber, code) {
      const check = await getVerifyService().verificationChecks.create({
        to: phoneNumber,
        code,
      });
      return check.status === "approved";
    },
  };
}
