-- Migration: Add user profile fields (phone, birth_date, gender, sms_opt_in, last_login_at)

-- Add phone number
ALTER TABLE users ADD COLUMN phone TEXT;

-- Add birth date for age calculation
ALTER TABLE users ADD COLUMN birth_date TEXT;

-- Add gender (male, female, other, prefer_not_to_say)
ALTER TABLE users ADD COLUMN gender TEXT;

-- Add SMS opt-in preference
ALTER TABLE users ADD COLUMN sms_opt_in INTEGER DEFAULT 0;

-- Add last login timestamp
ALTER TABLE users ADD COLUMN last_login_at TEXT;
