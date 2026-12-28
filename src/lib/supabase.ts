import { createClient } from '@supabase/supabase-js'

// Com VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY o app usa o seu projeto Supabase (esquema "crm").
// Sem elas, entra em modo demonstração: o mesmo banco roda no navegador, com dados fictícios.
// Só a chave pública (anon) vai para o navegador; o acesso é liberado por login + lista crm.usuarios_app (RLS).
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const modoDemo = !url || !anonKey
export const SCHEMA = 'crm'

const criarReal = () =>
  createClient(url!, anonKey!, {
    auth: { persistSession: true, autoRefreshToken: true },
    db: { schema: SCHEMA },
  })

// o PGlite só é baixado no modo demonstração
export const supabase = modoDemo
  ? ((await import('@/demo/client')).criarClienteDemo() as unknown as ReturnType<typeof criarReal>)
  : criarReal()
