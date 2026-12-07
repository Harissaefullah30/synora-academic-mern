const BASE_URL = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');

async function request(path, options = {}) {
  const response = await fetch(`${BASE_URL}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...options.headers
    },
    ...options
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const message = data.message || `Permintaan gagal (${response.status})`;
    throw new Error(message);
  }

  return data;
}

export function fetchAllTugas({ status, q } = {}) {
  const params = new URLSearchParams();
  if (status && status !== 'semua') params.set('status', status);
  if (q && q.trim()) params.set('q', q.trim());
  const query = params.toString();
  return request(`/tugas${query ? `?${query}` : ''}`);
}

export function createTugas(payload) {
  return request('/tugas', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export function updateTugas(id, payload) {
  return request(`/tugas/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload)
  });
}

export function deleteTugas(id) {
  return request(`/tugas/${id}`, {
    method: 'DELETE'
  });
}
