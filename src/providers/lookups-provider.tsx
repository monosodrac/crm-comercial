import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { supabase } from '@/lib/supabase'
import type { Catalogo, Etapa, Membro } from '@/types/db'

// Catálogos pequenos e estáveis usados em várias telas
interface Lookups {
  etapas: Etapa[]
  equipe: Membro[]
  nichos: Catalogo[]
  motivos: Catalogo[]
  loading: boolean
  error: string | null
  etapaById: Map<number, Etapa>
  membroById: Map<string, Membro>
  nichoById: Map<number, Catalogo>
  reload: () => Promise<void>
}

const LookupsContext = createContext<Lookups | null>(null)

export function LookupsProvider({ children }: { children: ReactNode }) {
  const [etapas, setEtapas] = useState<Etapa[]>([])
  const [equipe, setEquipe] = useState<Membro[]>([])
  const [nichos, setNichos] = useState<Catalogo[]>([])
  const [motivos, setMotivos] = useState<Catalogo[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    setLoading(true)
    const [e, q, n, m] = await Promise.all([
      supabase.from('etapas').select('*').order('ordem'),
      supabase.from('equipe').select('*').order('nome'),
      supabase.from('nichos').select('*').order('nome'),
      supabase.from('motivos_desfecho').select('*').order('nome'),
    ])
    const err = e.error ?? q.error ?? n.error ?? m.error
    setError(err ? err.message : null)
    setEtapas((e.data ?? []) as Etapa[])
    setEquipe((q.data ?? []) as Membro[])
    setNichos((n.data ?? []) as Catalogo[])
    setMotivos((m.data ?? []) as Catalogo[])
    setLoading(false)
  }, [])

  useEffect(() => {
    void reload()
  }, [reload])

  // foto nova de alguém da equipe aparece para todos
  useEffect(() => {
    const canal = supabase
      .channel('crm-equipe')
      .on('postgres_changes', { event: 'UPDATE', schema: 'crm', table: 'equipe' }, (p) => {
        const novo = p.new as Membro
        setEquipe((lista) => lista.map((m) => (m.id === novo.id ? { ...m, ...novo } : m)))
      })
      .subscribe()
    return () => {
      void supabase.removeChannel(canal)
    }
  }, [])

  const value = useMemo<Lookups>(
    () => ({
      etapas,
      equipe,
      nichos,
      motivos,
      loading,
      error,
      etapaById: new Map(etapas.map((x) => [x.id, x])),
      membroById: new Map(equipe.map((x) => [x.id, x])),
      nichoById: new Map(nichos.map((x) => [x.id, x])),
      reload,
    }),
    [etapas, equipe, nichos, motivos, loading, error, reload],
  )

  return <LookupsContext.Provider value={value}>{children}</LookupsContext.Provider>
}

export function useLookups() {
  const ctx = useContext(LookupsContext)
  if (!ctx) throw new Error('useLookups precisa estar dentro de LookupsProvider')
  return ctx
}
