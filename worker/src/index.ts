// CEO Scorecard — Cloudflare Worker API
// Single file: router + auth + data CRUD

export interface Env {
  SCORECARD_KV: KVNamespace;
  JWT_SECRET: string;
  ALLOWED_ORIGIN: string;
  // Webhook URLs (set via wrangler secret or vars)
  WEBHOOK_WEEKLY_SUMMARY_URL?: string;
  WEBHOOK_MONDAY_REMINDER_URL?: string;
  // AI API Key (set via wrangler secret put AI_API_KEY)
  AI_API_KEY?: string;
}

// ============================================================
// Types
// ============================================================

interface User {
  id: string;
  name: string;
  role: 'ceo' | 'lead' | 'member';
  pin: string;
}

interface JWTPayload {
  userId: string;
  role: string;
  name: string;
  exp: number;
}

interface MetricEntry {
  weeklyData: {
    w1: string;
    w2: string;
    w3: string;
    w4: string;
    rem: string;
  };
  status: string;
  notes: string;
  lastEditedBy?: string;
  lastEditedAt?: string;
}

interface MonthData {
  month: string;
  lastUpdated: string | null;
  entries: Record<string, MetricEntry>;
  targets: Record<string, string>;
}

// ============================================================
// Router
// ============================================================

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname;

    // CORS preflight
    if (request.method === 'OPTIONS') {
      return corsResponse(env, new Response(null, { status: 204 }), request);
    }

    try {
      // POST /api/auth/login
      if (path === '/api/auth/login' && request.method === 'POST') {
        return corsResponse(env, await handleLogin(request, env), request);
      }

      // GET /api/config
      if (path === '/api/config' && request.method === 'GET') {
        return corsResponse(env, await handleGetConfig(env), request);
      }

      // PUT /api/config/metrics - Update/add/delete metrics (Lead only)
      if (path === '/api/config/metrics' && request.method === 'PUT') {
        return corsResponse(env, await handleUpdateMetrics(request, env), request);
      }

      // DELETE /api/config/metrics/:id - Delete metric (Lead only)
      const deleteMetricMatch = path.match(/^\/api\/config\/metrics\/([a-z-]+)$/);
      if (deleteMetricMatch && request.method === 'DELETE') {
        return corsResponse(env, await handleDeleteMetric(request, env, deleteMetricMatch[1]), request);
      }

      // PUT /api/config/sections - Update sections (Lead only)
      if (path === '/api/config/sections' && request.method === 'PUT') {
        return corsResponse(env, await handleUpdateSections(request, env), request);
      }

      // GET /api/data/:month
      const getDataMatch = path.match(/^\/api\/data\/(\d{4}-\d{2})$/);
      if (getDataMatch && request.method === 'GET') {
        return corsResponse(env, await handleGetData(request, env, getDataMatch[1]), request);
      }

      // PUT /api/data/:month
      const putDataMatch = path.match(/^\/api\/data\/(\d{4}-\d{2})$/);
      if (putDataMatch && request.method === 'PUT') {
        return corsResponse(env, await handlePutData(request, env, putDataMatch[1]), request);
      }

      // POST /api/webhook/weekly-summary
      if (path === '/api/webhook/weekly-summary' && request.method === 'POST') {
        return corsResponse(env, await handleWeeklySummary(env), request);
      }

      // POST /api/webhook/monday-reminder
      if (path === '/api/webhook/monday-reminder' && request.method === 'POST') {
        return corsResponse(env, await handleMondayReminder(env), request);
      }

      // GET /api/ai/snapshot - Read-only AI snapshot (API Key auth)
      if (path === '/api/ai/snapshot' && request.method === 'GET') {
        return corsResponse(env, await handleAISnapshot(request, env), request);
      }

      return corsResponse(env, json({ error: 'Not found' }, 404), request);
    } catch (err) {
      return corsResponse(env, json({ error: 'Internal server error' }, 500), request);
    }
  },
};

// ============================================================
// Handlers
// ============================================================

