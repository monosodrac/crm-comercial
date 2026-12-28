// Tipos do esquema "crm" (supabase/schema.sql).

export type GrupoEtapa = 'aberta' | 'ganha' | 'perdida' | 'descartada'

export interface Etapa {
  id: number
  nome: string
  ordem: number
  grupo: GrupoEtapa
}

export interface Membro {
  id: string
  nome: string
  tipo: 'pessoa' | 'assistente_virtual'
  papel: string | null
  ativo: boolean
  foto_url: string | null
}

export interface Catalogo {
  id: number
  nome: string
}

export interface UsuarioApp {
  user_id: string
  email: string
  equipe_id: string | null
  ativo: boolean
}

/** Linha da visão crm.v_oportunidades_app (oportunidade + empresa + contato + responsáveis + conversa do agente). */
export interface Oportunidade {
  id: string
  id_externo: string | null
  titulo: string
  etapa_id: number
  etapa: string
  etapa_ordem: number
  etapa_grupo: GrupoEtapa
  prospeccao: 'inbound' | 'outbound' | null
  atendimento: 'entrar_em_contato_wpp' | 'ligar' | 'aguardando_resposta' | null
  proxima_acao: string | null
  data_proxima_acao: string | null
  prazo_etapa: string | null
  mensagem_original: string | null
  necessidade_resumo: string | null
  possui_investimento: 'sim' | 'nao' | 'nao_se_aplica' | null
  frentes: string[]
  motivo_desfecho_id: number | null
  motivo_desfecho: string | null
  motivo_desfecho_texto: string | null
  data_cadastro: string | null
  data_reuniao: string | null
  data_decisao: string | null
  data_contrato: string | null
  mensalidade_apresentada: number | null
  valor_implantacao: number | null
  valor_recebido: number | null
  criado_em: string
  atualizado_em: string
  arquivado_em: string | null
  empresa_id: string | null
  empresa_nome: string | null
  empresa_o_que_vende: string | null
  nicho: string | null
  empresa_site: string | null
  empresa_instagram: string | null
  contato_principal_id: string | null
  contato_nome: string | null
  contato_cargo: string | null
  contato_telefone: string | null
  contato_email: string | null
  contato_decisor: boolean | null
  responsaveis: string[]
  responsaveis_ids: string[]
  conversa_status: string | null
  conversa_humano: boolean
  resumo_conversa: string | null
  ultima_mensagem: string | null
  cadencia_dia: number | null
  proximo_contato_em: string | null
  id_conta_chatwoot: string | null
  id_conversa_chatwoot: string | null
  nao_contatar: boolean
  ultima_interacao: string | null
  interacoes: number
  empresa_outras_redes: string | null
  empresa_faturamento_informado: string | null
  contato_observacoes: string | null
  data_pagamento: string | null
  data_repasse: string | null
  /** tentativas de contato sem conversa (1º, 2º, 3º...), no máximo 1 por dia */
  tentativas_contato: number
  tentativa_ultima_data: string | null
}

export interface Empresa {
  id: string
  nome: string
  o_que_vende: string | null
  nicho_id: number | null
  site: string | null
  instagram: string | null
  outras_redes: string | null
  faturamento_informado: string | null
  criado_em: string
  arquivado_em: string | null
}

export interface Contato {
  id: string
  empresa_id: string | null
  nome: string | null
  cargo: string | null
  telefone: string | null
  email: string | null
  decisor: boolean | null
  observacoes: string | null
  criado_em: string
  arquivado_em: string | null
}

export interface Interacao {
  id: string
  oportunidade_id: string
  data_evento: string | null
  hora_evento: string | null
  canal: string
  direcao: string
  tipo: string
  resultado: string
  conversa_efetiva: 'sim' | 'nao' | 'incerto'
  executor_id: string | null
  interlocutor_papel: string | null
  resumo: string
  fonte: string
  excluir_das_metricas: boolean
  registrado_em: string
  registrado_por_id: string | null
}

export interface MudancaEtapa {
  id: string
  oportunidade_id: string
  de_etapa_id: number | null
  para_etapa_id: number
  mudou_em: string
  mudou_por_id: string | null
  fonte: string
  observacao: string | null
}

export interface Alteracao {
  id: number
  tabela: string
  registro_id: string
  operacao: 'insert' | 'update'
  campos: Record<string, unknown>
  origem: string
  equipe_id: string | null
  alterado_em: string
}

export interface FunilEtapa {
  id: number
  ordem: number
  nome: string
  prazo_dias: number
}

export interface FunilParticipante {
  equipe_id: string
  nome: string
  posicao: number
}

/** Oportunidade no Funil de ligações (crm.funil_cartoes). */
export interface FunilCartao {
  id: string
  oportunidade_id: string
  etapa_id: number
  responsavel_id: string
  enviado_em: string
  etapa_desde: string
  saiu_em: string | null
}

export interface Indicador {
  ordem: number
  chave: string
  rotulo: string
  definicao: string
  valor: number
}
