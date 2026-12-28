-- Dados fictícios. As datas são relativas a hoje, então a demonstração nunca fica velha.
-- Nenhum nome, telefone ou empresa daqui é real (telefones com 90000, e-mails @exemplo.com).
select setseed(0.42);

insert into crm.equipe (id, nome, tipo, papel) values
 ('10000000-0000-4000-8000-000000000001','Ana Ribeiro','pessoa','Comercial'),
 ('10000000-0000-4000-8000-000000000002','Bruno Teles','pessoa','Comercial'),
 ('10000000-0000-4000-8000-000000000003','Carla Nunes','pessoa','Gestão'),
 ('10000000-0000-4000-8000-000000000004','Lia IA','assistente_virtual','Primeiro contato');
insert into crm.usuarios_app (user_id, email, equipe_id) values
 ('00000000-0000-4000-8000-000000000001','demo@exemplo.com','10000000-0000-4000-8000-000000000001');
insert into crm.config_agente (chave, valor) values
 ('funil_responsaveis','Ana Ribeiro,Bruno Teles,Carla Nunes'),('disparo_ativo','true'),('limite_diario','8');
insert into crm.numeros_whatsapp (numero, inbox_id, dispara, teto_diario, teto_followup) values (1,'1',true,8,10),(2,'2',true,6,10);
insert into crm.nichos (id, nome) values (1,'Alimentação'),(2,'Saúde e bem-estar'),(3,'Varejo'),(4,'Serviços'),(5,'Educação');

create temp table base on commit drop as
select g as n,
       (array['Padaria','Clínica','Loja','Studio','Escola','Oficina','Café','Mercado','Instituto','Ateliê'])[1 + (g % 10)] || ' ' ||
       (array['Aurora','Horizonte','Ipê','Maré','Jacarandá','Serra Azul','Girassol','Vila Nova','Boa Vista','Araucária','Cedro','Lumiar','Poente'])[1 + (g % 13)] as empresa,
       (1 + (g % 5))::smallint as nicho,
       (array['Marina','Rafael','Juliana','Diego','Patrícia','Lucas','Fernanda','André','Beatriz','Caio','Sofia'])[1 + (g % 11)] || ' ' ||
       (array['Alves','Barros','Campos','Dias','Freitas','Moraes','Prado'])[1 + (g % 7)] as pessoa,
       (array[1,1,1,2,2,10,10,10,3,4,4,5,6,7,8,9])[1 + floor(random() * 16)::int] as etapa,
       floor(random() * 45)::int as idade,
       gen_random_uuid() as emp, gen_random_uuid() as ct, gen_random_uuid() as op
  from generate_series(1, 90) g;

insert into crm.empresas (id, nome, nicho_id, o_que_vende, site)
select emp, empresa, nicho, 'Produtos e serviços para a região', case when n % 3 = 0 then 'https://exemplo.com' end from base;
insert into crm.contatos (id, empresa_id, nome, cargo, telefone, email, decisor)
select ct, emp, pessoa, case when n % 2 = 0 then 'Proprietário(a)' else 'Atendimento' end,
       '(11) 90000-' || lpad(n::text, 4, '0'), case when n % 3 <> 0 then 'contato' || n || '@exemplo.com' end, n % 2 = 0 from base;
insert into crm.oportunidades (id, empresa_id, contato_principal_id, titulo, etapa_id, prospeccao, necessidade_resumo,
  data_cadastro, criado_em, data_decisao, motivo_desfecho_id, proxima_acao, data_proxima_acao, mensalidade_apresentada)
select op, emp, ct, empresa || ' | ' || pessoa, etapa, case when n % 5 = 0 then 'inbound' else 'outbound' end,
       case when etapa not in (1, 2) then 'Quer organizar o atendimento pelo WhatsApp' end,
       current_date - idade, now() - make_interval(days => idade),
       case when etapa in (6, 7, 8, 9) then current_date - (idade / 2) end,
       case when etapa in (8, 9) then (1 + (n % 8))::smallint end,
       case when etapa in (2, 10, 3, 4) then (array['Ligar de novo','Enviar proposta','Confirmar reunião','Retornar no WhatsApp'])[1 + (n % 4)] end,
       case when etapa in (2, 10, 3, 4) then current_date + (n % 9) - 3 end,
       case when etapa in (4, 5, 6, 7) then 490 + (n % 5) * 100 end
  from base;
