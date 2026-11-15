import {createHash, timingSafeEqual} from 'node:crypto';
import {neon} from '@neondatabase/serverless';

const minute = 60_000;
const localDate = new Intl.DateTimeFormat('vi-VN', {
  timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric'
});
const localTime = new Intl.DateTimeFormat('vi-VN', {
  timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
});
const digest = value => createHash('sha256').update(value).digest();

export function dueReminder(order, now) {
  const leadTime = order.start - now;
  return order.status === 'booked' && leadTime > 28 * minute && leadTime <= 30 * minute;
}

export default {
  async fetch(request) {
    const {CRON_SECRET, ZALO_ACCESS_TOKEN, ZALO_TEMPLATE_ID, DATABASE_URL, POSTGRES_URL} = process.env;
    const reply = (data, status = 200) => Response.json(data, {status, headers: {'Cache-Control': 'no-store'}});
    if (request.method !== 'GET') return reply({error: 'Method not allowed'}, 405);
    if (!CRON_SECRET || !timingSafeEqual(digest(request.headers.get('authorization') || ''), digest('Bearer ' + CRON_SECRET))) {
      return reply({error: 'Unauthorized'}, 401);
    }
    const connection = DATABASE_URL || POSTGRES_URL;
    if (!ZALO_TEMPLATE_ID || !ZALO_ACCESS_TOKEN || !connection) {
      return reply({error: 'Zalo reminders are not configured'}, 503);
    }

    const sql = neon(connection);
    try {
      await sql.query(`CREATE TABLE IF NOT EXISTS kate_zalo_reminders (
        tracking_id TEXT PRIMARY KEY, status TEXT NOT NULL, zalo_error INTEGER
      )`);
      const [state] = await sql.query('SELECT data FROM kate_state WHERE id=1');
      const orders = state ? JSON.parse(state.data).orders : [];
      const now = Date.now();
      let accepted = 0;
      let failed = 0;
      for (const order of orders.filter(order => dueReminder(order, now))) {
        if (!dueReminder(order, Date.now())) continue;
        const phone = String(order.phone).replace(/^0(?=\d{9}$)/, '84').replace(/^\+/, '');
        const floor = order.floor || 'ABC'.indexOf(order.table?.[0]) + 1;
        if (!/^84\d{9}$/.test(phone) || ![1, 2, 3].includes(floor)) continue;
        const trackingId = digest(JSON.stringify([order.id, order.start, order.table])).toString('hex').slice(0, 40);
        // Recheck the live booking when claiming the notification to catch recent changes.
        const claim = await sql.query(`
          INSERT INTO kate_zalo_reminders (tracking_id, status)
          SELECT $1, 'pending'
          FROM kate_state, jsonb_array_elements(data::jsonb->'orders') AS booking
          WHERE kate_state.id=1 AND booking->>'id'=$2 AND booking->>'start'=$3
            AND booking->>'table'=$4 AND booking->>'status'='booked' AND booking->>'phone'=$5
          ON CONFLICT (tracking_id) DO NOTHING RETURNING tracking_id
        `, [trackingId, order.id, String(order.start), order.table, order.phone]);
        if (!claim.length) continue;

        let status = 'unknown';
        let zaloError = null;
        try {
          const result = await fetch('https://business.openapi.zalo.me/message/template', {
            method: 'POST',
            headers: {'Content-Type': 'application/json', access_token: ZALO_ACCESS_TOKEN},
            signal: AbortSignal.timeout(5000),
            body: JSON.stringify({
              phone, template_id: ZALO_TEMPLATE_ID, tracking_id: trackingId,
              template_data: {
                gio_hen: localTime.format(order.start), ngay_hen: localDate.format(order.start),
                tang: String(floor), ban: order.table, ma_dat_ban: order.id
              }
            })
          });
          const body = await result.json();
          if (Number.isInteger(body.error)) {
            zaloError = body.error;
            status = result.ok && zaloError === 0 ? 'accepted' : 'rejected';
          }
        } catch {
          // A timeout may happen after Zalo accepts the message. Keep the claim to prevent a duplicate.
        }
        await sql.query('UPDATE kate_zalo_reminders SET status=$2, zalo_error=$3 WHERE tracking_id=$1',
          [trackingId, status, zaloError]);
        if (status === 'accepted') accepted++;
        else failed++;
      }
      return reply({accepted, failed});
    } catch {
      return reply({error: 'Reminder job failed'}, 503);
    }
  }
};
