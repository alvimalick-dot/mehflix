import type { AccountStatus, Prisma, Role } from "@prisma/client";

export const userWithRelations = {
  roles: true,
  profile: true,
} satisfies Prisma.UserInclude;

export type UserWithRelations = Prisma.UserGetPayload<{ include: typeof userWithRelations }>;

export interface PublicUser {
  id: string;
  email: string;
  phone: string | null;
  status: AccountStatus;
  displayName: string;
  roles: Role[];
  createdAt: string;
}

export function toPublicUser(u: UserWithRelations): PublicUser {
  return {
    id: u.id,
    email: u.email,
    phone: u.phone,
    status: u.status,
    displayName: u.profile?.displayName ?? u.email,
    roles: u.roles.map((r) => r.role),
    createdAt: u.createdAt.toISOString(),
  };
}
