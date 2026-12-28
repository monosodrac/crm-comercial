-- Partes que só existem no Supabase: permissões da API, tempo real e fotos da equipe. Rode depois do schema.sql.
grant usage on schema crm to authenticated, service_role;
grant select, insert, update on all tables in schema crm to authenticated;
grant all on all tables in schema crm to service_role;
grant usage on all sequences in schema crm to authenticated, service_role;
revoke execute on all functions in schema crm from public, anon;
grant execute on all functions in schema crm to authenticated, service_role;

alter publication supabase_realtime add table crm.oportunidades, crm.oportunidade_responsaveis, crm.interacoes,
  crm.conversas_agente, crm.empresas, crm.contatos, crm.equipe, crm.funil_cartoes;

insert into storage.buckets (id, name, public) values ('avatares', 'avatares', true) on conflict (id) do nothing;
create policy avatares_envio on storage.objects for insert to authenticated
  with check (bucket_id = 'avatares' and crm.usuario_autorizado());

-- Depois de criar o primeiro usuário em Authentication, libere o acesso dele:
--   insert into crm.equipe (nome, tipo) values ('Seu nome', 'pessoa') returning id;
--   insert into crm.usuarios_app (user_id, email, equipe_id) values ('<id do usuário>', '<e-mail>', '<id da equipe>');
--   insert into crm.config_agente (chave, valor) values ('funil_responsaveis', 'Seu nome');
