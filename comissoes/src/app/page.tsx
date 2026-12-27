import { exigirLogin } from '@/lib/acesso'
import { mesAnterior } from '@/lib/mes'

import Comissoes from './comissoes'

export default async function Home() {
  // Quem está logado vem do cookie assinado, nunca do navegador: é este nome que
  // assina a aprovação na aba `registros`.
  const quemEstaUsando = await exigirLogin()
  // O mês que acabou, no fuso do Brasil: é o que se lança quase sempre.
  return <Comissoes quemEstaUsando={quemEstaUsando} mesInicial={mesAnterior(new Date())} />
}
