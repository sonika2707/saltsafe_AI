export function shouldUsePgSsl(databaseUrl: string): boolean {
  if (process.env.DATABASE_SSL === 'true') return true;
  if (process.env.DATABASE_SSL === 'false') return false;
  const lower = databaseUrl.toLowerCase();
  if (lower.includes('sslmode=require') || lower.includes('sslmode=verify')) {
    return true;
  }
  return (
    !lower.includes('localhost') &&
    !lower.includes('127.0.0.1') &&
    !lower.includes('@postgres:')
  );
}
