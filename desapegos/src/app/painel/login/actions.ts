'use server';

import { redirect } from 'next/navigation';
import { isAdminEmail } from '@/lib/auth/admin';
import { adminEmails } from '@/lib/config';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export async function signIn(_prev: { error?: string } | undefined, formData: FormData) {
  const email = String(formData.get('email') ?? '').trim().toLowerCase();
  const password = String(formData.get('password') ?? '');
  if (!isAdminEmail(email, adminEmails())) return { error: 'E-mail ou senha incorretos.' };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: 'E-mail ou senha incorretos.' };
  redirect('/painel/pedidos');
}

export async function signOut() {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect('/painel/login');
}
