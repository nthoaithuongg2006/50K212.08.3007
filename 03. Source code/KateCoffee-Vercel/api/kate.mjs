import {neon} from '@neondatabase/serverless';
import handler from '../generated/handler.mjs';

let database, initialized;
function initialize(connection) {
  if (!initialized) {
    database = neon(connection);
    initialized = database.transaction([
      database.query('CREATE TABLE IF NOT EXISTS kate_state (id INTEGER PRIMARY KEY, data TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 0)'),
      database.query('CREATE TABLE IF NOT EXISTS kate_limits (key TEXT PRIMARY KEY, hits INTEGER NOT NULL, until BIGINT NOT NULL)')
    ]).catch(error => { initialized = undefined; throw error; });
  }
  return initialized;
}

export default {
  async fetch(request) {
    const connection = process.env.DATABASE_URL || process.env.POSTGRES_URL;
    const url = new URL(request.url);
    const route = url.searchParams.get('__kate_route');
    if (route && /^\/(?:api\/[a-z/-]+|quan-ly(?:\/(?:app\.js|style\.css|logo(?:-sidebar)?\.png)?)?)$/.test(route)) {
      url.pathname = route;
      url.searchParams.delete('__kate_route');
      request = new Request(url, request);
    }
    if (connection && url.pathname.startsWith('/api/')) {
      try { await initialize(connection); }
      catch { return Response.json({error:'Không thể kết nối cơ sở dữ liệu.'},{status:503}); }
    }
    return handler.fetch(request, {
      sql: database,
      KATE_OWNER_PASSWORD: process.env.KATE_OWNER_PASSWORD,
      KATE_STAFF_PASSWORD: process.env.KATE_STAFF_PASSWORD,
      KATE_SESSION_SECRET: process.env.KATE_SESSION_SECRET
    });
  }
};
