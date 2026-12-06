// Server-Side Supabase Adapter (Service Role Only — Never Imported in Frontend)
// Uses pure HTTP REST calls (Storage v1 & PostgREST v1) with zero Realtime/WebSocket
// client initialization so serverless functions run reliably across Node 20/22+.

const STORAGE_BUCKETS = [
  { id: 'academic-materials', public: false },
  { id: 'assignment-attachments', public: false },
  { id: 'profile-pictures', public: true },
  { id: 'course-rep-pictures', public: true },
  { id: 'payment-proofs', public: false },
  { id: 'hub-internal-state', public: false },
];

const ensuredBuckets = new Set();

export function getSupabaseServerConfig() {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const isValid =
    Boolean(url && serviceKey) &&
    !url.includes('your-project.supabase.co') &&
    !url.includes('placeholder');
  return { url, serviceKey, enabled: isValid };
}

function getAuthHeaders(cfg, extra = {}) {
  return {
    apikey: cfg.serviceKey,
    Authorization: `Bearer ${cfg.serviceKey}`,
    ...extra,
  };
}

function encodeObjectPath(objectPath) {
  return String(objectPath || '')
    .replace(/^\/+/, '')
    .replace(/\/+/g, '/')
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
}

async function parseErrorMessage(res, fallback) {
  try {
    const text = await res.text();
    if (!text) return fallback;
    try {
      const parsed = JSON.parse(text);
      return parsed?.message || parsed?.error || fallback;
    } catch {
      return text;
    }
  } catch {
    return fallback;
  }
}

export async function ensureSupabaseBucket(bucketId) {
  const cfg = getSupabaseServerConfig();
  if (!cfg.enabled) return false;
  if (ensuredBuckets.has(bucketId)) return true;

  const meta = STORAGE_BUCKETS.find((b) => b.id === bucketId) || { id: bucketId, public: false };
  try {
    const checkRes = await fetch(`${cfg.url}/storage/v1/bucket/${encodeURIComponent(bucketId)}`, {
      method: 'GET',
      headers: getAuthHeaders(cfg),
    });

    if (checkRes.status === 404 || checkRes.status === 400) {
      const createRes = await fetch(`${cfg.url}/storage/v1/bucket`, {
        method: 'POST',
        headers: getAuthHeaders(cfg, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          id: bucketId,
          name: bucketId,
          public: Boolean(meta.public),
        }),
      });
      if (!createRes.ok) {
        const msg = await parseErrorMessage(createRes, `HTTP ${createRes.status}`);
        if (!String(msg).toLowerCase().includes('already exists')) {
          console.warn(`[supabaseAdmin] Bucket create warning (${bucketId}):`, msg);
          return false;
        }
      }
    } else if (!checkRes.ok) {
      const msg = await parseErrorMessage(checkRes, `HTTP ${checkRes.status}`);
      console.warn(`[supabaseAdmin] Bucket check warning (${bucketId}):`, msg);
      return false;
    }

    ensuredBuckets.add(bucketId);
    return true;
  } catch (err) {
    console.warn(`[supabaseAdmin] Bucket ensure warning (${bucketId}):`, err.message);
    return false;
  }
}

export async function uploadFileToSupabaseStorage({ bucketId, objectPath, base64Data, mimeType }) {
  const cfg = getSupabaseServerConfig();
  if (!cfg.enabled) return { configured: false };

  await ensureSupabaseBucket(bucketId);
  const cleanPath = String(objectPath || '').replace(/^\/+/, '').replace(/\/+/g, '/');
  const buffer = Buffer.from(base64Data, 'base64');

  const uploadRes = await fetch(
    `${cfg.url}/storage/v1/object/${encodeURIComponent(bucketId)}/${encodeObjectPath(cleanPath)}`,
    {
      method: 'POST',
      headers: getAuthHeaders(cfg, {
        'x-upsert': 'true',
        'cache-control': 'max-age=3600',
        'content-type': mimeType || 'application/pdf',
      }),
      body: buffer,
    }
  );

  if (!uploadRes.ok) {
    const errorMsg = await parseErrorMessage(uploadRes, 'Supabase Storage upload failed.');
    return { configured: true, error: errorMsg };
  }

  const meta = STORAGE_BUCKETS.find((b) => b.id === bucketId);
  let publicUrl = '';
  if (meta?.public) {
    publicUrl = `${cfg.url}/storage/v1/object/public/${encodeURIComponent(bucketId)}/${encodeObjectPath(cleanPath)}`;
  }

  return {
    configured: true,
    path: cleanPath,
    publicUrl,
  };
}

export async function downloadFileFromSupabaseStorage(bucketId, objectPath) {
  const cfg = getSupabaseServerConfig();
  if (!cfg.enabled || !bucketId || !objectPath) return null;

  try {
    const res = await fetch(
      `${cfg.url}/storage/v1/object/${encodeURIComponent(bucketId)}/${encodeObjectPath(objectPath)}`,
      {
        method: 'GET',
        headers: getAuthHeaders(cfg),
      }
    );
    if (!res.ok) return null;
    const arrayBuffer = await res.arrayBuffer();
    return Buffer.from(arrayBuffer).toString('base64');
  } catch {
    return null;
  }
}

