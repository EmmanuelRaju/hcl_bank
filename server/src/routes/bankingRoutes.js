import { randomUUID } from "node:crypto";
import { Router } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { HttpError } from "../errors.js";
import { normalizePhone } from "../phone.js";
import { LOCAL_OTP_RECIPIENT } from "../services/localVerify.js";

const OTP_DURATION_MS = 5 * 60 * 1000;
const DAILY_TRANSFER_LIMIT_PAISE = 1_000_000;

const beneficiarySchema = z.object({
  name: z.string().trim().min(1).max(100),
  account: z.string().trim().min(1).max(34),
  remarks: z.string().trim().max(100).default(""),
});

const transferSchema = z.object({
  draft: z.object({
    beneficiaryId: z.number().int().positive(),
    amount: z.number().positive().finite(),
    remarks: z.string().max(100).default(""),
  }),
  challengeId: z.string().uuid(),
  otp: z.string().regex(/^\d{6}$/),
});

const otpRequestSchema = z.object({
  method: z.enum(["sms", "email"]).optional(),
  phoneNumber: z.string().trim().min(8).max(30).optional(),
});

function parseBody(schema, body) {
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    throw new HttpError(
      400,
      parsed.error.issues[0]?.message ?? "Invalid request.",
    );
  }
  return parsed.data;
}

function getAccount(db, userId) {
  const account = db
    .prepare(
      `
    SELECT id, account_number, account_type, balance_paise
    FROM accounts
    WHERE user_id = ?
  `,
    )
    .get(userId);
  if (!account) throw new HttpError(404, "Account could not be found.");
  return account;
}

function getSnapshot(db, accountId) {
  const account = db
    .prepare(
      `
    SELECT balance_paise, account_number, account_type FROM accounts WHERE id = ?
  `,
    )
    .get(accountId);
  if (!account) throw new HttpError(404, "Account could not be found.");

  const transactions = db
    .prepare(
      `
    SELECT date, reference, remarks, type, amount_paise
    FROM transactions
    WHERE account_id = ?
    ORDER BY id DESC
    LIMIT 100
  `,
    )
    .all(accountId)
    .map((transaction) => ({
      date: transaction.date,
      reference: transaction.reference,
      remarks: transaction.remarks,
      type: transaction.type,
      amount: transaction.amount_paise / 100,
    }));
  const beneficiaries = db
    .prepare(
      `
    SELECT id, name, account_number, remarks
    FROM beneficiaries
    WHERE account_id = ?
    ORDER BY id
  `,
    )
    .all(accountId)
    .map((beneficiary) => ({
      id: beneficiary.id,
      name: beneficiary.name,
      account: beneficiary.account_number,
      remarks: beneficiary.remarks,
    }));

  return {
    balance: account.balance_paise / 100,
    accountNumber: account.account_number,
    accountType: account.account_type,
    transactions,
    beneficiaries,
  };
}

function toPaise(amount) {
  const paise = Math.round(amount * 100);
  if (
    !Number.isSafeInteger(paise) ||
    paise <= 0 ||
    Math.abs(amount * 100 - paise) > 1e-7
  ) {
    throw new HttpError(
      400,
      "Enter a valid amount with up to 2 decimal places.",
    );
  }
  return paise;
}

function isUniqueConstraint(error) {
  return error?.code === "SQLITE_CONSTRAINT_UNIQUE";
}

function formatMoney(amount) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
  }).format(amount);
}

