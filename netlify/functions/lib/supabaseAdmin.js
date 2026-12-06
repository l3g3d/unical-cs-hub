// Server-Side Supabase Adapter (Service Role Only — Never Imported in Frontend)
// Automatically activates when SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY exist in server env.
// Handles Supabase Storage bucket verification, binary uploads, signed reads, and orphan cleanup.

import { createClient } from '@supabase/supabase-js';

const STORAGE_BUCKETS = [
  { id: 'academic-materials', public: false },
  { id: 'assignment-attachments', public: false },
  { id: 'profile-pictures', public: true },
  { id: 'course-rep-pictures', public: true },
  { id: 'payment-proofs', public: false },
  { id: 'hub-internal-state', public: false },
];

let cachedAdminClient = null;
const ensuredBuckets = new Set();

export function getSupabaseServerConfig() {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const isValid =
    Boolean(url && serviceKey) &&
    !url.includes('your-project.supabase.co') &&
    !url.includes('placeholder');
  return { url, serviceKey, enabled: isValid };
}

export function getSupabaseAdminClient() {
  const cfg = getSupabaseServerConfig();
  if (!cfg.enabled) return null;
  if (!cachedAdminClient) {
    cachedAdminClient = createClient(cfg.url, cfg.serviceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });
  }
  return cachedAdminClient;
}

export async function ensureSupabaseBucket(bucketId) {
  const client = getSupabaseAdminClient();
  if (!client || ensuredBuckets.has(bucketId)) return Boolean(client);

  const meta = STORAGE_BUCKETS.find((b) => b.id === bucketId) || { id: bucketId, public: false };
  try {
    const { data: existing, error: getErr } = await client.storage.getBucket(bucketId);
    if (!existing || getErr) {
      const { error: createErr } = await client.storage.createBucket(bucketId, { public: meta.public });
      if (createErr && !String(createErr.message || '').toLowerCase().includes('already exists')) {
        console.warn(`[supabaseAdmin] Bucket create warning (${bucketId}):`, createErr.message);
        return false;
      }
    }
    ensuredBuckets.add(bucketId);
    return true;
  } catch (err) {
    console.warn(`[supabaseAdmin] Bucket ensure warning (${bucketId}):`, err.message);
    return false;
  }
}

export async function uploadFileToSupabaseStorage({ bucketId, objectPath, base64Data, mimeType }) {
  const client = getSupabaseAdminClient();
  if (!client) return { configured: false };

  await ensureSupabaseBucket(bucketId);
  const buffer = Buffer.from(base64Data, 'base64');

  const { data, error } = await client.storage.from(bucketId).upload(objectPath, buffer, {
    contentType: mimeType || 'application/pdf',
    upsert: true,
  });

  if (error) {
    return { configured: true, error: error.message || 'Supabase Storage upload failed.' };
  }

  const meta = STORAGE_BUCKETS.find((b) => b.id === bucketId);
  let publicUrl = '';
  if (meta?.public) {
    const { data: pub } = client.storage.from(bucketId).getPublicUrl(data.path);
    publicUrl = pub?.publicUrl || '';
  }

  return {
    configured: true,
    path: data.path,
    publicUrl,
  };
}

export async function downloadFileFromSupabaseStorage(bucketId, objectPath) {
  const client = getSupabaseAdminClient();
  if (!client || !bucketId || !objectPath) return null;

  const { data, error } = await client.storage.from(bucketId).download(objectPath);
  if (error || !data) return null;

  const arrayBuffer = await data.arrayBuffer();
  return Buffer.from(arrayBuffer).toString('base64');
}

export async function deleteFileFromSupabaseStorage(bucketId, objectPath) {
  const client = getSupabaseAdminClient();
  if (!client || !bucketId || !objectPath) return;
  try {
    await client.storage.from(bucketId).remove([objectPath]);
  } catch (err) {
    console.warn(`[supabaseAdmin] Orphan file cleanup notice (${bucketId}/${objectPath}):`, err.message);
  }
}

export async function mirrorRecordToSupabaseTable(tableName, row, onConflict = 'id') {
  const client = getSupabaseAdminClient();
  if (!client) return { configured: false };
  try {
    const { error } = await client.from(tableName).upsert(row, { onConflict });
    if (error) {
      console.warn(`[supabaseAdmin] Table sync warning (${tableName}):`, error.message);
      return { configured: true, error: error.message };
    }
    return { configured: true, success: true };
  } catch (err) {
    return { configured: true, error: err.message };
  }
}

export async function deleteFromSupabaseTable(tableName, id) {
  const client = getSupabaseAdminClient();
  if (!client || !id) return;
  try {
    await client.from(tableName).delete().eq('id', id);
  } catch (err) {
    console.warn(`[supabaseAdmin] Table delete warning (${tableName}):`, err.message);
  }
}

export async function writeInternalJsonToSupabase(objectPath, data) {
  const client = getSupabaseAdminClient();
  if (!client || !objectPath) return { configured: false };
  try {
    await ensureSupabaseBucket('hub-internal-state');
    const payload = Buffer.from(JSON.stringify(data), 'utf8');
    const { error } = await client.storage.from('hub-internal-state').upload(objectPath, payload, {
      contentType: 'application/json',
      upsert: true,
    });
    if (error) {
      console.warn(`[supabaseAdmin] Internal JSON write warning (${objectPath}):`, error.message);
      return { configured: true, error: error.message };
    }
    return { configured: true, success: true };
  } catch (err) {
    console.warn(`[supabaseAdmin] Internal JSON write error (${objectPath}):`, err.message);
    return { configured: true, error: err.message };
  }
}

export async function readInternalJsonFromSupabase(objectPath) {
  const client = getSupabaseAdminClient();
  if (!client || !objectPath) return null;
  try {
    const { data, error } = await client.storage.from('hub-internal-state').download(objectPath);
    if (error || !data) return null;
    const text = await data.text();
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export async function deleteInternalJsonFromSupabase(objectPath) {
  const client = getSupabaseAdminClient();
  if (!client || !objectPath) return;
  try {
    await client.storage.from('hub-internal-state').remove([objectPath]);
  } catch (err) {
    console.warn(`[supabaseAdmin] Internal JSON delete warning (${objectPath}):`, err.message);
  }
}
