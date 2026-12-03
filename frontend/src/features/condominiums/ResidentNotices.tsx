import { useEffect, useState } from 'react'
import { Badge, Card, Heading, Notice, Text } from '../../components'
import { cx } from '../../utils/cx'
import { useAuth } from '../auth/context'
import styles from '../resident/ResidentWorkspace.module.css'

interface NoticeItem {
  id: string
  titulo: string
  texto: string
  importante: boolean
}

export function ResidentNotices() {
  const { client } = useAuth()
  const [items, setItems] = useState<NoticeItem[]>([])
  const [error, setError] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    client.http
      .get<{ items: NoticeItem[] }>('/avisos/vigentes', {
        params: { page: 1, page_size: 100 },
        signal: controller.signal,
      })
      .then(({ data }) => setItems(data.items))
      .catch(() => {
        if (!controller.signal.aborted) setError(true)
      })
    return () => controller.abort()
  }, [client])
  if (error) return <Notice tone="warning">Não foi possível carregar os avisos.</Notice>
  if (!items.length) return null
  return (
    <Card className={styles.content}>
      <div className={styles.noticesHeader}>
        <Heading level={2} size="md">
          Avisos do condomínio
        </Heading>
        <Badge variant="neutral">
          {items.length === 1 ? '1 vigente' : `${items.length} vigentes`}
        </Badge>
      </div>
      {items.map((item) => (
        <article
          key={item.id}
          className={cx(styles.noticeItem, item.importante && styles.noticeItemImportant)}
        >
          <div className={styles.actions}>
            <Heading level={3} size="sm">
              {item.titulo}
            </Heading>
            {item.importante && <Badge variant="warning">Importante</Badge>}
          </div>
          <Text>{item.texto}</Text>
        </article>
      ))}
    </Card>
  )
}
