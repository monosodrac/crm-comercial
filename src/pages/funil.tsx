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
import { differenceInCalendarDays, parseISO } from 'date-fns'
import { Hand, Loader2, Phone, Search, User } from 'lucide-react'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import { useFunil } from '@/hooks/use-funil'
import { useOportunidades } from '@/hooks/use-oportunidades'
import { useLookups } from '@/providers/lookups-provider'
import { corEtapa } from '@/lib/rotulos'
import type { FunilCartao, Oportunidade } from '@/types/db'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { AvatarMembro } from '@/components/avatar-membro'
import { OportunidadeDrawer } from '@/components/leads/oportunidade-drawer'
import { cn } from '@/lib/utils'

const TODOS = '__todos__'

type Item = { cartao: FunilCartao; o: Oportunidade }

export function FunilPage() {
  const { etapas, participantes, cartoes, setCartoes, loading, error, recarregar } = useFunil()
  const oportunidades = useOportunidades()
  const [params, setParams] = useSearchParams()
  const aberta = params.get('oportunidade')
  const [busca, setBusca] = useState('')
  const [responsavel, setResponsavel] = useState(TODOS)
  const [arrastando, setArrastando] = useState<string | null>(null)
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }))

  const porId = useMemo(() => new Map(oportunidades.lista.map((o) => [o.id, o])), [oportunidades.lista])

  // Oportunidade arquivada não vem na lista, então o cartão dela também some do Funil.
  const itens = useMemo(
    () =>
      cartoes.flatMap((cartao): Item[] => {
        const o = porId.get(cartao.oportunidade_id)
        return o ? [{ cartao, o }] : []
      }),
    [cartoes, porId],
  )

  const filtrados = useMemo(() => {
    const q = busca.trim().toLowerCase()
    return itens.filter(({ cartao, o }) => {
      if (responsavel !== TODOS && cartao.responsavel_id !== responsavel) return false
      if (!q) return true
      return [o.titulo, o.empresa_nome, o.contato_nome, o.contato_telefone]
        .filter(Boolean)
        .some((t) => (t as string).toLowerCase().includes(q))
    })
  }, [itens, busca, responsavel])

  async function soltar({ active, over }: DragEndEvent) {
    setArrastando(null)
    if (!over) return
    const id = String(active.id)
    const etapaId = Number(over.id)
    const atual = cartoes.find((c) => c.id === id)
    if (!atual || atual.etapa_id === etapaId) return
    // Otimista: move na tela antes de gravar.
    setCartoes((l) => l.map((c) => (c.id === id ? { ...c, etapa_id: etapaId, etapa_desde: new Date().toISOString() } : c)))
    const { error } = await supabase.rpc('funil_mover', { p_cartao: id, p_etapa: etapaId })
    if (error) {
      toast.error('Não foi possível mover', { description: error.message })
      await recarregar()
    }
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

  const ativo = arrastando ? itens.find((i) => i.cartao.id === arrastando) : undefined
  const falha = error ?? oportunidades.error

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-wrap items-center gap-3 px-6 pb-4 pt-5">
        <div>
          <h1 className="text-xl font-semibold">Funil</h1>
          <p className="text-sm text-muted-foreground">
            Ligações: {filtrados.length} de {itens.length} no funil
          </p>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input className="w-56 pl-9" placeholder="Buscar…" value={busca} onChange={(e) => setBusca(e.target.value)} />
          </div>
          <div className="flex gap-1">
            <Button variant={responsavel === TODOS ? 'default' : 'outline'} onClick={() => setResponsavel(TODOS)}>
              Todos ({itens.length})
            </Button>
            {participantes.map((p) => (
              <Button
                key={p.equipe_id}
                variant={responsavel === p.equipe_id ? 'default' : 'outline'}
                onClick={() => setResponsavel(p.equipe_id)}
              >
                {p.nome} ({itens.filter((i) => i.cartao.responsavel_id === p.equipe_id).length})
              </Button>
            ))}
          </div>
        </div>
      </div>

      {!loading && !falha && itens.length === 0 && (
        <p className="px-6 pb-3 text-sm text-muted-foreground">
          O funil está vazio. Abra uma oportunidade e use "Enviar para o Funil".
        </p>
      )}

      {loading || oportunidades.loading ? (
        <div className="flex flex-1 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : falha ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 text-sm text-muted-foreground">
          <p>Erro ao carregar: {falha}</p>
          <Button onClick={() => { void recarregar(); void oportunidades.recarregar() }}>Tentar de novo</Button>
        </div>
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={pointerWithin}
          onDragStart={(e) => setArrastando(String(e.active.id))}
          onDragEnd={(e) => void soltar(e)}
          onDragCancel={() => setArrastando(null)}
        >
          <div className="flex min-h-0 flex-1 gap-3 overflow-x-auto px-6 pb-6">
            {etapas.map((etapa) => {
              const daEtapa = filtrados.filter((i) => i.cartao.etapa_id === etapa.id)
              return (
                <Coluna
                  key={etapa.id}
                  id={etapa.id}
                  nome={etapa.nome}
                  prazo={etapa.prazo_dias}
                  cor={corEtapa(etapa.ordem)}
                  total={daEtapa.length}
                >
                  {daEtapa.map((i) => (
                    <CartaoArrastavel key={i.cartao.id} item={i} onOpen={() => abrir(i.o.id)} />
                  ))}
                </Coluna>
              )
            })}
          </div>
          <DragOverlay>{ativo && <Cartao item={ativo} overlay />}</DragOverlay>
        </DndContext>
      )}

      <OportunidadeDrawer id={aberta} daLista={aberta ? porId.get(aberta) : undefined} onClose={() => abrir(null)} />
    </div>
  )
}

