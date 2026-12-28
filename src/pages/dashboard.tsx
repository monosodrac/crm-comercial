import { useEffect, useMemo, useState } from 'react'
import { differenceInCalendarDays, format, startOfToday, subDays } from 'date-fns'
import { Info, Loader2 } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import type { Indicador } from '@/types/db'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { CampoData } from '@/components/ui/campo-data'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { PainelDiario, type DadosPainel } from '@/components/painel/painel-diario'
import { nome } from '@/lib/nomes-indicadores'
import { comparacao, intervalo, metaDoPeriodo, PERIODOS, type Periodo } from '@/lib/periodos'

// Indicadores em destaque na revisão semanal (mesmas definições do relatório: função crm.indicadores_periodo)
const DESTAQUE = ['leads_trabalhados', 'conversas_decisor', 'reunioes', 'novos_leads']
// carteira e demais contagens ficam na aba Indicadores; vencidas, na aba Dia

const iso = (d: Date) => format(d, 'yyyy-MM-dd')

type Abordagens = { enviadas: number; limite_min: number; limite_max: number; meta_semanal: number | null }
type MetaAbordagens = 'dia' | 'semana' | null

export function DashboardPage() {
  return (
    <div className="mx-auto max-w-7xl space-y-4 p-6">
      <h1 className="text-xl font-semibold">Painel comercial</h1>
      <Tabs defaultValue="dia">
        <TabsList>
          <TabsTrigger value="dia">Dia</TabsTrigger>
          <TabsTrigger value="periodo">Semana e período</TabsTrigger>
        </TabsList>
        <TabsContent value="dia" className="mt-4">
          <PainelDoDia />
        </TabsContent>
        <TabsContent value="periodo" className="mt-4">
          <PainelPeriodo />
        </TabsContent>
      </Tabs>
    </div>
  )
}

function PainelDoDia() {
  const [dia, setDia] = useState(iso(startOfToday()))
  const [dados, setDados] = useState<(DadosPainel & { chave: string }) | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    let cancelado = false
    const ler = async () => {
      const { data, error } = await supabase.rpc('painel_diario', { p_dia: dia })
      if (cancelado) return
      setErro(error?.message ?? null)
      if (data) setDados({ ...(data as DadosPainel), chave: dia })
    }
    void ler()
    const relogio = setInterval(() => void ler(), 60_000)
    return () => {
      cancelado = true
      clearInterval(relogio)
    }
  }, [dia])

  return (
    <div className="space-y-4">
      <CampoData className="ml-auto w-40" value={dia} onChange={(v) => v && setDia(v)} />
      {erro && <p className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">{erro}</p>}
      {dados?.chave === dia ? <PainelDiario dados={dados} /> : !erro && <Loader2 className="mx-auto h-6 w-6 animate-spin text-muted-foreground" />}
    </div>
  )
}

