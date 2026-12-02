export const bootstrapEmail = "zxf_tech@outlook.com";

export function isBootstrapUser(
  user: Readonly<Record<string, unknown>>,
  role: "ROOT" | "USER"
): user is Readonly<Record<string, unknown>> & { profileEmailSnapshot: string } {
  const email = typeof user.email === "string" ? user.email.trim().toLowerCase() : "";
  const confirmed =
    typeof user.profileEmailSnapshot === "string"
      ? user.profileEmailSnapshot.trim().toLowerCase()
      : "";
  return (
    user.role === role &&
    user.authMode === "sdk" &&
    !!user.no_password &&
    user.emailVerified === true &&
    email === bootstrapEmail &&
    confirmed === email &&
    !!user.profileCompletedAt &&
    !!user.profileEmailConfirmedAt &&
    !!user.businessCreatedAt &&
    !!user.businessUpdatedAt
  );
}
