// Generates TypeScript types from the running backend services.
// Usage: npm run generate:api (the services below must be running)
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const services = {
  'user-service': 'http://localhost:8088/v3/api-docs',
  'post-service': 'http://localhost:8081/v3/api-docs',
  'notification-service': 'http://localhost:8083/v3/api-docs',
  'achievement-service': 'http://localhost:8085/v3/api-docs',
}

const workDir = mkdtempSync(join(tmpdir(), 'openapi-'))

try {
  for (const [name, url] of Object.entries(services)) {
    const response = await fetch(url)
    if (!response.ok) throw new Error(`${url} answered ${response.status}`)
    const spec = await response.json()

    // post_service describes some parameters without a name, which is not valid OpenAPI
    for (const path of Object.values(spec.paths)) {
      for (const operation of Object.values(path)) {
        operation.parameters = operation.parameters?.filter((parameter) => parameter.name)
      }
    }

    const specFile = join(workDir, `${name}.json`)
    writeFileSync(specFile, JSON.stringify(spec))

    // openapi-typescript needs TypeScript 5, so it runs outside this project's dependencies
    execFileSync(
      'npx',
      ['--yes', '-p', 'typescript@5', '-p', 'openapi-typescript@7', 'openapi-typescript', specFile, '-o', `src/api/generated/${name}.d.ts`],
      { stdio: 'inherit' },
    )
  }
} finally {
  rmSync(workDir, { recursive: true, force: true })
}
