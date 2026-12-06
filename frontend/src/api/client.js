import axios from 'axios'
import { currentSession, clearSession } from './session'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:4180',
  timeout: 15000,
})
api.interceptors.request.use((config) => {
  const token = currentSession()?.token
  if (
    token &&
    (config.url.startsWith('/api/v1/emp/') ||
      config.url.startsWith('/uploads/'))
  ) {
    config.headers.Authorization = 'Bearer ' + token
  }
  return config
})
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const token = currentSession()?.token
    if (
      error.response?.status === 401 &&
      token &&
      error.config.headers.Authorization === 'Bearer ' + token
    )
      clearSession(true)
    return Promise.reject(error)
  }
)
export const signup = (values) => api.post('/api/v1/user/signup', values)
export const login = async (values) =>
  (await api.post('/api/v1/user/login', values)).data.data
const base = '/api/v1/emp/employees'
export async function getEmployees(criteria, signal) {
  const params = Object.fromEntries(
    Object.entries(criteria).filter(([, value]) => value?.trim())
  )
  const path = Object.keys(params).length ? base + '/search' : base
  return (await api.get(path, { params, signal })).data.data.employees
}
export const getEmployee = async (id, signal) =>
  (await api.get(base + '/' + encodeURIComponent(id), { signal })).data.data
    .employee
export const deleteEmployee = (id) => api.delete(base, { params: { eid: id } })
export async function saveEmployee(id, fields, image) {
  let body = { ...fields, salary: Number(fields.salary) }
  if (image) {
    body = new FormData()
    for (const [key, value] of Object.entries(fields)) body.append(key, value)
    body.append('profile_picture', image)
  }
  const response = id
    ? await api.put(base + '/' + encodeURIComponent(id), body)
    : await api.post(base, body)
  return response.data.data.employee
}
export async function getPicture(path, signal) {
  if (!/^\/uploads\/[a-f0-9-]+\.webp$/.test(path))
    throw Error('Invalid picture path')
  return (await api.get(path, { signal, responseType: 'blob' })).data
}
const names = {
  first_name: 'First name',
  last_name: 'Last name',
  date_of_joining: 'Start date',
}
export function describeError(error) {
  if (!error.response)
    return 'Could not reach the employee service. Check your connection and try again.'
  const problem = error.response.data?.error || {}
  if (error.response.status === 429) {
    const seconds = Number(error.response.headers?.['retry-after'])
    return (
      'Too many requests. ' +
      (seconds > 0
        ? 'Try again in ' + seconds + ' seconds.'
        : 'Wait a moment and try again.')
    )
  }
  if (error.response.status === 403)
    return 'This employee belongs to another account. Return to your directory.'
  if (
    error.response.status === 404 ||
    problem.details?.some((d) => d.field === 'eid')
  )
    return 'This record could not be found.'
  if (problem.details?.length)
    return problem.details
      .map((d) => (names[d.field] || d.field) + ' — ' + d.message)
      .join('. ')
  if (error.response.status >= 500)
    return 'The service could not complete this request. Please try again.'
  return problem.message || 'The request could not be completed.'
}
