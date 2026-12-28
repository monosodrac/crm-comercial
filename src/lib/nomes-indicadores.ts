// Nomes na tela que deixam clara a unidade de cada contagem. As definições continuam vindo do banco.
const NOMES: Record<string, string> = {
  atividades: 'Atividades registradas (envios, respostas e ligações somados)',
  whatsapps_enviados: 'Mensagens de WhatsApp enviadas (CRM)',
  mensagens_enviadas: 'Mensagens enviadas (CRM)',
  respostas_recebidas: 'Mensagens recebidas de pessoas',
  conversas_efetivas: 'Conversas efetivas (1 por lead por dia)',
  conversas_decisor: 'Conversas efetivas com decisor',
  leads_trabalhados: 'Leads trabalhados',
  ligacoes: 'Ligações feitas',
  ligacoes_atendidas: 'Ligações atendidas (inclui recepção)',
  // agente
  abordagens: 'Leads com 1º disparo do agente',
  responderam: 'Leads que mandaram mensagem',
  mensagens_agente: 'Mensagens enviadas (histórico do agente)',
  passados_humano: 'Repassados para a equipe',
  agendados: 'Conversas marcadas como agendadas',
}
export const nome = (chave: string, padrao: string) => NOMES[chave] ?? padrao
