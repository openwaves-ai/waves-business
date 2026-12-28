import type { SupabaseClient } from '@supabase/supabase-js';
import type { BUSINESS_SCHEMA } from '@waves/core';

/** A client bound to the `business` schema; one bound to `public` does not fit this type. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type BusinessClient = SupabaseClient<any, 'public', typeof BUSINESS_SCHEMA>;
