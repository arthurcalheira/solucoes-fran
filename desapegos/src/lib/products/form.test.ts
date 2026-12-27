import { describe, expect, it } from 'vitest';
import { isPhotoPath, isUuid, isVideoPath, parseProductForm, videoExtensionFromMimeOrName } from './form';

const filled: Record<string, string> = {
  title: '  Vestido midi floral ', brand: 'farm', category: 'vestidos', size: 'M', condition: 'seminova',
  price: 'R$ 129,90', originalPrice: '', description: ' Usei duas vezes. ',
  busto: '88,5', cintura: '', comprimento: '110',
  weightG: '', heightCm: '', widthCm: '', lengthCm: '',
};

function form(values: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [name, value] of Object.entries(values)) fd.set(name, value);
  return fd;
}

describe('parseProductForm', () => {
  it('lê os campos do formulário: preço em centavos, vazios viram null', () => {
    const r = parseProductForm(form(filled));
    expect(r).toEqual({
      ok: true,
      data: {
        title: 'Vestido midi floral', brand: 'farm', category: 'vestidos', size: 'M', condition: 'seminova',
        priceCents: 12990, originalPriceCents: null, description: 'Usei duas vezes.',
        measurements: { busto: 88.5, comprimento: 110 },
        weightG: null, heightCm: null, widthCm: null, lengthCm: null,
      },
    });
  });

  it('aceita marca Shein e categoria Conjuntos', () => {
    const r = parseProductForm(form({ ...filled, title: 'Conjunto tricot', brand: 'shein', category: 'conjuntos' }));
    expect(r.ok && r.data).toMatchObject({ brand: 'shein', category: 'conjuntos' });
  });

  it('lê peso e caixa quando preenchidos', () => {
    const r = parseProductForm(form({ ...filled, originalPrice: '399', weightG: '650', heightCm: '12', widthCm: '25', lengthCm: '35' }));
    expect(r.ok && r.data).toMatchObject({ originalPriceCents: 39900, weightG: 650, heightCm: 12, widthCm: 25, lengthCm: 35 });
  });

  it('formulário vazio: um aviso por campo obrigatório, em português', () => {
    const r = parseProductForm(new FormData());
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(Object.keys(r.fieldErrors).sort()).toEqual(['brand', 'category', 'condition', 'price', 'size', 'title']);
    for (const message of Object.values(r.fieldErrors)) expect(message).not.toMatch(/invalid|expected|too (small|big)/i);
  });

  it('aponta o campo certo em cada erro', () => {
    const errors = (patch: Record<string, string>) => {
      const r = parseProductForm(form({ ...filled, ...patch }));
      return r.ok ? {} : r.fieldErrors;
    };
    expect(errors({ title: 'ab' })).toHaveProperty('title');
    expect(errors({ brand: 'zara' })).toHaveProperty('brand');
    expect(errors({ price: 'abc' })).toHaveProperty('price');
    expect(errors({ price: '0' })).toHaveProperty('price');
    expect(errors({ price: '99999999' })).toHaveProperty('price');
    expect(errors({ originalPrice: '100' })).toEqual({ originalPrice: 'O preço original precisa ser maior que o preço de venda.' });
    expect(errors({ originalPrice: 'x' })).toHaveProperty('originalPrice');
    expect(errors({ busto: 'oitenta' })).toHaveProperty('busto');
    expect(errors({ comprimento: '900' })).toHaveProperty('comprimento');
    expect(errors({ weightG: '0,5' })).toHaveProperty('weightG');
    expect(errors({ weightG: '90000' })).toHaveProperty('weightG');
    expect(errors({ heightCm: '500' })).toHaveProperty('heightCm');
    expect(errors({ description: 'a'.repeat(2001) })).toHaveProperty('description');
  });
});

describe('isUuid / isPhotoPath / isVideoPath', () => {
  it('aceita só uuid e só caminhos gerados pelo painel', () => {
    const id = '3f2b6c1e-8a4d-4f5b-9c7e-1a2b3c4d5e6f';
    expect(isUuid(id)).toBe(true);
    expect(isUuid('nova')).toBe(false);
    expect(isUuid(`${id}/..`)).toBe(false);
    expect(isPhotoPath(`products/${id}/${id}.webp`)).toBe(true);
    expect(isPhotoPath(`products/${id}/${id}_thumb.webp`)).toBe(false);
    expect(isPhotoPath(`products/${id}/../x.webp`)).toBe(false);
    expect(isPhotoPath(`//evil.example/${id}.webp`)).toBe(false);
    expect(isPhotoPath(`products/${id}/${id}.webp?x=1`)).toBe(false);

    expect(isVideoPath(`products/${id}/${id}.mp4`)).toBe(true);
    expect(isVideoPath(`products/${id}/${id}.mov`)).toBe(true);
    expect(isVideoPath(`products/${id}/${id}.webm`)).toBe(true);
    expect(isVideoPath(`products/${id}/${id}.webp`)).toBe(false);
    expect(isVideoPath(`products/${id}/../x.mp4`)).toBe(false);

    expect(videoExtensionFromMimeOrName('video/mp4', 'look.mp4')).toBe('mp4');
    expect(videoExtensionFromMimeOrName('video/quicktime', 'IMG_1234.MOV')).toBe('mov');
    expect(videoExtensionFromMimeOrName('', 'demo.webm')).toBe('webm');
    expect(videoExtensionFromMimeOrName('image/jpeg', 'foto.jpg')).toBeNull();
  });
});