export function createBankingRouter({
  db,
  requireAuth,
  otpVerify,
  now = Date.now,
}) {
  const router = Router();
  const otpLimiter = rateLimit({
    windowMs: 10 * 60 * 1000,
    limit: 3,
    keyGenerator: (req) => req.auth.userId,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: "Too many OTP requests. Try again later." },
  });
  const transferLimiter = rateLimit({
    windowMs: 10 * 60 * 1000,
    limit: 10,
    keyGenerator: (req) => req.auth.userId,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: "Too many transfer attempts. Try again later." },
  });

  router.get("/account/snapshot", requireAuth, (req, res) => {
    const account = getAccount(db, req.auth.userId);
    res.json(getSnapshot(db, account.id));
  });

  router.get("/account", requireAuth, (req, res) => {
    const account = getAccount(db, req.auth.userId);
    res.json({
      accountNumber: account.account_number,
      accountType: account.account_type,
      balance: account.balance_paise / 100,
    });
  });

  router.get("/transactions", requireAuth, (req, res) => {
    const account = getAccount(db, req.auth.userId);
    res.json(getSnapshot(db, account.id).transactions);
  });

  router.get("/beneficiaries", requireAuth, (req, res) => {
    const account = getAccount(db, req.auth.userId);
    res.json(getSnapshot(db, account.id).beneficiaries);
  });

  router.post("/beneficiaries", requireAuth, (req, res) => {
    const input = parseBody(beneficiarySchema, req.body);
    const account = getAccount(db, req.auth.userId);
    db.prepare(
      `
      INSERT INTO beneficiaries (account_id, name, account_number, remarks)
      VALUES (?, ?, ?, ?)
    `,
    ).run(account.id, input.name, input.account, input.remarks);
    res.status(201).json(getSnapshot(db, account.id));
  });

  router.put("/beneficiaries/:id", requireAuth, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id < 1) {
      throw new HttpError(400, "Invalid beneficiary ID.");
    }
    const input = parseBody(beneficiarySchema, req.body);
    const account = getAccount(db, req.auth.userId);
    const result = db
      .prepare(
        `
      UPDATE beneficiaries
      SET name = ?, account_number = ?, remarks = ?
      WHERE id = ? AND account_id = ?
    `,
      )
      .run(input.name, input.account, input.remarks, id, account.id);
    if (result.changes === 0)
      throw new HttpError(404, "That beneficiary could not be found.");
    res.json(getSnapshot(db, account.id));
  });

  router.delete("/beneficiaries/:id", requireAuth, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id < 1) {
      throw new HttpError(400, "Invalid beneficiary ID.");
    }
    const account = getAccount(db, req.auth.userId);
    const result = db
      .prepare(
        `
      DELETE FROM beneficiaries WHERE id = ? AND account_id = ?
    `,
      )
      .run(id, account.id);
    if (result.changes === 0)
      throw new HttpError(404, "That beneficiary could not be found.");
    res.json(getSnapshot(db, account.id));
  });

  router.post("/transfers/otp", requireAuth, otpLimiter, async (req, res) => {
    const input = parseBody(otpRequestSchema, req.body ?? {});
    const method = input.method ?? "sms";
    if (method === "email" && !otpVerify.demoCode) {
      throw new HttpError(
        400,
        "Email OTP is available only in local demo mode.",
      );
    }
    const user = db
      .prepare(
        `
      SELECT phone_e164 FROM users WHERE id = ?
    `,
      )
      .get(req.auth.userId);
    const requestedPhone = input.phoneNumber
      ? normalizePhone(input.phoneNumber)
      : null;
    if (
      user?.phone_e164 &&
      requestedPhone &&
      requestedPhone !== user.phone_e164
    ) {
      throw new HttpError(
        400,
        "OTP can only be sent to the phone number registered on your account.",
      );
    }
    const phoneNumber = user?.phone_e164 ?? requestedPhone;
    const challengePhone =
      phoneNumber ?? (otpVerify.demoCode ? LOCAL_OTP_RECIPIENT : null);
    if (!challengePhone) {
      throw new HttpError(
        409,
        "Add a phone number to your account before requesting an SMS OTP.",
      );
    }

    const providerSid = await otpVerify.send(challengePhone, method);
    const challengeId = randomUUID();
    const expiresAt = now() + OTP_DURATION_MS;
    db.prepare(
      `
      UPDATE otp_challenges SET used_at = ? WHERE user_id = ? AND used_at IS NULL
    `,
    ).run(new Date(now()).toISOString(), req.auth.userId);
    db.prepare(
      `
      INSERT INTO otp_challenges (challenge_id, user_id, phone_e164, provider_sid, created_at, expires_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `,
    ).run(
      challengeId,
      req.auth.userId,
      challengePhone,
      providerSid,
      new Date(now()).toISOString(),
      expiresAt,
    );

    res.status(201).json({
      challengeId,
      expiresAt,
      method,
      ...(otpVerify.demoCode ? { demoCode: otpVerify.demoCode } : {}),
    });
  });

  router.post("/transfers", requireAuth, transferLimiter, async (req, res) => {
    const { draft, challengeId, otp } = parseBody(transferSchema, req.body);
    const account = getAccount(db, req.auth.userId);
    const amountPaise = toPaise(draft.amount);
    const beneficiary = db
      .prepare(
        `
      SELECT id, name, account_number
      FROM beneficiaries
      WHERE id = ? AND account_id = ?
    `,
      )
      .get(draft.beneficiaryId, account.id);
    if (!beneficiary)
      throw new HttpError(404, "This beneficiary is no longer available.");
    if (account.balance_paise < amountPaise) {
      throw new HttpError(
        400,
        "There are not enough available funds for this transfer.",
      );
    }

    const challenge = db
      .prepare(
        `
      SELECT phone_e164, expires_at, used_at
      FROM otp_challenges
      WHERE challenge_id = ? AND user_id = ?
    `,
      )
      .get(challengeId, req.auth.userId);
    if (!challenge || challenge.used_at || challenge.expires_at <= now()) {
      throw new HttpError(400, "That passcode is incorrect or expired.");
    }

    const approved = await otpVerify.check(challenge.phone_e164, otp);
    if (!approved)
      throw new HttpError(400, "That passcode is incorrect or expired.");

    const timestamp = now();
    const utcDayStart = `${new Date(timestamp).toISOString().slice(0, 10)}T00:00:00.000Z`;
    const remarks = draft.remarks.trim();
    const date = new Date(timestamp).toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
    const complete = db.transaction(() => {
      const currentChallenge = db
        .prepare(
          `
        SELECT used_at, expires_at FROM otp_challenges
        WHERE challenge_id = ? AND user_id = ?
      `,
        )
        .get(challengeId, req.auth.userId);
      if (
        !currentChallenge ||
        currentChallenge.used_at ||
        currentChallenge.expires_at <= timestamp
      ) {
        throw new HttpError(400, "That passcode is incorrect or expired.");
      }

      if (!otpVerify.demoCode) {
        const currentPhone = db
          .prepare("SELECT phone_e164 FROM users WHERE id = ?")
          .get(req.auth.userId).phone_e164;
        if (currentPhone && currentPhone !== challenge.phone_e164) {
          throw new HttpError(
            409,
            "The registered phone number changed. Request a new passcode.",
          );
        }
        if (!currentPhone) {
          try {
            db.prepare(
              "UPDATE users SET phone_e164 = ? WHERE id = ? AND phone_e164 IS NULL",
            ).run(challenge.phone_e164, req.auth.userId);
          } catch (error) {
            if (isUniqueConstraint(error)) {
              throw new HttpError(
                409,
                "That phone number is already registered to another account.",
              );
            }
            throw error;
          }
        }
      }

      const spentToday = db
        .prepare(
          `
        SELECT COALESCE(SUM(amount_paise), 0) AS total
        FROM transactions
        WHERE account_id = ? AND type = 'DR' AND created_at >= ?
      `,
        )
        .get(account.id, utcDayStart).total;
      if (spentToday + amountPaise > DAILY_TRANSFER_LIMIT_PAISE) {
        throw new HttpError(
          400,
          "Transfer exceeds the ₹10,000.00 daily limit.",
        );
      }

      const debit = db
        .prepare(
          `
        UPDATE accounts
        SET balance_paise = balance_paise - ?
        WHERE id = ? AND balance_paise >= ?
      `,
        )
        .run(amountPaise, account.id, amountPaise);
      if (debit.changes === 0) {
        throw new HttpError(
          400,
          "There are not enough available funds for this transfer.",
        );
      }

      const used = db
        .prepare(
          `
        UPDATE otp_challenges SET used_at = ?
        WHERE challenge_id = ? AND user_id = ? AND used_at IS NULL
      `,
        )
        .run(new Date(timestamp).toISOString(), challengeId, req.auth.userId);
      if (used.changes === 0)
        throw new HttpError(400, "That passcode is incorrect or expired.");

      db.prepare(
        `
        INSERT INTO transactions (account_id, date, reference, remarks, type, amount_paise, created_at)
        VALUES (?, ?, ?, ?, 'DR', ?, ?)
      `,
      ).run(
        account.id,
        date,
        beneficiary.account_number,
        `Transfer to ${beneficiary.name} — ${remarks || "Fund transfer"}`,
        amountPaise,
        new Date(timestamp).toISOString(),
      );
    });
    complete();

    res.json({
      snapshot: getSnapshot(db, account.id),
      confirmation: `${formatMoney(amountPaise / 100)} sent to ${beneficiary.name}`,
      ...(otpVerify.demoCode ? {} : { phoneNumber: challenge.phone_e164 }),
    });
  });

  return router;
}
