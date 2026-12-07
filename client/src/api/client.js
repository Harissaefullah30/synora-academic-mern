const BASE_URL = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');
const TOKEN_KEY = 'synora_token';

export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* ignore */
  }
}

async function apiRequest(path, options = {}) {
  const token = getToken();
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers
    },
    ...options
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || `Permintaan gagal (${res.status})`);
  }
  return data;
}

export const api = {
  login: (nim, password) =>
    apiRequest('/auth/login', { method: 'POST', body: JSON.stringify({ nim, password }) }),
  me: () => apiRequest('/auth/me'),
  dashboard: () => apiRequest('/dashboard'),
  search: (q) => apiRequest(`/search?q=${encodeURIComponent(q)}`),

  notifications: () => apiRequest('/notifications'),
  readNotification: (id) => apiRequest(`/notifications/${id}/read`, { method: 'PUT' }),
  readAllNotifications: () => apiRequest('/notifications/read-all', { method: 'PUT' }),

  courses: () => apiRequest('/courses'),
  createCourse: (payload) =>
    apiRequest('/courses', { method: 'POST', body: JSON.stringify(payload) }),
  updateCourse: (id, payload) =>
    apiRequest(`/courses/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteCourse: (id) => apiRequest(`/courses/${id}`, { method: 'DELETE' }),
  addSchedule: (courseId, payload) =>
    apiRequest(`/courses/${courseId}/schedules`, { method: 'POST', body: JSON.stringify(payload) }),
  deleteSchedule: (courseId, scheduleId) =>
    apiRequest(`/courses/${courseId}/schedules/${scheduleId}`, { method: 'DELETE' }),

  lecturers: () => apiRequest('/lecturers'),
  createLecturer: (payload) =>
    apiRequest('/lecturers', { method: 'POST', body: JSON.stringify(payload) }),
  updateLecturer: (id, payload) =>
    apiRequest(`/lecturers/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteLecturer: (id) => apiRequest(`/lecturers/${id}`, { method: 'DELETE' }),

  announcements: (courseId) =>
    apiRequest(`/announcements${courseId ? `?course_id=${encodeURIComponent(courseId)}` : ''}`),
  createAnnouncement: (payload) =>
    apiRequest('/announcements', { method: 'POST', body: JSON.stringify(payload) }),
  updateAnnouncement: (id, payload) =>
    apiRequest(`/announcements/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteAnnouncement: (id) => apiRequest(`/announcements/${id}`, { method: 'DELETE' }),

  libraryList: (params = {}) => {
    const qs = new URLSearchParams();
    if (params.q) qs.set('q', params.q);
    if (params.course_id) qs.set('course_id', params.course_id);
    if (params.kind) qs.set('kind', params.kind);
    const q = qs.toString();
    return apiRequest(`/library${q ? `?${q}` : ''}`);
  },
  createLibrary: (payload) =>
    apiRequest('/library', { method: 'POST', body: JSON.stringify(payload) }),
  updateLibrary: (id, payload) =>
    apiRequest(`/library/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteLibrary: (id) => apiRequest(`/library/${id}`, { method: 'DELETE' }),

  memoriesList: () => apiRequest('/memories'),
  createMemory: (payload) =>
    apiRequest('/memories', { method: 'POST', body: JSON.stringify(payload) }),
  updateMemory: (id, payload) =>
    apiRequest(`/memories/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteMemory: (id) => apiRequest(`/memories/${id}`, { method: 'DELETE' }),

  chatRooms: () => apiRequest('/chat/rooms'),
  createChatRoom: (payload) =>
    apiRequest('/chat/rooms', { method: 'POST', body: JSON.stringify(payload) }),
  deleteChatRoom: (id) => apiRequest(`/chat/rooms/${id}`, { method: 'DELETE' }),
  chatMessages: (roomId) => apiRequest(`/chat/rooms/${roomId}/messages`),
  sendChatMessage: (roomId, payload) =>
    apiRequest(`/chat/rooms/${roomId}/messages`, {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  updateChatMessage: (id, body) =>
    apiRequest(`/chat/messages/${id}`, { method: 'PUT', body: JSON.stringify({ body }) }),
  deleteChatMessage: (id) => apiRequest(`/chat/messages/${id}`, { method: 'DELETE' }),

  spinStudents: () => apiRequest('/class-spin/students'),
  spinHistory: () => apiRequest('/class-spin/history'),
  saveSpinHistory: (payload) =>
    apiRequest('/class-spin/history', { method: 'POST', body: JSON.stringify(payload) }),
  deleteSpinHistory: (id) => apiRequest(`/class-spin/history/${id}`, { method: 'DELETE' }),

  users: () => apiRequest('/users'),
  createUser: (payload) =>
    apiRequest('/users', { method: 'POST', body: JSON.stringify(payload) }),
  updateUser: (id, payload) =>
    apiRequest(`/users/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  resetUserPassword: (id, password) =>
    apiRequest(`/users/${id}/password`, { method: 'PUT', body: JSON.stringify({ password }) }),
  setUserActive: (id, active) =>
    apiRequest(`/users/${id}/active`, { method: 'PUT', body: JSON.stringify({ active }) }),

  events: (params = {}) => {
    const qs = new URLSearchParams();
    if (params.level) qs.set('level', params.level);
    if (params.upcoming) qs.set('upcoming', 'true');
    if (params.limit) qs.set('limit', String(params.limit));
    const q = qs.toString();
    return apiRequest(`/events${q ? `?${q}` : ''}`);
  },
  createEvent: (payload) =>
    apiRequest('/events', { method: 'POST', body: JSON.stringify(payload) }),
  updateEvent: (id, payload) =>
    apiRequest(`/events/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteEvent: (id) => apiRequest(`/events/${id}`, { method: 'DELETE' }),

  attendanceStudents: () => apiRequest('/attendance/students'),
  attendanceLookup: (courseId, meetingDate) =>
    apiRequest(
      `/attendance/lookup?course_id=${encodeURIComponent(courseId)}&meeting_date=${encodeURIComponent(meetingDate)}`
    ),
  attendanceList: (params = {}) => {
    const qs = new URLSearchParams();
    if (params.course_id) qs.set('course_id', params.course_id);
    if (params.from) qs.set('from', params.from);
    if (params.to) qs.set('to', params.to);
    const q = qs.toString();
    return apiRequest(`/attendance${q ? `?${q}` : ''}`);
  },
  saveAttendance: (payload) =>
    apiRequest('/attendance', { method: 'POST', body: JSON.stringify(payload) }),
  deleteAttendance: (id) => apiRequest(`/attendance/${id}`, { method: 'DELETE' }),

  financeCategories: () => apiRequest('/finance/categories'),
  createFinanceCategory: (payload) =>
    apiRequest('/finance/categories', { method: 'POST', body: JSON.stringify(payload) }),
  deleteFinanceCategory: (id) =>
    apiRequest(`/finance/categories/${id}`, { method: 'DELETE' }),
  financeSummary: () => apiRequest('/finance/summary'),
  financeTransactions: (params = {}) => {
    const qs = new URLSearchParams();
    if (params.type) qs.set('type', params.type);
    if (params.category_id) qs.set('category_id', params.category_id);
    if (params.from) qs.set('from', params.from);
    if (params.to) qs.set('to', params.to);
    if (params.q) qs.set('q', params.q);
    const q = qs.toString();
    return apiRequest(`/finance/transactions${q ? `?${q}` : ''}`);
  },
  createTransaction: (payload) =>
    apiRequest('/finance/transactions', { method: 'POST', body: JSON.stringify(payload) }),
  updateTransaction: (id, payload) =>
    apiRequest(`/finance/transactions/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteTransaction: (id) =>
    apiRequest(`/finance/transactions/${id}`, { method: 'DELETE' })
};
