import { onlyDigits } from '@/lib/cpf';

export const UFS = ['AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO'];

export function maskCpf(value: string): string {
  const d = onlyDigits(value).slice(0, 11);
  let out = d.slice(0, 3);
  if (d.length > 3) out += `.${d.slice(3, 6)}`;
  if (d.length > 6) out += `.${d.slice(6, 9)}`;
  if (d.length > 9) out += `-${d.slice(9)}`;
  return out;
}

export function maskPhone(value: string): string {
  let d = onlyDigits(value);
  if (d.length > 11 && d.startsWith('55')) d = d.slice(2); // preenchimento automático com +55
  d = d.slice(0, 11);
  if (d.length <= 2) return d ? `(${d}` : '';
  const rest = d.slice(2);
  const cut = d.length > 10 ? 5 : 4;
  return `(${d.slice(0, 2)}) ${rest.length > cut ? `${rest.slice(0, cut)}-${rest.slice(cut)}` : rest}`;
}

export function maskCep(value: string): string {
  const d = onlyDigits(value).slice(0, 8);
  return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d;
}

export type CepAddress = { street?: string; district?: string; city?: string; state?: string };

/**
 * Endereço do CEP pelo ViaCEP. Devolve só o que veio preenchido (CEP geral de cidade pequena vem sem rua nem bairro)
 * e `null` quando o CEP não existe, a consulta falhou ou foi cancelada: quem preenche completa à mão.
 */
export async function lookupCep(cep: string, signal?: AbortSignal): Promise<CepAddress | null> {
  try {
    const res = await fetch(`https://viacep.com.br/ws/${cep}/json/`, { signal });
    const data = (res.ok ? await res.json() : null) as
      | { erro?: unknown; logradouro?: string; bairro?: string; localidade?: string; uf?: string }
      | null;
    if (!data || data.erro) return null;
    const found: CepAddress = {
      street: data.logradouro?.trim(),
      district: data.bairro?.trim(),
      city: data.localidade?.trim(),
      state: UFS.includes(data.uf ?? '') ? data.uf : undefined,
    };
    const filled = Object.fromEntries(Object.entries(found).filter(([, v]) => v)) as CepAddress;
    return Object.keys(filled).length > 0 ? filled : null;
  } catch {
    return null;
  }
}
