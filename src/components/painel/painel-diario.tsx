import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { format, parseISO } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { AlertTriangle, Info } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'

// Visão diária do Painel: seis contagens do dia, cada uma ao lado dos últimos 10 dias úteis.
// Os dados vêm de crm.painel_diario (migração 059). Taxas e conversão ficam para a leitura semanal.

export type DiaPainel = {
  dia: string
  abordagens_1: number
  abordagens_2: number
  followups_1: number
  followups_2: number
  responderam: number
  ouviram: number
  convites: number
  reunioes: number
  ligacoes: number
  atendidas: number
}
type Pendencia = { id: string; nome: string; data?: string | null; acao?: string | null }
export type DadosPainel = {
  serie: DiaPainel[]
  numeros: { numero: number; ativo: boolean; teto_abordagens: number; teto_followups: number }[]
  pendencias: { esperando: Pendencia[]; vencidas: Pendencia[]; sem_data: Pendencia[] }
}

const dm = (d: string) => format(parseISO(d), 'dd/MM')

export function PainelDiario({ dados }: { dados: DadosPainel }) {
  const { serie, numeros, pendencias } = dados
  const h = serie[serie.length - 1]
  if (!h) return <p className="text-sm text-muted-foreground">Nenhum dia útil no intervalo.</p>
  const parados = numeros.filter((n) => !n.ativo)
  const serieDe = (f: (d: DiaPainel) => number) => serie.map((d) => ({ dia: d.dia, valor: f(d) }))
  const porNumero = (a: 'abordagens' | 'followups') =>
    serie.map((d) => ({ dia: d.dia, valor: d[`${a}_1`] + d[`${a}_2`], partes: [['Número 1', d[`${a}_1`]], ['Número 2', d[`${a}_2`]]] as [string, number][] }))

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Dia {dm(h.dia)}. As barras mostram os últimos {serie.length} dias úteis; a destacada é o dia escolhido.
      </p>

      {parados.map((n) => (
        <p key={n.numero} className="flex items-center gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
          <AlertTriangle className="h-4 w-4 text-amber-500" />O número {n.numero} está com o disparo desligado.
        </p>
      ))}

      <Card className="border-primary/50">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Pendências para agir</CardTitle>
          <CardDescription>Situação de agora; não muda com o dia escolhido. Toque numa linha para ver a lista.</CardDescription>
        </CardHeader>
        <CardContent className="grid items-start gap-x-8 gap-y-3 md:grid-cols-3">
          <Fila titulo="Lead esperando a equipe" itens={pendencias.esperando} />
          <Fila titulo="Próxima ação vencida" itens={pendencias.vencidas} />
          <Fila titulo="Em conversa sem data" itens={pendencias.sem_data} />
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Bloco titulo="Envios" ajuda="Primeiras abordagens e follow-ups do agente, por número, contra o teto atual de cada um.">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-xs text-muted-foreground">
                <th className="text-left font-medium">Número</th>
                <th className="text-right font-medium">Abordagens</th>
                <th className="text-right font-medium">Follow-ups</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {numeros.map((n) => (
                <tr key={n.numero} className="border-b">
                  <td className="py-1.5">{n.numero}</td>
                  <td className="py-1.5 text-right">
                    <span className="text-2xl font-semibold">{n.numero === 1 ? h.abordagens_1 : h.abordagens_2}</span>
                    <span className="text-muted-foreground">{n.teto_abordagens ? ` de ${n.teto_abordagens}` : ' (pausado)'}</span>
                  </td>
                  <td className="py-1.5 text-right">
                    <span className="text-2xl font-semibold">{n.numero === 1 ? h.followups_1 : h.followups_2}</span>
                    <span className="text-muted-foreground"> de {n.teto_followups}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <Barras rotulo="Abordagens" unidade="abordagens" pontos={porNumero('abordagens')} />
          <Barras rotulo="Follow-ups" unidade="follow-ups" pontos={porNumero('followups')} />
        </Bloco>

        <Bloco titulo="Pessoas que responderam" ajuda="Conversas com ao menos uma resposta de gente no dia. Resposta automática não conta.">
          <Numero valor={h.responderam} detalhe={`${h.ouviram} ${h.ouviram === 1 ? 'ouviu' : 'ouviram'} o que fazemos pela primeira vez`} />
          <Barras unidade="responderam" pontos={serieDe((d) => d.responderam)} />
        </Bloco>

        <Bloco titulo="Convites para ligação" ajuda="Conversas que receberam o primeiro convite para a ligação no dia.">
          <Numero valor={h.convites} />
          <Barras unidade="convites" pontos={serieDe((d) => d.convites)} />
        </Bloco>

        <Bloco titulo="Reuniões marcadas" ajuda="Ligações marcadas pelo agente, pela data em que foram marcadas; sem isso, vale o campo Data da reunião.">
          <Numero valor={h.reunioes} />
          <Barras unidade="reuniões" pontos={serieDe((d) => d.reunioes)} />
        </Bloco>

        <Bloco titulo="Ligações da equipe" ajuda='Contam depois de registradas em "Registrar contato". Atendida inclui secretária ou recepção.'>
          <Numero valor={h.ligacoes} detalhe={`${h.atendidas} atendidas`} />
          <Barras unidade="ligações" pontos={serieDe((d) => d.ligacoes)} />
        </Bloco>
      </div>
    </div>
  )
}

function Bloco({ titulo, ajuda, children }: { titulo: string; ajuda: string; children: ReactNode }) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-1.5 text-base">
          {titulo}
          <Tooltip>
            <TooltipTrigger>
              <Info className="h-3.5 w-3.5 text-muted-foreground" />
            </TooltipTrigger>
            <TooltipContent className="max-w-xs">{ajuda}</TooltipContent>
          </Tooltip>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">{children}</CardContent>
    </Card>
  )
}