function PainelPeriodo() {
  const [periodo, setPeriodo] = useState<Periodo>('semana')
  const [de, setDe] = useState(iso(subDays(startOfToday(), 6)))
  const [ate, setAte] = useState(iso(startOfToday()))
  const [dia, setDia] = useState(iso(startOfToday()))
  const { ini, fim } = useMemo(() => intervalo(periodo, de, ate, dia, startOfToday()), [periodo, de, ate, dia])
  const dias = differenceInCalendarDays(fim, ini) + 1
  const { ini: antIni, fim: antFim } = comparacao(periodo, { ini, fim })
  const [atual, setAtual] = useState<Indicador[] | null>(null)
  const [anterior, setAnterior] = useState<Indicador[] | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  // desfechos por resultado e repasses do agente no período
  const [extra, setExtra] = useState<{ desfechos: { item: string; valor: number }[]; repasses: number | null }>({ desfechos: [], repasses: null })
  useEffect(() => {
    let cancelado = false
    const p = { p_ini: iso(ini), p_fim: iso(fim) }
    void Promise.all([supabase.rpc('detalhes_periodo', p), supabase.rpc('agente_periodo', p)]).then(([d, a]) => {
      if (cancelado) return
      const linhas = (d.data ?? []) as { grupo: string; item: string; valor: number }[]
      setExtra({
        desfechos: linhas.filter((x) => x.grupo === 'desfechos_por_grupo_e_motivo'),
        repasses: ((a.data ?? []) as { chave: string; valor: number }[]).find((x) => x.chave === 'passados_humano')?.valor ?? null,
      })
    })
    return () => {
      cancelado = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [iso(ini), iso(fim)])

  useEffect(() => {
    let cancelado = false
    setAtual(null)
    ;(async () => {
      const [a, b] = await Promise.all([
        supabase.rpc('indicadores_periodo', { p_ini: iso(ini), p_fim: iso(fim) }),
        supabase.rpc('indicadores_periodo', { p_ini: iso(antIni), p_fim: iso(antFim) }),
      ])
      if (cancelado) return
      setErro(a.error?.message ?? b.error?.message ?? null)
      setAtual((a.data ?? []) as Indicador[])
      setAnterior((b.data ?? []) as Indicador[])
    })()
    return () => {
      cancelado = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [iso(ini), iso(fim), iso(antIni), iso(antFim)])

  // primeiras abordagens do período (migração 036)
  const chavePeriodo = `${iso(ini)}:${iso(fim)}`
  const [abordagens, setAbordagens] = useState<(Abordagens & { chave: string }) | null>(null)
  useEffect(() => {
    let cancelado = false
    supabase.rpc('primeiras_abordagens', { p_ini: iso(ini), p_fim: iso(fim) }).then(({ data, error }) => {
      const linha = error ? undefined : (data as Abordagens[] | null)?.[0]
      if (!cancelado) setAbordagens(linha ? { ...linha, chave: chavePeriodo } : null)
    })
    return () => {
      cancelado = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chavePeriodo])
  // meta do dia, da semana ou nenhuma, conforme o período
  const metaAbordagens: MetaAbordagens = metaDoPeriodo(periodo, { ini, fim })

  const antPor = new Map((anterior ?? []).map((i) => [i.chave, i.valor]))
  const destaque = (atual ?? []).filter((i) => DESTAQUE.includes(i.chave)).sort((a, b) => DESTAQUE.indexOf(a.chave) - DESTAQUE.indexOf(b.chave))
  const valor = (chave: string) => (atual ?? []).find((i) => i.chave === chave)?.valor ?? 0
  const porResultado = ['ganha', 'perdida', 'descartada'].map((g) => ({
    g,
    n: extra.desfechos.filter((d) => d.item.startsWith(g)).reduce((t, d) => t + Number(d.valor), 0),
  }))

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <p className="text-sm text-muted-foreground">
            {dias === 1 ? format(ini, 'dd/MM/yyyy') : `${format(ini, 'dd/MM/yyyy')} a ${format(fim, 'dd/MM/yyyy')}`} · comparado com{' '}
            {iso(antIni) === iso(antFim) ? format(antIni, 'dd/MM/yyyy') : `${format(antIni, 'dd/MM/yyyy')} a ${format(antFim, 'dd/MM/yyyy')}`}
            {iso(fim) >= iso(startOfToday()) && <span className="text-amber-600"> · inclui hoje, ainda em andamento</span>}
          </p>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {periodo === 'dia' && <CampoData className="w-40" value={dia} onChange={(v) => v && setDia(v)} />}
          {periodo === 'custom' && (
            <>
              <CampoData className="w-40" value={de} onChange={(v) => v && setDe(v)} />
              <CampoData className="w-40" value={ate} onChange={(v) => v && setAte(v)} />
            </>
          )}
          <Select value={periodo} onValueChange={(v) => setPeriodo(v as Periodo)}>
            <SelectTrigger className="w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(PERIODOS).map(([k, r]) => (
                <SelectItem key={k} value={k}>
                  {r}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {erro && <p className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">{erro}</p>}

      {abordagens?.chave === chavePeriodo && <CartaoAbordagens a={abordagens} meta={metaAbordagens} />}

      {!atual ? (
        <Loader2 className="mx-auto h-6 w-6 animate-spin text-muted-foreground" />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {destaque.map((i) => (
              <CartaoIndicador key={i.chave} i={i} anterior={antPor.get(i.chave)} />
            ))}
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Desfechos por resultado</CardDescription>
              </CardHeader>
              <CardContent className="flex gap-6">
                {porResultado.map((r) => (
                  <div key={r.g}>
                    <p className="text-2xl font-semibold tabular-nums">{r.n}</p>
                    <p className="text-xs text-muted-foreground">{r.g}s</p>
                  </div>
                ))}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Ligações da equipe</CardDescription>
              </CardHeader>
              <CardContent className="flex gap-6">
                {([['feitas', 'ligacoes'], ['atendidas', 'ligacoes_atendidas']] as const).map(([r, k]) => (
                  <div key={k}>
                    <p className="text-2xl font-semibold tabular-nums">{valor(k)}</p>
                    <p className="text-xs text-muted-foreground">{r} (antes: {antPor.get(k) ?? '—'})</p>
                  </div>
                ))}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Repassados pelo agente para a equipe</CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-semibold tabular-nums">{extra.repasses ?? '—'}</p>
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  )
}

function CartaoAbordagens({ a, meta }: { a: Abordagens; meta: MetaAbordagens }) {
  const alvo = meta === 'dia' ? a.limite_min : meta === 'semana' ? a.meta_semanal : null
  const limite = a.limite_min === a.limite_max ? `${a.limite_max}` : `${a.limite_min} a ${a.limite_max}`
  const pct = alvo ? Math.min(100, Math.round((a.enviadas / alvo) * 100)) : 0
  return (
    <Card>
      <CardHeader className={alvo ? 'pb-2' : undefined}>
        <CardDescription className="flex items-center gap-1.5">
          Primeiras abordagens
          <Tooltip>
            <TooltipTrigger>
              <Info className="h-3.5 w-3.5" />
            </TooltipTrigger>
            <TooltipContent className="max-w-xs">
              Saudações novas enviadas pelo disparador do agente no período escolhido, incluindo a saudação a um decisor
              indicado. Não conta respostas nem follow-ups. Um dia compara com a meta diária; até uma semana, com a meta
              semanal; períodos maiores não têm meta.
            </TooltipContent>
          </Tooltip>
        </CardDescription>
        <CardTitle className="text-3xl tabular-nums">
          {a.enviadas}{' '}
          {alvo && (
            <span className="text-sm font-normal text-muted-foreground">
              {meta === 'dia' ? `de ${limite} previstas no dia` : `de ${alvo} da meta semanal`}
            </span>
          )}
        </CardTitle>
      </CardHeader>
      {alvo && (
        <CardContent>
          <div className="h-1.5 rounded bg-muted">
            <div className={cn('h-1.5 rounded', pct >= 100 ? 'bg-emerald-500' : 'bg-primary')} style={{ width: `${pct}%` }} />
          </div>
        </CardContent>
      )}
    </Card>
  )
}

function CartaoIndicador({ i, anterior }: { i: Indicador; anterior?: number }) {
  const dif = anterior === undefined ? null : i.valor - anterior
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardDescription className="flex items-center gap-1.5">
          {nome(i.chave, i.rotulo)}
          <Tooltip>
            <TooltipTrigger>
              <Info className="h-3.5 w-3.5" />
            </TooltipTrigger>
            <TooltipContent className="max-w-xs">{i.definicao}</TooltipContent>
          </Tooltip>
        </CardDescription>
        <CardTitle className="text-3xl tabular-nums">{i.valor}</CardTitle>
      </CardHeader>
      <CardContent>
        <p className={cn('text-xs', dif === null || dif === 0 ? 'text-muted-foreground' : dif > 0 ? 'text-emerald-600' : 'text-amber-600')}>
          {dif === null ? '—' : dif === 0 ? 'igual ao período anterior' : `${dif > 0 ? '+' : ''}${dif} em relação ao período anterior (${anterior})`}
        </p>
      </CardContent>
    </Card>
  )
}
