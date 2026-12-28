import { useEffect, useMemo, useState } from 'react'
import { Loader2, Save } from 'lucide-react'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import { useLookups } from '@/providers/lookups-provider'
import { ATENDIMENTO, INVESTIMENTO, PROSPECCAO } from '@/lib/rotulos'
import type { Oportunidade } from '@/types/db'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { CampoData } from '@/components/ui/campo-data'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Campo, NENHUM, Secao, SelectMapa } from './campo'

interface Form {
  // oportunidade
  titulo: string
  etapa_id: number
  prospeccao: string | null
  atendimento: string | null
  proxima_acao: string | null
  data_proxima_acao: string | null
  necessidade_resumo: string | null
  possui_investimento: string | null
  motivo_desfecho_id: number | null
  motivo_desfecho_texto: string | null
  data_reuniao: string | null
  data_decisao: string | null
  mensalidade_apresentada: number | null
  valor_implantacao: number | null
  prazo_etapa: string | null
  frentes: string[]
  data_contrato: string | null
  data_pagamento: string | null
  data_repasse: string | null
  valor_recebido: number | null
  // empresa
  empresa_nome: string | null
  empresa_o_que_vende: string | null
  nicho_id: number | null
  empresa_site: string | null
  empresa_instagram: string | null
  empresa_outras_redes: string | null
  empresa_faturamento_informado: string | null
  // contato principal
  contato_nome: string | null
  contato_cargo: string | null
  contato_telefone: string | null
  contato_email: string | null
  contato_decisor: boolean | null
  contato_observacoes: string | null
  // responsáveis
  responsaveis_ids: string[]
}

const CAMPOS_OP = [
  'titulo', 'etapa_id', 'prospeccao', 'atendimento', 'proxima_acao', 'data_proxima_acao', 'necessidade_resumo',
  'possui_investimento', 'motivo_desfecho_id', 'motivo_desfecho_texto', 'data_reuniao', 'data_decisao',
  'mensalidade_apresentada', 'valor_implantacao', 'prazo_etapa', 'frentes', 'data_contrato', 'data_pagamento',
  'data_repasse', 'valor_recebido',
] as const
const CAMPOS_EMP = {
  empresa_nome: 'nome', empresa_o_que_vende: 'o_que_vende', nicho_id: 'nicho_id', empresa_site: 'site', empresa_instagram: 'instagram',
  empresa_outras_redes: 'outras_redes', empresa_faturamento_informado: 'faturamento_informado',
} as const
// opções de frentes de trabalho
const FRENTES = ['Marca', 'Mídia', 'Site', 'CRM', 'Automação', 'Sistemas']
const CAMPOS_CT = {
  contato_nome: 'nome', contato_cargo: 'cargo', contato_telefone: 'telefone', contato_email: 'email', contato_decisor: 'decisor',
  contato_observacoes: 'observacoes',
} as const

function doRegistro(o: Oportunidade, nichoId: number | null): Form {
  return {
    titulo: o.titulo,
    etapa_id: o.etapa_id,
    prospeccao: o.prospeccao,
    atendimento: o.atendimento,
    proxima_acao: o.proxima_acao,
    data_proxima_acao: o.data_proxima_acao,
    necessidade_resumo: o.necessidade_resumo,
    possui_investimento: o.possui_investimento,
    motivo_desfecho_id: o.motivo_desfecho_id,
    motivo_desfecho_texto: o.motivo_desfecho_texto,
    data_reuniao: o.data_reuniao,
    data_decisao: o.data_decisao,
    mensalidade_apresentada: o.mensalidade_apresentada,
    valor_implantacao: o.valor_implantacao,
    prazo_etapa: o.prazo_etapa,
    frentes: [...(o.frentes ?? [])].sort(),
    data_contrato: o.data_contrato,
    data_pagamento: o.data_pagamento,
    data_repasse: o.data_repasse,
    valor_recebido: o.valor_recebido,
    empresa_nome: o.empresa_nome,
    empresa_o_que_vende: o.empresa_o_que_vende,
    nicho_id: nichoId,
    empresa_site: o.empresa_site,
    empresa_instagram: o.empresa_instagram,
    empresa_outras_redes: o.empresa_outras_redes,
    empresa_faturamento_informado: o.empresa_faturamento_informado,
    contato_nome: o.contato_nome,
    contato_cargo: o.contato_cargo,
    contato_telefone: o.contato_telefone,
    contato_email: o.contato_email,
    contato_decisor: o.contato_decisor,
    contato_observacoes: o.contato_observacoes,
    responsaveis_ids: [...o.responsaveis_ids].sort(),
  }
}

