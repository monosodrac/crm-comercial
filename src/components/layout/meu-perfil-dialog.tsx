import { useRef, useState } from 'react'
import { Camera, Loader2, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/providers/auth-provider'
import { useLookups } from '@/providers/lookups-provider'
import { AvatarMembro } from '@/components/avatar-membro'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'

const TIPOS = ['image/png', 'image/jpeg', 'image/webp']
const LIMITE = 2 * 1024 * 1024

/** Meu perfil: a pessoa troca a própria foto. O nome é o da equipe do CRM (não editável aqui). */
export function MeuPerfilDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const { membro, session, recarregarMembro } = useAuth()
  const { reload } = useLookups()
  const input = useRef<HTMLInputElement>(null)
  const [enviando, setEnviando] = useState(false)

  async function enviar(arq: File) {
    if (!membro) return
    if (!TIPOS.includes(arq.type)) return void toast.error('Use uma imagem PNG, JPG ou WEBP')
    if (arq.size > LIMITE) return void toast.error('A imagem passa de 2 MB', { description: 'Use uma foto menor.' })
    setEnviando(true)
    try {
      const ext = arq.type.split('/')[1].replace('jpeg', 'jpg')
      const caminho = `${membro.id}/${Date.now()}.${ext}`
      const up = await supabase.storage.from('avatares').upload(caminho, arq, { contentType: arq.type })
      if (up.error) throw up.error
      const url = supabase.storage.from('avatares').getPublicUrl(caminho).data.publicUrl
      const r = await supabase.from('equipe').update({ foto_url: url }).eq('id', membro.id)
      if (r.error) throw r.error
      await Promise.all([recarregarMembro(), reload()])
      toast.success('Foto atualizada')
    } catch (e) {
      toast.error('Não foi possível trocar a foto', { description: (e as Error).message })
    } finally {
      setEnviando(false)
      if (input.current) input.current.value = ''
    }
  }

  // Tira a foto do perfil (volta para as iniciais). O arquivo antigo fica guardado no armazenamento.
  async function remover() {
    if (!membro?.foto_url || !confirm('Remover sua foto de perfil?')) return
    setEnviando(true)
    const r = await supabase.from('equipe').update({ foto_url: null }).eq('id', membro.id)
    if (r.error) toast.error('Não foi possível remover a foto', { description: r.error.message })
    else {
      await Promise.all([recarregarMembro(), reload()])
      toast.success('Foto removida')
    }
    setEnviando(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Meu perfil</DialogTitle>
          <DialogDescription>A foto aparece nos cards e no histórico em que você é responsável.</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col items-center gap-4 py-2">
          <AvatarMembro nome={membro?.nome} foto={membro?.foto_url} className="h-24 w-24 text-2xl" />
          <div className="text-center">
            <p className="font-medium">{membro?.nome ?? 'Sem vínculo com a equipe'}</p>
            <p className="text-sm text-muted-foreground">{session?.user.email}</p>
          </div>
          <input
            ref={input}
            type="file"
            accept={TIPOS.join(',')}
            className="hidden"
            onChange={(e) => e.target.files?.[0] && void enviar(e.target.files[0])}
          />
          <Button onClick={() => input.current?.click()} disabled={enviando || !membro}>
            {enviando ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Camera className="mr-2 h-4 w-4" />}
            {membro?.foto_url ? 'Trocar foto' : 'Enviar foto'}
          </Button>
          {membro?.foto_url && (
            <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive" onClick={() => void remover()} disabled={enviando}>
              <Trash2 className="mr-2 h-4 w-4" />
              Remover foto
            </Button>
          )}
          <p className="text-xs text-muted-foreground">PNG, JPG ou WEBP, até 2 MB.</p>
        </div>
      </DialogContent>
    </Dialog>
  )
}
