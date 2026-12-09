const pageSize = 24;
const noteId = /^[a-f0-9]{32}$/;
const colors = new Set(['yellow', 'blue', 'cream']);
const maxBodyBytes = 4096;
const pagesOrigin = 'https://xutadi.github.io';

function json(value, status, headers) {
  return Response.json(value, {
    status,
    headers: { ...headers, 'Cache-Control': 'no-store' },
  });
}

async function readNote(request) {
  if (request.headers.get('Content-Type')?.split(';')[0].trim() !== 'application/json' ||
      Number(request.headers.get('Content-Length')) > maxBodyBytes || !request.body) return null;
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let raw = '';
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBodyBytes) {
      await reader.cancel();
      return null;
    }
    raw += decoder.decode(value, { stream: true });
  }

  const payload = JSON.parse(raw + decoder.decode());
  const id = payload?.id;
  const message = typeof payload?.message === 'string' ? payload.message.trim() : '';
  const nickname = typeof payload?.nickname === 'string' ? payload.nickname.trim() : '';
  const color = payload?.color ?? 'yellow';
  if (typeof id !== 'string' || !noteId.test(id) || !message || [...message].length > 180 ||
      [...nickname].length > 24 || !colors.has(color)) return null;
  return { id, message, nickname, color };
}

async function listNotes(db, after) {
  let query = db.prepare(`
    SELECT id, message, nickname, color, approved_at AS approvedAt,
      date(created_at / 1000, 'unixepoch', '+8 hours') AS createdDate
    FROM notes WHERE status = 'approved'
    ORDER BY approved_at DESC, id DESC LIMIT ?
  `).bind(pageSize + 1);
  if (after) {
    const [, approvedAt, id] = after;
    query = db.prepare(`
      SELECT id, message, nickname, color, approved_at AS approvedAt,
        date(created_at / 1000, 'unixepoch', '+8 hours') AS createdDate
      FROM notes WHERE status = 'approved' AND (approved_at, id) < (?, ?)
      ORDER BY approved_at DESC, id DESC LIMIT ?
    `).bind(Number(approvedAt), id, pageSize + 1);
  }
  const { results } = await query.all();
  const notes = results.slice(0, pageSize);
  const last = notes.at(-1);
  return { notes, nextCursor: results.length > pageSize ? `${last.approvedAt}.${last.id}` : null };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== '/api/notes') {
      if (url.pathname.startsWith('/api/')) return new Response(null, { status: 404 });
      if (url.pathname === '/') {
        url.pathname = '/index.html';
        return env.SITE_ASSETS.fetch(new Request(url, request));
      }
      if (url.pathname === '/en') {
        return Response.redirect(new URL('/en/', url), 308);
      }
      if (url.pathname === '/en/') {
        url.pathname = '/en/index.html';
        return env.SITE_ASSETS.fetch(new Request(url, request));
      }
      if (url.pathname === '/posts') {
        return Response.redirect(new URL('/posts/', url), 308);
      }
      if (url.pathname === '/posts/') {
        url.pathname = '/posts/index.html';
        return env.SITE_ASSETS.fetch(new Request(url, request));
      }
      if (url.pathname === '/en/posts') {
        url.pathname = '/en/posts/';
        return Response.redirect(url, 308);
      }
      if (url.pathname === '/en/posts/') {
        url.pathname = '/en/posts/index.html';
        return env.SITE_ASSETS.fetch(new Request(url, request));
      }
      return env.SITE_ASSETS.fetch(request);
    }

    const origin = request.headers.get('Origin');
    const allowedOrigins = (env.GUESTBOOK_ORIGINS ?? '').split(',').map((value) => value.trim());
    const originAllowed = Boolean(origin && (origin === url.origin || origin === pagesOrigin || allowedOrigins.includes(origin)));
    const headers = { Vary: 'Origin' };
    if (originAllowed) headers['Access-Control-Allow-Origin'] = origin;

    if ((origin && !originAllowed) || (request.method === 'POST' && !originAllowed)) {
      return json({ error: 'origin' }, 403, headers);
    }
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: {
          ...headers, 'Access-Control-Allow-Methods': 'GET, POST', 'Access-Control-Allow-Headers': 'Content-Type',
        },
      });
    }

    try {
      if (request.method === 'GET') {
        const cursor = url.searchParams.get('cursor');
        const after = cursor?.match(/^(\d{1,13})\.([a-f0-9]{32})$/);
        if (cursor && !after) return json({ error: 'cursor' }, 400, headers);
        return json(await listNotes(env.DB, after), 200, headers);
      }
      if (request.method === 'POST') {
        const note = await readNote(request).catch(() => null);
        if (!note) return json({ error: 'invalid_note' }, 400, headers);
        const { success } = await env.NOTE_RATE_LIMIT.limit({
          key: request.headers.get('CF-Connecting-IP') ?? 'local',
        });
        if (!success) return json({ error: 'rate_limit' }, 429, headers);

        const now = Date.now();
        await env.DB.prepare(`
          INSERT INTO notes (id, message, nickname, color, status, created_at, approved_at)
          VALUES (?, ?, ?, ?, 'approved', ?, ?)
          ON CONFLICT(id) DO NOTHING
        `).bind(note.id, note.message, note.nickname, note.color, now, now).run();
        const saved = await env.DB.prepare(`
          SELECT id, message, nickname, color, approved_at AS approvedAt,
            date(created_at / 1000, 'unixepoch', '+8 hours') AS createdDate
          FROM notes WHERE id = ? AND status = 'approved'
        `).bind(note.id).first();
        if (!saved) return json({ error: 'unavailable' }, 503, headers);
        return json({ status: 'approved', note: saved }, 201, headers);
      }
    } catch {
      return json({ error: 'unavailable' }, 503, headers);
    }

    return json({ error: 'method' }, 405, { ...headers, Allow: 'GET, POST, OPTIONS' });
  },
};
