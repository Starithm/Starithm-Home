// The question-answering assistant's name, shown wherever it is named (navbar, Ask page, privacy
// policy). The backend's copy is ASSISTANT_NAME in novatrace_microservice/service/ask.ts.
export const ASSISTANT_NAME = 'Evren';
export const ASK_ASSISTANT = `Ask ${ASSISTANT_NAME}`;

// API Configuration
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 
  (import.meta.env.PROD 
    ? 'https://novatrace-microservice.onrender.com'
    : 'http://localhost:3000');

// API endpoints
export const API_ENDPOINTS = {
  health: `${API_BASE_URL}/health`,
  dashboard: `${API_BASE_URL}/api/dashboard`,
  alerts: `${API_BASE_URL}/api/alerts`,
  alertDetails: (id: string) => `${API_BASE_URL}/api/alerts/${id}`,
  process: `${API_BASE_URL}/api/process`,
  events: `${API_BASE_URL}/api/events`,
  eventFilters: `${API_BASE_URL}/api/filters`,
  nlSearch: `${API_BASE_URL}/api/search/nl`,
  ask: `${API_BASE_URL}/api/ask`,
  askFeedback: `${API_BASE_URL}/api/ask/feedback`,
  publicCircular: (key: string) => `${API_BASE_URL}/api/public/circular/${encodeURIComponent(key)}`,
  eventDetails: (id: string) => `${API_BASE_URL}/api/events/${id}`,
  publicEvent: (id: string) => `${API_BASE_URL}/api/public/events/${id}`,
  // Power-law / broken power-law fit to the afterglow (the MCP fit_light_curve, NovaTrace mcp/lightcurve-fit.ts).
  publicLightCurveFit: (id: string) => `${API_BASE_URL}/api/public/events/${encodeURIComponent(id)}/lightcurve-fit`,
  publicEventList: `${API_BASE_URL}/api/public/events`,
  publicLatest: `${API_BASE_URL}/api/public/latest`,
  publicSearch: (q: string) => `${API_BASE_URL}/api/public/search?q=${encodeURIComponent(q)}`,
  publicCirculars: (eventName: string) => `${API_BASE_URL}/api/public/circulars/${encodeURIComponent(eventName)}`,
  comments: (params: { canonicalId?: string; alertKey?: string }) => {
    const q = params.canonicalId
      ? `canonicalId=${encodeURIComponent(params.canonicalId)}`
      : `alertKey=${encodeURIComponent(params.alertKey!)}`;
    return `${API_BASE_URL}/api/comments?${q}`;
  },
  createComment: `${API_BASE_URL}/api/comments`,
  deleteComment: (id: string) => `${API_BASE_URL}/api/comments/${id}`,
  uploadCommentFile: `${API_BASE_URL}/api/comments/upload-file`,
  // Evren watch: saved interests, emailed when matching events arrive (/novatrace/watch)
  watch: `${API_BASE_URL}/api/watch`,
  watchRule: (id: string) => `${API_BASE_URL}/api/watch/${encodeURIComponent(id)}`,
  watchParse: `${API_BASE_URL}/api/watch/parse`,
  watchUnsubscribe: `${API_BASE_URL}/api/watch/unsubscribe`,
  // "Notify this device": browser push for the same alerts (shared/components/watch/push.ts, public/sw.js)
  watchPushKey: `${API_BASE_URL}/api/watch/push/key`,
  watchPush: `${API_BASE_URL}/api/watch/push`,
  watchPushRemove: `${API_BASE_URL}/api/watch/push/remove`,
  watchPushTest: `${API_BASE_URL}/api/watch/push/test`,
  // Follow (a push for every update) and Save (bookmark) on events; the Saved page (/novatrace/saved)
  meMarks: `${API_BASE_URL}/api/me/marks`,
  meFollow: `${API_BASE_URL}/api/me/follow`,
  meSave: `${API_BASE_URL}/api/me/save`,
  meSaved: (list: 'saved' | 'following') => `${API_BASE_URL}/api/me/saved?list=${list}`,
  // Gold set: circulars checked blind by signed-in users (/novatrace/gold-set)
  goldNext: (exclude: number[]) => `${API_BASE_URL}/api/gold/next?exclude=${exclude.join(',')}`,
  goldStats: `${API_BASE_URL}/api/gold/stats`,
  goldCircular: (n: number) => `${API_BASE_URL}/api/gold/circular/${n}`,
  goldCompare: (n: number) => `${API_BASE_URL}/api/gold/circular/${n}/compare`,
  goldAnswers: `${API_BASE_URL}/api/gold/answers`,
  goldChecker: `${API_BASE_URL}/api/gold/checker`,
} as const;
