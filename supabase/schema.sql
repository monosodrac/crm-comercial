-- Funil CRM: esquema completo (PostgreSQL 15+ / Supabase). Rode uma vez num projeto novo.
-- Precisa de auth.uid() (o Supabase já tem; o modo demonstração usa demo-auth.sql).

create schema if not exists crm;

create table crm.etapas (id smallint primary key, nome text not null unique, ordem smallint not null, grupo text not null check (grupo in ('aberta','ganha','perdida','descartada')));
create table crm.equipe (id uuid primary key default gen_random_uuid(), nome text not null, tipo text not null check (tipo in ('pessoa','assistente_virtual')), papel text, ativo boolean not null default true, foto_url text, criado_em timestamptz not null default now());
create table crm.usuarios_app (user_id uuid primary key, email text not null, equipe_id uuid references crm.equipe, ativo boolean not null default true, criado_em timestamptz not null default now());
create table crm.nichos (id smallint primary key, nome text not null unique);
create table crm.motivos_desfecho (id smallint primary key, nome text not null unique);
create table crm.empresas (id uuid primary key default gen_random_uuid(), nome text not null, o_que_vende text, nicho_id smallint references crm.nichos, site text, instagram text, outras_redes text, faturamento_informado text, criado_em timestamptz not null default now(), atualizado_em timestamptz not null default now(), arquivado_em timestamptz);
create table crm.contatos (id uuid primary key default gen_random_uuid(), empresa_id uuid references crm.empresas, nome text, cargo text, telefone text, email text, decisor boolean, observacoes text, criado_em timestamptz not null default now(), atualizado_em timestamptz not null default now(), arquivado_em timestamptz);
create table crm.oportunidades (
  id uuid primary key default gen_random_uuid(), id_externo uuid, empresa_id uuid references crm.empresas, contato_principal_id uuid references crm.contatos,
  titulo text not null, etapa_id smallint not null default 1 references crm.etapas, prospeccao text check (prospeccao in ('inbound','outbound')),
  atendimento text, proxima_acao text, data_proxima_acao date, prazo_etapa date, mensagem_original text, necessidade_resumo text,
  possui_investimento text, frentes text[] not null default '{}', motivo_desfecho_id smallint references crm.motivos_desfecho, motivo_desfecho_texto text,
  data_cadastro date default current_date, data_reuniao date, data_decisao date, data_contrato date, data_pagamento date, data_repasse date,
  mensalidade_apresentada numeric, valor_implantacao numeric, valor_recebido numeric,
  tentativas_contato smallint not null default 0, tentativa_ultima_data date,
  criado_em timestamptz not null default now(), atualizado_em timestamptz not null default now(), arquivado_em timestamptz);
create table crm.oportunidade_responsaveis (oportunidade_id uuid not null references crm.oportunidades, equipe_id uuid not null references crm.equipe, adicionado_em timestamptz not null default now(), removido_em timestamptz, fonte text not null default 'app', primary key (oportunidade_id, equipe_id));
create table crm.interacoes (
  id uuid primary key default gen_random_uuid(), oportunidade_id uuid not null references crm.oportunidades, contato_id uuid references crm.contatos,
  data_evento date, hora_evento time, origem_data text not null default 'sistema', canal text not null, ferramenta text, direcao text not null,
  tipo text not null, resultado text not null, conversa_efetiva text not null default 'nao' check (conversa_efetiva in ('sim','nao','incerto')),
  executor_id uuid references crm.equipe, interlocutor_papel text, resumo text not null, excluir_das_metricas boolean not null default false,
  registrado_em timestamptz not null default now(), registrado_por_id uuid, fonte text not null default 'app', fonte_id text,
  criado_em timestamptz not null default now(), atualizado_em timestamptz not null default now());
create table crm.mudancas_etapa (id uuid primary key default gen_random_uuid(), oportunidade_id uuid not null references crm.oportunidades, de_etapa_id smallint, para_etapa_id smallint not null, mudou_em timestamptz not null default now(), mudou_por_id uuid, fonte text not null default 'app', observacao text);
create table crm.alteracoes (id bigint generated always as identity primary key, tabela text not null, registro_id uuid not null, operacao text not null, campos jsonb not null, origem text not null default 'app', usuario_id uuid, equipe_id uuid, alterado_em timestamptz not null default now());
create table crm.conversas_agente (
  id uuid primary key default gen_random_uuid(), oportunidade_id uuid not null unique references crm.oportunidades, contato_id uuid, whatsapp text,
  status text not null default 'na_fila', humano boolean not null default false, humano_desde timestamptz, resumo_conversa text, cadencia_dia smallint,
  primeira_mensagem_em timestamptz, ultima_mensagem timestamptz, proximo_contato_em timestamptz, agendamento_criado_em timestamptz,
  id_conta_chatwoot text, id_conversa_chatwoot text, nao_contatar boolean not null default false, numero_whatsapp smallint not null default 1,
  criado_em timestamptz not null default now(), atualizado_em timestamptz not null default now());
create table crm.mensagens_conversa (id bigint generated always as identity primary key, whatsapp text not null, oportunidade_id uuid references crm.oportunidades, direcao text not null, texto text not null, modo text not null default 'lead', criado_em timestamptz not null default now(), automatica boolean not null default false, ouviu_oferta boolean not null default false, convite boolean not null default false);
create table crm.funil_etapas (id int primary key, ordem int not null, nome text not null, prazo_dias int not null);
create table crm.funil_cartoes (id uuid primary key default gen_random_uuid(), oportunidade_id uuid not null references crm.oportunidades, etapa_id int not null references crm.funil_etapas, responsavel_id uuid not null references crm.equipe, distribuido_para_id uuid not null, enviado_em timestamptz not null default clock_timestamp(), enviado_por_id uuid, etapa_desde timestamptz not null default clock_timestamp(), saiu_em timestamptz, saiu_por_id uuid, origem text not null default 'manual', motivo_envio text);
create unique index funil_um_cartao_aberto on crm.funil_cartoes (oportunidade_id) where saiu_em is null;
create table crm.metas_semana (semana date not null, chave text not null, rotulo_planilha text not null, meta numeric not null, unidade text not null default 'numero', realizado_planilha text, primary key (semana, chave));
create table crm.config_agente (chave text primary key, valor text not null, descricao text, atualizado_em timestamptz not null default now());
create table crm.numeros_whatsapp (numero smallint primary key, inbox_id text, dispara boolean not null default false, teto_diario int not null default 0, teto_followup int not null default 0);
create table crm.feriados (data date primary key, nome text);

