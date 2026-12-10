import { createClient } from '@supabase/supabase-js';

const env = import.meta.env;
export const cloudEnabled = Boolean(env.VITE_SUPABASE_URL && env.VITE_SUPABASE_KEY);
export const supabase = cloudEnabled ? createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_KEY) : null;

export async function login(email, password) {
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
}
export const logout = () => supabase.auth.signOut();
