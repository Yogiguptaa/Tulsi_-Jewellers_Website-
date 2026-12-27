/**
 * e2e/mock-supabase.mjs — a tiny local stand-in for Supabase (Auth + PostgREST),
 * used only by the Playwright suite. No real keys, no network.
 *
 * The rate pages read their rows from Supabase. To make the browser tests
 * deterministic and offline, this server answers the few endpoints the app
 * calls and returns a fixed set of INR rate rows for the six tracked series.
 *
 *   POST /__fixture  { name: "metalcharts" | "fallback" }
 *     Switches the rows between the two real source labels the site can show:
 *       metalcharts → "MetalCharts spot market (converted to INR)"
 *       fallback    → "International spot market (converted to INR)"
 *     The rate values stay the same, so a test can prove the board names only
 *     the source that really answered.
 *
 *   GET /__health    → "ok" (used by Playwright's webServer readiness check)
 */

import http from "node:http";

const PORT = Number(process.env.E2E_MOCK_SUPABASE_PORT ?? 54399);
const BASE = `http://127.0.0.1:${PORT}`;

/** The one admin account the mock accepts. */
const ADMIN_USER = {
  id: "e2e-admin-user",
  aud: "authenticated",
  role: "authenticated",
  email: "owner@example.test",
  app_metadata: { provider: "email" },
  user_metadata: {},
  created_at: "2026-01-01T00:00:00.000Z",
};

const FIXTURES = {
  metalcharts: {
    source: "MetalCharts spot market (converted to INR)",
    provider: "metalcharts",
  },
  fallback: {
    source: "International spot market (converted to INR)",
    provider: "spot",
  },
};

/** [metal, purity, unit, rate] — the six series the site shows. */
const SERIES = [
  ["gold", "999", "INR_PER_10_GRAM", 110000],
  ["gold", "916", "INR_PER_10_GRAM", 100000],
  ["gold", "833", "INR_PER_10_GRAM", 90000],
  ["gold", "750", "INR_PER_10_GRAM", 80000],
  ["gold", "585", "INR_PER_10_GRAM", 62000],
  ["silver", "999", "INR_PER_KG", 125000],
];

let activeFixture = "metalcharts";
let rows = buildRows();
let logs = buildLogs();

function buildRows() {
  const fixture = FIXTURES[activeFixture];
  // Five minutes old: fresh enough for "Latest available rate", not "Live".
  const observedAt = new Date(Date.now() - 5 * 60_000).toISOString();
  return SERIES.map(([metal, purity, unit, rate]) => ({
    id: `e2e-${activeFixture}-${metal}-${purity}`,
    metal,
    purity,
    unit,
    rate,
    source: fixture.source,
    provider: fixture.provider,
    rate_type: "spot_converted",
    observed_at: observedAt,
    fetched_at: observedAt,
    market_session: "unknown",
    gst_included: false,
    making_charges_included: false,
    approval_status: "auto",
    approval_reason: null,
    delta_pct: null,
  }));
}

function buildLogs() {
  const at = new Date(Date.now() - 6 * 60_000).toISOString();
  return [
    {
      id: "e2e-log-1",
      job: "fetch-rates",
      status: "success",
      message: "E2E fixture: stored 6 rows.",
      rows_affected: 6,
      created_at: at,
    },
  ];
}

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "*",
  "access-control-allow-methods": "GET,POST,HEAD,OPTIONS",
};

function send(res, status, body, headers = {}) {
  const payload = body === undefined ? "" : JSON.stringify(body);
  res.writeHead(status, {
    "content-type": "application/json",
    ...CORS,
    ...headers,
  });
  res.end(payload);
}

/** PostgREST sends the total in `content-range` for `count: "exact", head: true`. */
function sendHeadCount(res, count) {
  res.writeHead(200, {
    ...CORS,
    "content-type": "application/json",
    "content-range": count > 0 ? `0-${count - 1}/${count}` : "*/0",
  });
  res.end();
}

function readBody(req) {
  return new Promise((resolve) => {
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => resolve(body));
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", BASE);

  if (req.method === "OPTIONS") {
    res.writeHead(204, CORS);
    res.end();
    return;
  }

  if (url.pathname === "/__health") {
    res.writeHead(200, { "content-type": "text/plain" });
    res.end("ok");
    return;
  }

  if (url.pathname === "/__fixture" && req.method === "POST") {
    let name = "";
    try {
      name = JSON.parse((await readBody(req)) || "{}").name;
    } catch {
      name = "";
    }
    if (!Object.hasOwn(FIXTURES, name)) {
      send(res, 400, { error: `unknown fixture: ${name}` });
      return;
    }
    activeFixture = name;
    rows = buildRows();
    logs = buildLogs();
    send(res, 200, { fixture: activeFixture });
    return;
  }

  // --- Auth: GET /auth/v1/user -----------------------------------------------
  if (url.pathname === "/auth/v1/user") {
    const auth = String(req.headers.authorization ?? "");
    if (!auth.startsWith("Bearer ")) {
      send(res, 401, { code: 401, msg: "invalid claim: missing sub claim" });
      return;
    }
    send(res, 200, ADMIN_USER);
    return;
  }

  // --- PostgREST ---------------------------------------------------------------
  if (url.pathname === "/rest/v1/admin_users") {
    const accept = String(req.headers.accept ?? "");
    const row = { user_id: ADMIN_USER.id, email: ADMIN_USER.email, role: "owner" };
    // `.maybeSingle()` asks for a single object; a plain select gets an array.
    send(res, 200, accept.includes("application/vnd.pgrst.object+json") ? row : [row]);
    return;
  }

  if (url.pathname === "/rest/v1/metal_rates") {
    let data = [...rows].sort((a, b) => Date.parse(b.observed_at) - Date.parse(a.observed_at));
    const approval = url.searchParams.get("approval_status");
    if (approval === "eq.pending") {
      data = [];
    } else if (approval && approval.startsWith("in.")) {
      const wanted = approval.slice(3).replace(/[()]/g, "").split(",");
      data = data.filter((row) => wanted.includes(row.approval_status));
    }
    const limit = Number(url.searchParams.get("limit") ?? 0);
    if (limit > 0) data = data.slice(0, limit);
    if (req.method === "HEAD") {
      sendHeadCount(res, data.length);
      return;
    }
    send(res, 200, data);
    return;
  }

  if (url.pathname === "/rest/v1/rate_job_logs") {
    const limit = Number(url.searchParams.get("limit") ?? 0);
    const data = limit > 0 ? logs.slice(0, limit) : logs;
    if (req.method === "HEAD") {
      sendHeadCount(res, data.length);
      return;
    }
    send(res, 200, data);
    return;
  }

  // Any other table the app asks for is simply empty, so optional sections
  // render their honest empty state instead of failing the page.
  if (url.pathname.startsWith("/rest/v1/")) {
    if (req.method === "HEAD") {
      sendHeadCount(res, 0);
      return;
    }
    send(res, 200, []);
    return;
  }

  send(res, 404, { error: "not found", path: url.pathname });
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`mock-supabase listening on ${BASE}`);
});