create view crm.v_interacoes_validas as select * from crm.interacoes where not excluir_das_metricas;
create view crm.v_conversas_efetivas_dia as
  select oportunidade_id, data_evento, count(*) as eventos_efetivos_no_dia from crm.interacoes
   where not excluir_das_metricas and conversa_efetiva = 'sim' and data_evento is not null group by 1, 2;

create view crm.v_oportunidades_app as
 SELECT o.id,
    o.id_externo,
    o.titulo,
    o.etapa_id,
    et.nome AS etapa,
    et.ordem AS etapa_ordem,
    et.grupo AS etapa_grupo,
    o.prospeccao,
    o.atendimento,
    o.proxima_acao,
    o.data_proxima_acao,
    o.prazo_etapa,
    o.mensagem_original,
    o.necessidade_resumo,
    o.possui_investimento,
    o.frentes,
    o.motivo_desfecho_id,
    md.nome AS motivo_desfecho,
    o.motivo_desfecho_texto,
    o.data_cadastro,
    o.data_reuniao,
    o.data_decisao,
    o.data_contrato,
    o.mensalidade_apresentada,
    o.valor_implantacao,
    o.valor_recebido,
    o.criado_em,
    o.atualizado_em,
    o.arquivado_em,
    o.empresa_id,
    e.nome AS empresa_nome,
    e.o_que_vende AS empresa_o_que_vende,
    n.nome AS nicho,
    e.site AS empresa_site,
    e.instagram AS empresa_instagram,
    o.contato_principal_id,
    c.nome AS contato_nome,
    c.cargo AS contato_cargo,
    c.telefone AS contato_telefone,
    c.email AS contato_email,
    c.decisor AS contato_decisor,
    COALESCE(r.nomes, '{}'::text[]) AS responsaveis,
    COALESCE(r.ids, '{}'::uuid[]) AS responsaveis_ids,
    ca.status AS conversa_status,
    COALESCE(ca.humano, false) AS conversa_humano,
    ca.resumo_conversa,
    ca.ultima_mensagem,
    ca.cadencia_dia,
    ca.proximo_contato_em,
    ca.id_conta_chatwoot,
    ca.id_conversa_chatwoot,
    COALESCE(ca.nao_contatar, false) AS nao_contatar,
    i.ultima_interacao,
    COALESCE(i.interacoes, 0::bigint) AS interacoes,
    e.outras_redes AS empresa_outras_redes,
    e.faturamento_informado AS empresa_faturamento_informado,
    c.observacoes AS contato_observacoes,
    o.data_pagamento,
    o.data_repasse,
    o.tentativas_contato,
    o.tentativa_ultima_data
   FROM crm.oportunidades o
     JOIN crm.etapas et ON et.id = o.etapa_id
     LEFT JOIN crm.motivos_desfecho md ON md.id = o.motivo_desfecho_id
     LEFT JOIN crm.empresas e ON e.id = o.empresa_id
     LEFT JOIN crm.nichos n ON n.id = e.nicho_id
     LEFT JOIN crm.contatos c ON c.id = o.contato_principal_id
     LEFT JOIN crm.conversas_agente ca ON ca.oportunidade_id = o.id
     LEFT JOIN LATERAL ( SELECT array_agg(q.nome ORDER BY q.nome) AS nomes,
            array_agg(q.id ORDER BY q.nome) AS ids
           FROM crm.oportunidade_responsaveis rr
             JOIN crm.equipe q ON q.id = rr.equipe_id
          WHERE rr.oportunidade_id = o.id AND rr.removido_em IS NULL) r ON true
     LEFT JOIN LATERAL ( SELECT max(ii.data_evento) AS ultima_interacao,
            count(*) AS interacoes
           FROM crm.interacoes ii
          WHERE ii.oportunidade_id = o.id AND NOT ii.excluir_das_metricas) i ON true;

-- ---------------------------------------------------------------- funções usadas pelo app
set check_function_bodies = off;
CREATE OR REPLACE FUNCTION crm.config(p_chave text)
 RETURNS text
 LANGUAGE sql
 STABLE
AS $function$ select valor from crm.config_agente where chave = p_chave $function$;

CREATE OR REPLACE FUNCTION crm.dia_util(p_data date)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO 'crm', 'public', 'pg_temp'
AS $function$
  select extract(isodow from p_data) < 6 and not exists (select 1 from crm.feriados where data = p_data)
$function$;

CREATE OR REPLACE FUNCTION crm.usuario_autorizado()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'crm', 'pg_temp'
AS $function$
  select exists (select 1 from crm.usuarios_app where user_id = auth.uid() and ativo);
$function$;

CREATE OR REPLACE FUNCTION crm.equipe_do_usuario()
 RETURNS uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'crm', 'pg_temp'
AS $function$
  select equipe_id from crm.usuarios_app where user_id = auth.uid() and ativo;
$function$;

