import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '@/lib/supabase'
import type { Oportunidade } from '@/types/db'

const PAGE = 1000

async function buscarTodas(): Promise<Oportunidade[]> {
  const todas: Oportunidade[] = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from('v_oportunidades_app')
      .select('*')
      .is('arquivado_em', null)
      .range(from, from + PAGE - 1)
    if (error) throw error
    todas.push(...((data ?? []) as Oportunidade[]))
    if (!data || data.length < PAGE) return todas
  }
}

type Filtro = { coluna: 'id' | 'empresa_id' | 'contato_principal_id'; valor: string }

/**
 * Todas as oportunidades ativas, atualizadas em tempo real.
 * Qualquer mudança (app, agente no n8n ou integrações externas) em oportunidades, empresas, contatos,
 * responsáveis, conversas do agente ou interações faz a linha afetada ser lida de novo da visão.
 */
export function useOportunidades() {
  const [lista, setLista] = useState<Oportunidade[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [aoVivo, setAoVivo] = useState(false)
  const pendentes = useRef<Filtro[]>([])
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pausado = useRef(false)

  const carregar = useCallback(async () => {
    try {
      setError(null)
      setLista(await buscarTodas())
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setLoading(false)
    }
  }, [])

  const aplicarPendentes = useCallback(async () => {
    const filtros = pendentes.current
    pendentes.current = []
    for (const f of filtros) {
      const { data } = await supabase.from('v_oportunidades_app').select('*').eq(f.coluna, f.valor)
      const linhas = (data ?? []) as Oportunidade[]
      setLista((atual) => {
        const ids = new Set(linhas.map((l) => l.id))
        const resto = f.coluna === 'id' ? atual.filter((o) => o.id !== f.valor) : atual.filter((o) => !ids.has(o.id))
        return [...resto, ...linhas.filter((l) => !l.arquivado_em)]
      })
    }
  }, [])

  const agendar = useCallback(
    (f: Filtro) => {
      if (!f.valor) return
      if (!pendentes.current.some((p) => p.coluna === f.coluna && p.valor === f.valor)) pendentes.current.push(f)
      if (pausado.current) return
      if (timer.current) clearTimeout(timer.current)
      timer.current = setTimeout(() => void aplicarPendentes(), 300)
    },
    [aplicarPendentes],
  )

  useEffect(() => {
    void carregar()
  }, [carregar])

  useEffect(() => {
    const porOportunidade = (row: Record<string, unknown> | undefined, campo = 'oportunidade_id') =>
      row && typeof row[campo] === 'string' && agendar({ coluna: 'id', valor: row[campo] as string })
    const canal = supabase
      .channel('crm-oportunidades')
      .on('postgres_changes', { event: '*', schema: 'crm', table: 'oportunidades' }, (p) =>
        porOportunidade((p.new ?? p.old) as Record<string, unknown>, 'id'),
      )
      .on('postgres_changes', { event: '*', schema: 'crm', table: 'conversas_agente' }, (p) =>
        porOportunidade(p.new as Record<string, unknown>),
      )
      .on('postgres_changes', { event: '*', schema: 'crm', table: 'oportunidade_responsaveis' }, (p) =>
        porOportunidade(p.new as Record<string, unknown>),
      )
      .on('postgres_changes', { event: '*', schema: 'crm', table: 'interacoes' }, (p) =>
        porOportunidade(p.new as Record<string, unknown>),
      )
      .on('postgres_changes', { event: 'UPDATE', schema: 'crm', table: 'empresas' }, (p) => {
        const id = (p.new as { id?: string }).id
        if (id) agendar({ coluna: 'empresa_id', valor: id })
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'crm', table: 'contatos' }, (p) => {
        const id = (p.new as { id?: string }).id
        if (id) agendar({ coluna: 'contato_principal_id', valor: id })
      })
      .subscribe((status) => setAoVivo(status === 'SUBSCRIBED'))
    return () => {
      void supabase.removeChannel(canal)
    }
  }, [agendar])

  return {
    lista,
    setLista,
    loading,
    error,
    aoVivo,
    recarregar: carregar,
    /** Enquanto um card é arrastado, segura as atualizações e aplica ao soltar. */
    pausar: (v: boolean) => {
      pausado.current = v
      if (!v && pendentes.current.length) void aplicarPendentes()
    },
    atualizarLinha: (id: string) => agendar({ coluna: 'id', valor: id }),
  }
}
