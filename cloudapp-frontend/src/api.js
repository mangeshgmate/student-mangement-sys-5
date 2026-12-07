/**
 * api.js — the only place the frontend talks to the FastAPI backend.
 * Auth: JWT sent as `Authorization: Bearer <token>`. The token lives in localStorage.
 */
const BASE_URL = (process.env.REACT_APP_API_URL || 'http://localhost:8000').replace(/\/$/, '');
const TOKEN_KEY = 'cloudapp_token';

export const getToken = () => {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
};
export const setToken = (token) => {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* storage unavailable */
  }
};

let onUnauthorized = null;
/** App registers a callback that runs when the server rejects our token (expired / invalid). */
export const setUnauthorizedHandler = (fn) => {
  onUnauthorized = fn;
};

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

function errorMessage(body, fallback) {
  const d = body?.detail;
  if (typeof d === 'string') return d;
  if (Array.isArray(d) && d.length) {
    // FastAPI validation errors: [{loc, msg}, ...]
    return d.map((e) => `${(e.loc || []).slice(1).join('.')}: ${e.msg}`.replace(/^: /, '')).join('; ');
  }
  return fallback;
}

async function request(path, { method = 'GET', body, auth = true } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const token = getToken();
  if (auth && token) headers.Authorization = `Bearer ${token}`;

  let res;
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError('Cannot reach the server. Is the backend running?', 0);
  }

  if (res.status === 204) return null;
  let data = null;
  try {
    data = await res.json();
  } catch {
    /* non-JSON body */
  }

  if (!res.ok) {
    // A 401 on a protected call means the session is over. (Login itself uses auth:false.)
    if (res.status === 401 && auth && onUnauthorized) onUnauthorized();
    throw new ApiError(errorMessage(data, `Request failed (${res.status})`), res.status);
  }
  return data;
}

/* ───────── shape adapters (API snake_case → UI camelCase) ───────── */
export const toUser = (u) => ({ id: u.id, fullName: u.full_name, email: u.email.toLowerCase(), role: u.role });

const toFeedback = (f) => ({ id: f.id, text: f.text, author: f.author, at: f.created_at });

const toSubmission = (s) => ({
  id: s.id,
  studentId: s.student_id,
  studentName: s.student_name,
  studentEmail: s.student_email.toLowerCase(),
  code: s.code,
  submittedAt: s.submitted_at,
  late: s.late,
  rating: s.rating,
  ratedAt: s.rated_at,
  feedback: (s.feedback || []).map(toFeedback),
});

/** The dashboards expect `assignment.submissions` keyed by lower-case student email. */
const toAssignment = (a) => ({
  id: a.id,
  title: a.title,
  language: a.language,
  description: a.description,
  deadline: a.deadline,
  createdAt: a.created_at,
  submissions: Object.fromEntries(a.submissions.map((s) => [s.student_email.toLowerCase(), toSubmission(s)])),
});

const toAnnouncement = (n) => ({
  id: n.id,
  title: n.title,
  message: n.message,
  priority: n.priority,
  createdAt: n.created_at,
});

/* ───────── endpoints ───────── */
export const api = {
  async register({ fullName, email, password, confirmPassword }) {
    const u = await request('/auth/register', {
      method: 'POST',
      auth: false,
      body: { full_name: fullName, email, password, confirm_password: confirmPassword },
    });
    return toUser(u);
  },

  async login(email, password) {
    const data = await request('/auth/login', { method: 'POST', auth: false, body: { email, password } });
    setToken(data.access_token);
    return toUser(data.user);
  },

  async me() {
    return toUser(await request('/auth/me'));
  },

  logout() {
    setToken(null);
  },

  async listAssignments() {
    return (await request('/assignments')).map(toAssignment);
  },
  async createAssignment({ title, language, description, deadline }) {
    return toAssignment(await request('/assignments', { method: 'POST', body: { title, language, description, deadline } }));
  },
  async submitAssignment(assignmentId, code) {
    return toSubmission(await request(`/assignments/${assignmentId}/submit`, { method: 'POST', body: { code } }));
  },
  async evaluateSubmission(submissionId, rating, feedback) {
    return toSubmission(
      await request(`/submissions/${submissionId}/evaluate`, { method: 'PATCH', body: { rating, feedback: feedback || null } })
    );
  },

  async listAnnouncements() {
    return (await request('/announcements')).map(toAnnouncement);
  },
  async createAnnouncement({ title, message, priority }) {
    return toAnnouncement(await request('/announcements', { method: 'POST', body: { title, message, priority } }));
  },
  deleteAnnouncement(id) {
    return request(`/announcements/${id}`, { method: 'DELETE' });
  },

  /** Admin only. */
  async listStudents() {
    return (await request('/students')).map(toUser);
  },
  async leaderboard() {
    return (await request('/leaderboard')).map((r) => ({
      id: r.student_id,
      name: r.name,
      completed: r.completed,
      ratings: r.ratings,
    }));
  },
  async runCode(code, language) {
    return (await request('/run', { method: 'POST', body: { code, language } })).output;
  },
};
