import { API_URL, apiFetch } from './http'

export async function uploadUserPhoto(file: File) {
  const formData = new FormData()
  formData.append('file', file)
  const response = await apiFetch(`${API_URL}/users/me/photo`, {
    method: 'POST',
    body: formData,
  })
  return response.json()
}

export async function deleteUserPhoto() {
  const response = await apiFetch(`${API_URL}/users/me/photo`, {
    method: 'DELETE',
  })
  return response.json()
}