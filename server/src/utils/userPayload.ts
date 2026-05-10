export function buildUserPayload(user: any) {
  return {
    id: user.id,
    email: user.email,
    firstName: user.first_name ?? user.firstName ?? null,
    lastName: user.last_name ?? user.lastName ?? null,
    role: user.role,
    phone: user.phone ?? null,
    birthDate: user.birth_date ?? null,
    gender: user.gender ?? null,
    smsOptIn: Boolean(user.sms_opt_in),
    lastLoginAt: user.last_login_at ?? null,
    requiresTwoFactorSetup: false,
  }
}
