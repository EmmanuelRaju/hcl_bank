import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import Database from "better-sqlite3";
import request from "supertest";
import { createApp } from "../src/app.js";
import { initializeDatabase } from "../src/db/database.js";
import { seedDemoAccount } from "../src/db/seed.js";
import { createTwilioVerify } from "../src/services/twilioVerify.js";

const fixtures = new Set();

async function createFixture(t, { otpVerify } = {}) {
  const db = initializeDatabase(new Database(":memory:"));
  await seedDemoAccount(db, { phoneNumber: "+447700900412" });
  const fixture = {
    db,
    smsSentTo: [],
    app: createApp({
      db,
      otpVerify: otpVerify ?? {
        async send(phoneNumber) {
          fixture.smsSentTo.push(phoneNumber);
          return "VE-test-verification";
        },
        async check(_phoneNumber, code) {
          return code === "123456";
        },
      },
    }),
  };
  fixtures.add(db);
  t.after(() => {
    db.close();
    fixtures.delete(db);
  });
  fixture.agent = request.agent(fixture.app);
  return fixture;
}

async function signIn(agent) {
  return agent
    .post("/api/auth/login")
    .send({ customerId: "MB-402918", password: "DemoOnly123" });
}

afterEach(() => {
  for (const db of fixtures) {
    if (db.open) db.close();
    fixtures.delete(db);
  }
});

test("renames the existing demo account when seeding an older database", async (t) => {
  const { db } = await createFixture(t);
  db.prepare("UPDATE users SET display_name = ? WHERE customer_id = ?").run(
    "Priya Nair",
    "MB-402918",
  );

  await seedDemoAccount(db, { phoneNumber: "+447700900412" });

  const user = db
    .prepare("SELECT display_name FROM users WHERE customer_id = ?")
    .get("MB-402918");
  assert.equal(user.display_name, "Srinivas Vasari");
});

test("health, authentication, and account data require a server session", async (t) => {
  const { agent } = await createFixture(t);
  const health = await agent.get("/api/health");
  assert.equal(health.status, 200);
  assert.deepEqual(health.body, { status: "ok" });

  const unauthorized = await agent.get("/api/account/snapshot");
  assert.equal(unauthorized.status, 401);

  const badLogin = await agent
    .post("/api/auth/login")
    .send({ customerId: "MB-402918", password: "wrong" });
  assert.equal(badLogin.status, 401);

  const login = await signIn(agent);
  assert.equal(login.status, 200);
  assert.equal(login.body.session.displayName, "Srinivas Vasari");
  assert.ok(Number.isFinite(login.body.session.signedInAt));
  assert.equal(login.body.session.idleTimeoutMs, 120_000);
  assert.ok(login.body.session.expiresAt - Date.now() <= 120_000);
  assert.ok(login.body.session.expiresAt - Date.now() > 119_000);
  assert.match(login.headers["set-cookie"][0], /HttpOnly/);
  assert.match(login.headers["set-cookie"][0], /SameSite=Strict/);

  const currentSession = await agent.get("/api/auth/session");
  assert.equal(currentSession.body.session.customerId, "MB-402918");
  assert.equal(currentSession.body.session.phone, "+447700900412");
  assert.equal(
    currentSession.body.session.signedInAt,
    login.body.session.signedInAt,
  );
  assert.equal(currentSession.body.session.idleTimeoutMs, 120_000);
  assert.ok(
    currentSession.body.session.expiresAt >= login.body.session.expiresAt,
  );
  const heartbeat = await agent.post("/api/auth/heartbeat");
  assert.equal(heartbeat.status, 200);
  assert.equal(heartbeat.body.idleTimeoutMs, 120_000);
  assert.ok(heartbeat.body.expiresAt >= currentSession.body.session.expiresAt);
  const account = await agent.get("/api/account");
  assert.equal(account.body.accountNumber, "4021 8840 1923");
  assert.equal(account.body.accountType, "Everyday Current Account");
  const snapshot = await agent.get("/api/account/snapshot");
  assert.equal(snapshot.body.balance, 12480.5);
  assert.equal(snapshot.body.transactions.length, 10);
  assert.equal(snapshot.body.beneficiaries.length, 4);
  assert.equal((await agent.get("/api/transactions")).body.length, 10);
  assert.equal((await agent.get("/api/beneficiaries")).body.length, 4);

  const logout = await agent.delete("/api/auth/logout");
  assert.equal(logout.status, 204);
  assert.equal((await agent.get("/api/account/snapshot")).status, 401);
});