CREATE OR REPLACE FUNCTION crm.funil_rodizio()
 RETURNS TABLE(equipe_id uuid, nome text, posicao integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'crm', 'public', 'pg_temp'
AS $function$
  select q.id, q.nome, p.posicao::int
    from unnest(string_to_array(crm.config('funil_responsaveis'), ',')) with ordinality as p(nome, posicao)
    join crm.equipe q on q.nome = btrim(p.nome) and q.tipo = 'pessoa' and q.ativo
   order by p.posicao
$function$;

CREATE OR REPLACE FUNCTION crm.funil_participantes()
 RETURNS TABLE(equipe_id uuid, nome text, posicao integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'crm', 'public', 'pg_temp'
AS $function$
  select q.id, q.nome, p.posicao::int
    from unnest(string_to_array(crm.config('funil_responsaveis'), ',')) with ordinality as p(nome, posicao)
    join crm.equipe q on q.nome = btrim(p.nome) and q.tipo = 'pessoa' and q.ativo
   where crm.usuario_autorizado()
   order by p.posicao
$function$;

CREATE OR REPLACE FUNCTION crm.funil_incluir(p_oportunidade uuid, p_etapa integer, p_origem text, p_motivo text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'crm', 'public', 'pg_temp'
AS $function$
declare
  v_quem record;
  v_ultima int;
begin
  perform pg_advisory_xact_lock(hashtext('crm.funil_enviar'));
  select p.posicao into v_ultima
    from crm.funil_cartoes c join crm.funil_rodizio() p on p.equipe_id = c.distribuido_para_id
   order by c.enviado_em desc limit 1;
  select p.equipe_id, p.nome into v_quem
    from crm.funil_rodizio() p
   order by (p.posicao > coalesce(v_ultima, 0)) desc, p.posicao
   limit 1;
  if not found then
    raise exception 'Nenhum responsável configurado para o Funil.';
  end if;
  insert into crm.funil_cartoes (oportunidade_id, etapa_id, responsavel_id, distribuido_para_id, enviado_por_id, origem, motivo_envio)
  values (p_oportunidade, p_etapa, v_quem.equipe_id, v_quem.equipe_id, crm.equipe_do_usuario(), p_origem, p_motivo);
  return v_quem.nome;
end $function$;

CREATE OR REPLACE FUNCTION crm.funil_enviar(p_oportunidade uuid)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'crm', 'public', 'pg_temp'
AS $function$
declare
  v_op record;
  v_nome text;
begin
  if not crm.usuario_autorizado() then
    raise exception 'Sem acesso ao CRM.';
  end if;
  perform pg_advisory_xact_lock(hashtext('crm.funil_enviar'));
  select o.arquivado_em, e.grupo, v.nao_contatar into v_op
    from crm.oportunidades o
    join crm.etapas e on e.id = o.etapa_id
    join crm.v_oportunidades_app v on v.id = o.id
   where o.id = p_oportunidade;
  if not found or v_op.arquivado_em is not null then
    raise exception 'Oportunidade não encontrada ou arquivada.';
  end if;
  if v_op.nao_contatar then
    raise exception 'Este lead está marcado como não contatar.';
  end if;
  if v_op.grupo in ('perdida', 'descartada') then
    raise exception 'Oportunidade perdida ou descartada: reabra antes de enviar ao Funil.';
  end if;
  select q.nome into v_nome
    from crm.funil_cartoes c join crm.equipe q on q.id = c.responsavel_id
   where c.oportunidade_id = p_oportunidade and c.saiu_em is null;
  if found then
    raise exception 'Já está no Funil, com %.', v_nome;
  end if;
  return crm.funil_incluir(p_oportunidade, 1, 'manual', null);
end $function$;

CREATE OR REPLACE FUNCTION crm.funil_mover(p_cartao uuid, p_etapa integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'crm', 'public', 'pg_temp'
AS $function$
begin
  if not crm.usuario_autorizado() then
    raise exception 'Sem acesso ao CRM.';
  end if;
  update crm.funil_cartoes set etapa_id = p_etapa, etapa_desde = clock_timestamp()
   where id = p_cartao and saiu_em is null and etapa_id <> p_etapa;
end $function$;

CREATE OR REPLACE FUNCTION crm.funil_retirar(p_cartao uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'crm', 'public', 'pg_temp'
AS $function$
begin
  if not crm.usuario_autorizado() then
    raise exception 'Sem acesso ao CRM.';
  end if;
  update crm.funil_cartoes set saiu_em = clock_timestamp(), saiu_por_id = crm.equipe_do_usuario()
   where id = p_cartao and saiu_em is null;
end $function$;

CREATE OR REPLACE FUNCTION crm.funil_trocar_responsavel(p_cartao uuid, p_equipe uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'crm', 'public', 'pg_temp'
AS $function$
begin
  if not crm.usuario_autorizado() then
    raise exception 'Sem acesso ao CRM.';
  end if;
  if not exists (select 1 from crm.funil_participantes() p where p.equipe_id = p_equipe) then
    raise exception 'Essa pessoa não participa do Funil.';
  end if;
  update crm.funil_cartoes set responsavel_id = p_equipe where id = p_cartao and saiu_em is null;
end $function$;

CREATE OR REPLACE FUNCTION crm.indicadores_periodo(p_ini date, p_fim date)
 RETURNS TABLE(ordem integer, chave text, rotulo text, definicao text, valor bigint)
 LANGUAGE sql
 STABLE
AS $function$
  select 1 as ordem, 'ligacoes'::text as chave, 'Tentativas de ligação'::text as rotulo, 'interações de saída no canal ligação (tentativa ou conversa)'::text as definicao, (select count(*) from crm.v_interacoes_validas where data_evento between p_ini and p_fim and canal = 'ligacao' and direcao = 'saida')::bigint as valor
  union all
  select 2 as ordem, 'ligacoes_atendidas'::text as chave, 'Ligações atendidas'::text as rotulo, 'ligações com resultado ''atendeu'' (inclui secretária ou recepção)'::text as definicao, (select count(*) from crm.v_interacoes_validas where data_evento between p_ini and p_fim and canal = 'ligacao' and direcao = 'saida' and resultado = 'atendeu')::bigint as valor
  union all
  select 3 as ordem, 'mensagens_enviadas'::text as chave, 'Mensagens enviadas'::text as rotulo, 'mensagens de saída, em qualquer canal'::text as definicao, (select count(*) from crm.v_interacoes_validas where data_evento between p_ini and p_fim and tipo = 'mensagem_enviada')::bigint as valor
  union all
  select 4 as ordem, 'whatsapps_enviados'::text as chave, 'WhatsApps enviados'::text as rotulo, 'mensagens de saída no canal WhatsApp'::text as definicao, (select count(*) from crm.v_interacoes_validas where data_evento between p_ini and p_fim and tipo = 'mensagem_enviada' and canal = 'whatsapp')::bigint as valor
  union all
  select 5 as ordem, 'emails_enviados'::text as chave, 'E-mails enviados'::text as rotulo, 'mensagens de saída no canal e-mail'::text as definicao, (select count(*) from crm.v_interacoes_validas where data_evento between p_ini and p_fim and tipo = 'mensagem_enviada' and canal = 'email')::bigint as valor
  union all
  select 6 as ordem, 'respostas_recebidas'::text as chave, 'Respostas recebidas'::text as rotulo, 'respostas de pessoas (sem as automáticas)'::text as definicao, (select count(*) from crm.v_interacoes_validas where data_evento between p_ini and p_fim and tipo = 'resposta_recebida' and resultado = 'respondeu')::bigint as valor
  union all
  select 7 as ordem, 'respostas_automaticas'::text as chave, 'Respostas automáticas'::text as rotulo, 'mensagens automáticas recebidas ou registradas (não contam como conversa)'::text as definicao, (select count(*) from crm.v_interacoes_validas where data_evento between p_ini and p_fim and resultado = 'resposta_automatica')::bigint as valor
  union all
  select 8 as ordem, 'conversas_efetivas'::text as chave, 'Conversas efetivas (contato-dia)'::text as rotulo, 'no máximo 1 por oportunidade por dia (visão v_conversas_efetivas_dia)'::text as definicao, (select count(*) from crm.v_conversas_efetivas_dia where data_evento between p_ini and p_fim)::bigint as valor
  union all
  select 9 as ordem, 'conversas_incertas'::text as chave, 'Conversas incertas (contato-dia)'::text as rotulo, 'contato-dia só com interações marcadas como ''incerto''; não somam nas efetivas'::text as definicao, (select count(*) from (select oportunidade_id, data_evento from crm.v_interacoes_validas where data_evento between p_ini and p_fim group by 1, 2 having bool_or(conversa_efetiva = 'incerto') and not bool_or(conversa_efetiva = 'sim')) x)::bigint as valor
  union all
  select 10 as ordem, 'conversas_decisor'::text as chave, 'Conversas efetivas com decisor (contato-dia)'::text as rotulo, 'conversa efetiva em que o interlocutor foi identificado como decisor'::text as definicao, (select count(distinct (oportunidade_id, data_evento)) from crm.v_interacoes_validas where data_evento between p_ini and p_fim and conversa_efetiva = 'sim' and interlocutor_papel = 'decisor')::bigint as valor
  union all
  select 11 as ordem, 'leads_trabalhados'::text as chave, 'Leads trabalhados'::text as rotulo, 'oportunidades distintas com ao menos uma atividade na semana'::text as definicao, (select count(distinct oportunidade_id) from crm.v_interacoes_validas where data_evento between p_ini and p_fim and tipo not in ('registro_interno', 'correcao'))::bigint as valor
  union all
  select 12 as ordem, 'atividades'::text as chave, 'Atividades registradas'::text as rotulo, 'todas as interações válidas, sem registros internos e correções'::text as definicao, (select count(*) from crm.v_interacoes_validas where data_evento between p_ini and p_fim and tipo not in ('registro_interno', 'correcao'))::bigint as valor
  union all
  select 13 as ordem, 'atividades_sem_executor'::text as chave, 'Atividades sem executor identificado'::text as rotulo, 'mensagens de um número compartilhado, sem registro de quem enviou'::text as definicao, (select count(*) from crm.v_interacoes_validas where data_evento between p_ini and p_fim and tipo not in ('registro_interno', 'correcao') and executor_id is null)::bigint as valor
  union all
  select 14 as ordem, 'novos_leads'::text as chave, 'Novos leads'::text as rotulo, 'oportunidades com data de cadastro na semana'::text as definicao, (select count(*) from crm.oportunidades where arquivado_em is null and data_cadastro between p_ini and p_fim)::bigint as valor
  union all
  select 15 as ordem, 'novos_inbound'::text as chave, 'Novos leads inbound'::text as rotulo, 'data de cadastro na semana e prospecção inbound'::text as definicao, (select count(*) from crm.oportunidades where arquivado_em is null and data_cadastro between p_ini and p_fim and prospeccao = 'inbound')::bigint as valor
  union all
  select 16 as ordem, 'novos_outbound'::text as chave, 'Novos leads outbound'::text as rotulo, 'data de cadastro na semana e prospecção outbound'::text as definicao, (select count(*) from crm.oportunidades where arquivado_em is null and data_cadastro between p_ini and p_fim and prospeccao = 'outbound')::bigint as valor
  union all
  select 17 as ordem, 'reunioes'::text as chave, 'Reuniões marcadas'::text as rotulo, 'ligações marcadas pelo agente, pela data em que foram marcadas; sem agendamento do agente, vale o campo Data da reunião'::text as definicao, (select count(*) from crm.oportunidades o where o.arquivado_em is null and coalesce(o.titulo, '') not like 'TESTE%' and coalesce((select (ca.agendamento_criado_em at time zone 'America/Sao_Paulo')::date from crm.conversas_agente ca where ca.oportunidade_id = o.id), o.data_reuniao) between p_ini and p_fim)::bigint as valor
  union all
  select 18 as ordem, 'contratos'::text as chave, 'Contratos (data do contrato)'::text as rotulo, 'campo Data do contrato na semana'::text as definicao, (select count(*) from crm.oportunidades where arquivado_em is null and data_contrato between p_ini and p_fim)::bigint as valor
  union all
  select 19 as ordem, 'desfechos'::text as chave, 'Desfechos (data da decisão)'::text as rotulo, 'oportunidades com data da decisão na semana (ganho, perda ou descarte)'::text as definicao, (select count(*) from crm.oportunidades where arquivado_em is null and data_decisao between p_ini and p_fim)::bigint as valor
  union all
  select 20 as ordem, 'mudancas_etapa'::text as chave, 'Mudanças de etapa registradas'::text as rotulo, 'mudanças de etapa registradas no período'::text as definicao, (select count(*) from crm.mudancas_etapa where fonte <> 'importacao' and mudou_em::date between p_ini and p_fim)::bigint as valor
  order by 1
$function$;

CREATE OR REPLACE FUNCTION crm.indicadores_semanais(p_ini date, p_fim date)
 RETURNS TABLE(semana date, ordem integer, chave text, rotulo text, definicao text, valor bigint)
 LANGUAGE sql
 STABLE
AS $function$
  select w::date, i.ordem, i.chave, i.rotulo, i.definicao, i.valor
    from generate_series(date_trunc('week', p_ini)::date, p_fim, interval '7 days') w,
         lateral crm.indicadores_periodo(w::date, (w + interval '6 days')::date) i
   order by 1, 2
$function$;

CREATE OR REPLACE FUNCTION crm.indicadores_por_hora(p_dia date)
 RETURNS TABLE(hora integer, chave text, valor bigint)
 LANGUAGE sql
 STABLE
AS $function$
with i as (
  select v.*,
         extract(hour from coalesce(v.hora_evento,
           case when (v.registrado_em at time zone 'America/Sao_Paulo')::date = v.data_evento
                then (v.registrado_em at time zone 'America/Sao_Paulo')::time end))::int as h
    from crm.v_interacoes_validas v
   where v.data_evento = p_dia),
ativ as (select * from i where tipo not in ('registro_interno', 'correcao')),
cd as (
  select oportunidade_id,
         bool_or(conversa_efetiva = 'sim') as ef,
         min(h) filter (where conversa_efetiva = 'sim') as h_ef,
         bool_or(conversa_efetiva = 'incerto') as inc,
         min(h) filter (where conversa_efetiva = 'incerto') as h_inc,
         bool_or(conversa_efetiva = 'sim' and interlocutor_papel = 'decisor') as dec,
         min(h) filter (where conversa_efetiva = 'sim' and interlocutor_papel = 'decisor') as h_dec
    from i group by 1),
lt as (select oportunidade_id, min(h) as h from ativ where oportunidade_id is not null group by 1),
op as (
  select o.*,
         case when (o.criado_em at time zone 'America/Sao_Paulo')::date = p_dia
              then extract(hour from o.criado_em at time zone 'America/Sao_Paulo')::int end as h
    from crm.oportunidades o where o.arquivado_em is null)
select h, k, count(*)::bigint from (
            select h, 'ligacoes' as k from i where canal = 'ligacao' and direcao = 'saida'
  union all select h, 'ligacoes_atendidas' from i where canal = 'ligacao' and direcao = 'saida' and resultado = 'atendeu'
  union all select h, 'mensagens_enviadas' from i where tipo = 'mensagem_enviada'
  union all select h, 'whatsapps_enviados' from i where tipo = 'mensagem_enviada' and canal = 'whatsapp'
  union all select h, 'emails_enviados' from i where tipo = 'mensagem_enviada' and canal = 'email'
  union all select h, 'respostas_recebidas' from i where tipo = 'resposta_recebida' and resultado = 'respondeu'
  union all select h, 'respostas_automaticas' from i where resultado = 'resposta_automatica'
  union all select h_ef, 'conversas_efetivas' from cd where ef
  union all select h_inc, 'conversas_incertas' from cd where inc and not ef
  union all select h_dec, 'conversas_decisor' from cd where dec
  union all select h, 'leads_trabalhados' from lt
  union all select h, 'atividades' from ativ
  union all select h, 'atividades_sem_executor' from ativ where executor_id is null
  union all select h, 'novos_leads' from op where data_cadastro = p_dia
  union all select h, 'novos_inbound' from op where data_cadastro = p_dia and prospeccao = 'inbound'
  union all select h, 'novos_outbound' from op where data_cadastro = p_dia and prospeccao = 'outbound'
  union all select case when ca.agendamento_criado_em is not null then extract(hour from ca.agendamento_criado_em at time zone 'America/Sao_Paulo')::int end, 'reunioes'
              from op left join crm.conversas_agente ca on ca.oportunidade_id = op.id
             where coalesce(op.titulo, '') not like 'TESTE%'
               and coalesce((ca.agendamento_criado_em at time zone 'America/Sao_Paulo')::date, op.data_reuniao) = p_dia
  union all select null::int, 'contratos' from op where data_contrato = p_dia
  union all select null::int, 'desfechos' from op where data_decisao = p_dia
  union all select extract(hour from mudou_em at time zone 'America/Sao_Paulo')::int, 'mudancas_etapa'
              from crm.mudancas_etapa where fonte <> 'importacao' and mudou_em::date = p_dia
) x
group by 1, 2
order by 1 nulls last, 2
$function$;

CREATE OR REPLACE FUNCTION crm.detalhes_periodo(p_ini date, p_fim date)
 RETURNS TABLE(ordem integer, grupo text, item text, valor bigint)
 LANGUAGE sql
 STABLE
AS $function$
  select 1, 'atividade_por_canal'::text, k::text, v::bigint from (select canal, count(*) from crm.v_interacoes_validas where data_evento between p_ini and p_fim and tipo not in ('registro_interno', 'correcao') group by 1 order by 2 desc) as d1(k, v)
  union all
  select 2, 'atividade_por_executor'::text, k::text, v::bigint from (select coalesce(q.nome, 'não identificado'), count(*) from crm.v_interacoes_validas i
            left join crm.equipe q on q.id = i.executor_id
            where i.data_evento between p_ini and p_fim and i.tipo not in ('registro_interno', 'correcao') group by 1 order by 2 desc) as d2(k, v)
  union all
  select 3, 'atividade_por_dia'::text, k::text, v::bigint from (select data_evento::text, count(*) from crm.v_interacoes_validas where data_evento between p_ini and p_fim and tipo not in ('registro_interno', 'correcao') group by 1 order by 1) as d3(k, v)
  union all
  select 4, 'novos_leads_por_prospeccao_e_nicho'::text, k::text, v::bigint from (select coalesce(o.prospeccao, 'sem prospecção') || ': ' || coalesce(n.nome, 'sem nicho'), count(*)
           from crm.oportunidades o left join crm.empresas e on e.id = o.empresa_id left join crm.nichos n on n.id = e.nicho_id
           where o.arquivado_em is null and o.data_cadastro between p_ini and p_fim group by 1 order by 2 desc) as d4(k, v)
  union all
  select 5, 'novos_leads_por_nicho_efetivo'::text, k::text, v::bigint from (select coalesce(n.nome,
    case when lower(coalesce(e.o_que_vende, '') || ' ' || coalesce(e.nome, '') || ' ' || coalesce(o.titulo, ''))
              ~ '(restaurante|gastronom|culin|bistr|buffet|lanchonete|pizzaria|padaria|confeitaria|hamburgueria|aliment)'
         then 'Alimentação e gastronomia (pela descrição)' else 'sem nicho registrado' end), count(*) from crm.oportunidades o
            left join crm.empresas e on e.id = o.empresa_id left join crm.nichos n on n.id = e.nicho_id
            where o.arquivado_em is null and o.data_cadastro between p_ini and p_fim group by 1 order by 2 desc) as d5(k, v)
  union all
  select 6, 'leads_trabalhados_por_nicho_efetivo'::text, k::text, v::bigint from (select coalesce(n.nome,
    case when lower(coalesce(e.o_que_vende, '') || ' ' || coalesce(e.nome, '') || ' ' || coalesce(o.titulo, ''))
              ~ '(restaurante|gastronom|culin|bistr|buffet|lanchonete|pizzaria|padaria|confeitaria|hamburgueria|aliment)'
         then 'Alimentação e gastronomia (pela descrição)' else 'sem nicho registrado' end), count(distinct o.id) from crm.v_interacoes_validas i
            join crm.oportunidades o on o.id = i.oportunidade_id
            left join crm.empresas e on e.id = o.empresa_id left join crm.nichos n on n.id = e.nicho_id
            where i.data_evento between p_ini and p_fim and i.tipo not in ('registro_interno', 'correcao') group by 1 order by 2 desc) as d6(k, v)
  union all
  select 7, 'desfechos_por_grupo_e_motivo'::text, k::text, v::bigint from (select e.grupo || ': ' || coalesce(m.nome, 'sem motivo padronizado'), count(*) from crm.oportunidades o
           join crm.etapas e on e.id = o.etapa_id left join crm.motivos_desfecho m on m.id = o.motivo_desfecho_id
           where o.arquivado_em is null and o.data_decisao between p_ini and p_fim group by 1 order by 2 desc) as d7(k, v)
  union all
  select 8, 'desfechos_padronizacao'::text, k::text, v::bigint from (select case when motivo_desfecho_id is not null and motivo_desfecho_texto is not null then 'motivo padronizado e explicação'
                       when motivo_desfecho_id is not null then 'só motivo padronizado'
                       when motivo_desfecho_texto is not null then 'só explicação'
                       else 'sem motivo' end, count(*)
           from crm.oportunidades where arquivado_em is null and data_decisao between p_ini and p_fim group by 1 order by 2 desc) as d8(k, v)
$function$;

CREATE OR REPLACE FUNCTION crm.transicoes_etapa(p_ini date, p_fim date)
 RETURNS TABLE(de text, para text, quantidade bigint)
 LANGUAGE sql
 STABLE
AS $function$
  select coalesce(d.nome, '(sem etapa anterior)'), p.nome, count(*)
    from crm.mudancas_etapa m
    join crm.oportunidades o on o.id = m.oportunidade_id
    left join crm.etapas d on d.id = m.de_etapa_id
    join crm.etapas p on p.id = m.para_etapa_id
   where m.fonte <> 'importacao' and m.mudou_em::date between p_ini and p_fim and coalesce(o.titulo, '') not like 'TESTE%'
   group by 1, 2
   order by 3 desc
$function$;

CREATE OR REPLACE FUNCTION crm.agente_periodo(p_ini date, p_fim date)
 RETURNS TABLE(ordem integer, chave text, rotulo text, definicao text, valor bigint)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'crm', 'public', 'pg_temp'
AS $function$
  with ca as (
    select c.* from crm.conversas_agente c join crm.oportunidades o on o.id = c.oportunidade_id
     where o.arquivado_em is null and coalesce(o.titulo, '') not like 'TESTE%' and crm.usuario_autorizado()
  ), msg as (
    select m.* from crm.mensagens_conversa m join crm.oportunidades o on o.id = m.oportunidade_id
     where m.criado_em::date between p_ini and p_fim and coalesce(o.titulo, '') not like 'TESTE%' and crm.usuario_autorizado()
  )
  select 1, 'abordagens', 'Leads abordados pelo agente', 'primeira mensagem do disparador no período',
         (select count(*) from ca where ca.primeira_mensagem_em::date between p_ini and p_fim)
  union all select 2, 'responderam', 'Leads que responderam', 'leads com ao menos uma mensagem recebida no período',
         (select count(distinct oportunidade_id) from msg where direcao = 'entrada')
  union all select 3, 'mensagens_agente', 'Mensagens enviadas pelo agente', 'mensagens de saída registradas no histórico do agente',
         (select count(*) from msg where direcao = 'saida')
  union all select 4, 'passados_humano', 'Passados para a equipe', 'conversas marcadas como humano no período',
         (select count(*) from ca where ca.humano and ca.humano_desde::date between p_ini and p_fim)
  union all select 5, 'agendados', 'Reuniões pedidas pelo agente', 'conversas em "agendado" atualizadas no período',
         (select count(*) from ca where ca.status = 'agendado' and ca.atualizado_em::date between p_ini and p_fim)
  union all select 6, 'sem_interesse', 'Sem interesse ou pediram para parar', 'conversas encerradas pelo lead no período',
         (select count(*) from ca where (ca.status = 'sem_interesse' or ca.nao_contatar) and ca.atualizado_em::date between p_ini and p_fim)
  order by 1
$function$;

CREATE OR REPLACE FUNCTION crm.primeiras_abordagens(p_ini date, p_fim date)
 RETURNS TABLE(enviadas integer, limite_min integer, limite_max integer, meta_semanal integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'crm', 'public', 'pg_temp'
AS $function$
  with t as (  -- número 1: config limite_diario; número 2: teto_diario. Número desligado não conta.
    select nullif(case when coalesce(crm.config('disparo_ativo'), 'false') = 'true'
                       then coalesce(nullif(crm.config('limite_diario'), '')::int, 0) else 0 end
                  + coalesce((select n.teto_diario from crm.numeros_whatsapp n where n.numero = 2 and n.dispara and n.inbox_id is not null), 0), 0) as dia)
  select (select count(*)::int from crm.interacoes
           where fonte = 'agente' and tipo = 'mensagem_enviada' and fonte_id like 'disparo:%'
             and data_evento between p_ini and p_fim),
         case when p_ini = p_fim and not crm.dia_util(p_ini) then null else t.dia end,
         case when p_ini = p_fim and not crm.dia_util(p_ini) then null else t.dia end,
         t.dia * (select count(*)::int from generate_series(0, 4) g where crm.dia_util(date_trunc('week', p_ini)::date + g))
    from t where crm.usuario_autorizado()
$function$;

CREATE OR REPLACE FUNCTION crm.painel_diario(p_dia date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'crm', 'public', 'pg_temp'
AS $function$
declare
  hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  v_dias date[];
begin
  if not crm.usuario_autorizado() then return null; end if;
  select array_agg(d order by d) into v_dias from (
    select d::date as d from generate_series(p_dia - 40, p_dia, interval '1 day') d
     where crm.dia_util(d::date) order by 1 desc limit 10) u;

  return jsonb_build_object(
    'serie', (
      with teste as (select id from crm.oportunidades where coalesce(titulo, '') like 'TESTE%'),
      envio as (
        select i.data_evento as dia, split_part(i.fonte_id, ':', 1) as tipo, c.numero_whatsapp as numero
          from crm.interacoes i join crm.conversas_agente c on c.oportunidade_id = i.oportunidade_id
         where i.fonte = 'agente' and i.tipo = 'mensagem_enviada' and i.data_evento = any(v_dias)
           and i.oportunidade_id not in (select id from teste)),
      msg as (
        select m.whatsapp, m.direcao, m.automatica, m.ouviu_oferta, m.convite, (m.criado_em at time zone 'America/Sao_Paulo')::date as dia
          from crm.mensagens_conversa m
         where m.modo in ('lead', 'humano') and m.oportunidade_id not in (select id from teste)),
      resp as (select distinct dia, whatsapp from msg where direcao = 'entrada' and not automatica),
      oferta as (select whatsapp, min(dia) as dia from msg where ouviu_oferta group by 1),
      convite as (select whatsapp, min(dia) as dia from msg where convite group by 1),
      lig as (select data_evento as dia, resultado from crm.v_interacoes_validas where canal = 'ligacao' and direcao = 'saida'),
      reuniao as (
        select coalesce((c.agendamento_criado_em at time zone 'America/Sao_Paulo')::date, o.data_reuniao) as dia
          from crm.oportunidades o left join crm.conversas_agente c on c.oportunidade_id = o.id
         where o.arquivado_em is null and coalesce(o.titulo, '') not like 'TESTE%')
      select jsonb_agg(jsonb_build_object(
        'dia', d,
        'abordagens_1', (select count(*) from envio e where e.dia = d and e.tipo = 'disparo' and e.numero = 1),
        'abordagens_2', (select count(*) from envio e where e.dia = d and e.tipo = 'disparo' and e.numero = 2),
        'followups_1', (select count(*) from envio e where e.dia = d and e.tipo = 'followup' and e.numero = 1),
        'followups_2', (select count(*) from envio e where e.dia = d and e.tipo = 'followup' and e.numero = 2),
        'responderam', (select count(*) from resp r where r.dia = d),
        'ouviram', (select count(*) from resp r join oferta f on f.whatsapp = r.whatsapp and f.dia = r.dia where r.dia = d),
        'convites', (select count(*) from convite c where c.dia = d),
        'reunioes', (select count(*) from reuniao u where u.dia = d),
        'ligacoes', (select count(*) from lig l where l.dia = d),
        'atendidas', (select count(*) from lig l where l.dia = d and l.resultado = 'atendeu')) order by d)
        from unnest(v_dias) d),
    'numeros', (
      select jsonb_agg(jsonb_build_object('numero', n.numero,
          'ativo', case when n.numero = 1 then coalesce(crm.config('disparo_ativo'), 'false') = 'true' else coalesce(n.dispara, false) end,
          'teto_abordagens', case when n.numero = 1 then coalesce(nullif(crm.config('limite_diario'), '')::int, 0) else n.teto_diario end,
          'teto_followups', n.teto_followup) order by n.numero)
        from crm.numeros_whatsapp n),
    'pendencias', (
      with ab as (
        select v.id, coalesce(v.empresa_nome, v.titulo) as nome, v.etapa, v.data_proxima_acao as data, v.proxima_acao as acao
          from crm.v_oportunidades_app v
         where v.etapa_grupo = 'aberta' and v.arquivado_em is null and coalesce(v.titulo, '') not like 'TESTE%'),
      esperando as (
        select a.id, a.nome, u.criado_em as desde
          from ab a
          join crm.conversas_agente c on c.oportunidade_id = a.id and c.humano and not c.nao_contatar and c.status <> 'sem_interesse'
          join lateral (select m.direcao, m.automatica, m.criado_em from crm.mensagens_conversa m
                         where m.oportunidade_id = a.id order by m.criado_em desc, m.id desc limit 1) u
            on u.direcao = 'entrada' and not u.automatica)
      select jsonb_build_object(
        'esperando', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'nome', nome, 'data', desde) order by desde), '[]') from esperando),
        'vencidas', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'nome', nome, 'data', data, 'acao', acao) order by data), '[]')
                       from ab where data < hoje),
        'sem_data', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'nome', nome) order by nome), '[]')
                       from ab where etapa = 'Em conversa' and data is null))));
