import bcrypt from "bcryptjs";

export type User = {
  customerId: string;
  displayName: string;
  passwordHash: string;
};

// Demo user only. The password is the public demo value "DemoOnly123", stored as a bcrypt hash (cost 12).
const users: User[] = [
  {
    customerId: "MB-402918",
    displayName: "Priya Nair",
    passwordHash: "$2b$12$/icC6Fxo7JcqkSoQVMdUnuAS5qISVVH2kfUEyGHVuNM8db.KX3dgq",
  },
];

// Compared against when the customer ID is unknown, so response time doesn't reveal which IDs exist.
const DUMMY_HASH = "$2b$12$/icC6Fxo7JcqkSoQVMdUnuAS5qISVVH2kfUEyGHVuNM8db.KX3dgq";

export function findUser(customerId: string): User | undefined {
  return users.find((user) => user.customerId === customerId);
}

export async function verifyCredentials(customerId: string, password: string): Promise<User | null> {
  const user = findUser(customerId);
  const matches = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  return user && matches ? user : null;
}
