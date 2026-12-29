const USERNAME_DOMAIN = 'household.local';

export const usernameToEmail = (username: string) => {
  const clean = username.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
  return `${clean}@${USERNAME_DOMAIN}`;
};

export const isUsernameEmail = (email: string) => email.toLowerCase().endsWith(`@${USERNAME_DOMAIN}`);

export const emailToUsername = (email: string) => email.split('@')[0];

// What someone types to sign in or be invited: a real email address is used as it is, anything else is a username.
export const loginToEmail = (value: string) => (value.includes('@') ? value.trim().toLowerCase() : usernameToEmail(value));

// The name to show for an account: the chosen username, else the part of a username-only address, else the email.
export const displayName = (user: { email?: string; user_metadata?: { username?: string } } | null | undefined) => {
  if (user?.user_metadata?.username) return user.user_metadata.username;
  if (!user?.email) return null;
  return isUsernameEmail(user.email) ? emailToUsername(user.email) : user.email;
};
