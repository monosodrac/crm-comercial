// Modo demonstração: o mesmo banco do projeto (schema.sql) rodando dentro do navegador com PGlite
// (PostgreSQL em WebAssembly). Este arquivo imita só o pedaço do supabase-js que o app usa.
import { PGlite } from '@electric-sql/pglite'
import demoAuth from '../../supabase/demo-auth.sql?raw'
import schema from '../../supabase/schema.sql?raw'
import seed from '../../supabase/seed.sql?raw'

type Linha = Record<string, unknown>
type Resposta = { data: any; error: { message: string } | null }
type Ouvinte = { tabela: string; evento: string; fn: (p: { new: Linha; old: Linha }) => void }

const USUARIO = { id: '00000000-0000-4000-8000-000000000001', email: 'demo@exemplo.com' }
const ident = (s: string) => {
  if (!/^[a-z_][a-z0-9_]*$/i.test(s)) throw new Error(`identificador inválido: ${s}`)
  return `"${s}"`
}

let banco: Promise<PGlite> | null = null
const abrir = () =>
  (banco ??= (async () => {
    const db = new PGlite()
    await db.exec(demoAuth)
    await db.exec(schema)
    await db.transaction(async (tx) => void (await tx.exec(seed)))
    return db
  })())

const ouvintes = new Set<Ouvinte>()
const avisar = (tabela: string, operacao: string, linhas: Linha[]) => {
  for (const o of ouvintes)
    if (o.tabela === tabela && (o.evento === '*' || o.evento === operacao)) for (const l of linhas) o.fn({ new: l, old: l })
}

// devolve as linhas já em JSON, no mesmo formato da API do Supabase (datas como texto)
async function linhas(sql: string, args: unknown[]): Promise<Linha[]> {
  const db = await abrir()
  const r = await db.query<{ j: Linha[] | null }>(`with t as (${sql}) select json_agg(t) as j from t`, args)
  return r.rows[0]?.j ?? []
}

class Consulta implements PromiseLike<Resposta> {
  private acao: 'select' | 'insert' | 'update' | 'upsert' = 'select'
  private colunas = '*'
  private onde: string[] = []
  private args: unknown[] = []
  private ordem: string[] = []
  private valores: Linha[] = []
  private conflito = ''
  private corte = ''
  private um: 'exato' | 'talvez' | null = null
  private readonly tabela: string

  constructor(tabela: string) {
    this.tabela = tabela
  }

  private p(v: unknown) {
    this.args.push(v)
    return `$${this.args.length}`
  }

  select(colunas = '*') {
    this.colunas = colunas
    return this
  }
  insert(v: Linha | Linha[]) {
    this.acao = 'insert'
    this.valores = [v].flat()
    return this
  }
  upsert(v: Linha | Linha[], opcoes?: { onConflict?: string }) {
    this.insert(v)
    this.acao = 'upsert'
    this.conflito = opcoes?.onConflict ?? 'oportunidade_id,equipe_id'
    return this
  }
  update(v: Linha) {
    this.acao = 'update'
    this.valores = [v]
    return this
  }
  eq(c: string, v: unknown) {
    this.onde.push(`${ident(c)} = ${this.p(v)}`)
    return this
  }
  is(c: string, v: null | boolean) {
    this.onde.push(`${ident(c)} is ${v === null ? 'null' : v}`)
    return this
  }
  in(c: string, v: unknown[]) {
    this.onde.push(v.length ? `${ident(c)} in (${v.map((x) => this.p(x)).join(',')})` : 'false')
    return this
  }
  ilike(c: string, v: string) {
    this.onde.push(`${ident(c)} ilike ${this.p(v)}`)
    return this
  }
  or(filtro: string) {
    const partes = [...filtro.matchAll(/(\w+)\.(ilike|eq)\.("[^"]*"|[^,]*)/g)].map(
      ([, c, op, v]) => `${ident(c)} ${op === 'eq' ? '=' : 'ilike'} ${this.p(v.replace(/^"|"$/g, ''))}`,
    )
    if (partes.length) this.onde.push(`(${partes.join(' or ')})`)
    return this
  }
  order(c: string, o?: { ascending?: boolean; nullsFirst?: boolean }) {
    const nulos = o?.nullsFirst === undefined ? '' : o.nullsFirst ? ' nulls first' : ' nulls last'
    this.ordem.push(`${ident(c)} ${o?.ascending === false ? 'desc' : 'asc'}${nulos}`)
    return this
  }
  limit(n: number) {
    this.corte = `limit ${Number(n)}`
    return this
  }
  range(de: number, ate: number) {
    this.corte = `limit ${Number(ate) - Number(de) + 1} offset ${Number(de)}`
    return this
  }
  single() {
    this.um = 'exato'
    return this
  }
  maybeSingle() {
    this.um = 'talvez'
    return this
  }

  private colunasSql() {
    return this.colunas
      .split(/,(?![^(]*\))/)
      .map((c) => {
        const rel = /^\s*(\w+):(\w+)\(([^)]*)\)\s*$/.exec(c) // ex.: empresa:empresas(id, nome)
        if (!rel) return c.trim() === '*' ? '*' : ident(c.trim())
        const [, apelido, tabela, cols] = rel
        const lista = cols.split(',').map((x) => ident(x.trim()))
        return `(select row_to_json(r) from (select ${lista} from crm.${ident(tabela)} where id = q.${ident(`${apelido}_id`)}) r) as ${ident(apelido)}`
      })
      .join(', ')
  }

