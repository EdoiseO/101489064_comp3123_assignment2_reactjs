import { randomBytes } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'

const root = new URL('../', import.meta.url)
const file = name => new URL(name, root)
if (!existsSync(file('.env'))) {
  const env = readFileSync(file('.env.example'), 'utf8')
    .replace('replace-with-generated-secret', randomBytes(48).toString('hex'))
    .replace('replace-with-generated-password', randomBytes(24).toString('hex'))
  writeFileSync(file('.env'), env, { mode: 0o600, flag: 'wx' })
}
if (!existsSync(file('marking-accounts.json'))) {
  const accounts = ['a', 'b'].map(letter => ({
    username: 'marker_' + letter,
    email: 'marker-' + letter + '@example.test',
    password: 'Aa1-' + randomBytes(16).toString('hex')
  }))
  writeFileSync(file('marking-accounts.json'), JSON.stringify(accounts, null, 2) + '\n', { mode: 0o600, flag: 'wx' })
}
console.log('Local configuration is ready. Run docker compose up --build, then node scripts/seed.mjs.')
