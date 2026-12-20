export function shouldUsePgSsl(databaseUrl: string): boolean {
  if (process.env.DATABASE_SSL === 'true') return true;
  if (process.env.DATABASE_SSL === 'false') return false;
  const lower = databaseUrl.toLowerCase();
  if (lower.includes('sslmode=require') || lower.includes('sslmode=verify')) {
    return true;
  }
  return (
    lower.includes('neon.tech') ||
    lower.includes('supabase.co') ||
    lower.includes('supabase.com') ||
    lower.includes('render.com') ||
    lower.includes('amazonaws.com') ||
    lower.includes('vercel-storage.com')
  );
}
