# Bootcamp Social frontend

React + TypeScript + Vite app for `user_service`, `post_service`, `notification_service` and `achievement_service`.

## Run it

1. Start the login server (`infra/keycloak`), then `user_service`, `post_service`, `notification_service`, `achievement_service` and `gateway`.
2. Run `npm install`, then `npm run dev`, and open http://localhost:5173.
3. Choose **Log in** or **Sign up**. Emails arrive in the test mailbox at http://localhost:8025.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Start the app for development |
| `npm test` | Run the tests |
| `npm run lint` | Check the code |
| `npm run build` | Check types and build for production |
| `npm run generate:api` | Update the API types from the running backend |

## Good to know

- The browser only talks to the gateway. It never sees a password or a login token, only a cookie that JavaScript can't read.
- The dev server forwards `/api`, `/auth`, `/oauth2`, `/login/oauth2` and `/logout` to the gateway (see `vite.config.ts`). A new API path may need a new line in the gateway's `RoutesConfig`.
- Files in `src/api/generated` are generated. Do not edit them by hand.
