import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { db, schema } from "@/db";
import { sendMail } from "./mail";

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: {
      user: schema.user,
      session: schema.session,
      account: schema.account,
      verification: schema.verification,
    },
  }),
  emailAndPassword: {
    enabled: true,
    // Public sign-up is off: this is an editorial site, not a community.
    // Create editors with `npm run create-admin`.
    disableSignUp: process.env.ALLOW_SIGNUP !== "true",
    minPasswordLength: 10,
    resetPasswordTokenExpiresIn: 60 * 60 * 24,
    revokeSessionsOnPasswordReset: true,
    // "Lost your password?" on the sign-in page, and "Send password reset" in Users.
    sendResetPassword: async ({ user, url }) => {
      await sendMail({
        to: user.email,
        subject: "Password Reset Request",
        text:
          `Someone has requested a password reset for the following account:\n\n` +
          `Username: ${user.email}\n\n` +
          `If this was a mistake, ignore this email and nothing will happen.\n\n` +
          `To reset your password, visit the following address (valid for 24 hours):\n\n${url}\n`,
      });
    },
  },
  user: {
    additionalFields: {
      role: { type: "string", defaultValue: "user", input: false },
    },
  },
  rateLimit: { enabled: true, window: 60, max: 20 },
  plugins: [nextCookies()],
});

export type Session = typeof auth.$Infer.Session;
