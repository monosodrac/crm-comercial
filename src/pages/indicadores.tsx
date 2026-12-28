import { useEffect, useMemo, useState } from 'react'
import {
  addDays, differenceInCalendarDays, eachDayOfInterval, eachMonthOfInterval, endOfMonth, endOfYear, format, max, min, parseISO, startOfMonth,
  startOfToday, startOfWeek, startOfYear, subDays, subMonths, subWeeks, subYears,
} from 'date-fns'
import { Download, Info, Loader2 } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, Cell, LabelList, XAxis, YAxis } from 'recharts'
import { supabase } from '@/lib/supabase'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart'
import { CampoData } from '@/components/ui/campo-data'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'
import { nome } from '@/lib/nomes-indicadores'

// Aba "Indicadores": centraliza no CRM o que as planilhas de controle mostravam.
// Todos os números vêm de funções do banco (migração 018) com as mesmas definições do relatório semanal.

type Periodo = 'hoje' | 'ontem' | 'semana' | '4s' | '8s' | 'mes' | 'mes_passado' | 'ano' | 'ano_passado' | 'custom'
const PERIODOS: Record<Periodo, string> = {
  hoje: 'Hoje',
  ontem: 'Ontem',
  semana: 'Esta semana',
  '4s': 'Últimas 4 semanas',
  '8s': 'Últimas 8 semanas',
  mes: 'Este mês',
  mes_passado: 'Mês passado',
  ano: 'Este ano',
  ano_passado: 'Ano passado',
  custom: 'Personalizado',
}

type Semanal = { semana: string; ordem: number; chave: string; rotulo: string; definicao: string; valor: number }
type Meta = { semana: string; chave: string; rotulo_planilha: string; meta: number; unidade: string; realizado_planilha: string | null }
type Detalhe = { ordem: number; grupo: string; item: string; valor: number }
type Funil = { etapa: string; ordem: number; grupo: string; prospeccao: string; oportunidades: number }
type Transicao = { de: string; para: string; quantidade: number }
type Agente = { ordem: number; chave: string; rotulo: string; definicao: string; valor: number }
type Qualidade = { ordem: number; item: string; quantidade: number; total: number }
type Indicador = { chave: string; rotulo: string; definicao: string; valor: number }

// linhas da tabela "semana a semana": as principais e, sob demanda, o detalhe
const PRINCIPAIS = ['novos_leads', 'leads_trabalhados', 'whatsapps_enviados', 'respostas_recebidas', 'conversas_efetivas', 'conversas_decisor', 'ligacoes', 'ligacoes_atendidas', 'reunioes', 'desfechos']
const DETALHE = ['atividades', 'emails_enviados', 'contratos', 'mudancas_etapa']

// lacunas que travam a operação primeiro; e-mail por último
const PRIORIDADE = ['Abertas sem data da próxima ação', 'Interações sem executor identificado', 'Encerradas sem motivo padronizado']
const ULTIMA = 'Abertas sem e-mail do contato'

const iso = (d: Date) => format(d, 'yyyy-MM-dd')
const segunda = (d: Date) => startOfWeek(d, { weekStartsOn: 1 })
const DIAS_SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

function intervalo(p: Periodo, de: string, ate: string) {
  const hoje = startOfToday()
  if (p === 'hoje') return { ini: hoje, fim: hoje }
  if (p === 'ontem') return { ini: subDays(hoje, 1), fim: subDays(hoje, 1) }
  if (p === 'semana') return { ini: segunda(hoje), fim: hoje }
  if (p === '4s') return { ini: subWeeks(segunda(hoje), 3), fim: hoje }
  if (p === '8s') return { ini: subWeeks(segunda(hoje), 7), fim: hoje }
  if (p === 'mes') return { ini: startOfMonth(hoje), fim: hoje }
  if (p === 'mes_passado') return { ini: startOfMonth(subMonths(hoje, 1)), fim: endOfMonth(subMonths(hoje, 1)) }
  if (p === 'ano') return { ini: startOfYear(hoje), fim: hoje }
  if (p === 'ano_passado') return { ini: startOfYear(subYears(hoje, 1)), fim: endOfYear(subYears(hoje, 1)) }
  return { ini: parseISO(de), fim: parseISO(ate) }
}

