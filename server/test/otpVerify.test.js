import assert from "node:assert/strict";
import test from "node:test";
import { createOtpVerify } from "../src/services/otpVerify.js";

test("local OTP is the default outside production and uses a fixed demo code", async () => {
  const otpVerify = createOtpVerify({ NODE_ENV: "development" });

  assert.equal(otpVerify.demoCode, "123456");
  assert.equal(await otpVerify.send(), "local-demo-verification");
  assert.equal(await otpVerify.check("", "123456"), true);
  assert.equal(await otpVerify.check("", "000000"), false);
});

test("production defaults to Twilio and rejects the local provider", async () => {
  assert.throws(
    () => createOtpVerify({ NODE_ENV: "production", OTP_PROVIDER: "local" }),
    /cannot be used in production/,
  );

  const productionProvider = createOtpVerify({ NODE_ENV: "production" });
  await assert.rejects(productionProvider.send("+14155550123"), {
    status: 503,
    message: /Twilio Verify is not configured/,
  });
});
