import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = "https://piazgnfiqwahnganmxee.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_lFvspeS8bOwvhg-RR6_2qA_Rbq_5NuE";

// GitHub Pages is a browser-only site, so use the implicit email-confirmation
// flow. This lets the confirmation link establish a session without a
// server-side PKCE callback endpoint.
export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    flowType: "implicit",
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true
  }
});
