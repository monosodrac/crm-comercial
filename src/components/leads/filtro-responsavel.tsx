import { ChevronDown } from 'lucide-react'
import type { Membro, Oportunidade } from '@/types/db'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

// Filtro de responsável com várias marcações, como o filtro do Excel.
export const SEM_RESPONSAVEL = '__sem__'

/** null = todos marcados (sem filtro). */
export type SelecaoResponsaveis = string[] | null

/**
 * Filtro pelo conjunto: a oportunidade só aparece se TODOS os responsáveis dela estiverem marcados.
 * Marcando só uma pessoa, aparecem apenas as que são somente dela.
 */
export function passaResponsaveis(o: Oportunidade, selecao: SelecaoResponsaveis) {
  if (selecao === null) return true
  const ids = o.responsaveis_ids.length ? o.responsaveis_ids : [SEM_RESPONSAVEL]
  return ids.every((id) => selecao.includes(id))
}

export function FiltroResponsavel({
  equipe,
  selecao,
  onChange,
}: {
  equipe: Membro[]
  selecao: SelecaoResponsaveis
  onChange: (s: SelecaoResponsaveis) => void
}) {
  const opcoes = [...equipe.map((m) => ({ id: m.id, nome: m.nome })), { id: SEM_RESPONSAVEL, nome: 'Sem responsável' }]
  const marcadas = opcoes.filter((o) => selecao === null || selecao.includes(o.id))

  const alternar = (id: string, marcar: boolean) => {
    const ids = marcadas.map((o) => o.id).filter((x) => x !== id)
    if (marcar) ids.push(id)
    onChange(opcoes.every((o) => ids.includes(o.id)) ? null : ids)
  }

  const rotulo =
    selecao === null
      ? 'Todos os responsáveis'
      : marcadas.length === 0
        ? 'Nenhum responsável'
        : marcadas.length === 1
          ? marcadas[0].nome
          : `${marcadas.length} responsáveis`

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          className="w-52 justify-between font-normal"
          aria-label={`Filtrar por responsável: ${rotulo}`}
          title={selecao === null ? undefined : marcadas.map((o) => o.nome).join(', ')}
        >
          <span className="truncate">{rotulo}</span>
          <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-60 p-1">
        <Opcao
          nome="Todos os responsáveis"
          marcada={selecao === null ? true : marcadas.length > 0 ? 'indeterminate' : false}
          onChange={() => onChange(selecao === null ? [] : null)}
        />
        <div className="my-1 max-h-72 overflow-y-auto border-y py-1">
          {opcoes.map((o) => {
            const marcada = selecao === null || selecao.includes(o.id)
            return <Opcao key={o.id} nome={o.nome} marcada={marcada} onChange={() => alternar(o.id, !marcada)} />
          })}
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="w-full justify-start"
          disabled={marcadas.length === 0}
          onClick={() => onChange([])}
        >
          Limpar seleção
        </Button>
      </PopoverContent>
    </Popover>
  )
}

function Opcao({ nome, marcada, onChange }: { nome: string; marcada: boolean | 'indeterminate'; onChange: () => void }) {
  return (
    <label className="flex cursor-pointer select-none items-center gap-2 rounded-sm px-2 py-1.5 text-sm hover:bg-accent">
      <Checkbox
        checked={marcada}
        onCheckedChange={onChange}
        className="data-[state=indeterminate]:bg-primary/40 data-[state=indeterminate]:text-primary-foreground"
      />
      <span className="truncate">{nome}</span>
    </label>
  )
}
