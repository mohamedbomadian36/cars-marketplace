-- Integrated Send code: OTP purpose (login vs registration verification)
-- and email verification timestamp on users.
ALTER TABLE otp_codes ADD COLUMN purpose TEXT NOT NULL DEFAULT 'login';
ALTER TABLE users ADD COLUMN email_verified_at TEXT;
CREATE INDEX IF NOT EXISTS idx_otp_email_purpose ON otp_codes(email, purpose, created_at);
