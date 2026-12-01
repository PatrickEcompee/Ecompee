import { resolve } from "node:path";
import { stdin, stdout } from "node:process";
import { createInterface } from "node:readline/promises";
import mongoose from "mongoose";
import { config as loadDotEnv } from "dotenv";
import { adminBootstrapSchema } from "../src/shared/validations/admin-bootstrap";

loadDotEnv({ path: resolve(process.cwd(), ".env.local") });

function readHiddenPassword(promptText: string): Promise<string> {
  if (!stdin.isTTY || typeof stdin.setRawMode !== "function") {
    throw new Error("Run this command in an interactive terminal to enter the password safely.");
  }

  return new Promise((resolvePassword, rejectPassword) => {
    let password = "";
    stdout.write(promptText);
    stdin.setRawMode(true);
    stdin.setEncoding("utf8");
    stdin.resume();

    const cleanup = () => {
      stdin.off("data", onData);
      stdin.setRawMode(false);
      stdin.pause();
      stdout.write("\n");
    };

    const onData = (input: string) => {
      for (const character of input) {
        if (character === "\u0003") {
          cleanup();
          rejectPassword(new Error("Admin setup cancelled."));
          return;
        }
        if (character === "\r" || character === "\n") {
          cleanup();
          resolvePassword(password);
          return;
        }
        if (character === "\u007f" || character === "\b") {
          password = password.slice(0, -1);
        } else if (character >= " ") {
          password += character;
        }
      }
    };

    stdin.on("data", onData);
  });
}

async function main() {
  const input = createInterface({ input: stdin, output: stdout });
  const name = await input.question("Super Admin name: ");
  const email = await input.question("Super Admin email: ");
  input.close();

  const password = await readHiddenPassword("Super Admin password (input hidden): ");
  const parsed = adminBootstrapSchema.safeParse({ name, email, password });
  if (!parsed.success) {
    console.error(
      "Invalid admin details. Use a valid email, a password of at least 6 characters, and no more than 72 UTF-8 bytes.",
    );
    process.exitCode = 1;
    return;
  }

  const confirmation = createInterface({ input: stdin, output: stdout });
  const answer = await confirmation.question(
    "Create the first ECOMPEE Super Admin account? Type CREATE to continue: ",
  );
  confirmation.close();
  if (answer !== "CREATE") {
    console.log("Admin setup cancelled.");
    return;
  }

  try {
    const [{ connectDatabase }, { User }, { hashPassword }] = await Promise.all([
      import("../src/backend/database/mongoose"),
      import("../src/backend/modules/users/models/user"),
      import("../src/backend/security/passwords"),
    ]);

    await connectDatabase();
    await User.createIndexes();

    const existingAdmin = await User.exists({ platformRole: "platform_super_admin" });
    if (existingAdmin) {
      console.error("A Super Admin already exists. This one-time bootstrap cannot add another.");
      process.exitCode = 1;
      return;
    }

    const passwordHash = await hashPassword(parsed.data.password);
    await User.create({
      name: parsed.data.name,
      email: parsed.data.email,
      passwordHash,
      status: "active",
      platformRole: "platform_super_admin",
    });
    console.log(`Created the first ECOMPEE Super Admin account for ${parsed.data.email}.`);
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === 11000) {
      console.error("An account with that email or a Super Admin account already exists.");
    } else {
      console.error("Could not create the admin account. Check MongoDB availability and setup.");
    }
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

main().catch(() => {
  console.error("Admin setup failed.");
  process.exitCode = 1;
});