async function handleLogin(request: Request, env: Env): Promise<Response> {
  let body: { pin?: string };
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Invalid JSON body' }, 400);
  }

  const { pin } = body;
  if (!pin) {
    return json({ error: 'Missing PIN' }, 400);
  }

  // Read users from KV
  const usersRaw = await env.SCORECARD_KV.get('users');
  if (!usersRaw) {
    return json({ error: 'Users not found' }, 500);
  }

  let users: User[];
  try {
    users = JSON.parse(usersRaw);
  } catch {
    return json({ error: 'Invalid users data' }, 500);
  }

  // Find user by PIN
  const user = users.find((u) => u.pin === pin);
  if (!user) {
    return json({ error: 'Invalid PIN' }, 401);
  }

  // Create JWT with 7-day expiry
  const exp = Math.floor(Date.now() / 1000) + 7 * 24 * 60 * 60;
  const payload: JWTPayload = {
    userId: user.id,
    role: user.role,
    name: user.name,
    exp,
  };

  const token = await createJWT(payload, env.JWT_SECRET);

  return json({
    token,
    user: {
      id: user.id,
      name: user.name,
      role: user.role,
    },
  });
}

async function handleGetConfig(env: Env): Promise<Response> {
  const [sectionsRaw, metricsRaw] = await Promise.all([
    env.SCORECARD_KV.get('config:sections'),
    env.SCORECARD_KV.get('config:metrics'),
  ]);

  let sections: unknown[] = [];
  let metrics: unknown[] = [];

  if (sectionsRaw) {
    try {
      sections = JSON.parse(sectionsRaw);
    } catch {
      sections = [];
    }
  }

  if (metricsRaw) {
    try {
      metrics = JSON.parse(metricsRaw);
    } catch {
      metrics = [];
    }
  }

  return json({ sections, metrics });
}

// ============================================================
// Config Management (Lead only)
// ============================================================

async function handleUpdateMetrics(request: Request, env: Env): Promise<Response> {
  // Verify JWT
  const authHeader = request.headers.get('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return json({ error: 'Unauthorized' }, 401);
  }
  const token = authHeader.slice(7);
  const payload = await verifyJWT(token, env.JWT_SECRET);
  if (!payload || payload.role !== 'lead') {
    return json({ error: 'Team Lead access required' }, 403);
  }

  // Parse body
  let body: { action: 'add' | 'update' | 'delete'; metric: unknown };
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Invalid JSON' }, 400);
  }

  const { action, metric } = body;

  // Get existing metrics
  let metrics: unknown[] = [];
  const raw = await env.SCORECARD_KV.get('config:metrics');
  if (raw) {
    try {
      metrics = JSON.parse(raw);
    } catch {}
  }

  if (action === 'add') {
    // Generate new ID if not provided
    const newMetric = metric as Record<string, unknown>;
    if (!newMetric.id) {
      newMetric.id = `metric-${Date.now()}`;
    }
    metrics.push(newMetric);
  } else if (action === 'update') {
    const updatedMetric = metric as Record<string, unknown>;
    const idx = metrics.findIndex((m: unknown) => (m as Record<string, unknown>).id === updatedMetric.id);
    if (idx >= 0) {
      metrics[idx] = { ...metrics[idx], ...updatedMetric };
    } else {
      return json({ error: 'Metric not found' }, 404);
    }
  } else {
    return json({ error: 'Invalid action' }, 400);
  }

  await env.SCORECARD_KV.put('config:metrics', JSON.stringify(metrics));
  return json({ success: true, metrics });
}

async function handleDeleteMetric(request: Request, env: Env, metricId: string): Promise<Response> {
  // Verify JWT
  const authHeader = request.headers.get('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return json({ error: 'Unauthorized' }, 401);
  }
  const token = authHeader.slice(7);
  const payload = await verifyJWT(token, env.JWT_SECRET);
  if (!payload || payload.role !== 'lead') {
    return json({ error: 'Team Lead access required' }, 403);
  }

  // Get existing metrics
  let metrics: unknown[] = [];
  const raw = await env.SCORECARD_KV.get('config:metrics');
  if (raw) {
    try {
      metrics = JSON.parse(raw);
    } catch {}
  }

  const idx = metrics.findIndex((m: unknown) => (m as Record<string, unknown>).id === metricId);
  if (idx < 0) {
    return json({ error: 'Metric not found' }, 404);
  }

  metrics.splice(idx, 1);
  await env.SCORECARD_KV.put('config:metrics', JSON.stringify(metrics));
  return json({ success: true, metrics });
}

