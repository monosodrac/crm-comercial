import { useState } from 'react'
import { PhoneCall } from 'lucide-react'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import { useFunil } from '@/hooks/use-funil'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

/** Faixa da gaveta: envia a oportunidade ao Funil de ligações ou mostra com quem ela está lá. */
export function FunilControle({ oportunidadeId }: { oportunidadeId: string }) {
  const { etapas, participantes, cartoes, loading, error, recarregar } = useFunil()
  const [gravando, setGravando] = useState(false)
  const cartao = cartoes.find((c) => c.oportunidade_id === oportunidadeId)

  if (loading || error) return null

  async function chamar(funcao: string, args: Record<string, unknown>, aviso: (data: unknown) => string) {
    setGravando(true)
    const { data, error } = await supabase.rpc(funcao, args)
    if (error) toast.error('Não foi possível gravar no Funil', { description: error.message })
    else toast.success(aviso(data))
    await recarregar()
    setGravando(false)
  }

  return (
    <div className="flex flex-wrap items-center gap-2 border-b px-6 py-2.5 text-sm">
      <PhoneCall className="h-4 w-4 text-muted-foreground" />
      {!cartao ? (
        <>
          <span className="text-muted-foreground">Fora do Funil de ligações</span>
          <Button
            size="sm"
            className="ml-auto h-8"
            disabled={gravando}
            onClick={() => void chamar('funil_enviar', { p_oportunidade: oportunidadeId }, (nome) => `Enviada ao Funil, com ${nome}`)}
          >
            Enviar para o Funil
          </Button>
        </>
      ) : (
        <>
          <span className="text-muted-foreground">No Funil: {etapas.find((e) => e.id === cartao.etapa_id)?.nome}, com</span>
          <Select
            value={cartao.responsavel_id}
            disabled={gravando}
            onValueChange={(v) =>
              void chamar('funil_trocar_responsavel', { p_cartao: cartao.id, p_equipe: v }, () => 'Responsável do Funil trocado')
            }
          >
            <SelectTrigger className="h-8 w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {participantes.map((p) => (
                <SelectItem key={p.equipe_id} value={p.equipe_id}>
                  {p.nome}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            variant="ghost"
            size="sm"
            className="ml-auto h-8 text-xs"
            disabled={gravando}
            onClick={() => {
              if (!confirm('Tirar do Funil? A oportunidade continua no CRM e nada é apagado.')) return
              void chamar('funil_retirar', { p_cartao: cartao.id }, () => 'Retirada do Funil')
            }}
          >
            Tirar do Funil
          </Button>
        </>
      )}
    </div>
  )
}
