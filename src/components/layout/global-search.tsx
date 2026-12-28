import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Building2, KanbanSquare, Search, Users } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { likePattern } from '@/hooks/use-paged-search'
import { CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command'

interface Hit {
  id: string
  label: string
  sub?: string | null
}

export function GlobalSearch() {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [ops, setOps] = useState<Hit[]>([])
  const [contatos, setContatos] = useState<Hit[]>([])
  const [empresas, setEmpresas] = useState<Hit[]>([])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'k' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault()
        setOpen((o) => !o)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    const q = query.trim()
    if (q.length < 2) {
      setOps([])
      setContatos([])
      setEmpresas([])
      return
    }
    const like = likePattern(q)
    const t = setTimeout(async () => {
      const [o, c, e] = await Promise.all([
        supabase
          .from('v_oportunidades_app')
          .select('id, titulo, empresa_nome, etapa')
          .or(`titulo.ilike.${like},empresa_nome.ilike.${like},contato_nome.ilike.${like},contato_telefone.ilike.${like}`)
          .is('arquivado_em', null)
          .limit(8),
        supabase.from('contatos').select('id, nome, telefone').or(`nome.ilike.${like},telefone.ilike.${like},email.ilike.${like}`).is('arquivado_em', null).limit(5),
        supabase.from('empresas').select('id, nome').ilike('nome', like).is('arquivado_em', null).limit(5),
      ])
      setOps((o.data ?? []).map((r) => ({ id: r.id, label: r.empresa_nome || r.titulo, sub: r.etapa })))
      setContatos((c.data ?? []).map((r) => ({ id: r.id, label: r.nome ?? 'Sem nome', sub: r.telefone })))
      setEmpresas((e.data ?? []).map((r) => ({ id: r.id, label: r.nome })))
    }, 250)
    return () => clearTimeout(t)
  }, [query])

  function go(path: string) {
    setOpen(false)
    setQuery('')
    navigate(path)
  }

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="flex h-9 w-64 items-center gap-2 rounded-lg border bg-secondary/50 px-3 text-sm text-muted-foreground transition-colors hover:bg-secondary"
      >
        <Search className="h-4 w-4" />
        <span className="flex-1 text-left">Buscar…</span>
        <kbd className="rounded border bg-background px-1.5 py-0.5 font-mono text-[10px]">Ctrl K</kbd>
      </button>

      <CommandDialog open={open} onOpenChange={setOpen}>
        <CommandInput placeholder="Buscar oportunidades, contatos, empresas…" value={query} onValueChange={setQuery} />
        <CommandList>
          <CommandEmpty>{query.trim().length < 2 ? 'Digite ao menos 2 caracteres.' : 'Nada encontrado.'}</CommandEmpty>
          {ops.length > 0 && (
            <CommandGroup heading="Oportunidades">
              {ops.map((h) => (
                <CommandItem key={h.id} value={`op-${h.id}`} onSelect={() => go(`/oportunidades?oportunidade=${h.id}`)}>
                  <KanbanSquare className="mr-2 h-4 w-4 text-primary" />
                  <span>{h.label}</span>
                  {h.sub && <span className="ml-2 text-xs text-muted-foreground">{h.sub}</span>}
                </CommandItem>
              ))}
            </CommandGroup>
          )}
          {contatos.length > 0 && (
            <CommandGroup heading="Contatos">
              {contatos.map((h) => (
                <CommandItem key={h.id} value={`contato-${h.id}`} onSelect={() => go(`/contatos?editar=${h.id}`)}>
                  <Users className="mr-2 h-4 w-4 text-primary" />
                  <span>{h.label}</span>
                  {h.sub && <span className="ml-2 text-xs text-muted-foreground">{h.sub}</span>}
                </CommandItem>
              ))}
            </CommandGroup>
          )}
          {empresas.length > 0 && (
            <CommandGroup heading="Empresas">
              {empresas.map((h) => (
                <CommandItem key={h.id} value={`empresa-${h.id}`} onSelect={() => go(`/empresas?editar=${h.id}`)}>
                  <Building2 className="mr-2 h-4 w-4 text-primary" />
                  <span>{h.label}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
        </CommandList>
      </CommandDialog>
    </>
  )
}