function Numero({ valor, detalhe }: { valor: number; detalhe?: string }) {
  return (
    <div>
      <p className="text-4xl font-semibold tabular-nums">{valor}</p>
      <p className="min-h-5 text-sm text-muted-foreground">{detalhe}</p>
    </div>
  )
}

type Ponto = { dia: string; valor: number; partes?: [string, number][] }

function Barras({ pontos, unidade, rotulo }: { pontos: Ponto[]; unidade: string; rotulo?: string }) {
  const maior = Math.max(1, ...pontos.map((p) => p.valor))
  return (
    <div>
      {rotulo && <p className="mb-1 text-xs text-muted-foreground">{rotulo}</p>}
      <div className="flex h-12 items-end gap-1">
        {pontos.map((p, i) => (
          <Tooltip key={p.dia} delayDuration={0}>
            <TooltipTrigger asChild>
              {/* a coluna inteira responde ao mouse, inclusive nos dias zerados */}
              <div className="group flex h-full flex-1 items-end rounded-sm outline-none" tabIndex={0} aria-label={`${dm(p.dia)}: ${p.valor} ${unidade}`}>
                <div
                  className={cn(
                    'w-full rounded-sm transition-colors',
                    i === pontos.length - 1 ? 'bg-primary group-hover:bg-primary/80 group-focus:bg-primary/80' : 'bg-primary/30 group-hover:bg-primary/60 group-focus:bg-primary/60',
                  )}
                  style={{ height: p.valor ? `${Math.max(8, (p.valor / maior) * 100)}%` : '2px' }}
                />
              </div>
            </TooltipTrigger>
            <TooltipContent className="min-w-36 border bg-popover p-3 text-popover-foreground shadow-md">
              <p className="text-muted-foreground first-letter:uppercase">{format(parseISO(p.dia), 'EEEE, dd/MM', { locale: ptBR })}</p>
              <p className="mt-1 flex items-baseline gap-1.5">
                <span className="text-2xl font-semibold tabular-nums">{p.valor}</span>
                <span className="text-muted-foreground">{unidade}</span>
              </p>
              {p.partes?.map(([nomeParte, v]) => (
                <p key={nomeParte} className="flex justify-between gap-4">
                  <span className="text-muted-foreground">{nomeParte}</span>
                  <span className="tabular-nums">{v}</span>
                </p>
              ))}
            </TooltipContent>
          </Tooltip>
        ))}
      </div>
    </div>
  )
}

function Fila({ titulo, itens }: { titulo: string; itens: Pendencia[] }) {
  const [aberta, setAberta] = useState(false)
  return (
    <div className="border-b pb-2 text-sm">
      <button type="button" className="flex w-full items-center justify-between text-left" aria-expanded={aberta} onClick={() => setAberta(!aberta)}>
        <span className="text-muted-foreground">{titulo}</span>
        <span className="text-2xl font-semibold tabular-nums">{itens.length}</span>
      </button>
      {aberta && (
        <div className="mt-2 max-h-56 space-y-1 overflow-y-auto">
          {itens.map((i) => (
            <Link key={i.id} to={`/oportunidades?oportunidade=${i.id}`} className="block rounded border p-2 hover:border-primary/40">
              <span className="font-medium">{i.nome}</span>
              {i.data && <span className="text-xs text-muted-foreground"> · {dm(i.data.slice(0, 10))}</span>}
              {i.acao && <span className="block text-xs text-muted-foreground">{i.acao}</span>}
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
