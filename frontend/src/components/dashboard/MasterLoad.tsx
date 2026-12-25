import { money } from '../../pages/shared'
import type { MasterLoadItem } from '../../utils/dashboardAggregation'

interface Props {
  masters: MasterLoadItem[]
  loading?: boolean
}

/**
 * Таблица загруженности мастеров за выбранный период.
 * Колонка total подписана как «Всего записей» для ясности.
 */
export default function MasterLoad({ masters, loading }: Props) {
  if (loading) {
    return (
      <div className="af-card">
        <h3 className="af-panel-title">Загруженность мастеров</h3>
        <div className="af-skeleton" style={{ height: 120 }} />
      </div>
    )
  }

  if (masters.length === 0) {
    return (
      <div className="af-card">
        <h3 className="af-panel-title">Загруженность мастеров</h3>
        <p className="af-hint">Нет данных за выбранный период</p>
      </div>
    )
  }

  return (
    <div className="af-card">
      <h3 className="af-panel-title">Загруженность мастеров</h3>
      <div className="af-table-wrap">
        <table className="af-table">
          <thead>
            <tr>
              <th>Мастер</th>
              <th>Всего записей</th>
              <th>Завершено</th>
              <th>Отменено</th>
              <th>Неявок</th>
              <th>Выручка</th>
            </tr>
          </thead>
          <tbody>
            {masters.map((m) => (
              <tr key={m.masterId}>
                <td>{m.masterName}</td>
                <td>{m.total}</td>
                <td>{m.completed}</td>
                <td>{m.canceled}</td>
                <td>{m.noShow}</td>
                <td>{money(m.revenue)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}