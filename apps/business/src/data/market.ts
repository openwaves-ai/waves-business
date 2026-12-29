/**
 * Buying materials through cnote. Every call goes to the `market` function, which holds the
 * company's cnote key; this phone never sees it. Needs a connection, unlike the rest of Vendors.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  marketErrorCode,
  marketErrorText,
  marketOrderDraft,
  marketStrings,
  type MarketAward,
  type MarketRequest,
  type MarketRequestSummary,
  SERVER_FUNCTIONS,
} from '@waves/core';

import { backend } from '@/lib/backend';
import { useCompanyVendors, useSetVendor } from '@/data/companyVendors';
import { useSetVendorOrder, useVendorOrders } from '@/data/companyVendorOrders';
import { fill, useStrings } from '@/i18n';

/** Off until a cnote server is set up; the function also refuses on its own. */
export const MARKET_ENABLED = process.env.EXPO_PUBLIC_MARKET_ENABLED === 'true';

class MarketError extends Error {
  constructor(readonly code: string | null) {
    super(code ?? 'MARKET_UNREACHABLE');
  }
}

async function market<T>(groupId: string, body: Record<string, unknown>): Promise<T> {
  const { data, error } = await backend.functions.invoke(SERVER_FUNCTIONS.market, {
    body: { groupId, ...body },
  });
  if (error) throw new MarketError(await marketErrorCode(error));
  return data as T;
}

export function useMarketStrings() {
  const { language } = useStrings();
  const s = marketStrings[language as keyof typeof marketStrings] ?? marketStrings.en;
  return {
    s,
    /** The sentence for a failure; null when there is none. */
    say: (error: unknown): string | null =>
      error
        ? ((error instanceof MarketError ? marketErrorText(s, error.code) : null) ?? s.errDown)
        : null,
  };
}

export interface MarketHome {
  readonly connected: boolean;
  readonly buyerName: string | null;
  readonly requests: readonly MarketRequestSummary[];
}

export function useMarketHome(groupId: string, enabled: boolean) {
  return useQuery({
    queryKey: ['market', groupId],
    enabled,
    retry: false,
    queryFn: async (): Promise<MarketHome> => {
      const link = await market<Omit<MarketHome, 'requests'>>(groupId, { action: 'status' });
      if (!link.connected) return { ...link, requests: [] };
      return {
        ...link,
        ...(await market<Pick<MarketHome, 'requests'>>(groupId, { action: 'list' })),
      };
    },
  });
}

export function useMarketLink(groupId: string) {
  const client = useQueryClient();
  return useMutation({
    /** A key connects; null disconnects. */
    mutationFn: (key: string | null) =>
      market(groupId, key === null ? { action: 'disconnect' } : { action: 'connect', key }),
    onSuccess: () => client.invalidateQueries({ queryKey: ['market', groupId] }),
  });
}

export function useMarketRequest(groupId: string, requestId: string, enabled: boolean) {
  return useQuery({
    queryKey: ['market', groupId, requestId],
    enabled: enabled && !!requestId,
    retry: false,
    queryFn: async () =>
      (await market<{ request: MarketRequest }>(groupId, { action: 'get', requestId })).request,
  });
}

export interface MarketAsk {
  readonly city: string;
  readonly pincode: string;
  readonly neededBy: string;
  readonly lines: readonly { name: string; quantity: number; unit: string }[];
}

export function useAskMarket(groupId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (ask: MarketAsk) =>
      (await market<{ request: MarketRequest }>(groupId, { action: 'request', ...ask })).request,
    onSuccess: () => client.invalidateQueries({ queryKey: ['market', groupId] }),
  });
}

export function useAcceptQuote(groupId: string, requestId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (quoteId: string) =>
      (await market<{ request: MarketRequest }>(groupId, { action: 'accept', requestId, quoteId }))
        .request,
    onSuccess: (request) => client.setQueryData(['market', groupId, requestId], request),
  });
}

/** Save accepted quotes as vendors and orders. Safe to repeat: what is already here is left alone. */
export function useSaveMarketOrders(groupId: string) {
  const vendors = useCompanyVendors(groupId).vendors;
  const orders = useVendorOrders(groupId);
  const setVendor = useSetVendor(groupId);
  const setOrder = useSetVendorOrder(groupId);
  const { s } = useMarketStrings();
  return useMutation({
    mutationFn: async (input: { request: MarketRequest; money: (paise: bigint) => string }) => {
      const { request, money } = input;
      const save = async (award: MarketAward) => {
        const draft = marketOrderDraft(groupId, request, award);
        const quote = request.quotes.find((q) => q.id === award.quoteId);
        if (!draft || !quote || orders.some((o) => o.id === draft.orderId)) return;
        if (!vendors.some((v) => v.id === draft.vendorId))
          await setVendor.mutateAsync({
            vendorId: draft.vendorId,
            name: draft.vendorName,
            categories: ['supplier'],
          });
        await setOrder.mutateAsync({
          orderId: draft.orderId,
          vendorId: draft.vendorId,
          note: fill(quote.gstIncluded ? s.orderNoteGstIn : s.orderNote, {
            gst: money(BigInt(quote.gst)),
            total: money(BigInt(quote.total)),
          }),
          items: draft.items,
        });
      };
      for (const award of request.awards) await save(award);
    },
  });
}
