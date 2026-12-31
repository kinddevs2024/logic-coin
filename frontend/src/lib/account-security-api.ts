import { request } from "@/lib/api";

export type AccountSecurity = {
  hasPassword: boolean;
  email: string | null;
  canChangeEmail: boolean;
  passwordCodeChannel: "email" | "telegram" | null;
};
export type SecurityChallenge = { challengeId: string; expiresInSeconds: number };
export type PasswordChange = { newPassword: string } & (
  | { currentPassword: string }
  | { challengeId: string; code: string }
);

export const accountSecurityApi = {
  get: (token: string) => request<AccountSecurity>("/me/security", { token }),
  passwordCode: (token: string) => request<SecurityChallenge>("/me/security/password/code", { token, method: "POST", body: "{}" }),
  password: (input: PasswordChange, token: string) => request<{ success: true }>("/me/security/password", { token, method: "POST", body: JSON.stringify(input) }),
  startEmail: (newEmail: string, token: string) => request<SecurityChallenge>("/me/security/email/start", { token, method: "POST", body: JSON.stringify({ newEmail }) }),
  verifyCurrentEmail: (input: { challengeId: string; code: string }, token: string) => request<SecurityChallenge>("/me/security/email/verify-current", { token, method: "POST", body: JSON.stringify(input) }),
  completeEmail: (input: { challengeId: string; code: string }, token: string) => request<{ email: string }>("/me/security/email/complete", { token, method: "POST", body: JSON.stringify(input) }),
};
