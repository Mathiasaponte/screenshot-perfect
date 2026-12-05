import { isCanonicalPhysicalCode, publicCodePattern, resolveRedirect } from "@/lib/admin/rules";

const messages = {
  not_found: ["Enlace no encontrado", "Este código no corresponde a ninguna placa de NOMAA.", 404],
  inactive: ["Dispositivo inactivo", "Esta placa no está activa en este momento.", 410],
  no_destination: [
    "Dispositivo pendiente de configuración",
    "Esta placa todavía no tiene un destino disponible.",
    404,
  ],
  rate_limited: [
    "Demasiadas solicitudes",
    "Espera un minuto y vuelve a intentarlo.",
    429,
  ],
  error: [
    "Servicio no disponible",
    "No pudimos abrir este enlace. Inténtalo de nuevo en unos minutos.",
    503,
  ],
} as const;

export function redirectErrorPage(kind: keyof typeof messages) {
  const [title, text, status] = messages[kind];
  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>${title} · NOMAA</title><style>body{margin:0;min-height:100svh;display:grid;place-items:center;background:#0B0F14;color:#F5F7FA;font-family:system-ui,sans-serif}main{max-width:360px;padding:32px;border:1px solid #263241;border-radius:8px;background:#121923;text-align:center}h1{font-size:18px;margin:0 0 8px}p{color:#98A4B3;font-size:14px;line-height:1.5;margin:0}small{display:block;margin-top:20px;color:#3478F6;font-size:11px;letter-spacing:.08em;text-transform:uppercase}</style></head><body><main><h1>${title}</h1><p>${text}</p><small>NOMAA</small><span style="display:block;margin-top:6px;color:#98A4B3;font-size:10px">Powered by Aponte's Tech</span></main></body></html>`;
  return new Response(html, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex, nofollow",
      "Content-Security-Policy":
        "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'",
    },
  });
}

/** Openings allowed per visitor network address per minute. */
export const redirectRateLimit = { limit: 30, windowSeconds: 60 } as const;

/** Visitor address from proxy headers; null when none is present. */
export function clientAddress(headers: Headers): string | null {
  const raw =
    headers.get("cf-connecting-ip") ??
    headers.get("x-real-ip") ??
    headers.get("x-forwarded-for")?.split(",")[0] ??
    "";
  const value = raw.trim();
  return value ? value.slice(0, 64) : null;
}

async function rateKey(address: string) {
  // Only a hash is stored, never the raw address.
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`nomaa:${address}`));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function handlePublicRedirect(
  rawCode: string,
  kind: "physical" | "legacy",
  request: Request,
) {
  const code = kind === "legacy" ? rawCode.toLowerCase() : rawCode;
  if (kind === "physical" ? !isCanonicalPhysicalCode(code) : !publicCodePattern.test(code))
    return redirectErrorPage("not_found");
  // Privileged server-only read: it never exposes business details in the public response.
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const address = clientAddress(request.headers);
  if (address) {
    const { data: allowed, error: rateError } = await supabaseAdmin.rpc("redirect_rate_hit" as never, {
      p_key: await rateKey(address),
      p_limit: redirectRateLimit.limit,
      p_window_seconds: redirectRateLimit.windowSeconds,
    } as never);
    // Fail open: a counter outage must never stop a real customer's plate from opening.
    if (rateError) console.error("redirect rate check failed", rateError.message);
    else if ((allowed as unknown) === false) return redirectErrorPage("rate_limited");
  }
  const { data, error } = await supabaseAdmin
    .from("devices")
    .select("id,status,physical_code,business_id,branch_id,destinations(destination_url,is_active)")
    .eq(kind === "physical" ? "physical_code" : "public_code", code)
    .maybeSingle();
  if (error) {
    console.error("redirect lookup failed", error.message);
    return redirectErrorPage("error");
  }
  const destination = data
    ? ((Array.isArray(data.destinations) ? data.destinations[0] : data.destinations) ?? null)
    : null;
  const result = resolveRedirect(data ? { status: data.status, destination } : null);
  if (!result.ok || !data) return redirectErrorPage(result.ok ? "error" : result.reason);
  // QR and NFC share the exact URL, so access stays "general" unless a reliable future signal exists.
  const logged = await supabaseAdmin.from("device_events").insert({
    device_id: data.id,
    event_type: "redirect",
    access_type: "general",
    physical_code: data.physical_code,
    business_id: data.business_id,
    branch_id: data.branch_id,
    destination_url: result.url,
    user_agent: (request.headers.get("user-agent") ?? "").slice(0, 500),
  });
  if (logged.error) console.error("redirect event failed", logged.error.message);
  return new Response(null, {
    status: 302,
    headers: {
      Location: result.url,
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