end $function$;

CREATE OR REPLACE FUNCTION crm.funil_por_origem()
 RETURNS TABLE(etapa text, ordem integer, grupo text, prospeccao text, oportunidades bigint)
 LANGUAGE sql
 STABLE
AS $function$
  select e.nome, e.ordem::int, e.grupo, coalesce(o.prospeccao, 'não informada'), count(o.id)
    from crm.etapas e
    left join crm.oportunidades o on o.etapa_id = e.id and o.arquivado_em is null and coalesce(o.titulo, '') not like 'TESTE%'
   group by 1, 2, 3, 4
   order by 2, 4
$function$;

CREATE OR REPLACE FUNCTION crm.qualidade_dados()
 RETURNS TABLE(ordem integer, item text, quantidade bigint, total bigint)
 LANGUAGE sql
 STABLE
AS $function$
  with ab as (
    select o.*, c.telefone, c.email, e.nicho_id from crm.oportunidades o
      join crm.etapas et on et.id = o.etapa_id and et.grupo = 'aberta'
      left join crm.contatos c on c.id = o.contato_principal_id
      left join crm.empresas e on e.id = o.empresa_id
     where o.arquivado_em is null and coalesce(o.titulo, '') not like 'TESTE%'
  ), fe as (
    select o.* from crm.oportunidades o join crm.etapas et on et.id = o.etapa_id and et.grupo in ('perdida', 'descartada')
     where o.arquivado_em is null and coalesce(o.titulo, '') not like 'TESTE%'
  )
  select 1, 'Abertas sem telefone do contato', (select count(*) from ab where coalesce(telefone, '') = ''), (select count(*) from ab)
  union all select 2, 'Abertas sem e-mail do contato', (select count(*) from ab where coalesce(email, '') = ''), (select count(*) from ab)
  union all select 3, 'Abertas sem necessidade registrada', (select count(*) from ab where coalesce(necessidade_resumo, '') = ''), (select count(*) from ab)
  union all select 4, 'Abertas sem nicho', (select count(*) from ab where nicho_id is null), (select count(*) from ab)
  union all select 5, 'Abertas sem data da próxima ação', (select count(*) from ab where data_proxima_acao is null), (select count(*) from ab)
  union all select 6, 'Encerradas sem motivo padronizado', (select count(*) from fe where motivo_desfecho_id is null), (select count(*) from fe)
  union all select 7, 'Interações sem executor identificado', (select count(*) from crm.v_interacoes_validas where executor_id is null and tipo not in ('registro_interno', 'correcao')),
                      (select count(*) from crm.v_interacoes_validas where tipo not in ('registro_interno', 'correcao'))
  union all select 8, 'Interações sem data', (select count(*) from crm.v_interacoes_validas where data_evento is null), (select count(*) from crm.v_interacoes_validas)
  order by 1