async function handleUpdateSections(request: Request, env: Env): Promise<Response> {
  // Verify JWT
  const authHeader = request.headers.get('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return json({ error: 'Unauthorized' }, 401);
  }
  const token = authHeader.slice(7);
  const payload = await verifyJWT(token, env.JWT_SECRET);
  if (!payload || payload.role !== 'lead') {
    return json({ error: 'Team Lead access required' }, 403);
  }

  // Parse body
  let body: { action: 'add' | 'update'; section: unknown };
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Invalid JSON' }, 400);
  }

  const { action, section } = body;

  // Get existing sections
  let sections: unknown[] = [];
  const raw = await env.SCORECARD_KV.get('config:sections');
  if (raw) {
    try {
      sections = JSON.parse(raw);
    } catch {}
  }

  if (action === 'add') {
    const newSection = section as Record<string, unknown>;
    if (!newSection.id) {
      newSection.id = `section-${Date.now()}`;
    }
    sections.push(newSection);
  } else if (action === 'update') {
    const updatedSection = section as Record<string, unknown>;
    const idx = sections.findIndex((s: unknown) => (s as Record<string, unknown>).id === updatedSection.id);
    if (idx >= 0) {
      sections[idx] = { ...sections[idx], ...updatedSection };
    } else {
      return json({ error: 'Section not found' }, 404);
    }
  } else {
    return json({ error: 'Invalid action' }, 400);
  }

  await env.SCORECARD_KV.put('config:sections', JSON.stringify(sections));
  return json({ success: true, sections });
}

async function handleGetData(request: Request, env: Env, month: string): Promise<Response> {
  // Verify JWT from Authorization header
  const authHeader = request.headers.get('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return json({ error: 'Missing or invalid Authorization header' }, 401);
  }

  const token = authHeader.slice(7);
  const payload = await verifyJWT(token, env.JWT_SECRET);
  if (!payload) {
    return json({ error: 'Invalid or expired token' }, 401);
  }

  // Read data for the specified month
  const key = `data:${month}`;
  const dataRaw = await env.SCORECARD_KV.get(key);

  if (dataRaw) {
    try {
      const data = JSON.parse(dataRaw) as MonthData;
      return json(data);
    } catch {
      return json({ error: 'Invalid data format' }, 500);
    }
  }

  // Return empty structure if no data exists
  return json({
    month,
    entries: {},
    targets: {},
    lastUpdated: null,
  });
}

