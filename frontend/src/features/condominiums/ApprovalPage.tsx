import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import {
  Badge,
  Button,
  Card,
  Heading,
  Input,
  Notice,
  OperationsLayout,
  Select,
  Text,
} from '../../components'
import { useAuth } from '../auth/context'
import { AccessDenied } from '../auth/SessionPages'
import { condominiumAdminError, createCondominiumAdminApi } from './condominium-admin-api'
import styles from '../resident/ResidentWorkspace.module.css'
import { platformNavigation } from '../auth/area-navigation'

function condoStatusLabel(status: string) {
  if (status === 'pendente') return 'Pendente'
  if (status === 'ativo') return 'Ativo'
  if (status === 'rejeitado') return 'Rejeitado'
  if (status === 'desativado') return 'Desativado'
  return status
}

function condoStatusVariant(status: string): 'warning' | 'success' | 'alert' | 'neutral' {
  if (status === 'pendente') return 'warning'
  if (status === 'ativo') return 'success'
  if (status === 'rejeitado') return 'alert'
  return 'neutral'
}

type Item = {
  id: string
  nome: string
  cnpj: string | null
  status: string
  administracao: { nome: string; email: string } | null
  estrutura: { blocos: number; andares: number; unidades: number }
}
type Detail = Item & {
  endereco: {
    logradouro: string | null
    numero: string | null
    bairro: string | null
    cidade: string | null
    uf: string | null
  }
  possivel_duplicidade: { id: string; nome: string; status: string }[]
  documentos: { arquivo_id: string; nome_original: string }[]
  blocos: {
    id: string
    nome: string
    andares: { id: string; nome: string; unidades: { id: string; identificacao: string }[] }[]
  }[]
  motivo_rejeicao: string | null
  analises: { evento: string; motivo: string | null; em: string }[]
}
type Page = { items: Item[]; page: number; page_size: number; total: number }