const vazioParaNulo = (v: unknown) => (v === '' || v === undefined ? null : v)

export function OportunidadeForm({ o, onSaved }: { o: Oportunidade; onSaved: () => void }) {
  const { etapas, equipe, nichos, motivos, etapaById } = useLookups()
  const nichoId = useMemo(() => nichos.find((n) => n.nome === o.nicho)?.id ?? null, [nichos, o.nicho])
  const original = useMemo(() => doRegistro(o, nichoId), [o, nichoId])
  const [form, setForm] = useState<Form>(original)
  const [salvando, setSalvando] = useState(false)

  // Se a linha mudar por fora (agente, sincronização), recarrega o formulário quando não houver edição em curso.
  const [editando, setEditando] = useState(false)
  useEffect(() => {
    if (!editando) setForm(original)
  }, [original, editando])

  const set = <K extends keyof Form>(k: K, v: Form[K]) => {
    setEditando(true)
    setForm((f) => ({ ...f, [k]: v }))
  }
  const mudou = (k: keyof Form) => JSON.stringify(vazioParaNulo(form[k])) !== JSON.stringify(vazioParaNulo(original[k]))
  const alterados = (Object.keys(form) as (keyof Form)[]).filter(mudou)
  const grupo = etapaById.get(form.etapa_id)?.grupo
  const encerrada = grupo === 'perdida' || grupo === 'descartada'

  async function salvar() {
    if (alterados.length === 0) return
    if (encerrada && (!form.motivo_desfecho_id || !form.motivo_desfecho_texto?.trim())) {
      toast.error('Encerramento sem motivo', { description: 'Preencha o motivo padronizado e a explicação.' })
      return
    }
    setSalvando(true)
    try {
      // empresa: cria se ainda não existe e um nome foi informado
      let empresaId = o.empresa_id
      const patchEmp: Record<string, unknown> = {}
      for (const [k, col] of Object.entries(CAMPOS_EMP)) if (mudou(k as keyof Form)) patchEmp[col] = vazioParaNulo(form[k as keyof Form])
      if (Object.keys(patchEmp).length) {
        if (empresaId) {
          const r = await supabase.from('empresas').update(patchEmp).eq('id', empresaId)
          if (r.error) throw r.error
        } else if (form.empresa_nome?.trim()) {
          const r = await supabase.from('empresas').insert({ ...patchEmp, nome: form.empresa_nome.trim() }).select('id').single()
          if (r.error) throw r.error
          empresaId = r.data.id as string
        }
      }
      // contato principal: idem
      let contatoId = o.contato_principal_id
      const patchCt: Record<string, unknown> = {}
      for (const [k, col] of Object.entries(CAMPOS_CT)) if (mudou(k as keyof Form)) patchCt[col] = vazioParaNulo(form[k as keyof Form])
      if (Object.keys(patchCt).length) {
        if (contatoId) {
          const r = await supabase.from('contatos').update(patchCt).eq('id', contatoId)
          if (r.error) throw r.error
        } else {
          const r = await supabase.from('contatos').insert({ ...patchCt, empresa_id: empresaId }).select('id').single()
          if (r.error) throw r.error
          contatoId = r.data.id as string
        }
      }
      // oportunidade
      const patchOp: Record<string, unknown> = {}
      for (const k of CAMPOS_OP) if (mudou(k)) patchOp[k] = k === 'frentes' ? form.frentes : vazioParaNulo(form[k])
      if (empresaId !== o.empresa_id) patchOp.empresa_id = empresaId
      if (contatoId !== o.contato_principal_id) patchOp.contato_principal_id = contatoId
      if (Object.keys(patchOp).length) {
        const r = await supabase.from('oportunidades').update(patchOp).eq('id', o.id)
        if (r.error) throw r.error
      }
      // responsáveis (sem hierarquia; quem sai recebe removido_em, nunca é apagado)
      if (mudou('responsaveis_ids')) {
        const novos = form.responsaveis_ids.filter((x) => !original.responsaveis_ids.includes(x))
        const saem = original.responsaveis_ids.filter((x) => !form.responsaveis_ids.includes(x))
        for (const eq of novos) {
          const r = await supabase
            .from('oportunidade_responsaveis')
            .upsert({ oportunidade_id: o.id, equipe_id: eq, fonte: 'app', removido_em: null, adicionado_em: new Date().toISOString() })
          if (r.error) throw r.error
        }
        for (const eq of saem) {
          const r = await supabase
            .from('oportunidade_responsaveis')
            .update({ removido_em: new Date().toISOString() })
            .eq('oportunidade_id', o.id)
            .eq('equipe_id', eq)
            .is('removido_em', null)
          if (r.error) throw r.error
        }
      }
      toast.success('Oportunidade atualizada')
      setEditando(false)
      onSaved()
    } catch (e) {
      toast.error('Não foi possível salvar', { description: (e as Error).message })
    } finally {
      setSalvando(false)
    }
  }

  const txt = (k: keyof Form) => (form[k] as string | null) ?? ''
  const num = (k: 'mensalidade_apresentada' | 'valor_implantacao' | 'valor_recebido') => (
    <Input type="number" min={0} step="0.01" value={form[k] ?? ''} onChange={(e) => set(k, e.target.value === '' ? null : Number(e.target.value))} />
  )

  return (
    <div className="space-y-6">
      <Secao titulo="Oportunidade">
        <Campo label="Título" className="col-span-2">
          <Input value={form.titulo} onChange={(e) => set('titulo', e.target.value)} />
        </Campo>
        <Campo label="Etapa">
          <Select value={String(form.etapa_id)} onValueChange={(v) => set('etapa_id', Number(v))}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {etapas.map((e) => (
                <SelectItem key={e.id} value={String(e.id)}>
                  {e.nome}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Campo>
        <Campo label="Prospecção">
          <SelectMapa valor={form.prospeccao} mapa={PROSPECCAO} onChange={(v) => set('prospeccao', v)} />
        </Campo>
        <Campo label="Atendimento">
          <SelectMapa valor={form.atendimento} mapa={ATENDIMENTO} onChange={(v) => set('atendimento', v)} />
        </Campo>
        <Campo label="Possui investimento">
          <SelectMapa valor={form.possui_investimento} mapa={INVESTIMENTO} onChange={(v) => set('possui_investimento', v)} />
        </Campo>
        <Campo label="Próxima ação" className="col-span-2">
          <Input value={txt('proxima_acao')} onChange={(e) => set('proxima_acao', e.target.value)} />
        </Campo>
        <Campo label="Data da próxima ação">
          <CampoData value={txt('data_proxima_acao')} onChange={(v) => set('data_proxima_acao', v)} />
        </Campo>
        <Campo label="Data da reunião">
          <CampoData value={txt('data_reuniao')} onChange={(v) => set('data_reuniao', v)} />
        </Campo>
        <Campo label="Prazo da etapa">
          <CampoData value={txt('prazo_etapa')} onChange={(v) => set('prazo_etapa', v)} />
        </Campo>
        <Campo label="Frentes de oportunidade" className="col-span-2">
          <div className="flex flex-wrap gap-4 pt-1">
            {FRENTES.map((fr) => (
              <label key={fr} className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={form.frentes.includes(fr)}
                  onCheckedChange={(v) => set('frentes', (v ? [...form.frentes, fr] : form.frentes.filter((x) => x !== fr)).sort())}
                />
                {fr}
              </label>
            ))}
          </div>
        </Campo>
        <Campo label="Necessidade identificada" className="col-span-2">
          <Textarea rows={6} value={txt('necessidade_resumo')} onChange={(e) => set('necessidade_resumo', e.target.value)} />
        </Campo>
        <Campo label="Mensalidade apresentada (R$)">{num('mensalidade_apresentada')}</Campo>
        <Campo label="Valor de implantação (R$)">{num('valor_implantacao')}</Campo>
      </Secao>

      {(grupo === 'ganha' || etapaById.get(form.etapa_id)?.nome === 'Contrato e pagamento' || form.data_contrato || form.data_pagamento ||
        form.data_repasse || form.valor_recebido !== null) && (
        <Secao titulo="Contrato e pagamento">
          <Campo label="Data do contrato">
            <CampoData value={txt('data_contrato')} onChange={(v) => set('data_contrato', v)} />
          </Campo>
          <Campo label="Data do pagamento">
            <CampoData value={txt('data_pagamento')} onChange={(v) => set('data_pagamento', v)} />
          </Campo>
          <Campo label="Data do repasse">
            <CampoData value={txt('data_repasse')} onChange={(v) => set('data_repasse', v)} />
          </Campo>
          <Campo label="Valor recebido (R$)">{num('valor_recebido')}</Campo>
        </Secao>
      )}

      {(encerrada || form.motivo_desfecho_id || form.data_decisao) && (
        <Secao titulo="Encerramento">
          <Campo label="Motivo padronizado">
            <Select
              value={form.motivo_desfecho_id ? String(form.motivo_desfecho_id) : NENHUM}
              onValueChange={(v) => set('motivo_desfecho_id', v === NENHUM ? null : Number(v))}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NENHUM}>Sem motivo</SelectItem>
                {motivos.map((m) => (
                  <SelectItem key={m.id} value={String(m.id)}>
                    {m.nome}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Campo>
          <Campo label="Data da decisão">
            <CampoData value={txt('data_decisao')} onChange={(v) => set('data_decisao', v)} />
          </Campo>
          <Campo label="Explicação do motivo" className="col-span-2">
            <Textarea rows={2} value={txt('motivo_desfecho_texto')} onChange={(e) => set('motivo_desfecho_texto', e.target.value)} />
          </Campo>
        </Secao>
      )}

      <Secao titulo="Empresa">
        <Campo label="Nome" className="col-span-2">
          <Input value={txt('empresa_nome')} placeholder="Sem empresa" onChange={(e) => set('empresa_nome', e.target.value)} />
        </Campo>
        <Campo label="Nicho">
          <Select value={form.nicho_id ? String(form.nicho_id) : NENHUM} onValueChange={(v) => set('nicho_id', v === NENHUM ? null : Number(v))}>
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
        <Campo label="O que vende">
          <Input value={txt('empresa_o_que_vende')} onChange={(e) => set('empresa_o_que_vende', e.target.value)} />
        </Campo>
        <Campo label="Site">
          <Input value={txt('empresa_site')} placeholder="https://" onChange={(e) => set('empresa_site', e.target.value)} />
        </Campo>
        <Campo label="Instagram">
          <Input value={txt('empresa_instagram')} placeholder="https://www.instagram.com/..." onChange={(e) => set('empresa_instagram', e.target.value)} />
        </Campo>
        <Campo label="Outras redes">
          <Input value={txt('empresa_outras_redes')} onChange={(e) => set('empresa_outras_redes', e.target.value)} />
        </Campo>
        <Campo label="Faturamento informado">
          <Input value={txt('empresa_faturamento_informado')} onChange={(e) => set('empresa_faturamento_informado', e.target.value)} />
        </Campo>
      </Secao>

      <Secao titulo="Contato principal">
        <Campo label="Nome">
          <Input value={txt('contato_nome')} onChange={(e) => set('contato_nome', e.target.value)} />
        </Campo>
        <Campo label="Cargo">
          <Input value={txt('contato_cargo')} onChange={(e) => set('contato_cargo', e.target.value)} />
        </Campo>
        <Campo label="Telefone / WhatsApp">
          <Input value={txt('contato_telefone')} onChange={(e) => set('contato_telefone', e.target.value)} />
        </Campo>
        <Campo label="E-mail">
          <Input type="email" value={txt('contato_email')} onChange={(e) => set('contato_email', e.target.value)} />
        </Campo>
        <Campo label="É o decisor?">
          <Select
            value={form.contato_decisor === null ? NENHUM : form.contato_decisor ? 'sim' : 'nao'}
            onValueChange={(v) => set('contato_decisor', v === NENHUM ? null : v === 'sim')}
          >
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
        <Campo label="Observações do contato" className="col-span-2">
          <Textarea rows={2} value={txt('contato_observacoes')} onChange={(e) => set('contato_observacoes', e.target.value)} />
        </Campo>
      </Secao>

      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Responsáveis</p>
        <div className="flex flex-wrap gap-4">
          {equipe
            .filter((m) => m.ativo || form.responsaveis_ids.includes(m.id))
            .map((m) => (
              <label key={m.id} className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={form.responsaveis_ids.includes(m.id)}
                  onCheckedChange={(v) =>
                    set('responsaveis_ids', (v ? [...form.responsaveis_ids, m.id] : form.responsaveis_ids.filter((x) => x !== m.id)).sort())
                  }
                />
                {m.nome}
              </label>
            ))}
        </div>
      </div>

      {o.mensagem_original && (
        <div className="rounded-lg border bg-secondary/40 p-3">
          <p className="mb-1 text-xs font-medium text-muted-foreground">Mensagem original do lead</p>
          <p className="whitespace-pre-wrap text-sm">{o.mensagem_original}</p>
        </div>
      )}

      <div className="sticky bottom-0 flex items-center justify-end gap-2 border-t bg-background/95 py-3">
        {alterados.length > 0 && (
          <Button variant="ghost" size="sm" onClick={() => { setForm(original); setEditando(false) }}>
            Descartar
          </Button>
        )}
        <Button size="sm" onClick={() => void salvar()} disabled={salvando || alterados.length === 0}>
          {salvando ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
          Salvar alterações
        </Button>
      </div>
    </div>
  )
}
