import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Archive, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import { likePattern, usePagedSearch } from '@/hooks/use-paged-search'
import type { Contato } from '@/types/db'
import { ListPage } from '@/components/list-page'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Campo, NENHUM } from '@/components/leads/campo'
import { initials } from '@/lib/utils'

type Linha = Contato & { empresa: { id: string; nome: string } | null }

export function ContatosPage() {
  const [params, setParams] = useSearchParams()
  const editarId = params.get('editar')
  const [editando, setEditando] = useState<Contato | 'novo' | null>(null)

  const buscar = useCallback(async (q: string, from: number, to: number) => {
    let req = supabase
      .from('contatos')
      .select('*, empresa:empresas(id, nome)')
      .is('arquivado_em', null)
      .order('nome')
      .range(from, to)
    if (q) {
      const like = likePattern(q)
      req = req.or(`nome.ilike.${like},telefone.ilike.${like},email.ilike.${like}`)
    }
    const { data, error } = await req
    return { data: (data ?? []) as Linha[], error: error?.message ?? null }
  }, [])
  const lista = usePagedSearch(buscar)

  useEffect(() => {
    if (!editarId) return
    supabase.from('contatos').select('*').eq('id', editarId).maybeSingle().then(({ data }) => data && setEditando(data as Contato))
  }, [editarId])

  function fechar() {
    setEditando(null)
    if (editarId) setParams({}, { replace: true })
  }

  return (
    <>
      <ListPage
        title="Contatos"
        subtitle="Pessoas com quem a equipe conversa"
        query={lista.query}
        onQuery={lista.setQuery}
        placeholder="Buscar por nome, telefone ou e-mail…"
        onCreate={() => setEditando('novo')}
        createLabel="Novo contato"
        loading={lista.loading}
        error={lista.error}
        empty={lista.rows.length === 0}
        hasMore={lista.hasMore}
        onLoadMore={lista.loadMore}
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nome</TableHead>
              <TableHead>Cargo</TableHead>
              <TableHead>Telefone</TableHead>
              <TableHead>Empresa</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {lista.rows.map((c) => (
              <TableRow key={c.id} className="cursor-pointer" onClick={() => setEditando(c)}>
                <TableCell>
                  <span className="flex items-center gap-3">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/15 text-xs font-semibold text-primary">
                      {initials(c.nome)}
                    </span>
                    <span className="font-medium">{c.nome || 'Sem nome'}</span>
                    {c.decisor && <span className="rounded bg-emerald-500/15 px-1.5 text-[10px] text-emerald-600">decisor</span>}
                  </span>
                </TableCell>
                <TableCell className="text-muted-foreground">{c.cargo || '—'}</TableCell>
                <TableCell className="tabular-nums text-muted-foreground">{c.telefone || '—'}</TableCell>
                <TableCell className="text-muted-foreground">{c.empresa?.nome || '—'}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </ListPage>

      <ContatoDialog contato={editando} onClose={fechar} onSaved={() => { fechar(); lista.reload() }} />
    </>
  )
}

function ContatoDialog({ contato, onClose, onSaved }: { contato: Contato | 'novo' | null; onClose: () => void; onSaved: () => void }) {
  const novo = contato === 'novo'
  const [f, setF] = useState({ nome: '', cargo: '', telefone: '', email: '', decisor: NENHUM, empresa_id: NENHUM })
  const [empresas, setEmpresas] = useState<{ id: string; nome: string }[]>([])
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    if (!contato) return
    const c = contato === 'novo' ? null : contato
    setF({
      nome: c?.nome ?? '',
      cargo: c?.cargo ?? '',
      telefone: c?.telefone ?? '',
      email: c?.email ?? '',
      decisor: c?.decisor === null || c?.decisor === undefined ? NENHUM : c.decisor ? 'sim' : 'nao',
      empresa_id: c?.empresa_id ?? NENHUM,
    })
    supabase
      .from('empresas')
      .select('id, nome')
      .is('arquivado_em', null)
      .order('nome')
      .limit(2000)
      .then(({ data }) => setEmpresas((data ?? []) as { id: string; nome: string }[]))
  }, [contato])

  async function salvar(ev: FormEvent) {
    ev.preventDefault()
    setSalvando(true)
    const dados = {
      nome: f.nome.trim() || null,
      cargo: f.cargo.trim() || null,
      telefone: f.telefone.trim() || null,
      email: f.email.trim() || null,
      decisor: f.decisor === NENHUM ? null : f.decisor === 'sim',
      empresa_id: f.empresa_id === NENHUM ? null : f.empresa_id,
    }
    const { error } = novo
      ? await supabase.from('contatos').insert(dados)
      : await supabase.from('contatos').update(dados).eq('id', (contato as Contato).id)
    setSalvando(false)
    if (error) return void toast.error('Não foi possível salvar', { description: error.message })
    toast.success(novo ? 'Contato criado' : 'Contato atualizado')
    onSaved()
  }

  async function arquivar() {
    if (novo || !contato || !confirm('Arquivar este contato? Ele sai das listas, mas nada é apagado.')) return
    const { error } = await supabase.from('contatos').update({ arquivado_em: new Date().toISOString() }).eq('id', contato.id)
    if (error) return void toast.error('Não foi possível arquivar', { description: error.message })
    toast.success('Contato arquivado')
    onSaved()
  }

  return (
    <Dialog open={!!contato} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{novo ? 'Novo contato' : 'Editar contato'}</DialogTitle>
        </DialogHeader>
        <form onSubmit={(e) => void salvar(e)} className="grid grid-cols-2 gap-3">
          <Campo label="Nome" className="col-span-2">
            <Input autoFocus value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} />
          </Campo>
          <Campo label="Cargo">
            <Input value={f.cargo} onChange={(e) => setF({ ...f, cargo: e.target.value })} />
          </Campo>
          <Campo label="É o decisor?">
            <Select value={f.decisor} onValueChange={(v) => setF({ ...f, decisor: v })}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NENHUM}>Ainda não sabemos</SelectItem>
                <SelectItem value="sim">Sim</SelectItem>
                <SelectItem value="nao">Não</SelectItem>
              </SelectContent>
            </Select>
          </Campo>
          <Campo label="Telefone / WhatsApp">
            <Input value={f.telefone} onChange={(e) => setF({ ...f, telefone: e.target.value })} />
          </Campo>
          <Campo label="E-mail">
            <Input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
          </Campo>
          <Campo label="Empresa" className="col-span-2">
            <Select value={f.empresa_id} onValueChange={(v) => setF({ ...f, empresa_id: v })}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NENHUM}>Sem empresa</SelectItem>
                {empresas.map((e) => (
                  <SelectItem key={e.id} value={e.id}>
                    {e.nome}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Campo>
          <DialogFooter className="col-span-2 gap-2 sm:justify-between">
            {!novo ? (
              <Button type="button" variant="ghost" onClick={() => void arquivar()}>
                <Archive className="mr-1.5 h-4 w-4" />
                Arquivar
              </Button>
            ) : (
              <span />
            )}
            <Button type="submit" disabled={salvando}>
              {salvando && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Salvar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
