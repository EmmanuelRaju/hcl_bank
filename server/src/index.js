import { config } from "dotenv";
import { createApp } from "./app.js";
import { openDatabase } from "./db/database.js";
import { seedDemoAccount } from "./db/seed.js";
import { createTwilioVerify } from "./services/twilioVerify.js";

config();

const port = Number(process.env.PORT ?? 3001);
const host = process.env.HOST ?? "127.0.0.1";
const sessionIdleTimeoutSeconds = Number(
  process.env.SESSION_IDLE_TIMEOUT_SECONDS ?? 120,
);
if (!Number.isSafeInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT must be an integer between 1 and 65535.");
}
if (
  !Number.isSafeInteger(sessionIdleTimeoutSeconds) ||
  sessionIdleTimeoutSeconds < 120
) {
  throw new Error("SESSION_IDLE_TIMEOUT_SECONDS must be at least 120.");
}
const sessionDurationMs = sessionIdleTimeoutSeconds * 1000;
const database = openDatabase(
  process.env.DATABASE_PATH ?? "./data/mybank.sqlite",
);

if (process.env.NODE_ENV !== "production") {
  await seedDemoAccount(database, {
    customerId: process.env.DEMO_CUSTOMER_ID || "MB-402918",
    password: process.env.DEMO_PASSWORD || "DemoOnly123",
    phoneNumber: process.env.DEMO_PHONE_NUMBER || null,
  });
}

const app = createApp({
  db: database,
  twilioVerify: createTwilioVerify(),
  sessionDurationMs,
});
const server = app.listen(port, host, () => {
  console.log(`My Bank API listening at http://${host}:${port}`);
});

function closeServer() {
  server.close(() => {
    database.close();
    process.exit(0);
  });
}

process.on("SIGINT", closeServer);
process.on("SIGTERM", closeServer);
