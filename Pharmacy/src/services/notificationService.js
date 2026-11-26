import { authService } from './authService';
import { refillService } from './refillService';

const readStorageKey = () => {
  const session = authService.getCurrentUser();
  if (!session?.id) {
    throw new Error('An authenticated user is required to load notifications.');
  }
  return `pharma_notification_reads_v1_${session.id}`;
};

const getReadIds = () => JSON.parse(localStorage.getItem(readStorageKey()) || '[]');

const saveReadIds = (ids) => {
  localStorage.setItem(readStorageKey(), JSON.stringify([...new Set(ids)]));
};

export const notificationService = {
  getNotifications: async () => {
    const jobs = await refillService.getRefillJobs();
    const readIds = new Set(getReadIds());
    return jobs
      .filter((job) => job.status === 'failed' || job.status === 'success')
      .map((job) => {
        const id = `refill-${job.id}`;
        const failed = job.status === 'failed';
        return {
          id,
          type: failed ? 'JOB_FAILED' : 'AGENT_SUCCESS',
          title: failed ? 'Refill job requires review' : 'Refill job completed',
          message: failed
            ? job.error_message || `Refill job #${job.id} for ${job.medicine_name} failed.`
            : `Refill job #${job.id} for ${job.medicine_name} completed.`,
          timestamp: job.updated_at,
          is_read: readIds.has(id)
        };
      });
  },

  markAsRead: async (id) => {
    saveReadIds([...getReadIds(), id]);
    return { success: true };
  },

  markAllAsRead: async () => {
    const notifications = await notificationService.getNotifications();
    saveReadIds([...getReadIds(), ...notifications.map((notification) => notification.id)]);
    return { success: true };
  }
};
