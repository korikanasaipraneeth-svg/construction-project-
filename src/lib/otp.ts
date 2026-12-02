import { withTransaction } from "./db";
import { constantTimeEqual, generateNumericOtp, hashOtpCode } from "./security";

export type OtpPurpose = "password_reset" | "email_verification" | "login_mfa";

export async function issueOtpToken(params: {
  userId: string | null;
  email: string;
  purpose: OtpPurpose;
  ttlSeconds: number;
  ipAddress: string;
}): Promise<{ otpId: string; code: string; expiresAt: Date }> {
  const normalizedEmail = params.email.trim().toLowerCase();
  const code = generateNumericOtp();
  const codeHash = hashOtpCode(normalizedEmail, params.purpose, code);
  const expiresAt = new Date(Date.now() + params.ttlSeconds * 1000);

  const otpId = await withTransaction(async (client) => {
    // Invalidate any prior unused OTPs for the same email and purpose (single-active-OTP policy)
    await client.query(
      `UPDATE otp_tokens
       SET used_at = NOW()
       WHERE LOWER(email) = $1 AND purpose = $2 AND used_at IS NULL`,
      [normalizedEmail, params.purpose]
    );

    const ins = await client.query<{ id: string }>(
      `INSERT INTO otp_tokens (user_id, email, purpose, code_hash, expires_at, ip_address)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id`,
      [params.userId, normalizedEmail, params.purpose, codeHash, expiresAt, params.ipAddress.slice(0, 64)]
    );
    return ins.rows[0].id;
  });

  return { otpId, code, expiresAt };
}

export async function verifyOtpToken(params: {
  email: string;
  purpose: OtpPurpose;
  code: string;
}): Promise<{
  ok: boolean;
  reason?: "not_found" | "expired" | "attempts_exceeded" | "invalid_code";
  userId?: string | null;
  otpId?: string;
}> {
  const normalizedEmail = params.email.trim().toLowerCase();
  const candidateHash = hashOtpCode(normalizedEmail, params.purpose, params.code.trim());

  return withTransaction(async (client) => {
    const res = await client.query<{
      id: string;
      user_id: string | null;
      code_hash: string;
      attempts: number;
      max_attempts: number;
      used_at: Date | null;
      expires_at: Date;
    }>(
      `SELECT id, user_id, code_hash, attempts, max_attempts, used_at, expires_at
       FROM otp_tokens
       WHERE LOWER(email) = $1 AND purpose = $2 AND used_at IS NULL
       ORDER BY created_at DESC
       LIMIT 1
       FOR UPDATE`,
      [normalizedEmail, params.purpose]
    );

    if (res.rowCount === 0) {
      return { ok: false, reason: "not_found" };
    }

    const tokenRow = res.rows[0];

    if (new Date(tokenRow.expires_at).getTime() <= Date.now()) {
      await client.query(`UPDATE otp_tokens SET used_at = NOW() WHERE id = $1`, [tokenRow.id]);
      return { ok: false, reason: "expired", userId: tokenRow.user_id, otpId: tokenRow.id };
    }

    if (tokenRow.attempts >= tokenRow.max_attempts) {
      await client.query(`UPDATE otp_tokens SET used_at = NOW() WHERE id = $1`, [tokenRow.id]);
      return { ok: false, reason: "attempts_exceeded", userId: tokenRow.user_id, otpId: tokenRow.id };
    }

    const matches = constantTimeEqual(candidateHash, tokenRow.code_hash);
    if (!matches) {
      const nextAttempts = tokenRow.attempts + 1;
      await client.query(
        `UPDATE otp_tokens
         SET attempts = $2,
             used_at = CASE WHEN $2 >= max_attempts THEN NOW() ELSE NULL END
         WHERE id = $1`,
        [tokenRow.id, nextAttempts]
      );
      return {
        ok: false,
        reason: nextAttempts >= tokenRow.max_attempts ? "attempts_exceeded" : "invalid_code",
        userId: tokenRow.user_id,
        otpId: tokenRow.id,
      };
    }

    // Single-use enforcement: mark used immediately inside transaction
    await client.query(`UPDATE otp_tokens SET used_at = NOW() WHERE id = $1`, [tokenRow.id]);
    return { ok: true, userId: tokenRow.user_id, otpId: tokenRow.id };
  });
}
