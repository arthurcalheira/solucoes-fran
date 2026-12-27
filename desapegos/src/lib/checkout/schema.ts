import { z } from 'zod';
import { isValidCpf, onlyDigits } from '@/lib/cpf';

const cep = z.string().transform(onlyDigits).refine((v) => v.length === 8, 'CEP inválido');

export const cartSchema = z.object({ productIds: z.array(z.uuid()).max(20) });

export const freteSchema = z.object({ productIds: z.array(z.uuid()).min(1).max(20), cep });

export const checkoutSchema = z.object({
  productIds: z.array(z.uuid()).min(1).max(20),
  customer: z.object({
    name: z.string().trim().min(3, 'Informe seu nome completo').max(120),
    email: z.email('E-mail inválido').max(200),
    cpf: z.string().transform(onlyDigits).refine(isValidCpf, 'CPF inválido'),
    phone: z.string().transform(onlyDigits).refine((v) => v.length === 10 || v.length === 11, 'Telefone inválido'),
  }),
  address: z.object({
    cep,
    street: z.string().trim().min(2, 'Informe a rua').max(200),
    number: z.string().trim().min(1, 'Informe o número').max(20),
    complement: z.string().trim().max(100).default(''),
    district: z.string().trim().min(2, 'Informe o bairro').max(100),
    city: z.string().trim().min(2, 'Informe a cidade').max(100),
    state: z.string().trim().toUpperCase().length(2, 'UF inválida'),
  }),
  serviceId: z.union([z.literal(1), z.literal(2)]),
});

export type CheckoutInput = z.output<typeof checkoutSchema>;

export function fieldErrorsByPath(error: z.ZodError): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = issue.path.join('.');
    (out[key] ??= []).push(issue.message);
  }
  return out;
}