$function$;

-- ---------------------------------------------------------------- gatilhos
create function crm.tocar_atualizado() returns trigger language plpgsql as $$ begin new.atualizado_em := now(); return new; end $$;
create function crm.bloquear_exclusao() returns trigger language plpgsql as $$ begin raise exception 'Nada é apagado no CRM: arquive o registro.'; end $$;

-- mudar de etapa sempre deixa histórico
create function crm.registrar_mudanca_etapa() returns trigger language plpgsql security definer set search_path = crm, public, pg_temp as $$
begin
  if tg_op = 'INSERT' or new.etapa_id <> old.etapa_id then
    insert into crm.mudancas_etapa (oportunidade_id, de_etapa_id, para_etapa_id, mudou_por_id)
    values (new.id, case when tg_op = 'UPDATE' then old.etapa_id end, new.etapa_id, crm.equipe_do_usuario());
  end if;
  return null;
end $$;

-- auditoria: quem mudou o quê
create function crm.auditar() returns trigger language plpgsql security definer set search_path = crm, public, pg_temp as $$
declare campos jsonb;
begin
  if tg_op = 'UPDATE' then
    select jsonb_object_agg(n.key, jsonb_build_object('de', to_jsonb(old) -> n.key, 'para', n.value)) into campos
      from jsonb_each(to_jsonb(new)) n where n.key <> 'atualizado_em' and n.value is distinct from to_jsonb(old) -> n.key;
    if campos is null then return null; end if;
  else
    campos := to_jsonb(new);
  end if;
  insert into crm.alteracoes (tabela, registro_id, operacao, campos, usuario_id, equipe_id)
  values (tg_table_name, new.id, lower(tg_op), campos, auth.uid(), crm.equipe_do_usuario());
  return null;
