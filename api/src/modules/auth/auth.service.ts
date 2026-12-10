import { Role } from "@prisma/client";
import type { AuthError, Session } from "@supabase/supabase-js";
import { prisma } from "../../config/prisma";
import { supabaseAdmin, supabaseAnon } from "../../config/supabase";
import {
  AppError,
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
} from "../../lib/errors";
import {
  toPublicUser,
  userWithRelations,
  type PublicUser,
  type UserWithRelations,
} from "./auth.serialize";

export type SelfServiceRole = "customer" | "vendor";

export interface RegisterInput {
  email: string;
  password: string;
  displayName: string;
  phone?: string;
  role: SelfServiceRole;
}

export interface AuthResult {
  accessToken: string;
  refreshToken: string;
  expiresAt: number | null;
  user: PublicUser;
}

export interface OtpRequestResult {
  sent: boolean;
}

export interface SyncInput {
  authUserId: string;
  email: string;
  phone?: string | null;
  displayName?: string;
  role: SelfServiceRole;
}

interface ProvisionInput {
  authUserId: string;
  email: string;
  phone?: string | null;
  displayName?: string;
  role: Role;
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function roleToEnum(role: SelfServiceRole): Role {
  return role === "vendor" ? Role.vendor : Role.customer;
}

function mapAuthError(error: AuthError, duplicateIsConflict = false): AppError {
  if (duplicateIsConflict || error.status === 409) {
    return new ConflictError(error.message);
  }
  if (error.status === 401 || error.status === 403) {
    return new UnauthorizedError(error.message);
  }
  return new BadRequestError(error.message);
}

function toAuthResult(session: Session | null, user: PublicUser): AuthResult {
  if (!session) {
    throw new UnauthorizedError("Authentication session was not created.");
  }
  return {
    accessToken: session.access_token,
    refreshToken: session.refresh_token,
    expiresAt: session.expires_at ?? null,
    user,
  };
}

function readDisplayName(metadata: Record<string, unknown> | undefined): string | undefined {
  const value = metadata?.display_name;
  return typeof value === "string" && value.trim().length > 0 ? value : undefined;
}

const STAFF_ROLES: readonly Role[] = [Role.super_admin, Role.reviewer, Role.coordinator];

/**
 * Finds or creates the Mehflix account for a Supabase login. Signing up or in never
 * changes an existing account's roles, and never moves an account to another login.
 */
async function provisionUser(input: ProvisionInput): Promise<UserWithRelations> {
  const email = normalizeEmail(input.email);

  const linked = await prisma.user.findUnique({ where: { authUserId: input.authUserId }, include: userWithRelations });
  if (linked) return linked;

  const existing = await prisma.user.findFirst({
    where: { email: { equals: email, mode: "insensitive" } },
    include: userWithRelations,
  });

  if (existing) {
    // Already linked to a different login: refuse instead of handing the account
    // (history, roles) to whoever now holds this email.
    if (existing.authUserId) {
      throw new ConflictError("An account with this email already exists. Sign in to that account instead.");
    }
    // An unclaimed record (created by the team or a seed) holding staff powers is never
    // claimed by self-service sign-up on the live site.
    // Read at call time so tests can exercise production mode.
    if (process.env.NODE_ENV === "production" && existing.roles.some((r) => STAFF_ROLES.includes(r.role))) {
      throw new ForbiddenError("This account can't be activated by signing up. Contact Mehflix support.");
    }
    return prisma.user.update({
      where: { id: existing.id },
      data: { authUserId: input.authUserId },
      include: userWithRelations,
    });
  }

  const fallbackName = input.displayName?.trim() || email.split("@")[0] || "Member";

  return prisma.user.create({
    data: {
      authUserId: input.authUserId,
      email,
      phone: input.phone ?? null,
      emailVerifiedAt: new Date(),
      phoneVerifiedAt: input.phone ? new Date() : null,
      roles: { create: { role: input.role } },
      profile: { create: { displayName: fallbackName } },
    },
    include: userWithRelations,
  });
}

export async function register(input: RegisterInput): Promise<AuthResult> {
  const email = normalizeEmail(input.email);

  const { data, error } = await supabaseAdmin.auth.admin.createUser({
    email,
    password: input.password,
    phone: input.phone,
    email_confirm: true,
    phone_confirm: input.phone ? true : undefined,
    user_metadata: { display_name: input.displayName.trim() },
  });

  if (error) {
    throw mapAuthError(error, true);
  }
  if (!data.user) {
    throw new BadRequestError("Supabase did not return a user.");
  }

  try {
    await provisionUser({
      authUserId: data.user.id,
      email,
      phone: input.phone ?? null,
      displayName: input.displayName,
      role: roleToEnum(input.role),
    });
  } catch (err) {
    // Don't leave a Supabase login behind for an account we refused to create.
    await supabaseAdmin.auth.admin.deleteUser(data.user.id).catch(() => undefined);
    throw err;
  }

  const login = await supabaseAnon.auth.signInWithPassword({ email, password: input.password });
  if (login.error) {
    throw mapAuthError(login.error);
  }
  if (!login.data.user) {
    throw new UnauthorizedError("Authentication failed.");
  }

  const user = await provisionUser({
    authUserId: login.data.user.id,
    email,
    phone: input.phone ?? null,
    displayName: input.displayName,
    role: roleToEnum(input.role),
  });

  return toAuthResult(login.data.session, toPublicUser(user));
}

export async function login(emailInput: string, password: string): Promise<AuthResult> {
  const email = normalizeEmail(emailInput);

  const { data, error } = await supabaseAnon.auth.signInWithPassword({ email, password });
  if (error) {
    throw mapAuthError(error);
  }
  if (!data.user) {
    throw new UnauthorizedError("Invalid email or password.");
  }

  const user = await provisionUser({
    authUserId: data.user.id,
    email,
    phone: data.user.phone ?? null,
    displayName: readDisplayName(data.user.user_metadata),
    role: Role.customer,
  });

  return toAuthResult(data.session, toPublicUser(user));
}

export async function requestPhoneOtp(phone: string): Promise<OtpRequestResult> {
  const { error } = await supabaseAnon.auth.signInWithOtp({ phone });
  if (error) {
    throw mapAuthError(error);
  }
  return { sent: true };
}

export async function verifyPhoneOtp(phone: string, token: string): Promise<AuthResult> {
  const { data, error } = await supabaseAnon.auth.verifyOtp({ phone, token, type: "sms" });
  if (error) {
    throw mapAuthError(error);
  }
  if (!data.user) {
    throw new UnauthorizedError("Invalid or expired OTP.");
  }

  const digits = phone.replace(/[^\d]/g, "");
  const email = data.user.email ?? `${digits}@phone.mehflix.local`;

  const user = await provisionUser({
    authUserId: data.user.id,
    email,
    phone,
    displayName: readDisplayName(data.user.user_metadata),
    role: Role.customer,
  });

  return toAuthResult(data.session, toPublicUser(user));
}

export async function syncProvisioned(input: SyncInput): Promise<PublicUser> {
  const user = await provisionUser({
    authUserId: input.authUserId,
    email: input.email,
    phone: input.phone ?? null,
    displayName: input.displayName,
    role: roleToEnum(input.role),
  });
  return toPublicUser(user);
}

export async function getCurrentUser(userId: string): Promise<PublicUser> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: userWithRelations,
  });
  if (!user) {
    throw new NotFoundError("User not found.");
  }
  return toPublicUser(user);
}
