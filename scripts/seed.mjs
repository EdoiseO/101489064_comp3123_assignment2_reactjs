import { readFile } from 'node:fs/promises'

const root = new URL('../', import.meta.url)
const accounts = JSON.parse(await readFile(new URL('marking-accounts.json', root), 'utf8'))
const env = await readFile(new URL('.env', root), 'utf8')
const origin = process.env.API_ORIGIN || env.match(/^VITE_API_URL=(.+)$/m)?.[1]?.trim() || 'http://localhost:4180'
const photo = await readFile(new URL('postman/fixtures/profile.png', root))
const teams = [
  [
    ['Nora', 'Ellis', 'Product Designer', 'Design', 82000, '2024-04-15'],
    ['Imani', 'Brooks', 'Research Lead', 'Design', 96000, '2022-09-06'],
    ['Theo', 'Park', 'Software Developer', 'Engineering', 89000, '2023-03-20'],
    ['June', 'Vega', 'People Partner', 'Operations', 74000, '2025-02-10']
  ],
  [
    ['Ari', 'Ross', 'Software Developer', 'Engineering', 87500, '2024-08-05'],
    ['Eden', 'Shaw', 'Design Director', 'Design', 105000, '2021-11-08']
  ]
]
async function request(path, options, accepted) {
  const response = await fetch(origin + '/api/v1/' + path, options)
  if (!accepted.includes(response.status)) throw Error(path + ' returned ' + response.status)
  return response.json()
}
for (const [index, account] of accounts.entries()) {
  const json = { 'Content-Type': 'application/json' }
  await request('user/signup', { method: 'POST', headers: json, body: JSON.stringify(account) }, [201, 409])
  const { data } = await request('user/login', { method: 'POST', headers: json, body: JSON.stringify({ username: account.username, password: account.password }) }, [200])
  const headers = { Authorization: 'Bearer ' + data.token }
  const existing = await request('emp/employees', { headers }, [200])
  for (const [i, person] of teams[index].entries()) {
    const [first_name, last_name, position, department, salary, date_of_joining] = person
    const email = first_name.toLowerCase() + '.' + last_name.toLowerCase() + '@example.test'
    if (existing.data.employees.some(employee => employee.email === email)) continue
    const form = new FormData()
    for (const [key, value] of Object.entries({ first_name, last_name, position, department, salary, date_of_joining, email })) form.set(key, value)
    if (i === 0) form.set('profile_picture', new Blob([photo], { type: 'image/png' }), 'profile.png')
    await request('emp/employees', { method: 'POST', headers, body: form }, [201])
  }
  console.log('Demo directory ready for ' + account.username + '.')
}
