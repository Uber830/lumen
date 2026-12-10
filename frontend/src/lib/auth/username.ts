// The format of a username: lower-case letters, digits, dots, hyphens and underscores. The
// backend is the judge; this check only keeps an obvious typo from reaching the API.

export const USERNAME_PATTERN = /^[a-z0-9._-]{3,40}$/;

export function isValidUsername(value: string): boolean {
  return USERNAME_PATTERN.test(value.trim());
}
