import axios from 'axios';

const BASE_URL = 'http://localhost:8000';

const axiosInstance = axios.create({
  baseURL: BASE_URL,
  timeout: 30000,
});

export const api = {
  // ── Predictor ─────────────────────────────────────────────
  checkHealth: () => axiosInstance.get('/health').then(r => r.data).catch(() => ({ status: 'offline' })),
  getModelMetrics: () => axiosInstance.get('/model/metrics').then(r => r.data),
  predictOvertake: (features) => axiosInstance.post('/predict', features).then(r => r.data),

  // ── Race Analytics ──────────────────────
  getRaces: () => axiosInstance.get('/api/races').then(r => r.data),

  getRaceLaps: (year, slug) =>
    axiosInstance.get(`/api/races/${year}/${slug}/laps`).then(r => r.data),

  getRaceSummary: (year, slug) =>
    axiosInstance.get(`/api/races/${year}/${slug}/summary`).then(r => r.data),

  getDriverBattle: (year, slug, driverA, driverB) =>
    axiosInstance.get(`/api/races/${year}/${slug}/battle`, {
      params: { driver_a: driverA, driver_b: driverB }
    }).then(r => r.data),

  // ── Admin / Data Updates ───────────────────
  triggerUpdate: () =>
    axiosInstance.post('/api/admin/trigger-update').then(r => r.data),

  getUpdateStatus: () =>
    axiosInstance.get('/api/admin/update-status').then(r => r.data).catch(() => ({ running: false })),
};
