import { useState, type FormEvent } from 'react'
import { format } from 'date-fns'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/providers/auth-provider'
import { useLookups } from '@/providers/lookups-provider'
import { PROSPECCAO } from '@/lib/rotulos'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Campo, NENHUM, SelectMapa } from './campo'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCreated: (id: string) => void
}

export function NovaOportunidadeDialog({ open, onOpenChange, onCreated }: Props) {
  const { membro } = useAuth()
  const { etapas, nichos } = useLookups()
  const [empresa, setEmpresa] = useState('')
  const [nichoId, setNichoId] = useState<string>(NENHUM)
  const [contato, setContato] = useState('')
  const [telefone, setTelefone] = useState('')
  const [titulo, setTitulo] = useState('')
  const [prospeccao, setProspeccao] = useState<string | null>('outbound')
  const [etapaId, setEtapaId] = useState<string>('')
  const [salvando, setSalvando] = useState(false)

  const etapa = etapaId || String(etapas[0]?.id ?? '')
  const tituloFinal = titulo.trim() || empresa.trim() || contato.trim()

  function limpar() {
    setEmpresa('')
    setNichoId(NENHUM)
    setContato('')
    setTelefone('')
    setTitulo('')
    setProspeccao('outbound')
    setEtapaId('')
  }

  async function criar(e: FormEvent) {
    e.preventDefault()
    if (!tituloFinal || !etapa) return
    setSalvando(true)
    try {
      let empresaId: string | null = null
      if (empresa.trim()) {
        const r = await supabase
          .from('empresas')
          .insert({ nome: empresa.trim(), nicho_id: nichoId === NENHUM ? null : Number(nichoId) })
          .select('id')
          .single()
        if (r.error) throw r.error
        empresaId = r.data.id as string
      }
      let contatoId: string | null = null
      if (contato.trim() || telefone.trim()) {
        const r = await supabase
          .from('contatos')
          .insert({ empresa_id: empresaId, nome: contato.trim() || null, telefone: telefone.trim() || null })
          .select('id')
          .single()
        if (r.error) throw r.error
        contatoId = r.data.id as string
      }
      const r = await supabase
        .from('oportunidades')
        .insert({
          titulo: tituloFinal,
          empresa_id: empresaId,
          contato_principal_id: contatoId,
          etapa_id: Number(etapa),
          prospeccao,
          data_cadastro: format(new Date(), 'yyyy-MM-dd'),
        })
        .select('id')
        .single()
      if (r.error) throw r.error
      const id = r.data.id as string
      if (membro) {
        const rr = await supabase.from('oportunidade_responsaveis').insert({ oportunidade_id: id, equipe_id: membro.id, fonte: 'app' })
        if (rr.error) throw rr.error
      }
      toast.success('Oportunidade criada')
      limpar()
      onOpenChange(false)
      onCreated(id)
    } catch (err) {
      toast.error('Não foi possível criar', { description: (err as Error).message })
    } finally {
      setSalvando(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Nova oportunidade</DialogTitle>
        </DialogHeader>
        <form onSubmit={(e) => void criar(e)} className="grid grid-cols-2 gap-3">
          <Campo label="Empresa" className="col-span-2">
            <Input autoFocus value={empresa} onChange={(e) => setEmpresa(e.target.value)} placeholder="Deixe vazio se a pessoa não tem empresa" />
          </Campo>
          <Campo label="Nicho">
            <Select value={nichoId} onValueChange={setNichoId}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NENHUM}>Sem nicho</SelectItem>
                {nichos.map((n) => (
                  <SelectItem key={n.id} value={String(n.id)}>
                    {n.nome}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Campo>
          <Campo label="Prospecção">
            <SelectMapa valor={prospeccao} mapa={PROSPECCAO} onChange={setProspeccao} />
          </Campo>
          <Campo label="Contato">
            <Input value={contato} onChange={(e) => setContato(e.target.value)} />
          </Campo>
          <Campo label="Telefone / WhatsApp">
            <Input value={telefone} onChange={(e) => setTelefone(e.target.value)} />
          </Campo>
          <Campo label="Título" className="col-span-2">
            <Input value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder={tituloFinal || 'Usa o nome da empresa se ficar vazio'} />
          </Campo>
          <Campo label="Etapa" className="col-span-2">
            <Select value={etapa} onValueChange={setEtapaId}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {etapas.map((x) => (
                  <SelectItem key={x.id} value={String(x.id)}>
                    {x.nome}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Campo>
          <DialogFooter className="col-span-2 mt-2">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={salvando || !tituloFinal}>
              {salvando && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Criar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
