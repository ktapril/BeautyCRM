/**
 * Sign-in / registration screen.
 * Moved verbatim from App.tsx: same markup, classes, texts, field order,
 * tab-switch side effects and submit handling. All state and the auth flow
 * itself stay in useAuth(); this component only renders what it is given.
 */

interface AuthFormState {
  fullName: string
  phone: string
  email: string
  password: string
}

interface Props {
  authMode: 'login' | 'register'
  setAuthMode: (mode: 'login' | 'register') => void
  authForm: AuthFormState
  setAuthForm: (form: AuthFormState) => void
  authError: string
  setAuthError: (value: string) => void
  authMessage: string
  setAuthMessage: (value: string) => void
  authLoading: boolean
  handleAuth: () => void
}

export default function AuthScreen({
  authMode,
  setAuthMode,
  authForm,
  setAuthForm,
  authError,
  setAuthError,
  authMessage,
  setAuthMessage,
  authLoading,
  handleAuth,
}: Props) {
  return (
    <div className="auth-screen">
      <form className="auth-card" onSubmit={(event) => { event.preventDefault(); handleAuth() }}>
        <div className="auth-logo"><img src="/angel-face-logo.png" alt="Angel Face" /></div>
        <h1>Ангельский лик</h1>
        <p className="auth-subtitle">Beauty CRM</p>
        <div className="auth-tabs">
          <button type="button" className={authMode === 'login' ? 'selected' : ''} onClick={() => { setAuthMode('login'); setAuthError(''); setAuthMessage('') }}>Вход</button>
          <button type="button" className={authMode === 'register' ? 'selected' : ''} onClick={() => { setAuthMode('register'); setAuthError(''); setAuthMessage('') }}>Регистрация</button>
        </div>
        {authMode === 'register' && (
          <>
            <label>Ваше имя</label>
            <input required value={authForm.fullName} onChange={(e) => setAuthForm({ ...authForm, fullName: e.target.value })} placeholder="Имя и фамилия" />
            <label>Телефон</label>
            <input required value={authForm.phone} onChange={(e) => setAuthForm({ ...authForm, phone: e.target.value })} placeholder="+7..." />
          </>
        )}
        <label>Email</label>
        <input required type="email" value={authForm.email} onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })} placeholder="example@mail.com" />
        <label>Пароль</label>
        <input required type="password" minLength={8} maxLength={72} value={authForm.password} onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })} placeholder="Минимум 8 символов" />
        {authError && <p className="auth-error">{authError}</p>}
        {authMessage && <p className="auth-message">{authMessage}</p>}
        <button className="auth-submit" type="submit" disabled={authLoading}>
          {authLoading ? 'Подождите...' : authMode === 'login' ? 'Войти' : 'Создать аккаунт'}
        </button>
      </form>
    </div>
  )
}