end $$;

-- conversa efetiva tira o lead de "Novo lead"/"Tentando contato" e o leva para "Em conversa"
create function crm.avancar_por_conversa() returns trigger language plpgsql security definer set search_path = crm, public, pg_temp as $$
begin
  if new.conversa_efetiva = 'sim' then
    update crm.oportunidades o set etapa_id = (select id from crm.etapas where nome = 'Em conversa')
     where o.id = new.oportunidade_id and o.etapa_id in (select id from crm.etapas where nome in ('Novo lead', 'Tentando contato'));
  end if;
  return null;
end $$;

do $$
declare t text;
begin
  foreach t in array array['empresas','contatos','oportunidades'] loop
    execute format('create trigger tocar before update on crm.%I for each row execute function crm.tocar_atualizado()', t);
    execute format('create trigger auditar after insert or update on crm.%I for each row execute function crm.auditar()', t);
    execute format('create trigger sem_exclusao before delete on crm.%I for each row execute function crm.bloquear_exclusao()', t);
  end loop;
end $$;
create trigger mudanca_etapa after insert or update of etapa_id on crm.oportunidades for each row execute function crm.registrar_mudanca_etapa();
create trigger avancar after insert on crm.interacoes for each row execute function crm.avancar_por_conversa();

-- ---------------------------------------------------------------- acesso: login não basta, precisa estar em usuarios_app
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'crm' loop
    execute format('alter table crm.%I enable row level security', t);
    execute format('create policy equipe_le_e_grava on crm.%I using (crm.usuario_autorizado()) with check (crm.usuario_autorizado())', t);
  end loop;
  for t in select viewname from pg_views where schemaname = 'crm' loop
    execute format('alter view crm.%I set (security_invoker = true)', t);
  end loop;