test("registration validates consent, stores a password hash, and creates an account", async (t) => {
  const { agent, db } = await createFixture(t);
  const invalid = await agent.post("/api/auth/register").send({
    name: "Sam Customer",
    phone: "+14155550123",
    email: "sam@example.com",
    accountType: "Everyday Current Account",
    password: "A-long-demo-password",
    consent: false,
  });
  assert.equal(invalid.status, 400);

  const registration = await agent.post("/api/auth/register").send({
    name: "Sam Customer",
    phone: "+1 (415) 555-0123",
    email: "sam@example.com",
    accountType: "Everyday Current Account",
    password: "A-long-demo-password",
    consent: true,
  });
  assert.equal(registration.status, 201);
  assert.match(registration.body.customerId, /^MB-\d{6}$/);

  const user = db
    .prepare(
      "SELECT password_hash, consented_at, consent_version FROM users WHERE customer_id = ?",
    )
    .get(registration.body.customerId);
  assert.notEqual(user.password_hash, "A-long-demo-password");
  assert.match(user.password_hash, /^\$2[aby]\$/);
  assert.ok(user.consented_at);
  assert.equal(user.consent_version, "v1");

  const login = await agent.post("/api/auth/login").send({
    customerId: registration.body.customerId,
    password: "A-long-demo-password",
  });
  assert.equal(login.status, 200);
  const snapshot = await agent.get("/api/account/snapshot");
  assert.equal(snapshot.body.balance, 0);
  assert.deepEqual(snapshot.body.beneficiaries, []);
});

test("beneficiary create, update, and delete are scoped to the signed-in account", async (t) => {
  const { agent } = await createFixture(t);
  await signIn(agent);

  const added = await agent.post("/api/beneficiaries").send({
    name: "Robin Banks",
    account: "4123 0000 9000",
    remarks: "Weekend trip",
  });
  assert.equal(added.status, 201);
  const created = added.body.beneficiaries.find(
    (beneficiary) => beneficiary.name === "Robin Banks",
  );
  assert.ok(created);

  const updated = await agent.put(`/api/beneficiaries/${created.id}`).send({
    name: "Robin B.",
    account: "4123 0000 9000",
    remarks: "Travel",
  });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.beneficiaries.at(-1).name, "Robin B.");

  const deleted = await agent.delete(`/api/beneficiaries/${created.id}`);
  assert.equal(deleted.status, 200);
  assert.equal(deleted.body.beneficiaries.length, 4);
  assert.equal((await agent.delete("/api/beneficiaries/99999")).status, 404);
});

test("Twilio OTP challenge must be approved before an atomic transfer", async (t) => {
  const { agent, smsSentTo } = await createFixture(t);
  await signIn(agent);

  const unsupportedEmail = await agent
    .post("/api/transfers/otp")
    .send({ method: "email" });
  assert.equal(unsupportedEmail.status, 400);
  assert.match(
    unsupportedEmail.body.error,
    /Email OTP is available only in local demo mode/,
  );
  assert.deepEqual(smsSentTo, []);

  const challengeResponse = await agent
    .post("/api/transfers/otp")
    .send({ method: "sms" });
  assert.equal(challengeResponse.status, 201);
  assert.equal(challengeResponse.body.method, "sms");
  assert.deepEqual(smsSentTo, ["+447700900412"]);
  const { challengeId } = challengeResponse.body;

  const transferBody = {
    draft: { beneficiaryId: 1, amount: 250, remarks: "Utilities" },
    challengeId,
    otp: "000000",
  };
  const rejected = await agent.post("/api/transfers").send(transferBody);
  assert.equal(rejected.status, 400);
  assert.match(rejected.body.error, /passcode is incorrect or expired/);

  const completed = await agent.post("/api/transfers").send({
    ...transferBody,
    otp: "123456",
  });
  assert.equal(completed.status, 200);
  assert.equal(completed.body.phoneNumber, "+447700900412");
  assert.equal(completed.body.snapshot.balance, 12230.5);
  const refreshedSnapshot = await agent.get("/api/account/snapshot");
  assert.equal(refreshedSnapshot.body.balance, 12230.5);
  assert.equal(
    completed.body.snapshot.transactions[0].remarks,
    "Transfer to Aarav Mehta — Utilities",
  );
  assert.equal(completed.body.confirmation, "₹250.00 sent to Aarav Mehta");

  const replay = await agent.post("/api/transfers").send({
    ...transferBody,
    otp: "123456",
  });
  assert.equal(replay.status, 400);
});

