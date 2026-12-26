# Bootcamp Social frontend

React + TypeScript + Vite app for `user_service` and `post_service`.

## Run it

1. Start `user_service` (port 8088) and `post_service` (port 8081).
2. Copy `.env.example` to `.env.local` and add at least one user ID.
3. Run `npm install`, then `npm run dev`, and open http://localhost:5173.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Start the app for development |
| `npm test` | Run the tests |
| `npm run lint` | Check the code |
| `npm run build` | Check types and build for production |
| `npm run generate:api` | Update the API types from the running backend |

## Good to know

- There is no login. The "Acting as" menu sends the chosen user's ID to the backend, so use this only on your own computer.
- The dev server forwards `/api` calls to the two services (see `vite.config.ts`). A new API path may need a new line there.
- Files in `src/api/generated` are generated. Do not edit them by hand.
