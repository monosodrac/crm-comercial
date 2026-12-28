import { format, isBefore, parseISO, startOfToday } from 'date-fns'
import { Bot, Building2, CalendarClock, Hand, PhoneOutgoing, User } from 'lucide-react'
import type { Oportunidade } from '@/types/db'
import { STATUS_CONVERSA, corEtapa, rotuloTentativa } from '@/lib/rotulos'
import { cn } from '@/lib/utils'
import { useLookups } from '@/providers/lookups-provider'
import { AvatarMembro } from '@/components/avatar-membro'

export function OportunidadeCard({ o, overlay }: { o: Oportunidade; overlay?: boolean }) {
  const cor = corEtapa(o.etapa_ordem, o.etapa_grupo)
  const { membroById } = useLookups()
  const vencida = o.data_proxima_acao ? isBefore(parseISO(o.data_proxima_acao), startOfToday()) : false
  return (
    <div
      className={cn(
        'rounded-lg border border-l-[3px] bg-card p-3 text-left shadow-sm transition-colors hover:border-primary/40',
        overlay && 'rotate-2 cursor-grabbing border-primary/60 shadow-xl',
      )}
      style={{ borderLeftColor: cor }}
    >
      <p className="line-clamp-2 text-sm font-medium leading-snug">{o.empresa_nome || o.titulo}</p>
      {o.empresa_nome && o.titulo !== o.empresa_nome && (
        <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">{o.titulo}</p>
      )}
      <div className="mt-1.5 space-y-1 text-xs text-muted-foreground">
        {o.contato_nome && (
          <p className="flex items-center gap-1.5 truncate">
            <User className="h-3 w-3 shrink-0" />
            {o.contato_nome}
          </p>
        )}
        {o.nicho && (
          <p className="flex items-center gap-1.5 truncate">
            <Building2 className="h-3 w-3 shrink-0" />
            {o.nicho}
          </p>
        )}
        {o.proxima_acao && (
          <p className={cn('flex items-start gap-1.5', vencida && 'text-destructive')}>
            <CalendarClock className="mt-0.5 h-3 w-3 shrink-0" />
            <span className="line-clamp-2">
              {o.data_proxima_acao ? `${format(parseISO(o.data_proxima_acao), 'dd/MM')} · ` : ''}
              {o.proxima_acao}
            </span>
          </p>
        )}
      </div>
      <div className="mt-2.5 flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1">
          {rotuloTentativa(o.tentativas_contato) && (
            <span
              className="flex shrink-0 items-center gap-1 rounded bg-sky-500/15 px-1.5 py-0.5 text-[10px] text-sky-700 dark:text-sky-300"
              title={`Tentativas de contato sem conversa${o.tentativa_ultima_data ? `; última em ${format(parseISO(o.tentativa_ultima_data), 'dd/MM')}` : ''}`}
            >
              <PhoneOutgoing className="h-3 w-3" /> {rotuloTentativa(o.tentativas_contato)}
            </span>
          )}
          {o.conversa_humano && (
            <span className="flex items-center gap-1 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] text-amber-600" title="Etiqueta humano: o agente não responde">
              <Hand className="h-3 w-3" /> humano
            </span>
          )}
          {o.conversa_status && !o.conversa_humano && (
            <span className="flex items-center gap-1 truncate rounded bg-primary/10 px-1.5 py-0.5 text-[10px] text-primary" title="Conversa do agente">
              <Bot className="h-3 w-3" /> {STATUS_CONVERSA[o.conversa_status] ?? o.conversa_status}
            </span>
          )}
        </div>
        <div className="flex -space-x-1.5">
          {o.responsaveis.length === 0 ? (
            <span title="Sem responsável" className="h-6 w-6 rounded-full border border-dashed" />
          ) : (
            o.responsaveis_ids.map((id, i) => {
              const m = membroById.get(id)
              return <AvatarMembro key={id} nome={m?.nome ?? o.responsaveis[i]} foto={m?.foto_url} borda />
            })
          )}
        </div>
      </div>
    </div>
  )
}