export function ApprovalPage() {
  const { snapshot, client } = useAuth()
  const api = useMemo(() => createCondominiumAdminApi(client.http), [client])
  const [status, setStatus] = useState('pendente')
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [revision, setRevision] = useState(0)
  const [list, setList] = useState<Page>()
  const [detail, setDetail] = useState<Detail>()
  const [detailLoading, setDetailLoading] = useState(false)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const submitting = useRef(false)

  useEffect(() => {
    if (!snapshot.identity?.administrador_plataforma) return
    const controller = new AbortController()
    client.http
      .get<Page>('/plataforma/condominios', {
        params: { status, busca: query || undefined, page, page_size: 20 },
        signal: controller.signal,
      })
      .then(({ data }) => {
        setList(data)
        setError('')
      })
      .catch(() => {
        if (!controller.signal.aborted) setError('Não foi possível carregar os condomínios.')
      })
    return () => controller.abort()
  }, [client, status, query, page, revision, snapshot.identity?.administrador_plataforma])

  if (!snapshot.identity?.administrador_plataforma) return <AccessDenied />

  async function open(id: string) {
    setError('')
    setSuccess('')
    setDetail(undefined)
    setReason('')
    setDetailLoading(true)
    try {
      const { data } = await client.http.get<Detail>(
        `/plataforma/condominios/${encodeURIComponent(id)}`,
      )
      setDetail(data)
    } catch {
      setError('Não foi possível carregar os detalhes do condomínio.')
    } finally {
      setDetailLoading(false)
    }
  }

  async function decide(action: 'aprovacao' | 'rejeicao') {
    if (!detail || submitting.current || (action === 'rejeicao' && !reason.trim())) return
    submitting.current = true
    setBusy(true)
    setError('')
    try {
      await client.http.post(
        `/plataforma/condominios/${encodeURIComponent(detail.id)}/${action}`,
        action === 'rejeicao' ? { motivo: reason.trim() } : {},
      )
      setDetail(undefined)
      setSuccess(action === 'aprovacao' ? 'Condomínio aprovado.' : 'Cadastro rejeitado.')
      setRevision((value) => value + 1)
    } catch {
      setError('Não foi possível concluir a análise. Atualize os dados e tente novamente.')
    } finally {
      submitting.current = false
      setBusy(false)
    }
  }

  async function changeAvailability() {
    if (!detail || busy || !['ativo', 'desativado'].includes(detail.status)) return
    const deactivating = detail.status === 'ativo'
    const confirmation = deactivating
      ? `Desativar ${detail.nome}? Moradores, Administração e funcionários perderão o acesso operacional até a reativação. Os dados serão preservados.`
      : `Reativar ${detail.nome}? Os usuários locais poderão voltar a acessar o condomínio.`
    if (!window.confirm(confirmation)) return
    setBusy(true)
    setError('')
    setSuccess('')
    try {
      const data = await api.setCondominiumStatus(detail.id, !deactivating)
      setDetail((current) => (current ? { ...current, ...data } : current))
      setSuccess(
        deactivating
          ? 'Condomínio desativado. Os dados e vínculos foram preservados.'
          : 'Condomínio reativado.',
      )
      setRevision((value) => value + 1)
    } catch (cause) {
      setError(
        condominiumAdminError(
          cause,
          'Não foi possível alterar o status. Atualize e tente novamente.',
        ),
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <OperationsLayout
      activeKey="approvals"
      navigation={platformNavigation}
      workspace={{
        name: 'Gestão da plataforma',
        profile: 'Plataforma',
        tools: <Link to="/app/plataforma">Voltar</Link>,
      }}
    >
      <section className={styles.content}>
        <div>
          <Heading level={1}>Análise de condomínios</Heading>
          <Text tone="secondary">
            Revise dados cadastrais, estrutura enviada e acompanhe a situação de cada condomínio.
          </Text>
        </div>
        {error && (
          <Notice tone="alert" role="alert">
            {error}
          </Notice>
        )}
        {success && (
          <Notice tone="success" role="status">
            {success}
          </Notice>
        )}
        <Card className={styles.content}>
          <form
            className={styles.filters}
            onSubmit={(event) => {
              event.preventDefault()
              setPage(1)
              setQuery(search)
              setRevision((value) => value + 1)
            }}
          >
            <Input
              label="Buscar condomínio"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            <Select
              label="Situação"
              value={status}
              onChange={(event) => {
                setStatus(event.target.value)
                setPage(1)
                setList(undefined)
              }}
              options={[
                { value: 'pendente', label: 'Pendente' },
                { value: 'ativo', label: 'Ativo' },
                { value: 'rejeitado', label: 'Rejeitado' },
                { value: 'desativado', label: 'Desativado' },
              ]}
            />
            <Button type="submit">Buscar</Button>
          </form>
          {!list && !error && <Text>Carregando condomínios…</Text>}
          {list?.items.length === 0 && <Text>Nenhum condomínio encontrado.</Text>}
          {list?.items.map((item) => (
            <article className={styles.condoRow} key={item.id}>
              <div className={styles.condoRowInfo}>
                <div className={styles.actions}>
                  <Heading level={2} size="sm">
                    {item.nome}
                  </Heading>
                  <Badge variant={condoStatusVariant(item.status)}>
                    {condoStatusLabel(item.status)}
                  </Badge>
                </div>
                <Text size="sm" tone="secondary">
                  CNPJ {item.cnpj ?? 'Não informado'} · {item.estrutura.unidades} unidades
                </Text>
              </div>
              <Button
                variant={detail?.id === item.id ? 'primary' : 'secondary'}
                size="sm"
                aria-pressed={detail?.id === item.id}
                aria-label={`Ver detalhes de ${item.nome}`}
                disabled={detailLoading || busy}
                onClick={() => void open(item.id)}
              >
                Ver detalhes
              </Button>
            </article>
          ))}
          {list && list.total > list.page_size && (
            <div className={styles.pagination}>
              <Button variant="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                Anterior
              </Button>
              <Text>
                Página {page} de {Math.ceil(list.total / list.page_size)}
              </Text>
              <Button
                variant="secondary"
                disabled={page * list.page_size >= list.total}
                onClick={() => setPage(page + 1)}
              >
                Próxima
              </Button>
            </div>
          )}
        </Card>
        {detailLoading && <Text role="status">Carregando detalhes do condomínio…</Text>}
        {detail && (
          <Card className={styles.content}>
            <div className={styles.detailHeader}>
              <Heading level={2}>{detail.nome}</Heading>
              <Badge variant={condoStatusVariant(detail.status)}>
                {condoStatusLabel(detail.status)}
              </Badge>
            </div>
            <dl className={styles.detailFacts}>
              <div>
                <dt>CNPJ</dt>
                <dd>{detail.cnpj ?? 'Não informado'}</dd>
              </div>
              <div>
                <dt>Endereço</dt>
                <dd>
                  {detail.endereco.logradouro}, {detail.endereco.numero} · {detail.endereco.bairro},{' '}
                  {detail.endereco.cidade} / {detail.endereco.uf}
                </dd>
              </div>
              <div>
                <dt>Estrutura</dt>
                <dd>
                  {detail.estrutura.blocos} bloco(s), {detail.estrutura.andares} andar(es),{' '}
                  {detail.estrutura.unidades} unidade(s)
                </dd>
              </div>
              {detail.administracao && (
                <div>
                  <dt>Administração</dt>
                  <dd>
                    {detail.administracao.nome} · {detail.administracao.email}
                  </dd>
                </div>
              )}
            </dl>
            {detail.possivel_duplicidade.length > 0 && (
              <Notice tone="warning" title="Possíveis cadastros duplicados">
                {detail.possivel_duplicidade.map((item) => (
                  <Text key={item.id}>
                    {item.nome} · {item.status}
                  </Text>
                ))}
              </Notice>
            )}
            {detail.documentos.map((document) => (
              <Text key={document.arquivo_id}>Documento: {document.nome_original}</Text>
            ))}
            {detail.blocos.map((block) => (
              <div key={block.id}>
                <Heading level={3} size="sm">
                  {block.nome}
                </Heading>
                {block.andares.map((floor) => (
                  <Text key={floor.id}>
                    {floor.nome} · {floor.unidades.map((unit) => unit.identificacao).join(', ')}
                  </Text>
                ))}
              </div>
            ))}
            {detail.motivo_rejeicao && (
              <Notice tone="warning">Motivo da rejeição: {detail.motivo_rejeicao}</Notice>
            )}
            {detail.analises.length > 0 && (
              <div>
                <Heading level={3} size="sm">
                  Histórico de situação
                </Heading>
                {detail.analises.map((item, index) => (
                  <Text key={`${item.em}-${index}`}>
                    {new Date(item.em).toLocaleString('pt-BR')} · {item.evento}
                    {item.motivo ? `: ${item.motivo}` : ''}
                  </Text>
                ))}
              </div>
            )}
            {detail.status === 'pendente' && (
              <>
                <Input
                  label="Motivo da rejeição"
                  value={reason}
                  maxLength={500}
                  disabled={busy}
                  onChange={(event) => setReason(event.target.value)}
                />
                <div className={styles.actions}>
                  <Button disabled={busy} onClick={() => void decide('aprovacao')}>
                    Aprovar condomínio
                  </Button>
                  <Button
                    variant="secondary"
                    disabled={busy || !reason.trim()}
                    onClick={() => void decide('rejeicao')}
                  >
                    Rejeitar cadastro
                  </Button>
                </div>
              </>
            )}
            {detail.status === 'ativo' && (
              <Button variant="alert" disabled={busy} onClick={() => void changeAvailability()}>
                Desativar condomínio
              </Button>
            )}
            {detail.status === 'desativado' && (
              <Button variant="success" disabled={busy} onClick={() => void changeAvailability()}>
                Reativar condomínio
              </Button>
            )}
          </Card>
        )}
      </section>
    </OperationsLayout>
  )
}
