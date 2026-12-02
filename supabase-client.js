import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = "https://piazgnfiqwahnganmxee.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_lFvspeS8bOwvhg-RR6_2qA_Rbq_5NuE";

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true
  }
});
