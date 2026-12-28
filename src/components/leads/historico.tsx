import { useEffect, useState } from 'react'
import { format, parseISO } from 'date-fns'
import { ArrowRightLeft, Loader2, MessageSquareText, PencilLine, Phone, type LucideIcon } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useLookups } from '@/providers/lookups-provider'
import { CANAL, ORIGEM, RESULTADO, TIPO_INTERACAO } from '@/lib/rotulos'
import type { Alteracao, Interacao, MudancaEtapa } from '@/types/db'
import { cn } from '@/lib/utils'

interface Item {
  chave: string
  quando: string // ISO para ordenar
  quandoTexto: string
  icone: LucideIcon
  titulo: string
  texto?: string | null
  autor?: string | null
  apagado?: boolean
}

const IGNORAR = new Set(['atualizado_em', 'etapa_id'])
const NOMES: Record<string, string> = {
  titulo: 'título', prospeccao: 'prospecção', atendimento: 'atendimento', proxima_acao: 'próxima ação',
  data_proxima_acao: 'data da próxima ação', necessidade_resumo: 'necessidade', possui_investimento: 'investimento',
  motivo_desfecho_id: 'motivo', motivo_desfecho_texto: 'explicação do motivo', data_reuniao: 'data da reunião',
  data_decisao: 'data da decisão', mensalidade_apresentada: 'mensalidade', valor_implantacao: 'implantação',
  empresa_id: 'empresa', contato_principal_id: 'contato', status: 'status da conversa', humano: 'etiqueta humano',
  resumo_conversa: 'resumo da conversa', nao_contatar: 'não contatar',
}

export function Historico({ oportunidadeId, versao }: { oportunidadeId: string; versao: number }) {
  const { etapaById, membroById } = useLookups()
  const [itens, setItens] = useState<Item[] | null>(null)

  useEffect(() => {
    let cancelado = false
    ;(async () => {
      const [i, m, a] = await Promise.all([
        supabase.from('interacoes').select('*').eq('oportunidade_id', oportunidadeId).limit(300),
        supabase.from('mudancas_etapa').select('*').eq('oportunidade_id', oportunidadeId).limit(200),
        supabase.from('alteracoes').select('*').eq('registro_id', oportunidadeId).order('id', { ascending: false }).limit(100),
      ])
      if (cancelado) return
      const lista: Item[] = []
      for (const x of (i.data ?? []) as Interacao[]) {
        const quando = x.data_evento ? `${x.data_evento}T${x.hora_evento ?? '00:00'}` : x.registrado_em
        lista.push({
          chave: `i-${x.id}`,
          quando,
          quandoTexto: x.data_evento
            ? `${format(parseISO(x.data_evento), 'dd/MM/yyyy')}${x.hora_evento ? ` ${x.hora_evento.slice(0, 5)}` : ''}`
            : 'data desconhecida',
          icone: x.canal === 'ligacao' ? Phone : MessageSquareText,
          titulo: `${TIPO_INTERACAO[x.tipo] ?? x.tipo} · ${CANAL[x.canal] ?? x.canal} · ${RESULTADO[x.resultado] ?? x.resultado}`,
          texto: x.resumo,
          autor: x.executor_id ? membroById.get(x.executor_id)?.nome : 'executor não identificado',
          apagado: x.excluir_das_metricas,
        })
      }
      for (const x of (m.data ?? []) as MudancaEtapa[]) {
        lista.push({
          chave: `m-${x.id}`,
          quando: x.mudou_em,
          quandoTexto: format(parseISO(x.mudou_em), 'dd/MM/yyyy HH:mm'),
          icone: ArrowRightLeft,
          titulo: `${x.de_etapa_id ? etapaById.get(x.de_etapa_id)?.nome : 'início'} → ${etapaById.get(x.para_etapa_id)?.nome}`,
          texto: x.observacao,
          autor: x.mudou_por_id ? membroById.get(x.mudou_por_id)?.nome : ORIGEM[x.fonte] ?? x.fonte,
        })
      }
      for (const x of (a.data ?? []) as Alteracao[]) {
        const campos = Object.keys(x.campos).filter((k) => !IGNORAR.has(k))
        if (x.operacao === 'update' && campos.length === 0) continue
        lista.push({
          chave: `a-${x.id}`,
          quando: x.alterado_em,
          quandoTexto: format(parseISO(x.alterado_em), 'dd/MM/yyyy HH:mm'),
          icone: PencilLine,
          titulo: x.operacao === 'insert' ? 'Cadastro criado' : `Alterou ${campos.map((k) => NOMES[k] ?? k).join(', ')}`,
          autor: x.equipe_id ? membroById.get(x.equipe_id)?.nome : ORIGEM[x.origem] ?? x.origem,
        })
      }
      lista.sort((p, q) => q.quando.localeCompare(p.quando))
      setItens(lista)
    })()
    return () => {
      cancelado = true
    }
  }, [oportunidadeId, versao, etapaById, membroById])

  if (!itens) return <Loader2 className="mx-auto h-5 w-5 animate-spin text-muted-foreground" />
  if (itens.length === 0) return <p className="py-6 text-center text-sm text-muted-foreground">Nada registrado ainda.</p>

  return (
    <ol className="relative space-y-4 border-l pl-5">
      {itens.map((x) => (
        <li key={x.chave} className={cn('relative', x.apagado && 'opacity-50')}>
          <span className="absolute -left-[31px] flex h-5 w-5 items-center justify-center rounded-full border bg-card text-primary">
            <x.icone className="h-3 w-3" />
          </span>
          <p className="text-sm font-medium">{x.titulo}</p>
          {x.texto && <p className="whitespace-pre-wrap text-sm text-muted-foreground">{x.texto}</p>}
          <p className="mt-0.5 text-xs text-muted-foreground">
            {x.quandoTexto}
            {x.autor ? ` · ${x.autor}` : ''}
            {x.apagado ? ' · fora das métricas' : ''}
          </p>
        </li>
      ))}
    </ol>
  )
}
