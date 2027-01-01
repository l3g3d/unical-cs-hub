// Netlify Scheduled Function: Auto-publish due scheduled announcements (WAT / UTC+1)
// Runs every 15 minutes as a credit-friendly backup cron alongside idempotent publish on hub-sync reads.
import { publishDueScheduledAnnouncements } from './lib/hubDb.js';

export const config = {
  schedule: '*/15 * * * *',
};

export default async function handler() {
  try {
    const result = await publishDueScheduledAnnouncements();
    return new Response(JSON.stringify({ success: true, ...result, ranAt: new Date().toISOString() }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err) {
    console.error('[publish-scheduled] Error:', err);
    return new Response(JSON.stringify({ success: false, error: err?.message || 'Scheduler error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}
