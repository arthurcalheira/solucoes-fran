'use server';

import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/auth/admin';
import { db } from '@/lib/db/client';
import { updateCategoryDefaults, updateOrigin } from '@/lib/db/settings-sql';
import { parseDefaultsForm, parseOriginForm } from '@/lib/settings/form';

/** O que o formulário mostra depois de enviar: confirmação, ou um aviso por campo (a chave é o `name` do input). */
export type SettingsState = { saved?: true; fieldErrors?: Record<string, string>; message?: string };

const FAILED = 'Não conseguimos salvar agora. Confira a internet e tente de novo.';

function invalid(fieldErrors: Record<string, string>): SettingsState {
  const count = Object.keys(fieldErrors).length;
  return { fieldErrors, message: count === 1 ? 'Confira o campo destacado.' : `Confira os ${count} campos destacados.` };
}

export async function saveOriginAction(_prev: SettingsState, formData: FormData): Promise<SettingsState> {
  await requireAdmin();
  const parsed = parseOriginForm(formData);
  if (!parsed.ok) return invalid(parsed.fieldErrors);
  try {
    await updateOrigin(db(), parsed.data);
  } catch (error) {
    console.error('saveOriginAction', error);
    return { message: FAILED };
  }
  revalidatePath('/painel/configuracoes');
  return { saved: true };
}

export async function saveDefaultsAction(_prev: SettingsState, formData: FormData): Promise<SettingsState> {
  await requireAdmin();
  const parsed = parseDefaultsForm(formData);
  if (!parsed.ok) return invalid(parsed.fieldErrors);
  try {
    await updateCategoryDefaults(db(), parsed.data);
  } catch (error) {
    console.error('saveDefaultsAction', error);
    return { message: FAILED };
  }
  revalidatePath('/painel/configuracoes');
  return { saved: true };
}
