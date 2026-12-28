import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  pointerWithin,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import { Loader2, Plus, Radio, Search } from 'lucide-react'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import { useOportunidades } from '@/hooks/use-oportunidades'
import { useLookups } from '@/providers/lookups-provider'
import { corEtapa } from '@/lib/rotulos'
import type { Oportunidade } from '@/types/db'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { OportunidadeCard } from '@/components/leads/oportunidade-card'
import { OportunidadeDrawer } from '@/components/leads/oportunidade-drawer'
import { NovaOportunidadeDialog } from '@/components/leads/nova-oportunidade-dialog'
import { cn } from '@/lib/utils'
import { MenuOrdenacao, compararPor, useOrdenacao } from '@/components/leads/ordenacao'
import { FiltroResponsavel, passaResponsaveis, type SelecaoResponsaveis } from '@/components/leads/filtro-responsavel'

const LIMITE_COLUNA = 40

export function OportunidadesPage() {
  const { etapas, equipe, loading: lookupsLoading } = useLookups()
  const { lista, setLista, loading, error, aoVivo, recarregar, pausar, atualizarLinha } = useOportunidades()
  const [params, setParams] = useSearchParams()
  const aberta = params.get('oportunidade')
  const [busca, setBusca] = useState('')
  const [responsaveis, setResponsaveis] = useState<SelecaoResponsaveis>(null)
  const [mostrarFechadas, setMostrarFechadas] = useState(false)
  const [novaAberta, setNovaAberta] = useState(false)
  const [limites, setLimites] = useState<Record<number, number>>({})
  const [arrastando, setArrastando] = useState<string | null>(null)
  const [ordem, setOrdem] = useOrdenacao()

  const filtradas = useMemo(() => {
    const q = busca.trim().toLowerCase()
    return lista.filter((o) => {
      if (!passaResponsaveis(o, responsaveis)) return false
      if (!q) return true
      return [o.titulo, o.empresa_nome, o.contato_nome, o.contato_telefone, o.nicho]
        .filter(Boolean)
        .some((t) => (t as string).toLowerCase().includes(q))
    })
  }, [lista, busca, responsaveis])

  const colunas = useMemo(
    () => etapas.filter((e) => mostrarFechadas || e.grupo === 'aberta' || e.grupo === 'ganha'),
    [etapas, mostrarFechadas],
  )
  const porEtapa = useMemo(() => {
    const m = new Map<number, Oportunidade[]>()
    for (const o of filtradas) (m.get(o.etapa_id) ?? m.set(o.etapa_id, []).get(o.etapa_id)!).push(o)
    const comparar = compararPor(ordem)
    for (const l of m.values()) l.sort(comparar)
    return m
  }, [filtradas, ordem])

  const porId = useMemo(() => new Map(lista.map((o) => [o.id, o])), [lista])
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }))

  async function soltar({ active, over }: DragEndEvent) {
    setArrastando(null)
    pausar(false)
    if (!over) return
    const id = String(active.id)
    const etapaId = Number(over.id)
    const o = porId.get(id)
    if (!o || o.etapa_id === etapaId) return
    const etapa = etapas.find((e) => e.id === etapaId)
    if (!etapa) return
    if ((etapa.grupo === 'perdida' || etapa.grupo === 'descartada') && !o.motivo_desfecho_id) {
      toast.warning('Lembrete: registre o motivo do encerramento', {
        description: 'Abra a oportunidade e preencha o motivo padronizado e a explicação.',
      })
    }
    // Otimista: move na tela antes de gravar; o histórico de etapa é gravado pelo banco.
    const antes = lista
    setLista((l) => l.map((x) => (x.id === id ? { ...x, etapa_id: etapaId, etapa: etapa.nome, etapa_grupo: etapa.grupo, etapa_ordem: etapa.ordem } : x)))
    const { error } = await supabase.from('oportunidades').update({ etapa_id: etapaId }).eq('id', id)
    if (error) {
      setLista(antes)
      toast.error('Não foi possível mover', { description: error.message })
      return
    }
    atualizarLinha(id)
  }

  function abrir(id: string | null) {
    setParams(
      (p) => {
        const n = new URLSearchParams(p)
        if (id) n.set('oportunidade', id)
        else n.delete('oportunidade')
        return n
      },
      { replace: !id },
    )
  }

  const ativa = arrastando ? porId.get(arrastando) : undefined

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-wrap items-center gap-3 px-6 pb-4 pt-5">
        <div>
          <h1 className="text-xl font-semibold">Oportunidades</h1>
          <p className="text-sm text-muted-foreground">
            {filtradas.length} de {lista.length} oportunidades ativas
          </p>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <span
            className={cn(
              'flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs',
              aoVivo ? 'border-emerald-500/30 text-emerald-500' : 'text-muted-foreground',
            )}
            title={aoVivo ? 'Atualizando em tempo real' : 'Conectando ao tempo real…'}
          >
            <Radio className="h-3 w-3" />
            {aoVivo ? 'Ao vivo' : 'Offline'}
          </span>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input className="w-56 pl-9" placeholder="Buscar…" value={busca} onChange={(e) => setBusca(e.target.value)} />
          </div>
          <FiltroResponsavel equipe={equipe} selecao={responsaveis} onChange={setResponsaveis} />
          <MenuOrdenacao niveis={ordem} onChange={setOrdem} />
          <Button variant="outline" onClick={() => setMostrarFechadas((v) => !v)}>
            {mostrarFechadas ? 'Ocultar perdidos e descartados' : 'Mostrar perdidos e descartados'}
          </Button>
          <Button onClick={() => setNovaAberta(true)} disabled={etapas.length === 0}>
            <Plus className="mr-1.5 h-4 w-4" />
            Nova oportunidade
          </Button>
        </div>
      </div>

      {loading || lookupsLoading ? (
        <div className="flex flex-1 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : error ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 text-sm text-muted-foreground">
          <p>Erro ao carregar: {error}</p>
          <Button onClick={() => void recarregar()}>Tentar de novo</Button>
        </div>
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={pointerWithin}
          onDragStart={(e) => {
            pausar(true)
            setArrastando(String(e.active.id))
          }}
          onDragEnd={(e) => void soltar(e)}
          onDragCancel={() => {
            setArrastando(null)
            pausar(false)
          }}
        >
          <div className="flex min-h-0 flex-1 gap-3 overflow-x-auto px-6 pb-6">
            {colunas.map((etapa) => {
              const itens = porEtapa.get(etapa.id) ?? []
              const limite = limites[etapa.id] ?? LIMITE_COLUNA
              return (
                <Coluna key={etapa.id} id={etapa.id} nome={etapa.nome} cor={corEtapa(etapa.ordem, etapa.grupo)} total={itens.length}>
                  {itens.slice(0, limite).map((o) => (
                    <CartaoArrastavel key={o.id} o={o} onOpen={() => abrir(o.id)} />
                  ))}
                  {itens.length > limite && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="w-full text-xs text-muted-foreground"
                      onClick={() => setLimites((m) => ({ ...m, [etapa.id]: limite + LIMITE_COLUNA }))}
                    >
                      Mostrar mais ({itens.length - limite})
                    </Button>
                  )}
                </Coluna>
              )
            })}
          </div>
          <DragOverlay>{ativa && <OportunidadeCard o={ativa} overlay />}</DragOverlay>
        </DndContext>
      )}

      <NovaOportunidadeDialog open={novaAberta} onOpenChange={setNovaAberta} onCreated={(id) => { atualizarLinha(id); abrir(id) }} />
      <OportunidadeDrawer id={aberta} daLista={aberta ? porId.get(aberta) : undefined} onClose={() => abrir(null)} />
    </div>
  )
}

