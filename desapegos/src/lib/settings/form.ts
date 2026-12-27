import { UFS } from '@/lib/br-fields';
import { CATEGORIES, type Category } from '@/lib/catalog';
import type { CategoryDefaults, Origin, PackageDefaults } from '@/lib/types';
import { categoryDefaultsSchema, originSchema } from './schema';

/** Campos do endereço de envio (os `name` dos inputs). */
export type OriginField =
  | 'name' | 'cpf' | 'phone' | 'email' | 'cep' | 'street' | 'number' | 'complement' | 'district' | 'city' | 'state';
export type OriginFieldErrors = Partial<Record<OriginField, string>>;
export type ParsedOrigin = { ok: true; data: Origin } | { ok: false; fieldErrors: OriginFieldErrors };

export const DEFAULT_FIELDS = ['weightG', 'lengthCm', 'widthCm', 'heightCm'] as const;
export type DefaultsKey = (typeof DEFAULT_FIELDS)[number];
/** `<categoria>.<campo>`, também o `name` de cada input da tabela. */
export type DefaultsField = `${Category}.${DefaultsKey}`;
export type DefaultsFieldErrors = Partial<Record<DefaultsField, string>>;
export type ParsedDefaults = { ok: true; data: CategoryDefaults } | { ok: false; fieldErrors: DefaultsFieldErrors };

/** Aviso de cada campo quando o valor não passa nas regras de `originSchema`. */
const ORIGIN_INVALID: Record<OriginField, string> = {
  name: 'Informe o nome completo (pelo menos 3 letras).',
  cpf: 'CPF inválido. Confira os números.',
  phone: 'Telefone inválido. Use o DDD e o número.',
  email: 'E-mail inválido. Confira se tem o @.',
  cep: 'CEP inválido. São 8 números.',
  street: 'Informe a rua.',
  number: 'Informe o número. Sem número, escreva S/N.',
  complement: 'O complemento ficou longo demais (máximo de 100 letras).',
  district: 'Informe o bairro.',
  city: 'Informe a cidade.',
  state: 'Escolha o estado.',
};

const ORIGIN_PATH: Record<string, OriginField> = {
  name: 'name', cpf: 'cpf', phone: 'phone', email: 'email',
  'address.cep': 'cep', 'address.street': 'street', 'address.number': 'number', 'address.complement': 'complement',
  'address.district': 'district', 'address.city': 'city', 'address.state': 'state',
};

function text(fd: FormData, name: string): string {
  const v = fd.get(name);
  return typeof v === 'string' ? v : '';
}

export function parseOriginForm(fd: FormData): ParsedOrigin {
  const parsed = originSchema.safeParse({
    name: text(fd, 'name'),
    cpf: text(fd, 'cpf'),
    phone: text(fd, 'phone'),
    email: text(fd, 'email').trim(),
    address: {
      cep: text(fd, 'cep'),
      street: text(fd, 'street'),
      number: text(fd, 'number'),
      complement: text(fd, 'complement'),
      district: text(fd, 'district'),
      city: text(fd, 'city'),
      state: text(fd, 'state'),
    },
  });

  const fieldErrors: OriginFieldErrors = {};
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const field = ORIGIN_PATH[issue.path.join('.')];
      if (field) fieldErrors[field] ??= ORIGIN_INVALID[field];
    }
  } else if (!UFS.includes(parsed.data.address.state)) {
    fieldErrors.state = ORIGIN_INVALID.state; // o schema só confere as 2 letras; aqui a sigla precisa existir
  }

  if (!parsed.success || Object.keys(fieldErrors).length > 0) return { ok: false, fieldErrors };
  return { ok: true, data: parsed.data };
}

const DEFAULT_INVALID: Record<DefaultsKey, string> = {
  weightG: 'De 1 a 30000 g.',
  lengthCm: 'De 1 a 100 cm.',
  widthCm: 'De 1 a 100 cm.',
  heightCm: 'De 1 a 100 cm.',
};

/** Só dígitos: "1,5", "-5", "1e3" e "0x10" não são número inteiro para a Fran. Vazio ou ausente vira NaN e o schema recusa. */
function whole(fd: FormData, name: string): number {
  const raw = text(fd, name).trim();
  return /^\d{1,6}$/.test(raw) ? Number(raw) : Number.NaN;
}

export function parseDefaultsForm(fd: FormData): ParsedDefaults {
  const input: Record<string, PackageDefaults> = {};
  for (const category of Object.keys(CATEGORIES)) {
    input[category] = Object.fromEntries(DEFAULT_FIELDS.map((f) => [f, whole(fd, `${category}.${f}`)])) as PackageDefaults;
  }
  const parsed = categoryDefaultsSchema.safeParse(input);
  if (parsed.success) return { ok: true, data: parsed.data as CategoryDefaults };

  const fieldErrors: DefaultsFieldErrors = {};
  for (const issue of parsed.error.issues) {
    const [category, field] = issue.path;
    if (typeof category === 'string' && (DEFAULT_FIELDS as readonly unknown[]).includes(field)) {
      fieldErrors[`${category as Category}.${field as DefaultsKey}`] = DEFAULT_INVALID[field as DefaultsKey];
    }
  }
  return { ok: false, fieldErrors };
}
