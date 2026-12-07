/**
 * portalUtils.js — date, deadline and analytics helpers.
 *
 * Assignments, submissions, feedback and announcements now come from the API
 * (see ../../api.js). The only things still kept in localStorage are
 * per-user UI conveniences: notification read-ids, dismissed announcements
 * and the theme.
 */

const HOUR = 3600e3;
const DAY = 24 * HOUR;

/* ───────────── low-level storage ───────────── */
const read = (key, fallback) => {
  try {
    const v = localStorage.getItem(key);
    return v ? JSON.parse(v) : fallback;
  } catch {
    return fallback;
  }
};
const write = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable */
  }
};

export const makeId = () =>
  `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
export const delay = (ms) => new Promise((r) => setTimeout(r, ms));

/* ───────────── date helpers ───────────── */
export const toLocalInput = (d = new Date()) => {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};

export const formatDateTime = (value) => {
  const d = new Date(value);
  return isNaN(d) ? '—' : d.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
};

/** Accepts 'YYYY-MM-DD' (legacy, treated as end of day) or 'YYYY-MM-DDTHH:mm'. */
export const parseDeadline = (value) => {
  if (!value) return null;
  const d = new Date(value.length === 10 ? `${value}T23:59` : value);
  return isNaN(d) ? null : d;
};

const plural = (n, unit) => `${n} ${unit}${n === 1 ? '' : 's'}`;
export const formatDuration = (ms) => {
  const m = Math.floor(ms / 60000);
  const h = Math.floor(m / 60);
  const d = Math.floor(h / 24);
  if (d >= 1) return plural(d, 'day');
  if (h >= 1) return plural(h, 'hour');
  return plural(Math.max(m, 1), 'minute');
};

/* ───────────── deadline alert logic ───────────── */
export const LEVELS = {
  critical: { icon: '🔴', name: 'Critical' },
  warning: { icon: '🟡', name: 'Warning' },
  ok: { icon: '🟢', name: 'On track' },
};

/**
 * level: critical (overdue or < 24h) | warning (1–3 days) | ok (> 3 days)
 */
export function getDeadlineInfo(deadline, now = Date.now()) {
  const d = parseDeadline(deadline);
  if (!d) return { ms: Infinity, overdue: false, level: 'ok', label: 'No deadline' };
  const ms = d.getTime() - now;

  if (ms < 0) {
    return { ms, overdue: true, level: 'critical', label: `Overdue by ${formatDuration(-ms)}` };
  }
  if (ms < DAY) {
    const sameDay = d.toDateString() === new Date(now).toDateString();
    return {
      ms,
      overdue: false,
      level: 'critical',
      label: sameDay ? `Due Today · ${formatDuration(ms)} left` : `Due in ${formatDuration(ms)}`,
    };
  }
  return {
    ms,
    overdue: false,
    level: ms <= 3 * DAY ? 'warning' : 'ok',
    label: `Due in ${formatDuration(ms)}`,
  };
}

export const isLate = (deadline, submittedAt) => {
  const d = parseDeadline(deadline);
  return !!d && new Date(submittedAt).getTime() > d.getTime();
};
export const lateBy = (deadline, submittedAt) => {
  const d = parseDeadline(deadline);
  return d ? formatDuration(new Date(submittedAt).getTime() - d.getTime()) : '';
};
export const WITHIN_48H = 2 * DAY;

/* per-user read / dismissed state */
export const loadReadIds = (uid) => read(`notif_read:${uid}`, []);
export const saveReadIds = (uid, ids) => write(`notif_read:${uid}`, ids);
export const loadDismissed = (uid) => read(`dismissed:${uid}`, []);
export const saveDismissed = (uid, ids) => write(`dismissed:${uid}`, ids);

/* ───────────── analytics ───────────── */
export const avg = (arr) => (arr.length ? arr.reduce((s, n) => s + n, 0) / arr.length : 0);
export const ratingDistribution = (ratings) =>
  [5, 4, 3, 2, 1].map((star) => ({
    star,
    count: ratings.filter((r) => Math.round(r) === star).length,
  }));
export const toGpa = (rating) => ((rating / 5) * 4).toFixed(2);

export const PRIORITIES = {
  urgent: { label: 'Urgent', icon: '🚨', rank: 0 },
  medium: { label: 'Medium', icon: '📢', rank: 1 },
  low: { label: 'Low', icon: '💬', rank: 2 },
};

/** rows: [{ id, name, completed, ratings[] }] from GET /leaderboard */
export function buildLeaderboard(rows) {
  return rows
    .map((r) => ({ ...r, avg: avg(r.ratings) }))
    .sort((a, b) => b.completed - a.completed || b.avg - a.avg || a.name.localeCompare(b.name));
}

export function findAtRisk(assignments, students, now) {
  return students
    .map((student) => {
      const email = student.email.toLowerCase();
      const missing = assignments.filter((a) => !a.submissions[email]);
      const overdue = missing.filter((a) => getDeadlineInfo(a.deadline, now).overdue);
      const soon = missing.filter((a) => {
        const i = getDeadlineInfo(a.deadline, now);
        return !i.overdue && i.ms < WITHIN_48H;
      });
      const level = overdue.length ? 'high' : soon.length ? 'watch' : null;
      return { student, missing, overdue, soon, level };
    })
    .filter((r) => r.level)
    .sort((a, b) => (a.level === b.level ? b.overdue.length - a.overdue.length : a.level === 'high' ? -1 : 1));
}