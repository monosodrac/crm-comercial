import { useState } from 'react'
import { format, parseISO } from 'date-fns'
import { Bot, ExternalLink, Hand, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import { STATUS_CONVERSA } from '@/lib/rotulos'
import type { Oportunidade } from '@/types/db'
import { Button } from '@/components/ui/button'

const CHATWOOT = (import.meta.env.VITE_CHATWOOT_BASE_URL as string | undefined)?.replace(/\/$/, '')

const dt = (v: string | null) => (v ? format(parseISO(v), 'dd/MM/yyyy HH:mm') : '—')

/** Estado da conversa do agente de prospecção (assistente virtual) e a etiqueta "humano". */
export function PainelAgente({ o, onSaved }: { o: Oportunidade; onSaved: () => void }) {
  const [salvando, setSalvando] = useState(false)
  const temConversa = !!o.conversa_status

  async function alternarHumano() {
    setSalvando(true)
    const humano = !o.conversa_humano
    const { error } = await supabase
      .from('conversas_agente')
      .upsert(
        { oportunidade_id: o.id, humano, humano_desde: humano ? new Date().toISOString() : null },
        { onConflict: 'oportunidade_id' },
      )
    setSalvando(false)
    if (error) return void toast.error('Não foi possível alterar', { description: error.message })
    toast.success(humano ? 'Conversa com humano: o agente para de responder' : 'Agente liberado para responder')
    onSaved()
  }

  const link = CHATWOOT && o.id_conta_chatwoot && o.id_conversa_chatwoot
    ? `${CHATWOOT}/app/accounts/${o.id_conta_chatwoot}/conversations/${o.id_conversa_chatwoot}`
    : null

  return (
    <div className="space-y-5">
      {!temConversa ? (
        <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
          <Bot className="mx-auto mb-2 h-6 w-6" />
          O agente ainda não conversou com esta oportunidade.
        </div>
      ) : (
        <dl className="grid grid-cols-2 gap-3 text-sm">
          <Info rotulo="Status" valor={STATUS_CONVERSA[o.conversa_status!] ?? o.conversa_status} />
          <Info rotulo="Dia da cadência" valor={o.cadencia_dia ? `D${o.cadencia_dia}` : '—'} />
          <Info rotulo="Última mensagem" valor={dt(o.ultima_mensagem)} />
          <Info rotulo="Próximo contato previsto" valor={dt(o.proximo_contato_em)} />
          {o.nao_contatar && <Info rotulo="Atenção" valor="Pediu para não receber mensagens" />}
        </dl>
      )}

      {o.resumo_conversa && (
        <div className="rounded-lg border bg-secondary/40 p-3">
          <p className="mb-1 text-xs font-medium text-muted-foreground">Resumo da conversa (agente)</p>
          <p className="whitespace-pre-wrap text-sm">{o.resumo_conversa}</p>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <Button variant={o.conversa_humano ? 'default' : 'outline'} size="sm" onClick={() => void alternarHumano()} disabled={salvando}>
          {salvando ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Hand className="mr-2 h-4 w-4" />}
          {o.conversa_humano ? 'Devolver ao agente' : 'Assumir conversa (humano)'}
        </Button>
        {link && (
          <Button variant="outline" size="sm" asChild>
            <a href={link} target="_blank" rel="noreferrer">
              <ExternalLink className="mr-2 h-4 w-4" />
              Abrir no Chatwoot
            </a>
          </Button>
        )}
      </div>
      <p className="text-xs text-muted-foreground">
        Com a etiqueta humano, o agente não responde mais esta conversa até ser devolvida. A conversa completa fica no Chatwoot.
      </p>
    </div>
  )
}

function Info({ rotulo, valor }: { rotulo: string; valor: string | null }) {
  return (
    <div className="rounded-lg border p-3">
      <dt className="text-xs text-muted-foreground">{rotulo}</dt>
      <dd className="font-medium">{valor ?? '—'}</dd>
    </div>
  )
}
