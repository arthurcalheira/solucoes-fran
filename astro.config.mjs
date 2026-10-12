import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://cuponsdafran.com.br',
  // Toda página aqui é landing de visita única (anúncio ou bio): o CSS vai no
  // próprio HTML, sem pedido bloqueante antes do primeiro desenho.
  build: { inlineStylesheets: 'always' },
});
