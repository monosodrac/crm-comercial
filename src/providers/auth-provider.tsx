import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'
import type { Membro, UsuarioApp } from '@/types/db'

interface AuthState {
  session: Session | null
  /** Cadastro do usuário em crm.usuarios_app; nulo = logado mas sem permissão no CRM. */
  usuario: UsuarioApp | null
  /** Pessoa da equipe ligada ao usuário (quem aparece como autor no histórico). */
  membro: Membro | null
  loading: boolean
  signOut: () => Promise<void>
  recarregarMembro: () => Promise<void>
}

const AuthContext = createContext<AuthState>({
  session: null,
  usuario: null,
  membro: null,
  loading: true,
  signOut: async () => {},
  recarregarMembro: async () => {},
})

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [usuario, setUsuario] = useState<UsuarioApp | null>(null)
  const [membro, setMembro] = useState<Membro | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      if (!data.session) setLoading(false)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s)
      if (!s) {
        setUsuario(null)
        setMembro(null)
        setLoading(false)
      }
    })
    return () => sub.subscription.unsubscribe()
  }, [])

  const userId = session?.user.id
  useEffect(() => {
    if (!userId) return
    let cancelled = false
    setLoading(true)
    ;(async () => {
      // A política só deixa ler se o usuário estiver autorizado; sem linha = sem acesso ao CRM.
      const { data } = await supabase.from('usuarios_app').select('*').eq('user_id', userId).maybeSingle()
      const u = (data as UsuarioApp | null) ?? null
      let m: Membro | null = null
      if (u?.equipe_id) {
        const r = await supabase.from('equipe').select('*').eq('id', u.equipe_id).maybeSingle()
        m = (r.data as Membro | null) ?? null
      }
      if (cancelled) return
      setUsuario(u && u.ativo ? u : null)
      setMembro(m)
      setLoading(false)
    })()
    return () => {
      cancelled = true
    }
  }, [userId])

  return (
    <AuthContext.Provider
      value={{
        session,
        usuario,
        membro,
        loading,
        signOut: async () => void (await supabase.auth.signOut()),
        recarregarMembro: async () => {
          if (!usuario?.equipe_id) return
          const r = await supabase.from('equipe').select('*').eq('id', usuario.equipe_id).maybeSingle()
          setMembro((r.data as Membro | null) ?? null)
        },
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
