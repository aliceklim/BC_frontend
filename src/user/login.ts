import { openPage } from '../lib/navigation'

const RETURN_TO = 'returnTo'

/** Opens the Keycloak page. After the login, the user comes back to the page they are on now. */
export function openLogin({ signUp = false } = {}) {
  sessionStorage.setItem(RETURN_TO, window.location.pathname)
  openPage(`/oauth2/authorization/keycloak${signUp ? '?signup' : ''}`)
}

/** The page the user was on before the login. Works once per login. */
export function takeReturnPath(): string | null {
  const path = sessionStorage.getItem(RETURN_TO)
  sessionStorage.removeItem(RETURN_TO)
  return path
}
