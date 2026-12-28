import { useEffect } from 'react'
import { supabase } from '@/lib/supabase'

// 1 dia sem movimento encerra a sessão; é preciso entrar de novo.
// "Movimento" = clique, tecla, rolagem ou toque em qualquer aba do app (a marca fica no localStorage,
// compartilhada entre abas). Vale também ao reabrir o navegador depois de mais de 1 dia.
export const LIMITE_INATIVO_MS = 24 * 60 * 60 * 1000
const CHAVE = 'funil-crm:ultima-atividade'
const VERIFICAR_A_CADA_MS = 60 * 1000

function ultimaAtividade() {
  const v = Number(localStorage.getItem(CHAVE))
  return Number.isFinite(v) && v > 0 ? v : null
}

export function marcarAtividade() {
  localStorage.setItem(CHAVE, String(Date.now()))
}

export function useSessaoInativa(logado: boolean) {
  useEffect(() => {
    if (!logado) return
    const sair = () => {
      localStorage.removeItem(CHAVE)
      void supabase.auth.signOut()
    }
    const verificar = () => {
      const u = ultimaAtividade()
      if (u !== null && Date.now() - u > LIMITE_INATIVO_MS) sair()
    }
    // ao abrir: se já passou do limite desde o último uso, sai; senão conta a partir de agora
    verificar()
    if (ultimaAtividade() === null) marcarAtividade()

    let ultimoRegistro = 0
    const atividade = () => {
      const agora = Date.now()
      if (agora - ultimoRegistro > 30 * 1000) {
        ultimoRegistro = agora
        marcarAtividade()
      }
    }
    const eventos = ['pointerdown', 'keydown', 'scroll', 'touchstart'] as const
    eventos.forEach((e) => window.addEventListener(e, atividade, { passive: true }))
    const timer = setInterval(verificar, VERIFICAR_A_CADA_MS)
    return () => {
      eventos.forEach((e) => window.removeEventListener(e, atividade))
      clearInterval(timer)
    }
  }, [logado])
}
