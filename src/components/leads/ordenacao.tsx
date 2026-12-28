import { useEffect, useState } from 'react'
import { ArrowDownUp, GripVertical, Plus, Trash2, X } from 'lucide-react'
import type { Oportunidade } from '@/types/db'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { cn } from '@/lib/utils'

// Ordenação em vários níveis dos cards dentro de cada etapa.
type Tipo = 'texto' | 'data' | 'lista' | 'numero'

interface CampoOrdem {
  rotulo: string
  tipo: Tipo
  valor: (o: Oportunidade) => string | null
  /** para listas fixas: ordem "crescente" dos valores */
  ordem?: string[]
}

export const CAMPOS_ORDEM: Record<string, CampoOrdem> = {
  responsavel: { rotulo: 'Responsável', tipo: 'texto', valor: (o) => (o.responsaveis.length ? [...o.responsaveis].sort().join(', ') : null) },
  prospeccao: { rotulo: 'Prospecção', tipo: 'lista', valor: (o) => o.prospeccao, ordem: ['inbound', 'outbound'] },
  investimento: { rotulo: 'Possui investimento', tipo: 'lista', valor: (o) => o.possui_investimento, ordem: ['sim', 'nao', 'nao_se_aplica'] },
  data_cadastro: { rotulo: 'Data de cadastro', tipo: 'data', valor: (o) => o.data_cadastro },
  proxima_acao: { rotulo: 'Data da próxima ação', tipo: 'data', valor: (o) => o.data_proxima_acao },
  ultima_interacao: { rotulo: 'Última interação', tipo: 'data', valor: (o) => o.ultima_interacao },
  atualizado: { rotulo: 'Última atualização', tipo: 'data', valor: (o) => o.atualizado_em },
  empresa: { rotulo: 'Empresa', tipo: 'texto', valor: (o) => o.empresa_nome || o.titulo },
  nicho: { rotulo: 'Nicho', tipo: 'texto', valor: (o) => o.nicho },
  tentativas: { rotulo: 'Tentativas de contato', tipo: 'numero', valor: (o) => String(o.tentativas_contato ?? 0) },
  atendimento: { rotulo: 'Atendimento', tipo: 'lista', valor: (o) => o.atendimento, ordem: ['ligar', 'entrar_em_contato_wpp', 'aguardando_resposta'] },
}

export interface NivelOrdem {
  campo: keyof typeof CAMPOS_ORDEM
  sentido: 'asc' | 'desc'
}

// padrão antigo: próxima ação mais próxima primeiro; depois a atualizada por último
export const ORDEM_PADRAO: NivelOrdem[] = [
  { campo: 'proxima_acao', sentido: 'asc' },
  { campo: 'atualizado', sentido: 'desc' },
]

const CHAVE = 'funil-crm:ordenacao-kanban'

export function useOrdenacao() {
  const [niveis, setNiveis] = useState<NivelOrdem[]>(() => {
    try {
      const salvo = JSON.parse(localStorage.getItem(CHAVE) ?? 'null') as NivelOrdem[] | null
      if (Array.isArray(salvo) && salvo.every((n) => n.campo in CAMPOS_ORDEM)) return salvo
    } catch {
      /* ignora valor inválido */
    }
    return ORDEM_PADRAO
  })
  useEffect(() => localStorage.setItem(CHAVE, JSON.stringify(niveis)), [niveis])
  return [niveis, setNiveis] as const
}

/** Compara por cada nível em sequência; vazio sempre vai para o fim, nos dois sentidos. */
export function compararPor(niveis: NivelOrdem[]) {
  return (a: Oportunidade, b: Oportunidade) => {
    for (const n of niveis) {
      const c = CAMPOS_ORDEM[n.campo]
      const va = c.valor(a)
      const vb = c.valor(b)
      if (va === vb) continue
      if (va === null) return 1
      if (vb === null) return -1
      let r: number
      if (c.tipo === 'lista' && c.ordem) {
        const ia = c.ordem.indexOf(va)
        const ib = c.ordem.indexOf(vb)
        r = (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib)
      } else if (c.tipo === 'numero') {
        r = Number(va) - Number(vb)
      } else if (c.tipo === 'data') {
        r = va.localeCompare(vb)
      } else {
        r = va.localeCompare(vb, 'pt-BR', { sensitivity: 'base' })
      }
      if (r !== 0) return n.sentido === 'asc' ? r : -r
    }
    return a.id.localeCompare(b.id)
  }
}

