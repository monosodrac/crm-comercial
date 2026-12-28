import { useEffect, useRef, useState } from 'react'
import { CalendarDays } from 'lucide-react'
import { cn } from '@/lib/utils'

// Campo de data sempre em dd/mm/aaaa: o <input type="date"> nativo segue o idioma do
// navegador e aparecia como mm/dd/aaaa. Guarda e devolve a data no formato do banco (aaaa-mm-dd).

function isoParaTexto(iso: string | null | undefined) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso ?? '')
  return m ? `${m[3]}/${m[2]}/${m[1]}` : ''
}

function mascarar(digitado: string) {
  const d = digitado.replace(/\D/g, '').slice(0, 8)
  if (d.length <= 2) return d
  if (d.length <= 4) return `${d.slice(0, 2)}/${d.slice(2)}`
  return `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`
}

function textoParaIso(texto: string) {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(texto)
  if (!m) return null
  const [, dd, mm, aaaa] = m
  const dt = new Date(Number(aaaa), Number(mm) - 1, Number(dd))
  if (dt.getFullYear() !== Number(aaaa) || dt.getMonth() !== Number(mm) - 1 || dt.getDate() !== Number(dd)) return null
  return `${aaaa}-${mm}-${dd}`
}

type Props = {
  value: string | null | undefined
  onChange: (iso: string | null) => void
  className?: string
  disabled?: boolean
}

export function CampoData({ value, onChange, className, disabled }: Props) {
  const [texto, setTexto] = useState(isoParaTexto(value))
  const [invalida, setInvalida] = useState(false)
  const nativo = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setTexto(isoParaTexto(value))
    setInvalida(false)
  }, [value])

  function digitar(v: string) {
    const t = mascarar(v)
    setTexto(t)
    if (t === '') {
      setInvalida(false)
      onChange(null)
      return
    }
    if (t.length === 10) {
      const iso = textoParaIso(t)
      setInvalida(!iso)
      if (iso) onChange(iso)
    } else {
      setInvalida(false)
    }
  }

  function abrirCalendario() {
    const el = nativo.current
    if (!el) return
    try {
      el.showPicker()
    } catch {
      el.focus()
    }
  }

  return (
    <div
      className={cn(
        'relative flex h-9 w-full items-center rounded-md border border-input bg-transparent shadow-sm focus-within:ring-1 focus-within:ring-ring',
        invalida && 'border-destructive',
        disabled && 'cursor-not-allowed opacity-50',
        className,
      )}
    >
      <input
        inputMode="numeric"
        placeholder="dd/mm/aaaa"
        value={texto}
        disabled={disabled}
        onChange={(e) => digitar(e.target.value)}
        onBlur={() => {
          if (texto && !textoParaIso(texto)) setInvalida(true)
        }}
        aria-invalid={invalida}
        title={invalida ? 'Data inválida: use dd/mm/aaaa' : undefined}
        className="h-full w-full min-w-0 bg-transparent px-3 text-base outline-none placeholder:text-muted-foreground md:text-sm"
      />
      <button
        type="button"
        tabIndex={-1}
        disabled={disabled}
        onClick={abrirCalendario}
        className="mr-2 text-muted-foreground hover:text-foreground"
        aria-label="Abrir calendário"
      >
        <CalendarDays className="size-4" />
      </button>
      {/* seletor nativo só para o calendário; o texto mostrado é sempre dd/mm/aaaa */}
      <input
        ref={nativo}
        type="date"
        tabIndex={-1}
        aria-hidden
        value={value?.slice(0, 10) ?? ''}
        onChange={(e) => onChange(e.target.value || null)}
        className="pointer-events-none absolute bottom-0 right-0 h-0 w-0 opacity-0"
      />
    </div>
  )
}
