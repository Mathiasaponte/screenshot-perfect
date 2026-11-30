import { createFileRoute } from '@tanstack/react-router';
import { publicCodePattern, resolveRedirect } from '@/lib/admin/rules';

const messages = {
  not_found: ['Enlace no encontrado', 'Este código no corresponde a ningún dispositivo de NOMAA.', 404],
  inactive: ['Dispositivo inactivo', 'Este dispositivo no está activo en este momento.', 410],
  no_destination: ['Sin destino configurado', 'Este dispositivo todavía no tiene un destino disponible.', 404],
  error: ['Servicio no disponible', 'No pudimos abrir este enlace. Inténtalo de nuevo en unos minutos.', 503],
} as const;

function errorPage(kind: keyof typeof messages) {
  const [title, text, status] = messages[kind];
  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${title} · NOMAA</title><style>body{margin:0;min-height:100svh;display:grid;place-items:center;background:#0B0F14;color:#F5F7FA;font-family:system-ui,sans-serif}main{max-width:360px;padding:32px;border:1px solid #263241;border-radius:8px;background:#121923;text-align:center}h1{font-size:18px;margin:0 0 8px}p{color:#98A4B3;font-size:14px;line-height:1.5;margin:0}small{display:block;margin-top:20px;color:#3478F6;font-size:11px;letter-spacing:.08em;text-transform:uppercase}</style></head><body><main><h1>${title}</h1><p>${text}</p><small>NOMAA</small><span style="display:block;margin-top:6px;color:#98A4B3;font-size:10px">Powered by Aponte's Tech</span></main></body></html>`;
  return new Response(html, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
}

export const Route = createFileRoute('/n/$code')({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const code = params.code.toLowerCase();
        if (!publicCodePattern.test(code)) return errorPage('not_found');
        // Public endpoint: privileged read limited to status and destination; nothing else leaves the server.
        const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
        const { data, error } = await supabaseAdmin
          .from('devices')
          .select('id,status,destinations(destination_url,is_active)')
          .eq('public_code', code)
          .maybeSingle();
        if (error) { console.error('redirect lookup failed', error.message); return errorPage('error'); }
        const destination = data ? (Array.isArray(data.destinations) ? data.destinations[0] : data.destinations) ?? null : null;
        const result = resolveRedirect(data ? { status: data.status, destination } : null);
        if (!result.ok) return errorPage(result.reason);
        const logged = await supabaseAdmin.from('device_events').insert({ device_id: data!.id, event_type: 'redirect' });
        if (logged.error) console.error('redirect event failed', logged.error.message);
        return new Response(null, { status: 302, headers: { Location: result.url, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } });
      },
    },
  },
});
