'use client';

/** Buying materials through cnote: calls to the `market` function, and saving an accepted quote here. */
import {
  marketErrorCode,
  marketErrorText,
  marketOrderDraft,
  marketStrings,
  MutationKind,
  type MarketAward,
  type MarketRequest,
  type MarketRequestSummary,
  SERVER_FUNCTIONS,
} from '@waves/core';

import { fill } from '@/i18n';
import { useStrings } from '@/i18n-context';
import { orderSetPayload } from '@/lib/company/vendorOrders';
import type { useVendorsData } from '@/lib/company/useVendors';
import { friendlyError } from '@/lib/errors';
import { money } from '@/lib/money';
import { supabase } from '@/lib/waves';

/** Off until a cnote server is set up; the function also refuses on its own. */
export const MARKET_ENABLED = process.env.NEXT_PUBLIC_MARKET_ENABLED === 'true';

export class MarketError extends Error {
  constructor(readonly code: string | null) {
    super(code ?? 'MARKET_UNREACHABLE');
  }
}

export interface MarketReply {
  connected: boolean;
  buyerName: string | null;
  requests: MarketRequestSummary[];
  request: MarketRequest;
}

export async function market<K extends keyof MarketReply>(
  groupId: string,
  body: Record<string, unknown>,
): Promise<Pick<MarketReply, K>> {
  const { data, error } = await supabase.functions.invoke(SERVER_FUNCTIONS.market, {
    body: { groupId, ...body },
  });
  if (error) throw new MarketError(await marketErrorCode(error));
  return data as Pick<MarketReply, K>;
}

export function useMarketStrings() {
  const { language, t } = useStrings();
  const s = marketStrings[language as keyof typeof marketStrings] ?? marketStrings.en;
  const say = (error: unknown) =>
    (error instanceof MarketError ? marketErrorText(s, error.code) : null) ??
    friendlyError(error, 'web.market', { fallback: t.company.vendors.failed });
  return { s, say };
}

/** Save an accepted quote as a vendor and an order. Safe to repeat: what is already here is left alone. */
export async function saveMarketOrder(
  d: Pick<ReturnType<typeof useVendorsData>, 'mutate' | 'vendors' | 'orders'>,
  groupId: string,
  request: MarketRequest,
  award: MarketAward,
  words: { orderNote: string; orderNoteGstIn: string; locale: string },
): Promise<void> {
  const draft = marketOrderDraft(groupId, request, award);
  const quote = request.quotes.find((q) => q.id === award.quoteId);
  if (!draft || !quote || d.orders.some((o) => o.id === draft.orderId)) return;
  if (!d.vendors.vendors.some((v) => v.id === draft.vendorId))
    await d.mutate(MutationKind.CompanyVendorSet, groupId, {
      vendorId: draft.vendorId,
      name: draft.vendorName,
      phone: null,
      category: 'supplier',
      categories: ['supplier'],
    });
  const inr = (paise: number) => money(BigInt(paise), 'INR', words.locale);
  await d.mutate(
    MutationKind.CompanyVendorOrderSet,
    groupId,
    orderSetPayload({
      orderId: draft.orderId,
      vendorId: draft.vendorId,
      note: fill(quote.gstIncluded ? words.orderNoteGstIn : words.orderNote, {
        gst: inr(quote.gst),
        total: inr(quote.total),
      }),
      items: draft.items,
    }),
  );
}
