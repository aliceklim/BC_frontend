import { useSearchParams } from 'react-router'
import { openLogin } from '../user/login'

export function StartPage() {
  const [params] = useSearchParams()
  return (
    <main className="start">
      <h1>Bootcamp Social</h1>
      <p>Share posts, follow people and meet at events.</p>
      {params.has('loginFailed') && (
        <p className="status error" role="alert">
          The login did not work. Please try again.
        </p>
      )}
      <div className="actions">
        <button type="button" onClick={() => openLogin()}>
          Log in
        </button>
        <button type="button" className="secondary" onClick={() => openLogin({ signUp: true })}>
          Sign up
        </button>
      </div>
    </main>
  )
}
