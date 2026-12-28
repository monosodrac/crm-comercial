import type { ReactNode } from 'react'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

export const NENHUM = '__nenhum__'

export function Campo({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <div className={className}>
      <Label className="mb-1.5 block text-xs text-muted-foreground">{label}</Label>
      {children}
    </div>
  )
}

/** Select de valores fixos (mapa valor → rótulo), com opção vazia. */
export function SelectMapa({
  valor,
  mapa,
  onChange,
  vazio = '—',
}: {
  valor: string | null
  mapa: Record<string, string>
  onChange: (v: string | null) => void
  vazio?: string | null
}) {
  return (
    <Select value={valor ?? NENHUM} onValueChange={(v) => onChange(v === NENHUM ? null : v)}>
      <SelectTrigger>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {vazio !== null && <SelectItem value={NENHUM}>{vazio}</SelectItem>}
        {Object.entries(mapa).map(([k, r]) => (
          <SelectItem key={k} value={k}>
            {r}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

/** Título de seção dentro dos formulários. */
export function Secao({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <div className="space-y-3">
      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{titulo}</p>
      <div className="grid grid-cols-2 gap-3">{children}</div>
    </div>
  )
}
