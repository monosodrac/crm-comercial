import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Loader2, ShieldCheck } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/providers/auth-provider'
import { Button } from '@/components/ui/button'

// Só o Claude pode receber a autorização. Qualquer outro destino é recusado, mesmo que a pessoa queira aprovar.
const DESTINOS = ['https://claude.ai/api/mcp/auth_callback']

type Pedido = { id: string; nome: string }

/** Tela de consentimento do OAuth do Supabase: a pessoa, já logada no CRM, libera o conector do Claude. */
export function AutorizarPage() {
  const { membro, session } = useAuth()
  const [params] = useSearchParams()
  const id = params.get('authorization_id')
  const [pedido, setPedido] = useState<Pedido | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const lido = useRef<string | null>(null)

  useEffect(() => {
    if (!id) return setErro('Abra esta tela a partir do Claude, ao conectar o CRM.')
    if (lido.current === id) return
    lido.current = id
    void supabase.auth.oauth.getAuthorizationDetails(id).then(({ data, error }) => {
      if (error || !data) return setErro('Pedido de autorização inválido ou vencido. Conecte de novo pelo Claude.')
      if (!('authorization_id' in data)) {
        // Já autorizado antes: o Supabase devolve o endereço de volta pronto.
        if (DESTINOS.some((d) => data.redirect_url.startsWith(`${d}?`))) window.location.assign(data.redirect_url)
        else setErro('Destino não permitido.')
        return
      }
      if (!DESTINOS.includes(data.redirect_uri)) return setErro(`Destino não permitido: ${data.redirect_uri}. Não autorize.`)
      setPedido({ id: data.authorization_id, nome: data.client.name })
    })
  }, [id])

  async function responder(aprovar: boolean) {
    if (!pedido) return
    setEnviando(true)
    const opcoes = { skipBrowserRedirect: true }
    const { data, error } = aprovar
      ? await supabase.auth.oauth.approveAuthorization(pedido.id, opcoes)
      : await supabase.auth.oauth.denyAuthorization(pedido.id, opcoes)
    if (error || !data) {
      setErro(error?.message ?? 'Não foi possível responder ao pedido.')
      setEnviando(false)
      return
    }
    window.location.assign(data.redirect_url)
  }

  return (
    <div className="flex min-h-full items-center justify-center bg-background p-4">
      <div className="w-full max-w-md space-y-4 rounded-2xl border bg-card p-8 shadow-xl">
        <div className="flex items-center gap-3">
          <ShieldCheck className="h-6 w-6 text-primary" />
          <h1 className="text-lg font-semibold">Conectar o Claude ao CRM</h1>
        </div>
        {erro ? (
          <p className="text-sm text-destructive">{erro}</p>
        ) : !pedido ? (
          <Loader2 className="mx-auto h-6 w-6 animate-spin text-muted-foreground" />
        ) : (
          <>
            <p className="text-sm">
              <strong>{pedido.nome}</strong> pede para usar o CRM como <strong>{membro?.nome ?? session?.user.email}</strong>.
            </p>
            <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
              <li>Ler leads, histórico e o Funil.</li>
              <li>Registrar ligações, definir a próxima ação e mover leads no Funil, no seu nome.</li>
              <li>Os dados consultados passam pela sua conta do Claude.</li>
            </ul>
            <p className="text-sm text-muted-foreground">Só autorize se foi você que acabou de pedir a conexão no Claude.</p>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" disabled={enviando} onClick={() => void responder(false)}>
                Recusar
              </Button>
              <Button disabled={enviando} onClick={() => void responder(true)}>
                Autorizar
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
