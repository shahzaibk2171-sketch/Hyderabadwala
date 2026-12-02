/**
 * Vercel Serverless Function: /api/moderate
 * Server-authenticated Founder Moderation Queue for Hyderabadwala.
 * Supports both new report approvals ('pending' -> 'approved')
 * and resolution photo verification ('pending_resolve' -> 'resolved').
 */

const BUCKET_NAME = 'report-photos';

function extractStoragePath(publicUrl) {
  if (!publicUrl || typeof publicUrl !== 'string') return null;
  const marker = `/storage/v1/object/public/${BUCKET_NAME}/`;
  const idx = publicUrl.indexOf(marker);
  if (idx === -1) return null;
  return publicUrl.slice(idx + marker.length).split('?')[0];
}

async function deleteStorageObject(supabaseUrl, serviceKey, publicUrl) {
  const objectPath = extractStoragePath(publicUrl);
  if (!objectPath) return;
  try {
    await fetch(`${supabaseUrl}/storage/v1/object/${BUCKET_NAME}/${objectPath}`, {
      method: 'DELETE',
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`
      }
    });
  } catch (err) {
    console.warn('Storage delete warning:', err.message);
  }
}

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed. Use POST.' });
  }

  const adminSecret = process.env.ADMIN_SECRET;
  const supabaseUrl = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!adminSecret || !supabaseUrl || !serviceKey) {
    return res.status(500).json({
      error: 'Server configuration error: ADMIN_SECRET, SUPABASE_URL, or SUPABASE_SERVICE_ROLE_KEY is missing.'
    });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const { secret, action, id } = body;

    if (!secret || secret !== adminSecret) {
      return res.status(401).json({ error: 'Unauthorized: Invalid ADMIN_SECRET.' });
    }

    const headers = {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      'Content-Type': 'application/json'
    };

    if (action === 'list') {
      const resp = await fetch(
        `${supabaseUrl}/rest/v1/civic_reports?status=in.(pending,pending_resolve)&order=created_at.desc`,
        { method: 'GET', headers }
      );
      if (!resp.ok) {
        const text = await resp.text();
        return res.status(502).json({ error: `Supabase list failed: ${text}` });
      }
      const reports = await resp.json();
      return res.status(200).json({ ok: true, reports });
    }

    if (action === 'approve') {
      if (!id) return res.status(400).json({ error: 'Missing required field: id' });

      const lookupResp = await fetch(
        `${supabaseUrl}/rest/v1/civic_reports?id=eq.${encodeURIComponent(id)}&select=id,status`,
        { method: 'GET', headers }
      );
      const rows = lookupResp.ok ? await lookupResp.json() : [];
      const currentStatus = rows[0]?.status || 'pending';
      const nextStatus = currentStatus === 'pending_resolve' ? 'resolved' : 'approved';

      const resp = await fetch(
        `${supabaseUrl}/rest/v1/civic_reports?id=eq.${encodeURIComponent(id)}`,
        {
          method: 'PATCH',
          headers: { ...headers, Prefer: 'return=representation' },
          body: JSON.stringify({
            status: nextStatus,
            approved_at: new Date().toISOString()
          })
        }
      );

      if (!resp.ok) {
        const text = await resp.text();
        return res.status(502).json({ error: `Supabase approve failed: ${text}` });
      }

      const updated = await resp.json();
      return res.status(200).json({ ok: true, report: updated[0] || null });
    }

    if (action === 'reject') {
      if (!id) return res.status(400).json({ error: 'Missing required field: id' });

      const lookupResp = await fetch(
        `${supabaseUrl}/rest/v1/civic_reports?id=eq.${encodeURIComponent(id)}&select=id,status,image_url,resolved_image_url`,
        { method: 'GET', headers }
      );

      let target = null;
      if (lookupResp.ok) {
        const rows = await lookupResp.json();
        target = rows[0] || null;
      }

      if (target && target.status === 'pending_resolve') {
        // Delete fake after-photo only and revert report back to 'approved'
        await deleteStorageObject(supabaseUrl, serviceKey, target.resolved_image_url);

        const revertResp = await fetch(
          `${supabaseUrl}/rest/v1/civic_reports?id=eq.${encodeURIComponent(id)}`,
          {
            method: 'PATCH',
            headers: { ...headers, Prefer: 'return=representation' },
            body: JSON.stringify({
              status: 'approved',
              resolved_image_url: null,
              resolved_by_name: null,
              resolved_at: null
            })
          }
        );

        if (!revertResp.ok) {
          const text = await revertResp.text();
          return res.status(502).json({ error: `Supabase revert failed: ${text}` });
        }

        return res.status(200).json({ ok: true, revertedId: id });
      }

      if (target) {
        await deleteStorageObject(supabaseUrl, serviceKey, target.image_url);
        await deleteStorageObject(supabaseUrl, serviceKey, target.resolved_image_url);
      }

      const delResp = await fetch(
        `${supabaseUrl}/rest/v1/civic_reports?id=eq.${encodeURIComponent(id)}`,
        { method: 'DELETE', headers }
      );

      if (!delResp.ok) {
        const text = await delResp.text();
        return res.status(502).json({ error: `Supabase delete failed: ${text}` });
      }

      return res.status(200).json({ ok: true, deletedId: id });
    }

    return res.status(400).json({ error: 'Invalid action. Use list, approve, or reject.' });
  } catch (err) {
    console.error('Moderation endpoint error:', err);
    return res.status(500).json({ error: 'Internal server error during moderation.' });
  }
};
