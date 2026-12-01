import axios from 'axios'
import type { AxiosInstance } from 'axios'

export type PackageStatus =
  | 'aguardando_retirada'
  | 'entregue_aguardando_confirmacao'
  | 'retirada_confirmada'

export interface PackageRecord {
  id: string
  unidade: { id: string; identificacao: string }
  destinatario: { id: string; nome: string }
  descricao: string
  transportadora?: string | null
  foto_arquivo_id: string
  status: PackageStatus
  recebimento: { em: string; funcionario_id: string; funcionario_nome: string }
  entrega: {
    em: string
    funcionario_id: string
    funcionario_nome: string
    recebedor_id: string
    recebedor_nome: string
  } | null
  confirmacao: { em: string; morador_id: string; morador_nome: string } | null
  pode_confirmar: boolean
}

export interface PackagePage {
  items: PackageRecord[]
  page: number
  page_size: number
  total: number
}

export interface UnitOption {
  id: string
  identificacao: string
  bloco: string | null
  andar: string | null
}

export interface ResidentOption {
  id: string
  nome: string
}

export interface EmployeeOption {
  id: string
  nome: string
}

export interface RegisterPackage {
  unidade_id: string
  destinatario_morador_unidade_id: string
  descricao: string
  transportadora?: string
  recebido_por_funcionario_id: string
  foto: File
}

export interface DeliverPackage {
  recebedor_morador_unidade_id: string
  entregue_por_funcionario_id: string
}

interface Page<T> {
  items: T[]
  page: number
  page_size: number
  total: number
}

async function allPages<T>(
  http: AxiosInstance,
  path: string,
  extraParams: Record<string, string | number | boolean> = {},
): Promise<T[]> {
  const items: T[] = []
  let page = 1
  let total = Number.POSITIVE_INFINITY

  while (items.length < total) {
    const { data } = await http.get<Page<T>>(path, {
      params: { ...extraParams, page, page_size: 100 },
    })
    items.push(...data.items)
    total = data.total
    if (data.items.length === 0) break
    page = data.page + 1
  }

  return items.slice(0, total)
}

export function createEncomendasClient(http: AxiosInstance) {
  async function list(
    filters: {
      search?: string
      status?: PackageStatus | ''
      unitId?: string
      page?: number
    } = {},
  ): Promise<PackagePage> {
    const { data } = await http.get<PackagePage>('/encomendas', {
      params: {
        ...(filters.search?.trim() ? { busca: filters.search.trim() } : {}),
        ...(filters.status ? { status: filters.status } : {}),
        ...(filters.unitId ? { unidade_id: filters.unitId } : {}),
        page: filters.page ?? 1,
        page_size: 20,
      },
    })
    return data
  }

  async function get(id: string): Promise<PackageRecord> {
    const { data } = await http.get<PackageRecord>(`/encomendas/${encodeURIComponent(id)}`)
    return data
  }

  async function register(input: RegisterPackage): Promise<PackageRecord> {
    const form = new FormData()
    form.set('unidade_id', input.unidade_id)
    form.set('destinatario_morador_unidade_id', input.destinatario_morador_unidade_id)
    form.set('descricao', input.descricao.trim())
    const carrier = input.transportadora?.trim()
    if (carrier) form.set('transportadora', carrier)
    form.set('recebido_por_funcionario_id', input.recebido_por_funcionario_id)
    form.set('foto', input.foto)
    const { data } = await http.post<PackageRecord>('/encomendas', form)
    return data
  }

  async function units(): Promise<UnitOption[]> {
    return allPages<UnitOption>(http, '/portaria/unidades')
  }

  async function residents(unitId: string, somenteConfirmaveis = false): Promise<ResidentOption[]> {
    return allPages<ResidentOption>(
      http,
      `/portaria/unidades/${encodeURIComponent(unitId)}/moradores`,
      somenteConfirmaveis ? { somente_confirmaveis: true } : {},
    )
  }

  async function employees(): Promise<EmployeeOption[]> {
    return allPages<EmployeeOption>(http, '/funcionarios', { ativo: true })
  }

  async function deliver(id: string, input: DeliverPackage): Promise<PackageRecord> {
    const { data } = await http.post<PackageRecord>(
      `/encomendas/${encodeURIComponent(id)}/entrega`,
      input,
    )
    return data
  }

  async function confirm(id: string): Promise<PackageRecord> {
    const { data } = await http.post<PackageRecord>(
      `/encomendas/${encodeURIComponent(id)}/confirmacao`,
      {},
    )
    return data
  }

  async function photoUrl(fileId: string): Promise<string> {
    const { data } = await http.get<{ url: string; expires_in: number }>(
      `/arquivos/${encodeURIComponent(fileId)}/download`,
    )
    return data.url
  }

  return { list, get, register, units, residents, employees, deliver, confirm, photoUrl }
}

/** Registro que mudou ou sumiu enquanto a tela estava aberta: a lista precisa ser recarregada. */
export function isStalePackageError(error: unknown) {
  return axios.isAxiosError(error) && [404, 409].includes(error.response?.status ?? 0)
}

export function packageApiError(error: unknown) {
  if (axios.isAxiosError(error)) {
    if (error.response?.status === 404)
      return 'Este registro não está mais disponível neste condomínio.'
    if (error.response?.status === 409)
      return 'A situação da encomenda mudou. A lista foi atualizada; confira e tente novamente.'
    if (error.response?.status === 413 || error.response?.status === 422)
      return 'Confira os dados e a foto. Use uma imagem JPG, PNG ou WebP de até 5 MB.'
    if (error.response?.status === 503)
      return 'O armazenamento de fotos está indisponível. Seus dados continuam no formulário; tente novamente.'
    if (error.response?.status === 403) return 'Seu perfil não tem permissão para esta operação.'
    if (error.response?.status === 429)
      return 'Muitas tentativas. Aguarde um pouco e tente novamente.'
  }
  return 'Não foi possível concluir a operação. Verifique a conexão e tente novamente.'
}

/** Erro de uma ação de portaria; quando o 404 dispara recarga da lista, informa isso. */
export function packageActionError(error: unknown, reloadedOnStale: boolean) {
  const message = packageApiError(error)
  return reloadedOnStale && axios.isAxiosError(error) && error.response?.status === 404
    ? `${message} A lista foi atualizada.`
    : message
}

/** A entrega só depende de funcionários e moradores; falha ao carregar unidades não deve bloqueá-la. */
export function deliveryLookupError(
  _unitsError: string | null,
  employeesError: string | null,
  residentsError: string | null,
) {
  return employeesError ?? residentsError
}
