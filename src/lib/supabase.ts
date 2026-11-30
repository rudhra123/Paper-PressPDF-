import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { ConversionHistoryRecord, UserProfile } from '../types/pdf';

export const SUPABASE_PROJECT_URL =
  import.meta.env.VITE_SUPABASE_URL || 'https://udhqzylgjiirjnbpgxir.supabase.co';

const SUPABASE_PUBLISHABLE_KEY =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  '';

export const isSupabaseConfigured = Boolean(
  SUPABASE_PROJECT_URL && SUPABASE_PUBLISHABLE_KEY.trim().length > 0
);

function initSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured) return null;
  try {
    return createClient(SUPABASE_PROJECT_URL, SUPABASE_PUBLISHABLE_KEY.trim(), {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  } catch (err) {
    console.error('Supabase initialization failed:', err);
    return null;
  }
}

export const supabase: SupabaseClient | null = initSupabaseClient();

export function getSupabaseSetupMessage(): string {
  return 'Account sync requires VITE_SUPABASE_PUBLISHABLE_KEY in your environment configuration. All 16 PDF tools continue to work locally in your browser without signing in.';
}

export async function fetchUserProfile(userId: string): Promise<UserProfile | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name, email, created_at')
    .eq('id', userId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }
  return data;
}

export async function upsertUserProfile(profile: {
  id: string;
  full_name: string;
  email: string;
}): Promise<UserProfile | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('profiles')
    .upsert(
      {
        id: profile.id,
        full_name: profile.full_name.trim(),
        email: profile.email.trim(),
      },
      { onConflict: 'id' }
    )
    .select('id, full_name, email, created_at')
    .single();

  if (error) {
    throw new Error(error.message);
  }
  return data;
}

export async function fetchConversionHistory(
  userId: string,
  limit = 100
): Promise<ConversionHistoryRecord[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('conversion_history')
    .select('id, user_id, tool_name, original_filename, output_filename, file_size, status, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) {
    throw new Error(error.message);
  }
  return (data ?? []) as ConversionHistoryRecord[];
}

export async function logConversionMetadata(entry: {
  user_id: string;
  tool_name: string;
  original_filename: string;
  output_filename: string;
  file_size: number;
  status: 'completed' | 'failed';
}): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from('conversion_history').insert({
    user_id: entry.user_id,
    tool_name: entry.tool_name,
    original_filename: entry.original_filename,
    output_filename: entry.output_filename,
    file_size: Math.max(0, Math.round(entry.file_size)),
    status: entry.status,
  });

  if (error) {
    throw new Error(error.message);
  }
}

export async function deleteConversionHistoryItem(
  userId: string,
  recordId: string
): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase
    .from('conversion_history')
    .delete()
    .eq('id', recordId)
    .eq('user_id', userId);

  if (error) {
    throw new Error(error.message);
  }
}