export async function deleteFileFromSupabaseStorage(bucketId, objectPath) {
  const cfg = getSupabaseServerConfig();
  if (!cfg.enabled || !bucketId || !objectPath) return;
  try {
    await fetch(`${cfg.url}/storage/v1/object/${encodeURIComponent(bucketId)}`, {
      method: 'DELETE',
      headers: getAuthHeaders(cfg, { 'Content-Type': 'application/json' }),
      body: JSON.stringify({ prefixes: [objectPath] }),
    });
  } catch (err) {
    console.warn(`[supabaseAdmin] Orphan file cleanup notice (${bucketId}/${objectPath}):`, err.message);
  }
}

export async function mirrorRecordToSupabaseTable(tableName, row, onConflict = 'id') {
  const cfg = getSupabaseServerConfig();
  if (!cfg.enabled) return { configured: false };
  try {
    const res = await fetch(
      `${cfg.url}/rest/v1/${encodeURIComponent(tableName)}?on_conflict=${encodeURIComponent(onConflict)}`,
      {
        method: 'POST',
        headers: getAuthHeaders(cfg, {
          'Content-Type': 'application/json',
          Prefer: 'resolution=merge-duplicates',
        }),
        body: JSON.stringify(row),
      }
    );
    if (!res.ok) {
      const msg = await parseErrorMessage(res, `HTTP ${res.status}`);
      console.warn(`[supabaseAdmin] Table sync warning (${tableName}):`, msg);
      return { configured: true, error: msg };
    }
    return { configured: true, success: true };
  } catch (err) {
    return { configured: true, error: err.message };
  }
}

export async function deleteFromSupabaseTable(tableName, id) {
  const cfg = getSupabaseServerConfig();
  if (!cfg.enabled || !id) return;
  try {
    await fetch(
      `${cfg.url}/rest/v1/${encodeURIComponent(tableName)}?id=eq.${encodeURIComponent(String(id))}`,
      {
        method: 'DELETE',
        headers: getAuthHeaders(cfg),
      }
    );
  } catch (err) {
    console.warn(`[supabaseAdmin] Table delete warning (${tableName}):`, err.message);
  }
}

export async function writeInternalJsonToSupabase(objectPath, data) {
  const cfg = getSupabaseServerConfig();
  if (!cfg.enabled || !objectPath) return { configured: false };
  try {
    await ensureSupabaseBucket('hub-internal-state');
    const cleanPath = String(objectPath).replace(/^\/+/, '').replace(/\/+/g, '/');
    const payload = Buffer.from(JSON.stringify(data), 'utf8');
    const res = await fetch(
      `${cfg.url}/storage/v1/object/hub-internal-state/${encodeObjectPath(cleanPath)}`,
      {
        method: 'POST',
        headers: getAuthHeaders(cfg, {
          'x-upsert': 'true',
          'cache-control': 'no-cache, no-store',
          'content-type': 'application/json',
        }),
        body: payload,
      }
    );
    if (!res.ok) {
      const msg = await parseErrorMessage(res, `HTTP ${res.status}`);
      console.warn(`[supabaseAdmin] Internal JSON write warning (${objectPath}):`, msg);
      return { configured: true, error: msg };
    }
    return { configured: true, success: true };
  } catch (err) {
    console.warn(`[supabaseAdmin] Internal JSON write error (${objectPath}):`, err.message);
    return { configured: true, error: err.message };
  }
}

export async function readInternalJsonFromSupabase(objectPath) {
  const cfg = getSupabaseServerConfig();
  if (!cfg.enabled || !objectPath) return null;
  try {
    const cleanPath = String(objectPath).replace(/^\/+/, '').replace(/\/+/g, '/');
    const res = await fetch(
      `${cfg.url}/storage/v1/object/hub-internal-state/${encodeObjectPath(cleanPath)}`,
      {
        method: 'GET',
        headers: getAuthHeaders(cfg, { 'cache-control': 'no-cache' }),
      }
    );
    if (!res.ok) return null;
    const text = await res.text();
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export async function deleteInternalJsonFromSupabase(objectPath) {
  const cfg = getSupabaseServerConfig();
  if (!cfg.enabled || !objectPath) return;
  try {
    await fetch(`${cfg.url}/storage/v1/object/hub-internal-state`, {
      method: 'DELETE',
      headers: getAuthHeaders(cfg, { 'Content-Type': 'application/json' }),
      body: JSON.stringify({ prefixes: [objectPath] }),
    });
  } catch (err) {
    console.warn(`[supabaseAdmin] Internal JSON delete warning (${objectPath}):`, err.message);
  }
}
