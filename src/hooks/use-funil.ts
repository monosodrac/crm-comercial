import { useCallback, useEffect, useId, useState } from 'react'
import { supabase } from '@/lib/supabase'
import type { FunilCartao, FunilEtapa, FunilParticipante } from '@/types/db'

/** Etapas, participantes e cartões ativos do Funil de ligações, atualizados em tempo real. */
export function useFunil() {
  const [etapas, setEtapas] = useState<FunilEtapa[]>([])
  const [participantes, setParticipantes] = useState<FunilParticipante[]>([])
  const [cartoes, setCartoes] = useState<FunilCartao[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const idCanal = useId() // a página e a gaveta usam o hook ao mesmo tempo: cada um com o seu canal

  const recarregar = useCallback(async () => {
    const [e, p, c] = await Promise.all([
      supabase.from('funil_etapas').select('*').order('ordem'),
      supabase.rpc('funil_participantes'),
      supabase.from('funil_cartoes').select('*').is('saiu_em', null).order('etapa_desde'),
    ])
    const err = e.error ?? p.error ?? c.error
    setError(err ? err.message : null)
    if (!err) {
      setEtapas((e.data ?? []) as FunilEtapa[])
      setParticipantes((p.data ?? []) as FunilParticipante[])
      setCartoes((c.data ?? []) as FunilCartao[])
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    void recarregar()
    const canal = supabase
      .channel(`crm-funil-${idCanal}`)
      .on('postgres_changes', { event: '*', schema: 'crm', table: 'funil_cartoes' }, () => void recarregar())
      .subscribe()
    return () => {
      void supabase.removeChannel(canal)
    }
  }, [recarregar, idCanal])

  return { etapas, participantes, cartoes, setCartoes, loading, error, recarregar }
}