function rotuloSentido(tipo: Tipo, sentido: 'asc' | 'desc') {
  if (tipo === 'data') return sentido === 'asc' ? 'Antigo → novo' : 'Novo → antigo'
  if (tipo === 'texto') return sentido === 'asc' ? 'A → Z' : 'Z → A'
  return sentido === 'asc' ? 'Crescente' : 'Decrescente'
}

export function MenuOrdenacao({ niveis, onChange }: { niveis: NivelOrdem[]; onChange: (n: NivelOrdem[]) => void }) {
  const livres = (Object.keys(CAMPOS_ORDEM) as (keyof typeof CAMPOS_ORDEM)[]).filter((k) => !niveis.some((n) => n.campo === k))
  const trocar = (i: number, parcial: Partial<NivelOrdem>) => onChange(niveis.map((n, j) => (j === i ? { ...n, ...parcial } : n)))
  const mover = (i: number, d: -1 | 1) => {
    const j = i + d
    if (j < 0 || j >= niveis.length) return
    const novo = [...niveis]
    ;[novo[i], novo[j]] = [novo[j], novo[i]]
    onChange(novo)
  }
  const personalizada = JSON.stringify(niveis) !== JSON.stringify(ORDEM_PADRAO)

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" className={cn(personalizada && 'border-primary/50 text-primary')}>
          <ArrowDownUp className="mr-1.5 h-4 w-4" />
          {niveis.length} {niveis.length === 1 ? 'ordenação' : 'ordenações'}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[440px] space-y-2 p-3">
        <p className="text-xs text-muted-foreground">Ordem dos cards dentro de cada etapa. O primeiro critério manda; os seguintes desempatam.</p>
        {niveis.map((n, i) => {
          const c = CAMPOS_ORDEM[n.campo]
          return (
            <div key={n.campo} className="flex items-center gap-2">
              <div className="flex flex-col">
                <button className="text-muted-foreground hover:text-foreground disabled:opacity-30" disabled={i === 0} onClick={() => mover(i, -1)} title="Subir">
                  <GripVertical className="h-4 w-4 rotate-90" />
                </button>
              </div>
              <Select value={n.campo} onValueChange={(v) => trocar(i, { campo: v as NivelOrdem['campo'] })}>
                <SelectTrigger className="h-8 flex-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[n.campo, ...livres].map((k) => (
                    <SelectItem key={k} value={k}>
                      {CAMPOS_ORDEM[k].rotulo}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={n.sentido} onValueChange={(v) => trocar(i, { sentido: v as 'asc' | 'desc' })}>
                <SelectTrigger className="h-8 w-36">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="asc">{rotuloSentido(c.tipo, 'asc')}</SelectItem>
                  <SelectItem value="desc">{rotuloSentido(c.tipo, 'desc')}</SelectItem>
                </SelectContent>
              </Select>
              <button
                className="text-muted-foreground hover:text-foreground"
                onClick={() => onChange(niveis.filter((_, j) => j !== i))}
                title="Tirar este critério"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )
        })}
        <div className="flex items-center justify-between border-t pt-2">
          <Button
            variant="ghost"
            size="sm"
            disabled={livres.length === 0}
            onClick={() => onChange([...niveis, { campo: livres[0], sentido: 'asc' }])}
          >
            <Plus className="mr-1.5 h-4 w-4" />
            Adicionar critério
          </Button>
          <Button variant="ghost" size="sm" onClick={() => onChange(ORDEM_PADRAO)} disabled={!personalizada}>
            <Trash2 className="mr-1.5 h-4 w-4" />
            Voltar ao padrão
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}