end $$;

-- ---------------------------------------------------------------- listas fixas
insert into crm.etapas (id, nome, ordem, grupo) values
 (1,'Novo lead',1,'aberta'),(2,'Tentando contato',2,'aberta'),(10,'Em conversa',3,'aberta'),(3,'Ligação agendada',4,'aberta'),(4,'Reunião agendada',5,'aberta'),
 (5,'Contrato e pagamento',6,'aberta'),(6,'Onboarding',7,'ganha'),(7,'Ganho',8,'ganha'),(8,'Perdido',9,'perdida'),(9,'Descartado',10,'descartada');
insert into crm.funil_etapas (id, ordem, nome, prazo_dias) values
 (1,1,'Abordagem inicial',1),(10,2,'Tentativa 1',1),(11,3,'Tentativa 2',1),(12,4,'Tentativa 3',1),(2,5,'Conexão',5),(3,6,'Interesse',7),
 (4,7,'Qualificação',7),(5,8,'Reunião agendada',10),(6,9,'Reunião realizada',10),(7,10,'Negociação',15),(8,11,'Fechamento',20),(9,12,'Pós-venda',25);
insert into crm.motivos_desfecho (id, nome) values (1,'Sem resposta'),(2,'Contato inválido'),(3,'Sem perfil comercial'),(4,'Sem interesse'),(5,'Sem orçamento'),
 (6,'Momento inadequado'),(7,'Fora do escopo'),(8,'Decisão interna'),(9,'Outro'),(10,'Não informado');
