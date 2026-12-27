import { redirect } from 'next/navigation';
import { adminEmails } from '@/lib/config';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export function isAdminEmail(email: string | null | undefined, allowed: string[]): boolean {
  if (!email) return false;
  return allowed.includes(email.trim().toLowerCase());
}

export async function requireAdmin(): Promise<{ email: string }> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  const email = data?.claims?.email as string | undefined;
  if (!isAdminEmail(email, adminEmails())) redirect('/painel/login');
  return { email: email! };
}
