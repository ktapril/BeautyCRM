import { API_URL, apiFetch } from './http'

export async function getClients() {
  const response = await apiFetch(`${API_URL}/clients`)
  return response.json()
}

export async function createClient(client: {
  fullName: string
  phone: string
  email: string
  notes: string
}) {
  const response = await apiFetch(`${API_URL}/clients`, {
    method: 'POST',
    body: JSON.stringify(client),
  })
  return response.json()
}

export async function updateClient(id: number, client: {
  fullName: string
  phone: string
  email: string
  notes: string
}) {
  const response = await apiFetch(`${API_URL}/clients/${id}`, {
    method: 'PUT',
    body: JSON.stringify(client),
  })
  return response.json()
}

export async function deleteClient(id: number) {
  await apiFetch(`${API_URL}/clients/${id}`, { method: 'DELETE' })
}

export interface ClientSearchResult {
  id: number
  fullName: string
  phone: string | null
}

export async function searchClients(
  query: string,
  limit = 20
): Promise<ClientSearchResult[]> {
  const params = new URLSearchParams({
    q: query,
    limit: String(limit),
  })
  const response = await apiFetch(
    `${API_URL}/clients/search?${params.toString()}`
  )
  return response.json()
}

export async function uploadClientPhoto(id: number, file: File) {
  const formData = new FormData()
  formData.append('file', file)
  const response = await apiFetch(`${API_URL}/clients/${id}/photo`, {
    method: 'POST',
    body: formData,
  })
  return response.json()
}