function baixarCsv(nome: string, linhas: (string | number | null | undefined)[][]) {
  const esc = (v: string | number | null | undefined) => {
    const t = v === null || v === undefined ? '' : String(v)
    return /[;"\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t
  }
  const csv = '﻿' + linhas.map((l) => l.map(esc).join(';')).join('\n')
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `${nome}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

function BotaoCsv({ onClick }: { onClick: () => void }) {
  return (
    <Button variant="ghost" size="sm" className="h-7 gap-1 text-xs text-muted-foreground" onClick={onClick}>
      <Download className="h-3.5 w-3.5" /> CSV
    </Button>
  )
}

function Dica({ texto }: { texto: string }) {
  return (
    <Tooltip>
      <TooltipTrigger>
        <Info className="h-3.5 w-3.5 text-muted-foreground" />
      </TooltipTrigger>
      <TooltipContent className="max-w-xs">{texto}</TooltipContent>
    </Tooltip>
  )
}

function Barras({ itens }: { itens: { item: string; valor: number }[] }) {
  const max = Math.max(1, ...itens.map((i) => i.valor))
  if (!itens.length) return <p className="text-sm text-muted-foreground">Nada no período.</p>
  return (
    <div className="space-y-2">
      {itens.map((i) => (
        <div key={i.item} className="text-sm">
          <div className="flex justify-between gap-2">
            <span className="truncate text-muted-foreground" title={i.item}>
              {i.item}
            </span>
            <span className="tabular-nums">{i.valor}</span>
          </div>
          <div className="mt-1 h-1.5 rounded bg-muted">
            <div className="h-1.5 rounded bg-primary" style={{ width: `${(i.valor / max) * 100}%` }} />
          </div>
        </div>
      ))}
    </div>
  )
}

export function IndicadoresPage() {
  const [periodo, setPeriodo] = useState<Periodo>('4s')
  const [de, setDe] = useState(iso(subWeeks(segunda(startOfToday()), 3)))
  const [ate, setAte] = useState(iso(startOfToday()))
  const { ini, fim } = useMemo(() => intervalo(periodo, de, ate), [periodo, de, ate])
  const diario = iso(ini) === iso(fim)
  // granularidade da evolução pelo tamanho do intervalo: 1 a 3 dias hora a hora,
  // 4 a 14 dias dia a dia, 15 dias ou mais semana a semana
  const nDias = differenceInCalendarDays(fim, ini) + 1
  // visões de ano (e intervalos acima de 6 meses) agrupam por mês, na tabela e no gráfico
  const mensal = !diario && (periodo === 'ano' || periodo === 'ano_passado' || nDias > 184)
  const modoFino: 'hora' | 'dia' | null = mensal ? null : nDias <= 3 ? 'hora' : nDias <= 14 ? 'dia' : null
  const rotuloColuna = (s: string) => (mensal ? `${MESES[parseISO(s).getMonth()]}/${s.slice(2, 4)}` : format(parseISO(s), 'dd/MM'))

  const [semanal, setSemanal] = useState<Semanal[] | null>(null)
  const [detalhes, setDetalhes] = useState<Detalhe[]>([])
  const [transicoes, setTransicoes] = useState<Transicao[]>([])
  const [agente, setAgente] = useState<Agente[]>([])
  const [metas, setMetas] = useState<Meta[]>([])
  const [funil, setFunil] = useState<Funil[]>([])
  const [qualidade, setQualidade] = useState<Qualidade[]>([])
  const [erro, setErro] = useState<string | null>(null)
  const [semanaMeta, setSemanaMeta] = useState<string>('')
  const [realizadoMeta, setRealizadoMeta] = useState<Indicador[]>([])
  const [linha, setLinha] = useState('leads_trabalhados')
  const [comDetalhe, setComDetalhe] = useState(false)
  // evolução detalhada: por dia (Esta semana) ou por hora (Hoje e Ontem)
  const [fino, setFino] = useState<{ pontos: { rotulo: string; v: Record<string, number> }[]; semHora: Record<string, number>; dias: string[] } | null>(null)

  // dados que não dependem do período
  useEffect(() => {
    ;(async () => {
      const [m, f, q] = await Promise.all([
        supabase.from('metas_semana').select('*').order('semana', { ascending: false }),
        supabase.rpc('funil_por_origem'),
        supabase.rpc('qualidade_dados'),
      ])
      const e = m.error ?? f.error ?? q.error
      if (e) setErro(e.message)
      const ms = (m.data ?? []) as Meta[]
      setMetas(ms)
      setFunil((f.data ?? []) as Funil[])
      setQualidade((q.data ?? []) as Qualidade[])
      const atual = iso(segunda(startOfToday()))
      setSemanaMeta(ms.some((x) => x.semana === atual) ? atual : (ms[0]?.semana ?? ''))
    })()
  }, [])

  // dados do período
  useEffect(() => {
    let cancelado = false
    setSemanal(null)
    ;(async () => {
      const p = { p_ini: iso(ini), p_fim: iso(fim) }
      const [s, d, t, a] = await Promise.all([
        // um dia só: valores do próprio dia (a função semanal soma a semana inteira)
        diario
          ? supabase.rpc('indicadores_periodo', p).then((r) => ({ ...r, data: (r.data ?? []).map((x: Indicador) => ({ ...x, semana: iso(ini) })) }))
          : mensal
            ? Promise.all(
                // um total por mês, recortado ao intervalo escolhido
                eachMonthOfInterval({ start: ini, end: fim }).map(async (m) => {
                  const r = await supabase.rpc('indicadores_periodo', { p_ini: iso(max([m, ini])), p_fim: iso(min([endOfMonth(m), fim])) })
                  return { error: r.error, data: ((r.data ?? []) as Indicador[]).map((x) => ({ ...x, semana: iso(m) })) }
                }),
              ).then((rs) => ({ error: rs.find((r) => r.error)?.error ?? null, data: rs.flatMap((r) => r.data) }))
            : supabase.rpc('indicadores_semanais', p),
        supabase.rpc('detalhes_periodo', p),
        supabase.rpc('transicoes_etapa', p),
        supabase.rpc('agente_periodo', p),
      ])
      if (cancelado) return
      const e = s.error ?? d.error ?? t.error ?? a.error
      setErro(e ? e.message : null)
      setSemanal((s.data ?? []) as Semanal[])
      setDetalhes((d.data ?? []) as Detalhe[])
      setTransicoes((t.data ?? []) as Transicao[])
      setAgente((a.data ?? []) as Agente[])
    })()
    return () => {
      cancelado = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [iso(ini), iso(fim), mensal])

  // evolução por hora (um dia) ou por dia (esta semana), com as mesmas definições
  useEffect(() => {
    let cancelado = false
    setFino(null)
    if (!modoFino) return
    ;(async () => {
      if (modoFino === 'dia') {
        const dias = eachDayOfInterval({ start: ini, end: fim })
        const rs = await Promise.all(dias.map((d) => supabase.rpc('indicadores_periodo', { p_ini: iso(d), p_fim: iso(d) })))
        if (cancelado) return
        setFino({
          pontos: dias.map((d, n) => ({
            rotulo: `${DIAS_SEMANA[d.getDay()]} ${format(d, 'dd/MM')}`,
            v: Object.fromEntries(((rs[n].data ?? []) as Indicador[]).map((i) => [i.chave, Number(i.valor)])),
          })),
          semHora: {},
          dias: [],
        })
      } else {
        // hora a hora, podendo abranger de 1 a 3 dias: uma consulta por dia, mesma faixa de horas em todos
        const dias = eachDayOfInterval({ start: ini, end: fim })
        const umDia = dias.length === 1
        const rs = await Promise.all(dias.map((d) => supabase.rpc('indicadores_por_hora', { p_dia: iso(d) })))
        if (cancelado) return
        const semHora: Record<string, number> = {}
        const porDia = rs.map((r) => {
          const linhas = (r.data ?? []) as { hora: number | null; chave: string; valor: number }[]
          const m = new Map<number, Record<string, number>>()
          for (const l of linhas) {
            if (l.hora === null) semHora[l.chave] = (semHora[l.chave] ?? 0) + Number(l.valor)
            else m.set(l.hora, { ...(m.get(l.hora) ?? {}), [l.chave]: Number(l.valor) })
          }
          return m
        })
        // faixa única (8h a 18h, alargada se houver atividade fora disso em qualquer dia)
        const todas = porDia.flatMap((m) => [...m.keys()])
        const de = Math.min(8, ...todas)
        const ate = Math.max(18, ...todas)
        const pontos: { rotulo: string; v: Record<string, number> }[] = []
        dias.forEach((_, n) => {
          for (let h = de; h <= ate; h++) pontos.push({ rotulo: `${h}h`, v: porDia[n].get(h) ?? {} })
        })
        setFino({ pontos, semHora, dias: umDia ? [] : dias.map((d) => format(d, 'dd/MM')) })
      }
    })()
    return () => {
      cancelado = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modoFino, iso(ini), iso(fim)])

  // realizado (do CRM) da semana das metas
  useEffect(() => {
    if (!semanaMeta) return
    const s = parseISO(semanaMeta)
    supabase
      .rpc('indicadores_periodo', { p_ini: semanaMeta, p_fim: iso(addDays(s, 6)) })
      .then(({ data }) => setRealizadoMeta((data ?? []) as Indicador[]))
  }, [semanaMeta])

  const semanas = useMemo(() => [...new Set((semanal ?? []).map((s) => s.semana))].sort(), [semanal])
  const porChave = useMemo(() => {
    const m = new Map<string, { rotulo: string; definicao: string; valores: Map<string, number> }>()
    for (const s of semanal ?? []) {
      if (!m.has(s.chave)) m.set(s.chave, { rotulo: s.rotulo, definicao: s.definicao, valores: new Map() })
      m.get(s.chave)!.valores.set(s.semana, s.valor)
    }
    return m
  }, [semanal])
  // coluna que ainda não fechou (ou cortada pelo intervalo escolhido) não se compara com as inteiras
  const hojeIso = iso(startOfToday())
  const parcial = (s: string) => {
    if (diario) return iso(ini) === hojeIso
    const comeco = parseISO(s)
    const final = mensal ? endOfMonth(comeco) : addDays(comeco, 6)
    return iso(final) >= hojeIso || iso(final) > iso(fim) || s < iso(ini)
  }
  const temParcial = semanas.some(parcial)
  const serie = fino
    ? fino.pontos.map((p) => ({ rotulo: p.rotulo, valor: p.v[linha] ?? 0, parcial: false }))
    : semanas.map((s) => ({
        rotulo: rotuloColuna(s) + (parcial(s) ? ' (parcial)' : ''),
        valor: porChave.get(linha)?.valores.get(s) ?? 0,
        parcial: parcial(s),
      }))
  const semHoraLinha = fino?.semHora[linha] ?? 0
  const nomeLinha = nome(linha, porChave.get(linha)?.rotulo ?? 'Valor')
  const serieConfig = { valor: { label: nomeLinha, color: 'hsl(var(--chart-1))' } } satisfies ChartConfig
  // linha sem nenhum valor no período não ocupa espaço
  const temValor = (c: string) => [...(porChave.get(c)?.valores.values() ?? [])].some((v) => Number(v) > 0)
  const linhas = [...PRINCIPAIS, ...(comDetalhe ? DETALHE : [])].filter((c) => porChave.has(c) && temValor(c))
  const semValor = [...PRINCIPAIS, ...DETALHE].filter((c) => porChave.has(c) && !temValor(c))

  const semanasMeta = [...new Set(metas.map((m) => m.semana))]
  const metasDaSemana = metas.filter((m) => m.semana === semanaMeta)
  const realPor = new Map(realizadoMeta.map((i) => [i.chave, i.valor]))

  const doGrupo = (g: string) => detalhes.filter((d) => d.grupo === g)
  const semOrigem = (t: string) => t.replace(/^(outbound|inbound|não informada): /, '')
  const semNota = (t: string) => t.replace(' (pela descrição)', '')
  const nichos = new Map<string, { novos: number; trabalhados: number; descricao: number }>()
  const somaNicho = (item: string, campo: 'novos' | 'trabalhados', valor: number) => {
    const chave = semNota(semOrigem(item))
    const n = nichos.get(chave) ?? { novos: 0, trabalhados: 0, descricao: 0 }
    n[campo] += Number(valor)
    if (campo === 'trabalhados' && item.includes('(pela descrição)')) n.descricao += Number(valor)
    nichos.set(chave, n)
  }
  doGrupo('novos_leads_por_nicho_efetivo').forEach((d) => somaNicho(d.item, 'novos', d.valor))
  doGrupo('leads_trabalhados_por_nicho_efetivo').forEach((d) => somaNicho(d.item, 'trabalhados', d.valor))
  const tabelaNichos = [...nichos].sort((a, b) => b[1].trabalhados - a[1].trabalhados || b[1].novos - a[1].novos)
  const lacunas = [...qualidade].sort((a, b) => {
    const peso = (i: string) => (i === ULTIMA ? 99 : PRIORIDADE.includes(i) ? PRIORIDADE.indexOf(i) : 10)
    return peso(a.item) - peso(b.item)
  })
  const origens = [...new Set(funil.map((f) => f.prospeccao))].filter((o) => funil.some((f) => f.prospeccao === o && f.oportunidades > 0))
  const etapasFunil = [...new Map(funil.map((f) => [f.etapa, f])).values()].sort((a, b) => a.ordem - b.ordem)

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-6">
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <h1 className="text-xl font-semibold">Indicadores</h1>
          <p className="text-sm text-muted-foreground">
            {format(ini, 'dd/MM/yyyy')} a {format(fim, 'dd/MM/yyyy')}
          </p>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {periodo === 'custom' && (
            <>
              <CampoData className="w-40" value={de} onChange={(v) => v && setDe(v)} />
              <CampoData className="w-40" value={ate} onChange={(v) => v && setAte(v)} />
            </>
          )}
          <Select value={periodo} onValueChange={(v) => setPeriodo(v as Periodo)}>
            <SelectTrigger className="w-48">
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

      {!semanal ? (
        <Loader2 className="mx-auto h-6 w-6 animate-spin text-muted-foreground" />
      ) : (
        <>
          {/* semana a semana */}
          <Card>
            <CardHeader className="flex-row items-start justify-between gap-2 space-y-0">
              <div>
                <CardTitle className="text-base">{diario ? 'No dia' : mensal ? 'Mês a mês' : 'Semana a semana'}</CardTitle>
                <CardDescription>
                  {diario
                    ? `Valores de ${format(ini, 'dd/MM/yyyy')}${iso(ini) === hojeIso ? ', dia ainda em andamento' : ''}.`
                    : mensal
                      ? 'Total de cada mês dentro do período.'
                      : 'Semanas de segunda a domingo.'}
                  {!diario && temParcial && ' Coluna marcada como parcial não fechou: não compare com as inteiras.'}
                </CardDescription>
              </div>
              <BotaoCsv
                onClick={() =>
                  baixarCsv(mensal ? 'indicadores-mes-a-mes' : 'indicadores-semana-a-semana', [
                    ['Indicador', ...semanas.map((s) => (mensal ? rotuloColuna(s) : format(parseISO(s), 'dd/MM/yyyy')))],
                    ...[...PRINCIPAIS, ...DETALHE].filter((c) => porChave.has(c)).map((c) => [
                      nome(c, porChave.get(c)!.rotulo),
                      ...semanas.map((s) => porChave.get(c)!.valores.get(s) ?? 0),
                    ]),
                  ])
                }
              />
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-xs text-muted-foreground">
                      <th className="py-2 pr-4 font-medium">Indicador</th>
                      {semanas.map((s) => (
                        <th key={s} className="px-2 py-2 text-right font-medium">
                          {rotuloColuna(s)}
                          {parcial(s) && <span className="block font-normal text-amber-600">parcial</span>}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {linhas.map((c) => {
                      const r = porChave.get(c)!
                      return (
                        <tr
                          key={c}
                          className={cn('cursor-pointer border-b hover:bg-muted/50', linha === c && 'bg-muted/50')}
                          onClick={() => setLinha(c)}
                        >
                          <td className="py-1.5 pr-4">
                            <span className="flex items-center gap-1.5">
                              {nome(c, r.rotulo)} <Dica texto={r.definicao} />
                            </span>
                          </td>
                          {semanas.map((s) => (
                            <td key={s} className={cn('px-2 py-1.5 text-right tabular-nums', parcial(s) && 'text-muted-foreground')}>
                              {r.valores.get(s) ?? 0}
                            </td>
                          ))}
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
                <div className="mt-2 flex flex-wrap items-center gap-x-3 text-xs text-muted-foreground">
                  <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => setComDetalhe(!comDetalhe)}>
                    {comDetalhe ? 'Esconder detalhe' : 'Mostrar detalhe'}
                  </Button>
                  {semValor.length > 0 && <span>Zerados no período: {semValor.map((c) => nome(c, porChave.get(c)!.rotulo)).join(', ')}.</span>}
                </div>
              </div>
              <div>
                <p className="mb-2 text-sm text-muted-foreground">
                  Evolução{modoFino === 'hora' ? ' hora a hora' : modoFino === 'dia' ? ' dia a dia' : ''}:{' '}
                  <span className="font-medium text-foreground">{nomeLinha}</span> (clique numa linha da tabela para
                  trocar)
                  {semHoraLinha > 0 && ` · ${semHoraLinha} sem horário registrado, fora do gráfico`}
                </p>
                <ChartContainer config={serieConfig} className="h-56 w-full">
                  <BarChart data={serie} margin={{ left: 4, right: 16, top: 20 }}>
                    <CartesianGrid vertical={false} />
                    <XAxis dataKey="rotulo" tickLine={false} axisLine={false} fontSize={12} />
                    <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={32} fontSize={12} />
                    <ChartTooltip content={<ChartTooltipContent />} />
                    <Bar dataKey="valor" radius={3} fill="var(--color-valor)">
                      {serie.map((p, n) => (
                        <Cell key={n} fillOpacity={p.parcial ? 0.35 : 1} />
                      ))}
                      {serie.length <= 14 && <LabelList dataKey="valor" position="top" className="fill-foreground" fontSize={12} />}
                    </Bar>
                  </BarChart>
                </ChartContainer>
                {fino && fino.dias.length > 0 && (
                  // uma faixa de dia por baixo das horas, centralizada em cada grupo (as horas ficam só com o número)
                  <div className="flex pl-9 pr-4">
                    {fino.dias.map((d) => (
                      <div key={d} className="flex-1 text-center text-xs font-medium text-muted-foreground">
                        {d}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* detalhes */}
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            <Card className="md:col-span-2 lg:col-span-1">
              <CardHeader className="flex-row items-start justify-between gap-2 space-y-0 pb-3">
                <div>
                  <CardTitle className="text-sm">Leads por nicho</CardTitle>
                  <CardDescription className="text-xs">Cadastrados e trabalhados no período</CardDescription>
                </div>
                <BotaoCsv onClick={() => baixarCsv('leads-por-nicho', [['Nicho', 'Novos', 'Trabalhados', 'Classificados pela descrição'], ...tabelaNichos.map(([k, n]) => [k, n.novos, n.trabalhados, n.descricao])])} />
              </CardHeader>
              <CardContent>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-xs text-muted-foreground">
                      <th className="py-1 font-medium">Nicho</th>
                      <th className="px-2 py-1 text-right font-medium">Novos</th>
                      <th className="py-1 text-right font-medium">Trabalhados</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tabelaNichos.map(([k, n]) => (
                      <tr key={k} className="border-b" title={n.descricao ? `${n.descricao} classificados pela descrição` : undefined}>
                        <td className="py-1">{k}</td>
                        <td className="px-2 py-1 text-right tabular-nums">{n.novos}</td>
                        <td className="py-1 text-right tabular-nums">{n.trabalhados}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm">Desfechos</CardTitle>
                <CardDescription className="text-xs">Ganhos, perdas e descartes por motivo, pela data da decisão</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <Barras itens={doGrupo('desfechos_por_grupo_e_motivo')} />
                {doGrupo('desfechos_padronizacao').length > 0 && (
                  <p className="text-xs text-muted-foreground">
                    Registro: {doGrupo('desfechos_padronizacao').map((d) => `${d.valor} com ${d.item}`).join(', ')}.
                  </p>
                )}
              </CardContent>
            </Card>

            {(['atividade_por_canal', 'atividade_por_executor'] as const).map((g) => (
              <Card key={g}>
                <CardHeader className="flex-row items-start justify-between gap-2 space-y-0 pb-3">
                  <div>
                    <CardTitle className="text-sm">{g === 'atividade_por_canal' ? 'Atividades por canal' : 'Atividades por quem executou'}</CardTitle>
                    <CardDescription className="text-xs">
                      {g === 'atividade_por_canal' ? 'Envios, respostas e ligações no período' : '"não identificado": WhatsApp compartilhado sem registro de quem fez'}
                    </CardDescription>
                  </div>
                  <BotaoCsv onClick={() => baixarCsv(g, [['Item', 'Quantidade'], ...doGrupo(g).map((i) => [i.item, i.valor])])} />
                </CardHeader>
                <CardContent>
                  <Barras itens={doGrupo(g)} />
                </CardContent>
              </Card>
            ))}

            {/* agente */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm">Agente de prospecção (Lia IA)</CardTitle>
                <CardDescription className="text-xs">No período, sem os leads de teste</CardDescription>
              </CardHeader>
              <CardContent className="space-y-1.5">
                {agente.map((a) => (
                  <div key={a.chave} className="flex items-center justify-between border-b py-1 text-sm">
                    <span className="flex items-center gap-1.5 text-muted-foreground">
                      {nome(a.chave, a.rotulo)} <Dica texto={a.definicao} />
                    </span>
                    <span className="tabular-nums">{a.valor}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            {/* funil por origem */}
            <Card>
              <CardHeader className="flex-row items-start justify-between gap-2 space-y-0">
                <div>
                  <CardTitle className="text-base">Carteira por etapa e origem</CardTitle>
                  <CardDescription>Fotografia de agora; não muda com o período.</CardDescription>
                </div>
                <BotaoCsv
                  onClick={() =>
                    baixarCsv('carteira-por-origem', [
                      ['Etapa', ...origens],
                      ...etapasFunil.map((e) => [
                        e.etapa,
                        ...origens.map((o) => funil.find((f) => f.etapa === e.etapa && f.prospeccao === o)?.oportunidades ?? 0),
                      ]),
                    ])
                  }
                />
              </CardHeader>
              <CardContent>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-xs text-muted-foreground">
                      <th className="py-2 font-medium">Etapa</th>
                      {origens.map((o) => (
                        <th key={o} className="px-2 py-2 text-right font-medium capitalize">
                          {o}
                        </th>
                      ))}
                      <th className="py-2 pl-2 text-right font-medium">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {etapasFunil.map((e) => {
                      const vals = origens.map((o) => funil.find((f) => f.etapa === e.etapa && f.prospeccao === o)?.oportunidades ?? 0)
                      return (
                        <tr key={e.etapa} className="border-b">
                          <td className="py-1.5">{e.etapa}</td>
                          {vals.map((v, i) => (
                            <td key={i} className="px-2 py-1.5 text-right tabular-nums">
                              {v}
                            </td>
                          ))}
                          <td className="py-1.5 pl-2 text-right font-medium tabular-nums">{vals.reduce((a, b) => a + b, 0)}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </CardContent>
            </Card>

            {/* transições */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Mudanças de etapa no período</CardTitle>
                <CardDescription>Histórico de etapas disponível a partir de 30/11/2026.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-1.5">
                {transicoes.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Nenhuma mudança registrada no período.</p>
                ) : (
                  transicoes.map((t) => (
                    <div key={t.de + t.para} className="flex items-center justify-between border-b py-1 text-sm">
                      <span className="text-muted-foreground">
                        {t.de} → <span className="text-foreground">{t.para}</span>
                      </span>
                      <span className="tabular-nums">{t.quantidade}</span>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>

          {/* qualidade */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Qualidade dos dados</CardTitle>
              <CardDescription>Fotografia de agora, na ordem do que mais trava a operação.</CardDescription>
            </CardHeader>
            <CardContent>
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs text-muted-foreground">
                    <th className="py-1 font-medium">Lacuna</th>
                    <th className="px-2 py-1 text-right font-medium">Faltando</th>
                    <th className="px-2 py-1 text-right font-medium">De</th>
                    <th className="py-1 text-right font-medium">%</th>
                  </tr>
                </thead>
                <tbody>
                  {lacunas.map((q) => (
                    <tr key={q.item} className={cn('border-b', q.item === ULTIMA && 'text-muted-foreground')}>
                      <td className="py-1.5">{q.item}</td>
                      <td className="px-2 py-1.5 text-right tabular-nums">{q.quantidade}</td>
                      <td className="px-2 py-1.5 text-right tabular-nums">{q.total}</td>
                      <td className="py-1.5 text-right tabular-nums">{q.total ? Math.round((q.quantidade / q.total) * 100) : 0}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </>
      )}

      {/* planejado x realizado: metas semanais, fora do topo */}
      <details className="rounded-lg border p-3">
        <summary className="cursor-pointer text-sm text-muted-foreground">Metas semanais antigas</summary>
      <Card className="mt-3">
        <CardHeader className="flex-row flex-wrap items-start justify-between gap-2 space-y-0">
          <div>
            <CardTitle className="text-base">Planejado × realizado</CardTitle>
            <CardDescription>Metas copiadas da planilha de controle antiga. Não refletem a operação atual: servem só de histórico.</CardDescription>
          </div>
          {semanasMeta.length > 0 && (
            <Select value={semanaMeta} onValueChange={setSemanaMeta}>
              <SelectTrigger className="w-56">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {semanasMeta.map((s) => (
                  <SelectItem key={s} value={s}>
                    Semana de {format(parseISO(s), 'dd/MM')} a {format(addDays(parseISO(s), 4), 'dd/MM')}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </CardHeader>
        <CardContent>
          {metasDaSemana.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhuma meta importada ainda.</p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {metasDaSemana.map((m) => {
                const real = m.unidade === 'percentual' ? null : (realPor.get(m.chave) ?? 0)
                const pct = real === null ? null : Math.round((real / Math.max(1, m.meta)) * 100)
                return (
                  <div key={m.chave} className="rounded-lg border p-3">
                    <p className="text-xs text-muted-foreground">{m.rotulo_planilha}</p>
                    {real === null ? (
                      <>
                        <p className="mt-1 text-lg font-semibold">{m.realizado_planilha || '—'}</p>
                        <p className="text-xs text-muted-foreground">meta {m.meta}% · sem cálculo automático</p>
                      </>
                    ) : (
                      <>
                        <p className="mt-1 text-2xl font-semibold tabular-nums">
                          {real} <span className="text-sm font-normal text-muted-foreground">/ {m.meta}</span>
                        </p>
                        <div className="mt-2 h-1.5 rounded bg-muted">
                          <div
                            className={cn('h-1.5 rounded', pct! >= 100 ? 'bg-emerald-500' : 'bg-primary')}
                            style={{ width: `${Math.min(100, pct!)}%` }}
                          />
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {pct}% da meta
                        </p>
                      </>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>
      </details>
    </div>
  )
}
