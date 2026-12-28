import { useState } from 'react'
import { format } from 'date-fns'
import { Loader2, Send } from 'lucide-react'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/providers/auth-provider'
import { useLookups } from '@/providers/lookups-provider'
import { CANAL, CONVERSA_EFETIVA, DIRECAO, INTERLOCUTOR, RESULTADO, TIPO_INTERACAO } from '@/lib/rotulos'
import type { Oportunidade } from '@/types/db'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { CampoData } from '@/components/ui/campo-data'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Campo, NENHUM, SelectMapa } from './campo'

// Atalhos para os registros mais comuns; preenchem os campos que contam nos indicadores.
const ATALHOS: { rotulo: string; v: Partial<Estado> }[] = [
  { rotulo: 'Liguei, não atendeu', v: { canal: 'ligacao', direcao: 'saida', tipo: 'tentativa_ligacao', resultado: 'nao_atendeu', conversa_efetiva: 'nao' } },
  { rotulo: 'Liguei e conversamos', v: { canal: 'ligacao', direcao: 'saida', tipo: 'conversa', resultado: 'atendeu', conversa_efetiva: 'sim' } },
  { rotulo: 'Mandei WhatsApp', v: { canal: 'whatsapp', direcao: 'saida', tipo: 'mensagem_enviada', resultado: 'sem_resposta', conversa_efetiva: 'nao' } },
  { rotulo: 'Lead respondeu', v: { canal: 'whatsapp', direcao: 'entrada', tipo: 'resposta_recebida', resultado: 'respondeu', conversa_efetiva: 'sim' } },
  { rotulo: 'Reunião feita', v: { canal: 'reuniao', direcao: 'saida', tipo: 'reuniao', resultado: 'atendeu', conversa_efetiva: 'sim' } },
  { rotulo: 'Nota interna', v: { canal: 'interno', direcao: 'interna', tipo: 'registro_interno', resultado: 'nao_se_aplica', conversa_efetiva: 'nao' } },
]

interface Estado {
  data_evento: string
  hora_evento: string
  canal: string
  direcao: string
  tipo: string
  resultado: string
  conversa_efetiva: string
  interlocutor_papel: string | null
  executor_id: string | null
  resumo: string
}

const inicial = (executor: string | null): Estado => ({
  data_evento: format(new Date(), 'yyyy-MM-dd'),
  hora_evento: format(new Date(), 'HH:mm'),
  canal: 'whatsapp',
  direcao: 'saida',
  tipo: 'mensagem_enviada',
  resultado: 'sem_resposta',
  conversa_efetiva: 'nao',
  interlocutor_papel: null,
  executor_id: executor,
  resumo: '',
})

/** No lugar de comentário solto, cada contato vira uma interação estruturada (conta nos indicadores). */
export function RegistrarInteracao({ o, onSaved }: { o: Oportunidade; onSaved: () => void }) {
  const { membro } = useAuth()
  const { equipe } = useLookups()
  const [s, setS] = useState<Estado>(() => inicial(membro?.id ?? null))
  const [salvando, setSalvando] = useState(false)
  const set = <K extends keyof Estado>(k: K, v: Estado[K]) => setS((x) => ({ ...x, [k]: v }))

  async function salvar() {
    if (!s.resumo.trim()) return
    setSalvando(true)
    const { error } = await supabase.from('interacoes').insert({
      oportunidade_id: o.id,
      contato_id: o.contato_principal_id,
      data_evento: s.data_evento || null,
      hora_evento: s.hora_evento || null,
      origem_data: 'sistema',
      canal: s.canal,
      direcao: s.direcao,
      tipo: s.tipo,
      resultado: s.resultado,
      conversa_efetiva: s.conversa_efetiva,
      interlocutor_papel: s.interlocutor_papel,
      executor_id: s.executor_id,
      resumo: s.resumo.trim(),
      fonte: 'app',
      registrado_por_id: membro?.id ?? null,
    })
    setSalvando(false)
    if (error) return void toast.error('Não foi possível registrar', { description: error.message })
    toast.success('Contato registrado')
    setS(inicial(membro?.id ?? null))
    onSaved()
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        {ATALHOS.map((a) => (
          <Button key={a.rotulo} variant="outline" size="sm" onClick={() => setS((x) => ({ ...x, ...a.v }))}>
            {a.rotulo}
          </Button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Campo label="Data">
          <CampoData value={s.data_evento} onChange={(v) => set('data_evento', v ?? '')} />
        </Campo>
        <Campo label="Hora">
          <Input type="time" value={s.hora_evento} onChange={(e) => set('hora_evento', e.target.value)} />
        </Campo>
        <Campo label="Canal">
          <SelectMapa valor={s.canal} mapa={CANAL} vazio={null} onChange={(v) => set('canal', v ?? 'nao_informado')} />
        </Campo>
        <Campo label="Direção">
          <SelectMapa valor={s.direcao} mapa={DIRECAO} vazio={null} onChange={(v) => set('direcao', v ?? 'saida')} />
        </Campo>
        <Campo label="Tipo">
          <SelectMapa valor={s.tipo} mapa={TIPO_INTERACAO} vazio={null} onChange={(v) => set('tipo', v ?? 'conversa')} />
        </Campo>
        <Campo label="Resultado">
          <SelectMapa valor={s.resultado} mapa={RESULTADO} vazio={null} onChange={(v) => set('resultado', v ?? 'nao_se_aplica')} />
        </Campo>
        <Campo label="Conversa efetiva?">
          <SelectMapa valor={s.conversa_efetiva} mapa={CONVERSA_EFETIVA} vazio={null} onChange={(v) => set('conversa_efetiva', v ?? 'nao')} />
        </Campo>
        <Campo label="Com quem falou">
          <SelectMapa valor={s.interlocutor_papel} mapa={INTERLOCUTOR} vazio="Não se aplica" onChange={(v) => set('interlocutor_papel', v)} />
        </Campo>
        <Campo label="Quem fez" className="col-span-2">
          <Select value={s.executor_id ?? NENHUM} onValueChange={(v) => set('executor_id', v === NENHUM ? null : v)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NENHUM}>Não identificado</SelectItem>
              {equipe.map((m) => (
                <SelectItem key={m.id} value={m.id}>
                  {m.nome}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Campo>
        <Campo label="O que aconteceu *" className="col-span-2">
          <Textarea rows={3} value={s.resumo} onChange={(e) => set('resumo', e.target.value)} placeholder="Resumo do contato" />
        </Campo>
      </div>
      <div className="flex justify-end">
        <Button size="sm" onClick={() => void salvar()} disabled={salvando || !s.resumo.trim()}>
          {salvando ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
          Registrar
        </Button>
      </div>
    </div>
  )
}
