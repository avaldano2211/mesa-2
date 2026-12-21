// Config pública de Mesa de Mercado 2.0. La anon key es pública por diseño (la muralla es
// RLS + whitelist, no el secreto de esta llave). El service role JAMÁS va aquí.
window.MESA2 = {
  SUPABASE_URL: "https://pcslhnnaohsdouddlfyv.supabase.co",
  SUPABASE_ANON_KEY: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBjc2xobm5hb2hzZG91ZGRsZnl2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODkyMjMxMzYsImV4cCI6MjEwNDc5OTEzNn0.uoASP55AbyZKSyIHuIMsMo-RJ8YbaikbhKyzoiTsZXA",
  // Proxy de firma de brókeres (VPS, expuesto por Tailscale Funnel). Solo firma
  // OAuth de lectura; el token del usuario vive en ESTE dispositivo, no aquí.
  PROXY_URL: "https://mesa2.taila0d73b.ts.net",
  // Llave PÚBLICA VAPID de los avisos push (la privada vive solo en el VPS).
  VAPID_PUBLIC_KEY: "BBeuYBHA_5UY83jBzX8RZs2tAuFp_mDlwbySAEtej_nXy-56683fuZVKjICIzMRSLyxPhNK6mOMIKLDd3rY8ijo",
  // v82 · spec83: el motor de la Mac (http://127.0.0.1:8790/motor), ENCENDIDO el 21-dic por orden de Andrés para el
  // papel (moomoo …6188). false = la app de antes (sin pestaña «Motor»).
  MOTOR_ACTIVO: true,
  // …y aun encendido, SOLO para este usuario (el mismo uid que public.motor_dueno() de sql/0028). Vacío = para nadie.
  MOTOR_DUENO_UID: "3ae88a0b-54ce-442b-9d54-384cd0bee985"
};
