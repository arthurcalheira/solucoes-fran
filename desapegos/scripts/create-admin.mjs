import { createClient } from '@supabase/supabase-js';
import { existsSync } from 'node:fs';

if (existsSync('.env.local')) process.loadEnvFile('.env.local');
const [email, password] = process.argv.slice(2);
if (!email || !password) {
  console.error('uso: node scripts/create-admin.mjs <email> <senha>');
  process.exit(1);
}
const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, {
  auth: { persistSession: false },
});
const { data, error } = await supabase.auth.admin.createUser({ email, password, email_confirm: true });
if (error) {
  console.error(error.message);
  process.exit(1);
}
console.log('usuária criada:', data.user.id, '— lembre de incluir o e-mail em ADMIN_EMAILS');
