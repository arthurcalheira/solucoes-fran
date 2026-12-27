import { z } from 'zod';
import { isValidCpf, onlyDigits } from '@/lib/cpf';

export const originSchema = z.object({
  name: z.string().trim().min(3).max(120),
  cpf: z.string().transform(onlyDigits).refine(isValidCpf, 'CPF inválido'),
  phone: z.string().transform(onlyDigits).refine((v) => v.length === 10 || v.length === 11, 'Telefone inválido'),
  email: z.email(),
  address: z.object({
    cep: z.string().transform(onlyDigits).refine((v) => v.length === 8, 'CEP inválido'),
    street: z.string().trim().min(2).max(200),
    number: z.string().trim().min(1).max(20),
    complement: z.string().trim().max(100).default(''),
    district: z.string().trim().min(2).max(100),
    city: z.string().trim().min(2).max(100),
    state: z.string().trim().toUpperCase().length(2),
  }),
});

const pkg = z.object({
  weightG: z.number().int().min(1).max(30000),
  heightCm: z.number().int().min(1).max(100),
  widthCm: z.number().int().min(1).max(100),
  lengthCm: z.number().int().min(1).max(100),
});

export const categoryDefaultsSchema = z.object({
  vestidos: pkg, conjuntos: pkg, blusas: pkg, saias: pkg, calcas: pkg, shorts: pkg, macacoes: pkg, casacos: pkg, acessorios: pkg,
});

export const ME_REDIRECT_PATH = '/api/melhor-envio/callback';
