// Períodos do Painel e com o que cada um se compara. Dia e intervalo de até uma semana: os mesmos
// dias da semana, 7 dias antes. Intervalos maiores: a mesma quantidade de dias imediatamente antes. Visões de mês e de
// ano: as mesmas datas um mês ou um ano antes.
import {
  addDays, differenceInCalendarDays, endOfMonth, endOfYear, isLastDayOfMonth, parseISO, startOfMonth, startOfWeek,
  startOfYear, subDays, subMonths, subWeeks, subYears,
} from 'date-fns'

export type Periodo =
  | 'hoje' | 'ontem' | 'dia' | 'semana' | 'semana_passada' | '30d' | 'mes' | 'mes_passado' | 'ano' | 'ano_passado' | 'custom'

export const PERIODOS: Record<Periodo, string> = {
  hoje: 'Hoje',
  ontem: 'Ontem',
  dia: 'Escolher um dia',
  semana: 'Esta semana',
  semana_passada: 'Semana passada',
  '30d': 'Últimos 30 dias',
  mes: 'Este mês',
  mes_passado: 'Mês passado',
  ano: 'Este ano',
  ano_passado: 'Ano passado',
  custom: 'Personalizado',
}

export type Intervalo = { ini: Date; fim: Date }

export function intervalo(p: Periodo, de: string, ate: string, dia: string, hoje: Date): Intervalo {
  if (p === 'hoje') return { ini: hoje, fim: hoje }
  if (p === 'ontem') return { ini: subDays(hoje, 1), fim: subDays(hoje, 1) }
  if (p === 'dia') return { ini: parseISO(dia), fim: parseISO(dia) }
  if (p === 'semana') return { ini: startOfWeek(hoje, { weekStartsOn: 1 }), fim: hoje }
  if (p === 'semana_passada') {
    const ini = subWeeks(startOfWeek(hoje, { weekStartsOn: 1 }), 1)
    return { ini, fim: addDays(ini, 6) }
  }
  if (p === '30d') return { ini: subDays(hoje, 29), fim: hoje }
  if (p === 'mes') return { ini: startOfMonth(hoje), fim: hoje }
  if (p === 'mes_passado') {
    const ini = startOfMonth(subMonths(hoje, 1))
    return { ini, fim: endOfMonth(ini) }
  }
  if (p === 'ano') return { ini: startOfYear(hoje), fim: hoje }
  if (p === 'ano_passado') {
    const ini = startOfYear(subYears(hoje, 1))
    return { ini, fim: endOfYear(ini) }
  }
  return { ini: parseISO(de), fim: parseISO(ate) }
}

export function comparacao(p: Periodo, { ini, fim }: Intervalo): Intervalo {
  if (p === 'mes' || p === 'mes_passado') {
    const antes = subMonths(fim, 1)
    // mês fechado compara com o mês anterior inteiro (28, 30 ou 31 dias)
    return { ini: subMonths(ini, 1), fim: isLastDayOfMonth(fim) ? endOfMonth(antes) : antes }
  }
  if (p === 'ano' || p === 'ano_passado') return { ini: subYears(ini, 1), fim: subYears(fim, 1) }
  const dias = differenceInCalendarDays(fim, ini) + 1
  const salto = dias <= 7 ? 7 : dias
  return { ini: subDays(ini, salto), fim: subDays(fim, salto) }
}

// meta das primeiras abordagens: do dia, da semana ou nenhuma (mês, ano e intervalos acima de uma semana)
export function metaDoPeriodo(p: Periodo, { ini, fim }: Intervalo): 'dia' | 'semana' | null {
  if (p === 'semana' || p === 'semana_passada') return 'semana'
  if (p === 'mes' || p === 'mes_passado' || p === 'ano' || p === 'ano_passado') return null
  const dias = differenceInCalendarDays(fim, ini) + 1
  if (dias === 1) return 'dia'
  return dias >= 2 && dias <= 7 ? 'semana' : null
}
