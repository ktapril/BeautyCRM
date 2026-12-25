import { money } from '../../pages/shared'
import type { PopularService } from '../../utils/dashboardAggregation'

interface Props {
  services: PopularService[]
  loading?: boolean
}

/**
 * Таблица популярности услуг за выбранный период.
 * Показатель отражает спрос по количеству созданных записей (включая отменённые),
 * а не количество фактически оказанных услуг.
 */
export default function PopularServices({ services, loading }: Props) {
  if (loading) {
    return (
      <div className="af-card">
        <h3 className="af-panel-title">Популярность услуг</h3>
        <p className="page-subtitle" style={{ marginTop: -8, marginBottom: 12 }}>
          По количеству созданных записей, включая отменённые
        </p>
        <div className="af-skeleton" style={{ height: 120 }} />
      </div>
    )
  }

  if (services.length === 0) {
    return (
      <div className="af-card">
        <h3 className="af-panel-title">Популярность услуг</h3>
        <p className="page-subtitle" style={{ marginTop: -8, marginBottom: 12 }}>
          По количеству созданных записей, включая отменённые
        </p>
        <p className="af-hint">Нет данных за выбранный период</p>
      </div>
    )
  }

  return (
    <div className="af-card">
      <h3 className="af-panel-title">Популярность услуг</h3>
      <p className="page-subtitle" style={{ marginTop: -8, marginBottom: 12 }}>
        По количеству созданных записей, включая отменённые
      </p>
      <div className="af-table-wrap">
        <table className="af-table">
          <thead>
            <tr>
              <th>Услуга</th>
              <th>Записей</th>
              <th>Завершено</th>
              <th>Выручка</th>
            </tr>
          </thead>
          <tbody>
            {services.map((s) => (
              <tr key={s.serviceName}>
                <td>{s.serviceName}</td>
                <td>{s.count}</td>
                <td>{s.completedCount}</td>
                <td>{money(s.revenue)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}