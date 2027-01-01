-- Email OTP sign-in codes. Only a salted SHA-256 hash of the 6-digit code is
-- stored, never the plaintext code. Codes expire after 10 minutes, allow at
-- most 5 verification attempts, and are single-use (used_at set on success,
-- expiry, attempt exhaustion, or when a newer code is requested).
CREATE TABLE IF NOT EXISTS otp_codes (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL COLLATE NOCASE,
  code_hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  used_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_otp_email ON otp_codes(email, created_at);
