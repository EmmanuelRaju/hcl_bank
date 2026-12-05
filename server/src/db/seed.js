import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";

const demoTransactions = [
  {
    date: "04 Dec 2026",
    reference: "4021 8840 1923",
    remarks: "Salary deposit — Albion Tech Ltd",
    type: "CR",
    amountPaise: 385000,
  },
  {
    date: "02 Dec 2026",
    reference: "4021 8840 1923",
    remarks: "Waitrose Supermarket London",
    type: "DR",
    amountPaise: 8420,
  },
  {
    date: "01 Dec 2026",
    reference: "4092 1184 7720",
    remarks: "Transfer to Aarav Mehta — December rent",
    type: "DR",
    amountPaise: 125000,
  },
  {
    date: "28 Nov 2026",
    reference: "4088 3310 5541",
    remarks: "Freelance UX review — Elena Rostova",
    type: "CR",
    amountPaise: 42000,
  },
  {
    date: "25 Nov 2026",
    reference: "4021 8840 1923",
    remarks: "Transport for London — Monthly pass",
    type: "DR",
    amountPaise: 16450,
  },
  {
    date: "21 Nov 2026",
    reference: "4011 9042 3109",
    remarks: "Transfer to Marcus Vance — Rail split",
    type: "DR",
    amountPaise: 9200,
  },
  {
    date: "18 Nov 2026",
    reference: "4021 8840 1923",
    remarks: "John Lewis refund — Homeware",
    type: "CR",
    amountPaise: 6500,
  },
  {
    date: "15 Nov 2026",
    reference: "4021 8840 1923",
    remarks: "Octopus Energy — Electricity",
    type: "DR",
    amountPaise: 11840,
  },
  {
    date: "12 Nov 2026",
    reference: "4005 7120 8894",
    remarks: "Thames Water Ltd — Direct Debit",
    type: "DR",
    amountPaise: 4800,
  },
  {
    date: "10 Nov 2026",
    reference: "4021 8840 1923",
    remarks: "Interest credit — Loyalty bonus",
    type: "CR",
    amountPaise: 1875,
  },
];

const demoBeneficiaries = [
  {
    name: "Aarav Mehta",
    account: "4092 1184 7720",
    remarks: "Flat rent & utilities",
  },
  {
    name: "Elena Rostova",
    account: "4088 3310 5541",
    remarks: "Design studio invoice",
  },
  {
    name: "Marcus Vance",
    account: "4011 9042 3109",
    remarks: "Shared travel fund",
  },
  {
    name: "Thames Water Ltd",
    account: "4005 7120 8894",
    remarks: "Monthly utility bill",
  },
];

export async function seedDemoAccount(
  db,
  {
    customerId = "MB-402918",
    password = "DemoOnly123",
    phoneNumber = null,
  } = {},
) {
  const existingUser = db
    .prepare("SELECT id, display_name FROM users WHERE customer_id = ?")
    .get(customerId);
  if (existingUser) {
    if (existingUser.display_name === "Priya Nair") {
      db.prepare("UPDATE users SET display_name = ? WHERE id = ?").run(
        "Srinivas Vasari",
        existingUser.id,
      );
    }
    return;
  }

  const userId = randomUUID();
  const passwordHash = await bcrypt.hash(password, 12);
  const now = new Date().toISOString();
  const seed = db.transaction(() => {
    db.prepare(
      `
      INSERT INTO users (id, customer_id, display_name, phone_e164, email, password_hash, account_type, consented_at, consent_version, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `,
    ).run(
      userId,
      customerId,
      "Srinivas Vasari",
      phoneNumber,
      "priya@example.com",
      passwordHash,
      "Everyday Current Account",
      now,
      "demo-seed",
      now,
    );

    const accountResult = db
      .prepare(
        `
      INSERT INTO accounts (user_id, account_number, account_type, balance_paise)
      VALUES (?, ?, ?, ?)
    `,
      )
      .run(userId, "4021 8840 1923", "Everyday Current Account", 1248050);
    const accountId = accountResult.lastInsertRowid;

    const insertBeneficiary = db.prepare(`
      INSERT INTO beneficiaries (account_id, name, account_number, remarks)
      VALUES (?, ?, ?, ?)
    `);
    for (const beneficiary of demoBeneficiaries) {
      insertBeneficiary.run(
        accountId,
        beneficiary.name,
        beneficiary.account,
        beneficiary.remarks,
      );
    }

    const insertTransaction = db.prepare(`
      INSERT INTO transactions (account_id, date, reference, remarks, type, amount_paise, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    for (const transaction of demoTransactions) {
      const createdAt = new Date(
        `${transaction.date} 00:00:00 GMT`,
      ).toISOString();
      insertTransaction.run(
        accountId,
        transaction.date,
        transaction.reference,
        transaction.remarks,
        transaction.type,
        transaction.amountPaise,
        createdAt,
      );
    }
  });
  seed();
}
