import { useCallback, useEffect, useState } from 'react'
import { Archive, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { supabase } from '@/lib/supabase'
import { PROSPECCAO, corEtapa, rotuloTentativa } from '@/lib/rotulos'
import type { Oportunidade } from '@/types/db'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Badge } from '@/components/ui/badge'
import { OportunidadeForm } from './oportunidade-form'
import { Historico } from './historico'
import { RegistrarInteracao } from './registrar-interacao'
import { PainelAgente } from './painel-agente'
import { FunilControle } from './funil-controle'

interface Props {
  id: string | null
  /** Versão da lista (já atualizada em tempo real); quando existe, a gaveta usa ela. */
  daLista?: Oportunidade
  onClose: () => void
}

export function OportunidadeDrawer({ id, daLista, onClose }: Props) {
  const [lida, setLida] = useState<Oportunidade | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [versaoHistorico, setVersaoHistorico] = useState(0)

  const ler = useCallback(async (oid: string) => {
    const { data, error } = await supabase.from('v_oportunidades_app').select('*').eq('id', oid).maybeSingle()
    if (error || !data) setErro(error?.message ?? 'Oportunidade não encontrada')
    else setLida(data as Oportunidade)
  }, [])

  useEffect(() => {
    setLida(null)
    setErro(null)
    if (id && !daLista) void ler(id)
  }, [id, daLista, ler])

  const o = daLista ?? lida

  // Nunca apagar: arquivar tira a oportunidade das telas e dos indicadores, e guarda o histórico.
  async function arquivar(op: Oportunidade) {
    const aviso = 'Arquivar esta oportunidade? Ela sai do CRM e dos indicadores, mas nada é apagado.'
    if (!confirm(aviso)) return
    const { error } = await supabase.from('oportunidades').update({ arquivado_em: new Date().toISOString() }).eq('id', op.id)
    if (error) return void toast.error('Não foi possível arquivar', { description: error.message })
    toast.success('Oportunidade arquivada')
    onClose()
  }
  // Quando a linha muda (aqui, no agente ou pela sincronização), o histórico é recarregado.
  useEffect(() => setVersaoHistorico((v) => v + 1), [o?.atualizado_em, o?.interacoes, o?.etapa_id])

  return (
    <Sheet open={!!id} onOpenChange={(aberto) => !aberto && onClose()}>
      <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-2xl">
        {!o ? (
          <div className="flex flex-1 items-center justify-center">
            {erro ? <p className="px-6 text-center text-sm text-destructive">{erro}</p> : <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />}
            <SheetTitle className="sr-only">Carregando</SheetTitle>
          </div>
        ) : (
          <>
            <SheetHeader className="space-y-2 border-b p-6 text-left">
              <SheetTitle className="pr-6 text-lg">{o.empresa_nome || o.titulo}</SheetTitle>
              <SheetDescription asChild>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="outline" className="gap-1.5">
                    <span className="h-2 w-2 rounded-full" style={{ background: corEtapa(o.etapa_ordem, o.etapa_grupo) }} />
                    {o.etapa}
                  </Badge>
                  {o.prospeccao && <Badge variant="secondary">{PROSPECCAO[o.prospeccao]}</Badge>}
                  {rotuloTentativa(o.tentativas_contato) && (
                    <Badge variant="secondary" title="Tentativas de contato sem conversa (no máximo 1 por dia)">
                      {rotuloTentativa(o.tentativas_contato)}
                    </Badge>
                  )}
                  <Button variant="ghost" size="sm" className="ml-auto h-7 text-xs" onClick={() => void arquivar(o)}>
                    <Archive className="mr-1.5 h-3.5 w-3.5" />
                    Arquivar
                  </Button>
                </div>
              </SheetDescription>
            </SheetHeader>

            <FunilControle key={o.id} oportunidadeId={o.id} />

            <Tabs defaultValue="dados" className="flex min-h-0 flex-1 flex-col">
              <TabsList className="mx-6 mt-4 grid grid-cols-4">
                <TabsTrigger value="dados">Dados</TabsTrigger>
                <TabsTrigger value="registrar">Registrar contato</TabsTrigger>
                <TabsTrigger value="historico">Histórico</TabsTrigger>
                <TabsTrigger value="agente">Agente</TabsTrigger>
              </TabsList>
              <div className="min-h-0 flex-1 overflow-y-auto p-6">
                <TabsContent value="dados" className="mt-0">
                  <OportunidadeForm o={o} onSaved={() => { if (!daLista) void ler(o.id) }} />
                </TabsContent>
                <TabsContent value="registrar" className="mt-0">
                  <RegistrarInteracao o={o} onSaved={() => { if (!daLista) void ler(o.id) }} />
                </TabsContent>
                <TabsContent value="historico" className="mt-0">
                  <Historico oportunidadeId={o.id} versao={versaoHistorico} />
                </TabsContent>
                <TabsContent value="agente" className="mt-0">
                  <PainelAgente o={o} onSaved={() => { if (!daLista) void ler(o.id) }} />
                </TabsContent>
              </div>
            </Tabs>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}
