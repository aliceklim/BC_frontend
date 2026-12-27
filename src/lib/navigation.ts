/** Leaves the app, for pages that Keycloak or the gateway show. A separate file so that tests can replace it. */
export function openPage(address: string) {
  window.location.assign(address)
}
