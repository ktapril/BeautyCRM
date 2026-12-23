/**
 * Placeholder cabinet for a role that has no screen yet (e.g. CLIENT).
 * Moved verbatim from App.tsx; the only change is that the greeting reads
 * the name from props instead of the session object.
 */

interface Props {
  fullName: string
  handleLogout: () => void
}

export default function UnsupportedRoleScreen({ fullName, handleLogout }: Props) {
  return (
    <div className="auth-screen">
      <div className="auth-card">
        <div className="auth-logo"><img src="/angel-face-logo.png" alt="Angel Face" /></div>
        <h1>Здравствуйте, {fullName}!</h1>
        <p className="auth-subtitle">Личный кабинет для вашей роли пока находится в разработке.</p>
        <button className="auth-submit" onClick={handleLogout}>Выйти</button>
      </div>
    </div>
  )
}