test("phone number for a phone-less account is saved only after verified transfer", async (t) => {
  const { agent, db, smsSentTo } = await createFixture(t);
  db.prepare("UPDATE users SET phone_e164 = NULL WHERE customer_id = ?").run(
    "MB-402918",
  );
  await signIn(agent);

  const missingPhone = await agent
    .post("/api/transfers/otp")
    .send({ method: "sms" });
  assert.equal(missingPhone.status, 409);

  const invalidPhone = await agent
    .post("/api/transfers/otp")
    .send({ method: "sms", phoneNumber: "12345" });
  assert.equal(invalidPhone.status, 400);

  const challengeResponse = await agent.post("/api/transfers/otp").send({
    method: "sms",
    phoneNumber: "+1 (415) 555-0123",
  });
  assert.equal(challengeResponse.status, 201);
  assert.deepEqual(smsSentTo, ["+14155550123"]);
  assert.equal(
    db
      .prepare("SELECT phone_e164 FROM users WHERE customer_id = ?")
      .get("MB-402918").phone_e164,
    null,
  );

  const transferBody = {
    draft: { beneficiaryId: 1, amount: 250, remarks: "Utilities" },
    challengeId: challengeResponse.body.challengeId,
    otp: "000000",
  };
  assert.equal(
    (await agent.post("/api/transfers").send(transferBody)).status,
    400,
  );
  assert.equal(
    db
      .prepare("SELECT phone_e164 FROM users WHERE customer_id = ?")
      .get("MB-402918").phone_e164,
    null,
  );

  const completed = await agent
    .post("/api/transfers")
    .send({ ...transferBody, otp: "123456" });
  assert.equal(completed.status, 200);
  assert.equal(completed.body.phoneNumber, "+14155550123");
  assert.equal(
    db
      .prepare("SELECT phone_e164 FROM users WHERE customer_id = ?")
      .get("MB-402918").phone_e164,
    "+14155550123",
  );
});

test("unconfigured Twilio Verify reports setup instructions without sending a code", async () => {
  const verify = createTwilioVerify({});
  await assert.rejects(verify.send("+447700900412"), {
    status: 503,
    message: /Twilio Verify is not configured/,
  });
});

test("local OTP mode needs no phone number or Twilio account and does not save a dummy phone", async (t) => {
  const { agent, db } = await createFixture(t, {
    otpVerify: {
      demoCode: "123456",
      async send() {
        return "local-demo-verification";
      },
      async check(_phoneNumber, code) {
        return code === "123456";
      },
    },
  });
  db.prepare("UPDATE users SET phone_e164 = NULL WHERE customer_id = ?").run(
    "MB-402918",
  );
  await signIn(agent);

  const challengeResponse = await agent
    .post("/api/transfers/otp")
    .send({ method: "email" });
  assert.equal(challengeResponse.status, 201);
  assert.equal(challengeResponse.body.method, "email");
  assert.equal(challengeResponse.body.demoCode, "123456");

  const completed = await agent.post("/api/transfers").send({
    draft: { beneficiaryId: 1, amount: 250, remarks: "Utilities" },
    challengeId: challengeResponse.body.challengeId,
    otp: "123456",
  });
  assert.equal(completed.status, 200);
  assert.equal(completed.body.phoneNumber, undefined);
  assert.equal(
    db
      .prepare("SELECT phone_e164 FROM users WHERE customer_id = ?")
      .get("MB-402918").phone_e164,
    null,
  );
});
