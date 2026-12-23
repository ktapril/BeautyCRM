import type { SalonSettings } from '../../services/api'
import '../../styles/settings.css'

interface Props {
  settings: SalonSettings
}

/**
 * Honest status block: the project has no reminder scheduler, no delivery
 * channel and no templates, so there is nothing to switch on. Email is used
 * only for address verification at registration.
 */
export default function NotificationsStatusSection({ settings }: Props) {
  return (
    <div className="st-columns">
      <section className="st-card">
        <header className="st-card-head">
          <h3 className="st-card-title">Уведомления</h3>
          <p className="st-card-sub">
            Отправка напоминаний и сообщений об изменениях в проекте не реализована.
            Переключателей здесь нет: они ничего бы не делали.
          </p>
        </header>

        <ul className="st-rules">
          <li className="st-rule">
            <span className="st-rule-mark st-rule-ok" aria-hidden="true">✓</span>
            <div>
              <p className="st-rule-title">Подтверждение email при регистрации</p>
              <p className="st-rule-text">
                Работает: письмо со ссылкой, таблица email_verification_tokens,
                endpoint /api/auth/verify-email.
              </p>
            </div>
          </li>
          <li className="st-rule">
            <span className="st-rule-mark st-rule-idle" aria-hidden="true">○</span>
            <div>
              <p className="st-rule-title">Напоминания о записи</p>
              <p className="st-rule-text">
                Нет планировщика и канала доставки. Напоминания не отправляются.
              </p>
            </div>
          </li>
          <li className="st-rule">
            <span className="st-rule-mark st-rule-idle" aria-hidden="true">○</span>
            <div>
              <p className="st-rule-title">Сообщения об отмене и переносе</p>
              <p className="st-rule-text">
                Отмены записей через API нет, поэтому и уведомлений об отмене нет.
              </p>
            </div>
          </li>
          <li className="st-rule">
            <span className="st-rule-mark st-rule-idle" aria-hidden="true">○</span>
            <div>
              <p className="st-rule-title">Согласие клиента на рассылку</p>
              <p className="st-rule-text">
                В карточке клиента нет поля согласия — хранить его пока негде.
              </p>
            </div>
          </li>
        </ul>
      </section>

      <div className="st-stack">
        <section className="st-card">
          <header className="st-card-head">
            <h3 className="st-card-title">Задел в базе</h3>
            <p className="st-card-sub">Поле существует, но правилами пока не читается.</p>
          </header>
          <dl className="st-facts">
            <div className="st-fact">
              <dt>Отмена не позднее</dt>
              <dd>
                {settings.minCancelHours} ч до визита
                <span className="st-fact-note">
                  salons.min_cancel_hours. Будет использовано, когда появится онлайн-отмена.
                </span>
              </dd>
            </div>
          </dl>
        </section>

        <section className="st-card">
          <header className="st-card-head">
            <h3 className="st-card-title">Что понадобится для запуска</h3>
            <p className="st-card-sub">Отдельная задача, не часть текущей реализации.</p>
          </header>
          <ol className="st-note-list st-note-list-ordered">
            <li>Планировщик, который выбирает записи за N часов до визита.</li>
            <li>Канал доставки (email или мессенджер) и настройки авторизации канала.</li>
            <li>Шаблоны сообщений и журнал отправок, чтобы не дублировать.</li>
            <li>Согласие клиента и отказ от рассылки в карточке клиента.</li>
            <li>Endpoint отмены записи с окном отмены — тогда заработает и min_cancel_hours.</li>
          </ol>
        </section>
      </div>
    </div>
  )
}