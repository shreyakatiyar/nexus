import { http } from '@/services/httpClient';

export const subscriptionApi = {
  get: () => http.get('/subscription').then((r) => r.data),
  invoices: () => http.get('/subscription/invoices').then((r) => r.data),
  changePlan: (plan) => http.put('/subscription/plan', { plan }).then((r) => r.data),
  cancel: () => http.post('/subscription/cancel').then((r) => r.data),
  resume: () => http.post('/subscription/resume').then((r) => r.data),
};
