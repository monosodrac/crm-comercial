import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Archive, Building2, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import { likePattern, usePagedSearch } from '@/hooks/use-paged-search'
import { useLookups } from '@/providers/lookups-provider'
import type { Empresa } from '@/types/db'
import { ListPage } from '@/components/list-page'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Campo, NENHUM } from '@/components/leads/campo'

export function EmpresasPage() {
  const { nichoById } = useLookups()
  const [params, setParams] = useSearchParams()
  const editarId = params.get('editar')
  const [editando, setEditando] = useState<Empresa | 'nova' | null>(null)

  const buscar = useCallback(async (q: string, from: number, to: number) => {
    let req = supabase.from('empresas').select('*').is('arquivado_em', null).order('nome').range(from, to)
    if (q) req = req.or(`nome.ilike.${likePattern(q)},o_que_vende.ilike.${likePattern(q)}`)
    const { data, error } = await req
    return { data: (data ?? []) as Empresa[], error: error?.message ?? null }
  }, [])
  const lista = usePagedSearch(buscar)

  useEffect(() => {
    if (!editarId) return
    supabase.from('empresas').select('*').eq('id', editarId).maybeSingle().then(({ data }) => data && setEditando(data as Empresa))
  }, [editarId])

  function fechar() {
    setEditando(null)
    if (editarId) setParams({}, { replace: true })
  }

  return (
    <>
      <ListPage
        title="Empresas"
        subtitle="Empresas das oportunidades"
        query={lista.query}
        onQuery={lista.setQuery}
        placeholder="Buscar por nome ou o que vende…"
        onCreate={() => setEditando('nova')}
        createLabel="Nova empresa"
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
              <TableHead>Nicho</TableHead>
              <TableHead>O que vende</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {lista.rows.map((e) => (
              <TableRow key={e.id} className="cursor-pointer" onClick={() => setEditando(e)}>
                <TableCell>
                  <span className="flex items-center gap-3">
                    <span className="flex h-8 w-8 items-center justify-center rounded-md border bg-secondary/60 text-primary">
                      <Building2 className="h-4 w-4" />
                    </span>
                    <span className="font-medium">{e.nome}</span>
                  </span>
                </TableCell>
                <TableCell className="text-muted-foreground">{e.nicho_id ? nichoById.get(e.nicho_id)?.nome : '—'}</TableCell>
                <TableCell className="max-w-sm truncate text-muted-foreground">{e.o_que_vende || '—'}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </ListPage>

      <EmpresaDialog empresa={editando} onClose={fechar} onSaved={() => { fechar(); lista.reload() }} />
    </>
  )
}

function EmpresaDialog({ empresa, onClose, onSaved }: { empresa: Empresa | 'nova' | null; onClose: () => void; onSaved: () => void }) {
  const { nichos } = useLookups()
  const nova = empresa === 'nova'
  const [f, setF] = useState({ nome: '', o_que_vende: '', nicho_id: NENHUM, site: '', instagram: '' })
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    const e = empresa && empresa !== 'nova' ? empresa : null
    setF({
      nome: e?.nome ?? '',
      o_que_vende: e?.o_que_vende ?? '',
      nicho_id: e?.nicho_id ? String(e.nicho_id) : NENHUM,
      site: e?.site ?? '',
      instagram: e?.instagram ?? '',
    })
  }, [empresa])

  async function salvar(ev: FormEvent) {
    ev.preventDefault()
    if (!f.nome.trim()) return
    setSalvando(true)
    const dados = {
      nome: f.nome.trim(),
      o_que_vende: f.o_que_vende.trim() || null,
      nicho_id: f.nicho_id === NENHUM ? null : Number(f.nicho_id),
      site: f.site.trim() || null,
      instagram: f.instagram.trim() || null,
    }
    const { error } = nova
      ? await supabase.from('empresas').insert(dados)
      : await supabase.from('empresas').update(dados).eq('id', (empresa as Empresa).id)
    setSalvando(false)
    if (error) return void toast.error('Não foi possível salvar', { description: error.message })
    toast.success(nova ? 'Empresa criada' : 'Empresa atualizada')
    onSaved()
  }

  // Nunca apagar: arquivar tira da lista e guarda o histórico
  async function arquivar() {
    if (nova || !empresa || !confirm('Arquivar esta empresa? Ela sai das listas, mas nada é apagado.')) return
    const { error } = await supabase.from('empresas').update({ arquivado_em: new Date().toISOString() }).eq('id', empresa.id)
    if (error) return void toast.error('Não foi possível arquivar', { description: error.message })
    toast.success('Empresa arquivada')
    onSaved()
  }

  return (
    <Dialog open={!!empresa} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{nova ? 'Nova empresa' : 'Editar empresa'}</DialogTitle>
        </DialogHeader>
        <form onSubmit={(e) => void salvar(e)} className="grid grid-cols-2 gap-3">
          <Campo label="Nome *" className="col-span-2">
            <Input required autoFocus value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} />
          </Campo>
          <Campo label="Nicho" className="col-span-2">
            <Select value={f.nicho_id} onValueChange={(v) => setF({ ...f, nicho_id: v })}>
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
          <Campo label="O que vende" className="col-span-2">
            <Input value={f.o_que_vende} onChange={(e) => setF({ ...f, o_que_vende: e.target.value })} />
          </Campo>
          <Campo label="Site">
            <Input value={f.site} onChange={(e) => setF({ ...f, site: e.target.value })} />
          </Campo>
          <Campo label="Instagram">
            <Input value={f.instagram} onChange={(e) => setF({ ...f, instagram: e.target.value })} />
          </Campo>
          <DialogFooter className="col-span-2 gap-2 sm:justify-between">
            {!nova ? (
              <Button type="button" variant="ghost" onClick={() => void arquivar()}>
                <Archive className="mr-1.5 h-4 w-4" />
                Arquivar
              </Button>
            ) : (
              <span />
            )}
            <Button type="submit" disabled={salvando || !f.nome.trim()}>
              {salvando && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Salvar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
