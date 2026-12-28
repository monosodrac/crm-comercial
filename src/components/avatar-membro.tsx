import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { cn, initials } from '@/lib/utils'

// Cores fixas por pessoa (escolhidas pelo nome), para distinguir quem tem a mesma inicial
const CORES = ['#8b5cf6', '#3b82f6', '#06b6d4', '#14b8a6', '#f59e0b', '#ec4899', '#10b981', '#f43f5e']

export function corDaPessoa(nome: string | null | undefined) {
  if (!nome) return '#64748b'
  let h = 0
  for (const c of nome) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return CORES[h % CORES.length]
}

/** Avatar de alguém da equipe: foto, se houver; senão duas letras na cor da pessoa. */
export function AvatarMembro({
  nome,
  foto,
  className,
  borda,
}: {
  nome: string | null | undefined
  foto?: string | null
  className?: string
  borda?: boolean
}) {
  const cor = corDaPessoa(nome)
  return (
    <Avatar className={cn('h-6 w-6', borda && 'border-2 border-card', className)} title={nome ?? undefined}>
      {foto && <AvatarImage src={foto} alt={nome ?? ''} className="object-cover" />}
      <AvatarFallback
        className="text-[10px] font-semibold"
        style={{ background: `color-mix(in srgb, ${cor} 22%, transparent)`, color: cor }}
      >
        {initials(nome)}
      </AvatarFallback>
    </Avatar>
  )
}