function Coluna({ id, nome, cor, total, children }: { id: number; nome: string; cor: string; total: number; children: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id })
  return (
    <section
      className="flex w-72 shrink-0 flex-col overflow-hidden rounded-xl border"
      style={{
        background: `color-mix(in srgb, ${cor} 11%, hsl(var(--card)))`,
        borderColor: `color-mix(in srgb, ${cor} 28%, hsl(var(--border)))`,
      }}
    >
      <div className="h-1 w-full shrink-0" style={{ background: cor }} />
      <header
        className="flex items-center gap-2 border-b px-3 py-2.5"
        style={{ borderColor: `color-mix(in srgb, ${cor} 22%, hsl(var(--border)))` }}
      >
        <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: cor }} />
        <h2 className="truncate text-sm font-medium">{nome}</h2>
        <span
          className="ml-auto rounded-full px-2 py-0.5 text-xs font-medium tabular-nums"
          style={{ background: `color-mix(in srgb, ${cor} 18%, transparent)`, color: cor }}
        >
          {total}
        </span>
      </header>
      <div
        ref={setNodeRef}
        className="flex min-h-[120px] flex-1 flex-col gap-2 overflow-y-auto p-2 transition-colors"
        style={isOver ? { background: `color-mix(in srgb, ${cor} 14%, transparent)` } : undefined}
      >
        {children}
      </div>
    </section>
  )
}

function CartaoArrastavel({ o, onOpen }: { o: Oportunidade; onOpen: () => void }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: o.id })
  return (
    <div
      ref={setNodeRef}
      className={cn('cursor-grab touch-none active:cursor-grabbing', isDragging && 'opacity-30')}
      onClick={onOpen}
      {...attributes}
      {...listeners}
    >
      <OportunidadeCard o={o} />
    </div>
  )
}
