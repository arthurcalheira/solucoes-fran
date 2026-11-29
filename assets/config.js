/* Configuração do site: liga o site ao banco de dados (projeto "vitrine-fran" no Supabase).
   Se supabaseUrl e supabaseKey ficarem vazios, o site roda em MODO DEMONSTRAÇÃO:
   usa dados de exemplo e guarda as edições do painel só neste navegador. */
window.VITRINE_CONFIG = {
  supabaseUrl: "https://viavkdpnprbalfgdryir.supabase.co",
  supabaseKey: "sb_publishable_tKtK9MCFcK_IBuLa2_BtHA_jStrSoup", // chave pública (publishable). Nunca a service_role.
  secaoLoja: "desapega" // id da seção que funciona como loja (Desapega)
};