insert into crm.oportunidade_responsaveis (oportunidade_id, equipe_id)
select op, ('10000000-0000-4000-8000-00000000000' || (1 + n % 3))::uuid from base;
insert into crm.oportunidade_responsaveis (oportunidade_id, equipe_id)
select op, '10000000-0000-4000-8000-000000000004' from base where n % 2 = 0;

insert into crm.conversas_agente (oportunidade_id, contato_id, whatsapp, status, humano, humano_desde, primeira_mensagem_em, ultima_mensagem, numero_whatsapp, agendamento_criado_em)
select op, ct, '55119' || lpad(n::text, 8, '0'),
       case when etapa = 1 then 'na_fila' when etapa in (3, 4) then 'agendado' when etapa in (8, 9) then 'sem_interesse' else 'conversando' end,
       etapa in (3, 4, 5), case when etapa in (3, 4, 5) then now() - make_interval(days => idade / 3) end,
       case when etapa <> 1 then now() - make_interval(days => idade) end, now() - make_interval(days => idade / 3),
       1 + (n % 2), case when etapa in (4, 5, 6, 7) then now() - make_interval(days => idade / 3) end
  from base;

-- envios, respostas e ligações dos últimos 45 dias (só dias de semana)
with ev as (
  select b.op, b.ct, b.n, (current_date - d)::date as dia, random() as r
    from base b cross join lateral generate_series(0, b.idade, 1) d
   where b.etapa <> 1 and extract(isodow from current_date - d) < 6 and random() < 0.16
)
insert into crm.interacoes (oportunidade_id, contato_id, data_evento, hora_evento, canal, direcao, tipo, resultado, conversa_efetiva, executor_id, interlocutor_papel, resumo, fonte, fonte_id, registrado_em)
select op, ct, dia, make_time(9 + (n % 9), (n * 7) % 60, 0),
       case when r < 0.75 then 'whatsapp' else 'ligacao' end,
       case when r >= 0.50 and r < 0.75 then 'entrada' else 'saida' end,
       case when r < 0.50 then 'mensagem_enviada' when r < 0.75 then 'resposta_recebida' when r < 0.90 then 'tentativa_ligacao' else 'conversa' end,
       case when r < 0.50 then 'enviado' when r < 0.75 then 'respondeu' when r < 0.90 then 'nao_atendeu' else 'atendeu' end,
       case when (r >= 0.66 and r < 0.75) or r >= 0.90 then 'sim' else 'nao' end,
       case when r < 0.50 then '10000000-0000-4000-8000-000000000004'::uuid when r >= 0.75 then ('10000000-0000-4000-8000-00000000000' || (1 + n % 3))::uuid end,
       case when r >= 0.90 then case when n % 2 = 0 then 'decisor' else 'secretaria_recepcao' end end,
       case when r < 0.50 then 'Mensagem enviada' when r < 0.75 then 'Respondeu pedindo mais informações' when r < 0.90 then 'Ligação sem resposta' else 'Conversa por telefone sobre a operação' end,
       case when r < 0.50 then 'agente' else 'app' end,
       case when r < 0.35 then 'disparo:' || n when r < 0.50 then 'followup:' || n end,
       dia + make_time(9 + (n % 9), 0, 0)
  from ev;

insert into crm.mensagens_conversa (whatsapp, oportunidade_id, direcao, texto, criado_em, ouviu_oferta, convite)
select c.whatsapp, i.oportunidade_id, case when i.direcao = 'entrada' then 'entrada' else 'saida' end, i.resumo,
       i.data_evento + i.hora_evento, i.direcao = 'saida' and random() < 0.3, i.direcao = 'saida' and random() < 0.15
  from crm.interacoes i join crm.conversas_agente c on c.oportunidade_id = i.oportunidade_id where i.canal = 'whatsapp';

insert into crm.funil_cartoes (oportunidade_id, etapa_id, responsavel_id, distribuido_para_id, etapa_desde, enviado_em)
select op, (array[1,10,11,2,3,4,5,7,8])[1 + (n % 9)],
       ('10000000-0000-4000-8000-00000000000' || (1 + n % 3))::uuid, ('10000000-0000-4000-8000-00000000000' || (1 + n % 3))::uuid,
       now() - make_interval(days => n % 8), now() - make_interval(days => 10)
  from base where etapa in (2, 10, 3, 4) ;

insert into crm.metas_semana (semana, chave, rotulo_planilha, meta)
select (date_trunc('week', current_date) - make_interval(weeks => s))::date, m.chave, m.rotulo, m.meta
  from generate_series(0, 3) s, (values ('novos_leads','Novos leads',20), ('whatsapps_enviados','WhatsApps enviados',60)) m(chave, rotulo, meta);
