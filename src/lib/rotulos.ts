// Rótulos em português dos valores fixos do esquema crm (as listas batem com os CHECKs do banco).

export const ATENDIMENTO: Record<string, string> = {
  entrar_em_contato_wpp: 'Entrar em contato (WhatsApp)',
  ligar: 'Ligar',
  aguardando_resposta: 'Aguardando resposta',
}

export const PROSPECCAO: Record<string, string> = { inbound: 'Inbound', outbound: 'Outbound' }

export const INVESTIMENTO: Record<string, string> = { sim: 'Sim', nao: 'Não', nao_se_aplica: 'Não se aplica' }

export const CANAL: Record<string, string> = {
  ligacao: 'Ligação',
  whatsapp: 'WhatsApp',
  email: 'E-mail',
  reuniao: 'Reunião',
  presencial: 'Presencial',
  formulario: 'Formulário',
  interno: 'Interno',
  outro: 'Outro',
  nao_informado: 'Não informado',
}

export const DIRECAO: Record<string, string> = { saida: 'Saída', entrada: 'Entrada', interna: 'Interna' }

export const TIPO_INTERACAO: Record<string, string> = {
  tentativa_ligacao: 'Tentativa de ligação',
  mensagem_enviada: 'Mensagem enviada',
  resposta_recebida: 'Resposta recebida',
  conversa: 'Conversa',
  reuniao: 'Reunião',
  registro_interno: 'Registro interno',
  correcao: 'Correção',
}

export const RESULTADO: Record<string, string> = {
  atendeu: 'Atendeu',
  nao_atendeu: 'Não atendeu',
  caixa_postal: 'Caixa postal',
  nao_completou: 'Não completou',
  sem_resposta: 'Sem resposta',
  respondeu: 'Respondeu',
  resposta_automatica: 'Resposta automática',
  nao_se_aplica: 'Não se aplica',
}

export const CONVERSA_EFETIVA: Record<string, string> = { sim: 'Sim', nao: 'Não', incerto: 'Incerto' }

export const INTERLOCUTOR: Record<string, string> = {
  decisor: 'Decisor',
  secretaria_recepcao: 'Secretária ou recepção',
  contato: 'Contato',
  desconhecido: 'Desconhecido',
}

export const STATUS_CONVERSA: Record<string, string> = {
  na_fila: 'Na fila do disparo',
  abordado: 'Abordado (saudação enviada)',
  iniciou_conversa: 'Iniciou conversa',
  conversando: 'Conversando',
  follow_up: 'Em follow-up',
  agendado: 'Ligação agendada',
  cancelou_agendamento: 'Cancelou o agendamento',
  cliente: 'Cliente',
  sem_interesse: 'Sem interesse',
  perdido: 'Perdido',
}

export const ORIGEM: Record<string, string> = {
  app: 'app',
  agente: 'agente',
  conexao_direta: 'sistema',
  sistema: 'sistema',
  carga_inicial: 'carga inicial',
  manual: 'registro manual',
}

/**
 * Cor por etapa, em escala que acompanha o avanço do funil: do violeta (marca do app) para o azul,
 * o ciano e o verde-água; âmbar no contrato (perto de fechar) e verde no ganho. Perdido em rosa e descartado em cinza, fora da escala.
 * Chave = ordem da etapa (crm.etapas.ordem).
 */
const COR_ETAPA: Record<number, string> = {
  1: '#8b5cf6', // Novo lead (violeta, a cor do app)
  2: '#3b82f6', // Tentando contato (azul)
  3: '#0ea5e9', // Em conversa (azul-céu)
  4: '#06b6d4', // Ligação agendada (ciano)
  5: '#14b8a6', // Reunião agendada (verde-água)
  6: '#f59e0b', // Contrato e pagamento (âmbar: perto do fechamento)
  7: '#10b981', // Onboarding (esmeralda)
  8: '#22c55e', // Ganho (verde)
  9: '#f43f5e', // Perdido (rosa)
  10: '#64748b', // Descartado (cinza)
}

/** "1º contato", "2º contato"... (crm.oportunidades.tentativas_contato) */
export function rotuloTentativa(n: number | null | undefined) {
  return n && n > 0 ? `${n}º contato` : null
}

export function corEtapa(ordem: number, grupo?: string) {
  return COR_ETAPA[ordem] ?? (grupo ? COR_GRUPO[grupo] : '#8b5cf6')
}

/** Cor por grupo de etapa (aberta, ganha, perdida, descartada). */
export const COR_GRUPO: Record<string, string> = {
  aberta: 'hsl(var(--primary))',
  ganha: 'hsl(152 60% 42%)',
  perdida: 'hsl(0 70% 55%)',
  descartada: 'hsl(var(--muted-foreground))',
}

export function rotulo(mapa: Record<string, string>, v: string | null | undefined) {
  return v ? (mapa[v] ?? v) : '—'
}