async function handlePutData(request: Request, env: Env, month: string): Promise<Response> {
  // Verify JWT from Authorization header
  const authHeader = request.headers.get('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return json({ error: 'Missing or invalid Authorization header' }, 401);
  }

  const token = authHeader.slice(7);
  const payload = await verifyJWT(token, env.JWT_SECRET);
  if (!payload) {
    return json({ error: 'Invalid or expired token' }, 401);
  }

  const { userId, role } = payload;

  // CEO role is read-only — reject writes
  if (role === 'ceo') {
    return json({ error: 'CEO is read-only' }, 403);
  }

  // Parse request body
  let body: { entries?: Record<string, MetricEntry>; targets?: Record<string, string> };
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Invalid JSON body' }, 400);
  }

  const { entries = {}, targets = {} } = body;

  // Get existing data for the month
  const key = `data:${month}`;
  let existingData: MonthData = {
    month,
    lastUpdated: null,
    entries: {},
    targets: {},
  };

  const existingRaw = await env.SCORECARD_KV.get(key);
  if (existingRaw) {
    try {
      existingData = JSON.parse(existingRaw);
    } catch {
      // Keep empty structure if parse fails
    }
  }

  const now = new Date().toISOString();
  const updatedEntries = { ...existingData.entries };
  const updatedTargets = { ...existingData.targets };

  // Track who edited each entry
  const editorName = payload.name;

  if (role === 'lead') {
    // Lead can save everything (entries + targets)
    // Add edit tracking to all entries
    for (const metricId of Object.keys(entries)) {
      entries[metricId].lastEditedBy = editorName;
      entries[metricId].lastEditedAt = now;
    }
    Object.assign(updatedEntries, entries);
    Object.assign(updatedTargets, targets);
  } else {
    // Member: only save entries where metric owner matches their userId
    // First, get metrics config to know which owner corresponds to which metric
    const metricsRaw = await env.SCORECARD_KV.get('config:metrics');
    if (metricsRaw) {
      try {
        const metrics = JSON.parse(metricsRaw) as Array<{ id: string; owner: string }>;
        // Map owner name to userId
        const ownerToUserId: Record<string, string> = {};
        const usersRaw = await env.SCORECARD_KV.get('users');
        if (usersRaw) {
          const users = JSON.parse(usersRaw) as User[];
          for (const u of users) {
            ownerToUserId[u.name] = u.id;
          }
        }

        for (const metric of metrics) {
          const ownerUserId = ownerToUserId[metric.owner];
          if (ownerUserId === userId && entries[metric.id]) {
            // Only allow saving entries (not targets) for owned metrics
            updatedEntries[metric.id] = {
              ...entries[metric.id],
              lastEditedBy: editorName,
              lastEditedAt: now
            };
          }
        }
      } catch {
        // If metrics parsing fails, don't update anything
      }
    }
  }

  // For Lead: lastEditedBy was already set in the loop above
  // For Member: lastEditedBy was already set in the member-specific loop

  // Write updated data to KV
  const newData: MonthData = {
    month,
    lastUpdated: now,
    entries: updatedEntries,
    targets: updatedTargets,
  };

  await env.SCORECARD_KV.put(key, JSON.stringify(newData));

  return json({ success: true, lastUpdated: now });
}

// ============================================================
// Webhook Handlers
// ============================================================

async function handleWeeklySummary(env: Env): Promise<Response> {
  const webhookUrl = env.WEBHOOK_WEEKLY_SUMMARY_URL;
  
  if (!webhookUrl) {
    return json({ error: 'Weekly summary webhook not configured' }, 400);
  }

  // Get current month data
  const now = new Date();
  const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const key = `data:${month}`;
  
  const dataRaw = await env.SCORECARD_KV.get(key);
  if (!dataRaw) {
    return json({ error: 'No data found for current month' }, 404);
  }

  // Get config for section and metric names
  const [sectionsRaw, metricsRaw] = await Promise.all([
    env.SCORECARD_KV.get('config:sections'),
    env.SCORECARD_KV.get('config:metrics'),
  ]);

  const sections = sectionsRaw ? JSON.parse(sectionsRaw) : [];
  const metrics = metricsRaw ? JSON.parse(metricsRaw) : [];
  const data = JSON.parse(dataRaw);

  // Build summary
  const statusCounts = { green: 0, lgreen: 0, yellow: 0, lred: 0, red: 0 };
  const redMetrics: Array<{ name: string; section: string; notes: string }> = [];

  for (const [metricId, entry] of Object.entries(data.entries || {})) {
    const metric = metrics.find((m: { id: string }) => m.id === metricId);
    const section = sections.find((s: { id: string }) => s.id === metric?.sectionId);
    
    if (entry.status && statusCounts.hasOwnProperty(entry.status)) {
      statusCounts[entry.status as keyof typeof statusCounts]++;
    }
    
    if (entry.status === 'red' && metric) {
      redMetrics.push({
        name: metric.name,
        section: section?.name || 'Unknown',
        notes: entry.notes || ''
      });
    }
  }

  const payload = {
    month,
    generatedAt: new Date().toISOString(),
    summary: statusCounts,
    redMetrics,
    message: redMetrics.length > 0 
      ? `⚠️ ${redMetrics.length} metrics in Red status need attention`
      : '✅ All metrics are on track'
  };

  // Send to webhook
  try {
    const webhookResponse = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (!webhookResponse.ok) {
      return json({ error: 'Webhook request failed', status: webhookResponse.status }, 502);
    }

    return json({ success: true, message: 'Weekly summary sent' });
  } catch (err) {
    return json({ error: 'Failed to send webhook', details: String(err) }, 500);
  }
}

