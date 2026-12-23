import { CalendarDays, Users, Search, Pencil, Trash2 } from 'lucide-react'
import type { Client } from '../types/models'

interface Props {
  /** Полный список — нужен только для счётчика внизу. */
  clients: Client[]
  loading: boolean
  error: string
  search: string
  setSearch: (value: string) => void
  /** Уже отфильтрованный поиском список из useClientActions. */
  filteredClients: Client[]
  onCreate: () => void
  onOpenCard: (client: Client) => void
  onBook: (client: Client) => void
  onEdit: (client: Client) => void
  onDelete: (client: Client) => void
}

/**
 * Раздел «Клиенты»: поиск, таблица и переходы к карточке, форме и записи.
 * Само состояние поиска и CRUD живут в useClientActions — здесь только разметка.
 */
export default function ClientsPage({
  clients,
  loading,
  error,
  search,
  setSearch,
  filteredClients,
  onCreate,
  onOpenCard,
  onBook,
  onEdit,
  onDelete,
}: Props) {
  return (
    <>
      <p className="page-subtitle">
        База клиентов косметологического центра
      </p>
      <div style={{ marginBottom: 16 }}>
        <button className="btn btn-primary" onClick={onCreate}>
          <Users size={16} />
          Добавить клиента
        </button>
      </div>
      <div style={{ marginBottom: 20 }}>
        <div style={{ position: 'relative', maxWidth: 360 }}>
          <Search
            size={17}
            style={{
              position: 'absolute',
              left: 12,
              top: 11,
              color: 'var(--text-light)',
            }}
          />
          <input
            className="search-box"
            style={{ width: '100%', paddingLeft: 38 }}
            placeholder="Поиск по имени, телефону или email"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
      </div>
      {loading ? (
        <p>Загружаем клиентов...</p>
      ) : error ? (
        <p>{error}</p>
      ) : (
        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Имя клиента</th>
                <th>Телефон</th>
                <th>Email</th>
                <th>Действия</th>
              </tr>
            </thead>
            <tbody>
              {filteredClients.map((client) => (
                <tr key={client.id}>
                  <td>
                    <button
                      onClick={() => onOpenCard(client)}
                      style={{
                        background: 'none',
                        border: 'none',
                        padding: 0,
                        color: 'var(--primary)',
                        cursor: 'pointer',
                        font: 'inherit',
                        fontWeight: 600,
                      }}
                    >
                      {client.fullName}
                    </button>
                  </td>
                  <td>{client.phone}</td>
                  <td>{client.email || 'Не указан'}</td>
                  <td>
                    <button
                      className="btn btn-outline"
                      title="Записать клиента"
                      onClick={() => onBook(client)}
                    >
                      <CalendarDays size={16} />
                      Записать
                    </button>
                    <button
                      className="btn btn-outline"
                      title="Редактировать"
                      onClick={() => onEdit(client)}
                    >
                      <Pencil size={16} />
                    </button>
                    <button
                      className="btn btn-outline"
                      title="Удалить"
                      onClick={() => onDelete(client)}
                    >
                      <Trash2 size={16} />
                    </button>
                  </td>
                </tr>
              ))}
              {filteredClients.length === 0 && (
                <tr>
                  <td colSpan={4}>
                    Клиенты не найдены
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
      <p className="page-subtitle" style={{ marginTop: 16 }}>
        Всего клиентов: {clients.length}
      </p>
    </>
  )
}