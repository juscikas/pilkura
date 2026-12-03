export type UserRole = "user" | "admin";

type AuthenticatedUser = {
  email?: string | null;
};

export function getUserRole(
  user: AuthenticatedUser,
  adminEmail = process.env.ADMIN_EMAIL
): UserRole {
  const configuredEmail = adminEmail?.trim().toLowerCase();
  const userEmail = user.email?.trim().toLowerCase();

  if (
    configuredEmail &&
    userEmail &&
    configuredEmail === userEmail
  ) {
    return "admin";
  }

  return "user";
}

export function isAdmin(
  user: AuthenticatedUser | null | undefined
): boolean {
  return !!user && getUserRole(user) === "admin";
}