  private async executar(): Promise<Resposta> {
    try {
      const alvo = `crm.${ident(this.tabela)}`
      let data: Linha[]
      if (this.acao === 'select') {
        const onde = this.onde.length ? `where ${this.onde.join(' and ')}` : ''
        const ordem = this.ordem.length ? `order by ${this.ordem.join(', ')}` : ''
        data = await linhas(`select ${this.colunasSql()} from ${alvo} q ${onde} ${ordem} ${this.corte}`, this.args)
      } else if (this.acao === 'update') {
        const sets = Object.entries(this.valores[0]).map(([c, v]) => `${ident(c)} = ${this.p(v)}`)
        data = await linhas(`update ${alvo} set ${sets} where ${this.onde.join(' and ') || 'false'} returning *`, this.args)
        avisar(this.tabela, 'UPDATE', data)
      } else {
        data = []
        for (const linha of this.valores) {
          this.args = []
          const cols = Object.keys(linha).map(ident)
          const vals = Object.values(linha).map((v) => this.p(v))
          const conflito =
            this.acao === 'upsert'
              ? `on conflict (${this.conflito.split(',').map((c) => ident(c.trim()))}) do update set ${cols.map((c) => `${c} = excluded.${c}`)}`
              : ''
          data.push(...(await linhas(`insert into ${alvo} (${cols}) values (${vals}) ${conflito} returning *`, this.args)))
        }
        avisar(this.tabela, 'INSERT', data)
      }
      if (!this.um) return { data, error: null }
      if (!data.length && this.um === 'exato') return { data: null, error: { message: 'registro não encontrado' } }
      return { data: data[0] ?? null, error: null }
    } catch (e) {
      return { data: null, error: { message: (e as Error).message } }
    }
  }

  then<A = Resposta, B = never>(ok?: ((v: Resposta) => A | PromiseLike<A>) | null, falha?: ((e: unknown) => B | PromiseLike<B>) | null) {
    return this.executar().then(ok, falha)
  }
}

async function rpc(funcao: string, params: Linha = {}): Promise<Resposta> {
  try {
    const db = await abrir()
    const args = Object.values(params)
    const chamada = `crm.${ident(funcao)}(${Object.keys(params).map((k, i) => `${ident(k)} => $${i + 1}`)})`
    const info = await db.query<{ conjunto: boolean }>(
      `select proretset as conjunto from pg_proc where pronamespace = 'crm'::regnamespace and proname = $1`,
      [funcao],
    )
    if (info.rows[0]?.conjunto) return { data: await linhas(`select * from ${chamada}`, args), error: null }
    const r = await db.query<{ j: unknown }>(`select to_json(${chamada}) as j`, args)
    if (funcao.startsWith('funil_')) {
      const cartoes = await linhas('select * from crm.funil_cartoes', [])
      avisar('funil_cartoes', 'UPDATE', cartoes.slice(0, 1))
    }
    return { data: r.rows[0]?.j ?? null, error: null }
  } catch (e) {
    return { data: null, error: { message: (e as Error).message } }
  }
}

const sessao = { user: USUARIO, access_token: 'demo' }

export function criarClienteDemo() {
  return {
    from: (tabela: string) => new Consulta(tabela),
    rpc,
    channel: () => {
      const meus: Ouvinte[] = []
      const canal = {
        on(_tipo: string, f: { event: string; table: string }, fn: Ouvinte['fn']) {
          meus.push({ tabela: f.table, evento: f.event, fn })
          return canal
        },
        subscribe(aviso?: (status: string) => void) {
          meus.forEach((o) => ouvintes.add(o))
          aviso?.('SUBSCRIBED')
          return canal
        },
        desligar: () => meus.forEach((o) => ouvintes.delete(o)),
      }
      return canal
    },
    removeChannel: async (canal: { desligar: () => void }) => canal.desligar(),
    auth: {
      getSession: async () => ({ data: { session: sessao }, error: null }),
      getUser: async () => ({ data: { user: USUARIO }, error: null }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
      signInWithPassword: async () => ({ data: { session: sessao }, error: null }),
      signOut: async () => ({ error: null }),
    },
    storage: {
      from: () => ({
        upload: async () => ({ data: null, error: { message: 'Envio de arquivo não funciona na demonstração.' } }),
        getPublicUrl: () => ({ data: { publicUrl: '' } }),
      }),
    },
  }
}
