/* Configuração do site.
   Enquanto supabaseUrl e supabaseKey estiverem vazios, o site roda em MODO DEMONSTRAÇÃO:
   usa dados de exemplo e guarda as edições do painel só neste navegador.
   Para colocar no ar de verdade, siga o README e preencha os dois campos abaixo. */
window.VITRINE_CONFIG = {
  supabaseUrl: "",      // ex.: "https://abcdefgh.supabase.co"
  supabaseKey: "",      // chave pública (publishable / anon). Nunca a service_role.
  secaoLoja: "desapega" // id da seção que funciona como loja (Desapega)
};
