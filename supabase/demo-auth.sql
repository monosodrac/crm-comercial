-- Só para o modo demonstração: imita o auth.uid() do Supabase com um usuário fixo.
create schema if not exists auth;
create function auth.uid() returns uuid language sql stable as $$ select '00000000-0000-4000-8000-000000000001'::uuid $$;