function Coluna({
  id,
  nome,
  prazo,
  cor,
  total,
  children,
}: {
  id: number
  nome: string
  prazo: number
  cor: string
  total: number
  children: React.ReactNode
}) {
  const { setNodeRef, isOver } = useDroppable({ id })
  return (
    <section
      className="flex w-64 shrink-0 flex-col overflow-hidden rounded-xl border"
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
        <div className="min-w-0">
          <h2 className="truncate text-sm font-medium">{nome}</h2>
          <p className="text-[11px] text-muted-foreground">
            Prazo: {prazo} {prazo === 1 ? 'dia' : 'dias'}
          </p>
        </div>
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

function CartaoArrastavel({ item, onOpen }: { item: Item; onOpen: () => void }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: item.cartao.id })
  return (
    <div
      ref={setNodeRef}
      className={cn('cursor-grab touch-none active:cursor-grabbing', isDragging && 'opacity-30')}
      onClick={onOpen}
      {...attributes}
      {...listeners}
    >
      <Cartao item={item} />
    </div>
  )
}

function Cartao({ item: { cartao, o }, overlay }: { item: Item; overlay?: boolean }) {
  const { membroById } = useLookups()
  const quem = membroById.get(cartao.responsavel_id)
  const dias = differenceInCalendarDays(new Date(), parseISO(cartao.etapa_desde))
  return (
    <div
      className={cn(
        'rounded-lg border bg-card p-3 text-left shadow-sm transition-colors hover:border-primary/40',
        overlay && 'rotate-2 cursor-grabbing border-primary/60 shadow-xl',
      )}
    >
      <p className="line-clamp-2 text-sm font-medium leading-snug">{o.empresa_nome || o.titulo}</p>
      <div className="mt-1.5 space-y-1 text-xs text-muted-foreground">
        {o.contato_nome && (
          <p className="flex items-center gap-1.5 truncate">
            <User className="h-3 w-3 shrink-0" />
            {o.contato_nome}
          </p>
        )}
        {o.contato_telefone && (
          <p className="flex items-center gap-1.5 truncate tabular-nums">
            <Phone className="h-3 w-3 shrink-0" />
            {o.contato_telefone}
          </p>
        )}
      </div>
      <div className="mt-2.5 flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1 text-[10px]">
          <span className="rounded bg-secondary px-1.5 py-0.5 text-muted-foreground" title="Tempo nesta etapa do Funil">
            {dias <= 0 ? 'hoje' : `há ${dias} ${dias === 1 ? 'dia' : 'dias'}`}
          </span>
          {o.conversa_humano && (
            <span className="flex items-center gap-1 rounded bg-amber-500/15 px-1.5 py-0.5 text-amber-600" title="Etiqueta humano: o agente não responde">
              <Hand className="h-3 w-3" /> humano
            </span>
          )}
        </div>
        <AvatarMembro nome={quem?.nome} foto={quem?.foto_url} />
      </div>
    </div>
  )
}
