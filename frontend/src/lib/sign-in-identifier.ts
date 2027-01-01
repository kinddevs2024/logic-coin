export function signInIdentifier(input: string) {
  const value = input.trim();
  if (/^@?[a-z][a-z0-9_]{3,23}$/i.test(value)) {
    return value.startsWith("@") ? value : `@${value}`;
  }

  // A space can separate the email name from its domain when @ is omitted.
  const email = value.replace(/^([^\s@]+)[ \t]+([^\s@]+)$/, "$1@$2");
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254 ? email : null;
}
