export function checkEmail(value: string): string | null {
  if (!value.trim()) return 'Enter your e-mail.';
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim()) ? null : 'This e-mail does not look right.';
}
export const checkPassword = (value: string) => (value.length >= 8 ? null : 'Use at least 8 characters.');
export const required = (value: string, what: string) => (value.trim() ? null : `Enter ${what}.`);