async function handleMondayReminder(env: Env): Promise<Response> {
  const webhookUrl = env.WEBHOOK_MONDAY_REMINDER_URL;
  
  if (!webhookUrl) {
    return json({ error: 'Monday reminder webhook not configured' }, 400);
  }

  const now = new Date();
  const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  const payload = {
    type: 'monday_reminder',
    month,
    message: '📋 Weekly KPI entry is due! Please update your metrics by Monday afternoon.',
    deadline: 'Every Monday',
    dashboardUrl: 'https://ceo-scorecard.pages.dev',
    generatedAt: new Date().toISOString()
  };

  // Send to webhook
  try {
    const webhookResponse = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (!webhookResponse.ok) {
      return json({ error: 'Webhook request failed', status: webhookResponse.status }, 502);
    }

    return json({ success: true, message: 'Monday reminder sent' });
  } catch (err) {
    return json({ error: 'Failed to send webhook', details: String(err) }, 500);
  }
}

// ============================================================
// AI Snapshot (Read-only API for external tools)
// ============================================================

async function handleAISnapshot(request: Request, env: Env): Promise<Response> {
  // Verify API Key
  const apiKey = request.headers.get('X-API-Key');
  if (!apiKey || apiKey !== env.AI_API_KEY) {
    return json({ error: 'Invalid or missing X-API-Key header' }, 401);
  }

  // Get month from query param, default to current month
  const url = new URL(request.url);
  const month = url.searchParams.get('month') || 
    `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;

  // Validate month format
  if (!/^\d{4}-\d{2}$/.test(month)) {
    return json({ error: 'Invalid month format. Use YYYY-MM' }, 400);
  }

  // Fetch config (sections and metrics are stored separately)
  const [sectionsRaw, metricsRaw] = await Promise.all([
    env.SCORECARD_KV.get('config:sections'),
    env.SCORECARD_KV.get('config:metrics'),
  ]);

  if (!sectionsRaw || !metricsRaw) {
    return json({ error: 'Config not found' }, 500);
  }

  let sections: Array<{ id: string; name: string; icon: string; order: number }>;
  let metrics: Array<{
    id: string;
    name: string;
    subtitle: string;
    sectionId: string;
    target: string;
    owner: string;
    order: number;
  }>;
  
  try {
    sections = JSON.parse(sectionsRaw);
    metrics = JSON.parse(metricsRaw);
  } catch {
    return json({ error: 'Invalid config data' }, 500);
  }

  // Fetch data for the month
  const dataRaw = await env.SCORECARD_KV.get(`data:${month}`);
  let monthData: { lastUpdated?: string; entries?: Record<string, unknown> } = { entries: {} };
  if (dataRaw) {
    try {
      monthData = JSON.parse(dataRaw);
    } catch {
      // Keep empty entries if parse fails
    }
  }

  // Build response - flat structure for easy LLM parsing
  const sectionsOutput = sections
    .sort((a, b) => (a.order || 99) - (b.order || 99))
    .map(section => {
      const sectionMetrics = metrics
        .filter(m => m.sectionId === section.id)
        .sort((a, b) => (a.order || 99) - (b.order || 99))
        .map(metric => {
          const entry = (monthData.entries || {})[metric.id] as {
            w1?: string;
            w2?: string;
            w3?: string;
            w4?: string;
            rem?: string;
            status?: string;
            notes?: string;
          } || {};

          return {
            name: metric.name,
            subtitle: metric.subtitle,
            owner: metric.owner,
            target: metric.target,
            weekly: {
              w1: entry.w1 || '',
              w2: entry.w2 || '',
              w3: entry.w3 || '',
              w4: entry.w4 || '',
              rem: entry.rem || ''
            },
            actual: sumActual(entry),
            status: entry.status || '',
            notes: entry.notes || ''
          };
        });

      return {
        name: section.name,
        icon: section.icon,
        metrics: sectionMetrics
      };
    });

  const response = {
    month,
    lastUpdated: monthData.lastUpdated || null,
    sections: sectionsOutput
  };

  return new Response(JSON.stringify(response, null, 2), {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'max-age=300' // Cache for 5 minutes
    }
  });
}

function sumActual(entry: { w1?: string; w2?: string; w3?: string; w4?: string; rem?: string }): number {
  const values = [entry.w1, entry.w2, entry.w3, entry.w4, entry.rem]
    .map(v => parseFloat(String(v).replace(/[^0-9.-]/g, '')))
    .filter(n => !isNaN(n));
  return values.reduce((sum, n) => sum + n, 0);
}

// ============================================================
// JWT Helpers
// ============================================================

async function createJWT(payload: JWTPayload, secret: string): Promise<string> {
  const encoder = new TextEncoder();

  // Import the HMAC key
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );

  // Create header and body
  const header = base64URLEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = base64URLEncode(JSON.stringify(payload));
  const signatureInput = `${header}.${body}`;

  // Sign the data
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(signatureInput));
  const signatureBase64 = base64URLEncode(String.fromCharCode(...new Uint8Array(signature)));

  return `${signatureInput}.${signatureBase64}`;
}

async function verifyJWT(token: string, secret: string): Promise<JWTPayload | null> {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;

    const [headerB64, bodyB64, sigB64] = parts;
    const encoder = new TextEncoder();

    // Decode payload first to check expiry
    let payload: JWTPayload;
    try {
      payload = JSON.parse(base64URLDecode(bodyB64));
    } catch {
      return null;
    }

    // Check expiry
    const now = Math.floor(Date.now() / 1000);
    if (payload.exp < now) return null;

    // Import the secret key for verification
    const key = await crypto.subtle.importKey(
      'raw',
      encoder.encode(secret),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['verify']
    );

    // Verify signature
    const signatureInput = `${headerB64}.${bodyB64}`;
    const signature = base64URLDecodeToBytes(sigB64);

    const verified = await crypto.subtle.verify(
      'HMAC',
      key,
      signature.buffer,
      encoder.encode(signatureInput)
    );

    if (!verified) return null;
    return payload;
  } catch {
    return null;
  }
}

// ============================================================
// Helpers
// ============================================================

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function corsResponse(env: Env, response: Response, request?: Request): Response {
  const headers = new Headers(response.headers);
  const allowedOrigins = (env.ALLOWED_ORIGIN || '*').split(' ').filter(Boolean);
  
  // Get request origin if available
  const requestOrigin = request?.headers.get('Origin');
  
  // Use request origin if it's in the allowed list, otherwise use first allowed
  const originToUse = requestOrigin && allowedOrigins.includes(requestOrigin)
    ? requestOrigin
    : allowedOrigins[0] || '*';
  
  headers.set('Access-Control-Allow-Origin', originToUse);
  headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, OPTIONS');
  headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  return new Response(response.body, { status: response.status, headers });
}

function base64URLEncode(str: string): string {
  return btoa(str)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function base64URLDecode(str: string): string {
  // Standard base64url decode (no URI component decoding)
  str = str.replace(/-/g, '+').replace(/_/g, '/');
  // Add padding if needed
  while (str.length % 4) {
    str += '=';
  }
  // Use atob for the decoding
  return atob(str);
}

// Decode base64url string to Uint8Array (for Web Crypto API)
function base64URLDecodeToBytes(str: string): Uint8Array {
  // Convert base64url to standard base64
  str = str.replace(/-/g, '+').replace(/_/g, '/');
  // Add padding
  while (str.length % 4) {
    str += '=';
  }
  // Decode using atob and convert to Uint8Array
  const binary = atob(str);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}
