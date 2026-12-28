import type { ReactNode } from 'react'
import { Loader2, Plus, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

// Moldura comum das telas de listagem (Contatos, Empresas)
export function ListPage({
  title,
  subtitle,
  query,
  onQuery,
  placeholder,
  onCreate,
  createLabel,
  loading,
  error,
  empty,
  hasMore,
  onLoadMore,
  children,
}: {
  title: string
  subtitle: string
  query: string
  onQuery: (q: string) => void
  placeholder: string
  onCreate: () => void
  createLabel: string
  loading: boolean
  error: string | null
  empty: boolean
  hasMore: boolean
  onLoadMore: () => void
  children: ReactNode
}) {
  return (
    <div className="mx-auto max-w-6xl space-y-5 p-6">
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <h1 className="text-xl font-semibold">{title}</h1>
          <p className="text-sm text-muted-foreground">{subtitle}</p>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input className="w-72 pl-9" placeholder={placeholder} value={query} onChange={(e) => onQuery(e.target.value)} />
          </div>
          <Button onClick={onCreate}>
            <Plus className="mr-1.5 h-4 w-4" />
            {createLabel}
          </Button>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border bg-card">
        {error ? (
          <p className="p-8 text-center text-sm text-destructive">Erro ao carregar: {error}</p>
        ) : empty && !loading ? (
          <p className="p-8 text-center text-sm text-muted-foreground">
            {query ? 'Nenhum resultado para esta busca.' : 'Nenhum registro ainda.'}
          </p>
        ) : (
          children
        )}
      </div>

      <div className="flex justify-center">
        {loading ? (
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        ) : (
          hasMore && (
            <Button variant="outline" size="sm" onClick={onLoadMore}>
              Carregar mais
            </Button>
          )
        )}
      </div>
    </div>
  )
}
