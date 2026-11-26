import { apiClient } from './api';

export const refillService = {
  getRefillJobs: async (filters = {}) => {
    const res = await apiClient.get('/refill-jobs', { params: filters });
    return res.data;
  },

  getJobById: async (jobId) => {
    const res = await apiClient.get(`/refill-jobs/${jobId}`);
    return res.data;
  },

  retryJob: async (jobId) => {
    const res = await apiClient.post(`/refill-jobs/${jobId}/retry`);
    return res.data;
  },

  runRecommendations: async (filters = {}) => {
    const res = await apiClient.post('/refill-jobs/run', null, { params: filters });
    return res.data;
  },

  recordHumanDecision: async (jobId, agentType, humanDecision) => {
    const res = await apiClient.post(
      `/refill-jobs/${jobId}/decisions/${agentType}/human-decision`,
      { human_decision: humanDecision }
    );
    return res.data;
  },

  subscribe: (callback) => {
    let active = true;
    let previous = new Map();
    const poll = async () => {
      try {
        const jobs = await refillService.getRefillJobs();
        if (!active) return;
        jobs.forEach((job) => {
          const before = previous.get(job.id);
          if (before && before.updated_at !== job.updated_at) {
            callback({ job, decision: job.decisions || null });
          }
        });
        previous = new Map(jobs.map((job) => [job.id, job]));
      } catch (error) {
        console.error('Refill job polling failed.', error);
      }
    };
    poll();
    const configuredInterval = Number(localStorage.getItem('pharma_refill_poll_interval'));
    const interval = [2000, 3000, 5000].includes(configuredInterval) ? configuredInterval : 3000;
    const timer = window.setInterval(poll, interval);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }
};
