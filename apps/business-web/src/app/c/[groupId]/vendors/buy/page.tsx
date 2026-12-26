'use client';

/** Buy materials: ask cnote's sellers for prices, compare the quotes, accept one (`?r=` opens a request). */
import { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { ShoppingCart } from 'lucide-react';

import {
  marketOrderId,
  marketVendorId,
  rankMarketQuotes,
  VENDOR_ORDER_UNITS,
  type MarketRequest,
  type MarketRequestSummary,
  type VendorOrderUnit,
} from '@waves/core';

import { CompanyFrame } from '@/components/CompanyFrame';
import { EmptyState } from '@/components/EmptyState';
import { fill } from '@/i18n';
import { useStrings } from '@/i18n-context';
import { market, MARKET_ENABLED, saveMarketOrder, useMarketStrings } from '@/lib/company/market';
import { useAction, useVendorsData } from '@/lib/company/useVendors';
import { todayIso, validIsoDate } from '@/lib/company/vendors';
import { BackLink, Field, Page, Pill, useVendorFormat } from '../_components/parts';

/** Lines of a card, a little apart, with buttons at their own width. */
const STACK = { display: 'grid', gap: 8, justifyItems: 'start' } as const;

export default function BuyPage() {
  const { groupId } = useParams<{ groupId: string }>();
  return (
    <CompanyFrame groupId={groupId}>
      <Suspense fallback={null}>
        <Inner groupId={groupId} />
      </Suspense>
    </CompanyFrame>
  );
}

function Inner({ groupId }: { groupId: string }) {
  const { t } = useStrings();
  const { s, say } = useMarketStrings();
  const d = useVendorsData(groupId);
  const requestId = useSearchParams().get('r');
  const router = useRouter();
  const load = useAction();
  const { run } = load;
  const [link, setLink] = useState<{ connected: boolean; buyerName: string | null } | null>(null);
  const [requests, setRequests] = useState<MarketRequestSummary[]>([]);
  const [asking, setAsking] = useState(false);
  const allowed = MARKET_ENABLED && d.company.isOwner;
  const here = `/c/${groupId}/vendors/buy`;

  const refresh = useCallback(
    () =>
      run(async () => {
        const status = await market<'connected' | 'buyerName'>(groupId, { action: 'status' });
        if (status.connected)
          setRequests((await market<'requests'>(groupId, { action: 'list' })).requests);
        setLink(status);
      }, say),
    // `say` only words a failure; asking again when the language changes would be wasted.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [groupId, run],
  );
  useEffect(() => {
    if (allowed && !requestId) void refresh();
  }, [allowed, requestId, refresh]);

  if (!allowed)
    return (
      <Page title={s.title}>
        <p className="faint">{s.errOff}</p>
      </Page>
    );
  if (requestId)
    return (
      <Page title={s.quotes}>
        <BackLink href={here}>{s.title}</BackLink>
        <RequestView key={requestId} groupId={groupId} requestId={requestId} />
      </Page>
    );

  return (
    <Page title={s.title}>
      <BackLink href={`/c/${groupId}/vendors`}>{t.company.vendors.title}</BackLink>
      <p className="faint" style={{ marginBottom: 16 }}>
        {s.intro}
      </p>
      {load.error ? (
        <div className="panel">
          <p className="error">{load.error}</p>
          <button type="button" className="btn soft" onClick={() => void refresh()}>
            {s.refresh}
          </button>
        </div>
      ) : null}
      {link && !link.connected ? <Connect groupId={groupId} onDone={() => void refresh()} /> : null}
      {link?.connected ? (
        asking ? (
          <AskForm
            groupId={groupId}
            readOnly={!d.canManage}
            onSent={(id) => router.push(`${here}?r=${id}`)}
          />
        ) : (
          <>
            <p>
              <button
                type="button"
                className="btn brand"
                disabled={!d.canManage}
                onClick={() => setAsking(true)}
              >
                {s.ask}
              </button>
            </p>
            {requests.length === 0 ? (
              <EmptyState Icon={ShoppingCart} title={s.none} />
            ) : (
              <div className="list">
                {requests.map((r) => (
                  <Link key={r.id} className="item" href={`${here}?r=${r.id}`}>
                    <span className="grow">
                      <span className="title">{r.title}</span>
                      <span className="meta">
                        {r.sellers === 0
                          ? s.noSellers
                          : r.sellers === 1
                            ? s.askedOne
                            : fill(s.askedN, { n: String(r.sellers) })}
                      </span>
                    </span>
                  </Link>
                ))}
              </div>
            )}
            <Disconnect
              groupId={groupId}
              buyerName={link.buyerName ?? ''}
              onDone={() => void refresh()}
            />
          </>
        )
      ) : null}
    </Page>
  );
}

function Connect({ groupId, onDone }: { groupId: string; onDone: () => void }) {
  const { s, say } = useMarketStrings();
  const [key, setKey] = useState('');
  const action = useAction();
  return (
    <div className="panel">
      <h2>{s.connectTitle}</h2>
      <p>{s.connectBody}</p>
      <Field label={s.keyLabel} value={key} onChange={setKey} type="password" maxLength={80} />
      {action.error ? <p className="error">{action.error}</p> : null}
      <button
        type="button"
        className="btn brand"
        disabled={!key.trim() || action.busy}
        onClick={() =>
          void action
            .run(() => market(groupId, { action: 'connect', key }), say)
            .then((ok) => ok && onDone())
        }
      >
        {s.connect}
      </button>
    </div>
  );
}

function Disconnect({
  groupId,
  buyerName,
  onDone,
}: {
  groupId: string;
  buyerName: string;
  onDone: () => void;
}) {
  const { s, say } = useMarketStrings();
  const action = useAction();
  return (
    <div className="panel" style={STACK}>
      <p className="faint">{fill(s.connectedAs, { name: buyerName })}</p>
      {action.error ? <p className="error">{action.error}</p> : null}
      <button
        type="button"
        className="btn soft"
        disabled={action.busy}
        onClick={() => {
          if (!window.confirm(`${s.disconnect}? ${s.disconnectBody}`)) return;
          void action
            .run(() => market(groupId, { action: 'disconnect' }), say)
            .then((ok) => ok && onDone());
        }}
      >
        {s.disconnect}
      </button>
    </div>
  );
}

interface Line {
  key: string;
  name: string;
  quantity: string;
  unit: VendorOrderUnit;
}
const blank = (): Line => ({ key: crypto.randomUUID(), name: '', quantity: '', unit: 'bags' });
const whole = (q: string) => /^[1-9]\d{0,6}$/.test(q.trim());

function AskForm({
  groupId,
  readOnly,
  onSent,
}: {
  groupId: string;
  readOnly: boolean;
  onSent: (id: string) => void;
}) {
  const { t } = useStrings();
  const v = t.company.vendors;
  const { s, say } = useMarketStrings();
  const units = useVendorFormat('INR').units;
  const [lines, setLines] = useState<Line[]>([blank()]);
  const [city, setCity] = useState('');
  const [pincode, setPincode] = useState('');
  const [neededBy, setNeededBy] = useState('');
  const [sent, setSent] = useState(false);
  const action = useAction();
  const patch = (key: string, p: Partial<Line>) =>
    setLines((all) => all.map((l) => (l.key === key ? { ...l, ...p } : l)));
  const valid =
    !readOnly &&
    lines.every((l) => l.name.trim().length > 1 && whole(l.quantity)) &&
    city.trim().length > 1 &&
    (!pincode.trim() || /^[1-9]\d{5}$/.test(pincode.trim())) &&
    (!neededBy.trim() || validIsoDate(neededBy.trim()));
  const submit = async () => {
    let id = '';
    const ok = await action.run(async () => {
      const body = {
        action: 'request',
        city: city.trim(),
        pincode: pincode.trim(),
        neededBy: neededBy.trim(),
        lines: lines.map((l) => ({
          name: l.name.trim(),
          quantity: Number(l.quantity),
          unit: l.unit,
        })),
      };
      id = (await market<'request'>(groupId, body)).request.id;
    }, say);
    if (!ok) return;
    setSent(true);
    onSent(id);
  };
  return (
    <>
      <h2 style={{ marginBottom: 12 }}>{s.askTitle}</h2>
      {lines.map((l) => (
        <div key={l.key} className="panel">
          <Field label={v.itemName} value={l.name} onChange={(name) => patch(l.key, { name })} />
          <Field
            label={v.itemQty}
            value={l.quantity}
            onChange={(quantity) => patch(l.key, { quantity })}
            inputMode="numeric"
            maxLength={7}
          />
          {l.quantity && !whole(l.quantity) ? <p className="error">{s.wholeOnly}</p> : null}
          <label className="field">
            <span className="field-label">{v.itemUnit}</span>
            <select
              value={l.unit}
              onChange={(e) => patch(l.key, { unit: e.target.value as VendorOrderUnit })}
            >
              {VENDOR_ORDER_UNITS.map((u) => (
                <option key={u} value={u}>
                  {units[u]}
                </option>
              ))}
            </select>
          </label>
          {lines.length > 1 ? (
            <button
              type="button"
              className="btn soft"
              onClick={() => setLines((all) => all.filter((x) => x.key !== l.key))}
            >
              {v.removeItem}
            </button>
          ) : null}
        </div>
      ))}
      {lines.length < 20 ? (
        <button
          type="button"
          className="btn soft"
          onClick={() => setLines((all) => [...all, blank()])}
        >
          {v.addItem}
        </button>
      ) : null}
      <div className="panel" style={{ marginTop: 16 }}>
        <Field label={s.city} value={city} onChange={setCity} maxLength={80} />
        <Field
          label={s.pincode}
          value={pincode}
          onChange={setPincode}
          inputMode="numeric"
          maxLength={6}
        />
        <Field label={s.neededBy} value={neededBy} onChange={setNeededBy} type="date" />
        <p className="faint">{s.shared}</p>
      </div>
      {action.error ? <p className="error">{action.error}</p> : null}
      <button
        type="button"
        className="btn brand"
        disabled={!valid || action.busy || sent}
        onClick={() => void submit()}
      >
        {s.send}
      </button>
    </>
  );
}

function RequestView({ groupId, requestId }: { groupId: string; requestId: string }) {
  const { locale } = useStrings();
  const { s, say } = useMarketStrings();
  const d = useVendorsData(groupId);
  const f = useVendorFormat('INR');
  const action = useAction();
  const { run } = action;
  const [request, setRequest] = useState<MarketRequest | null>(null);
  const refresh = useCallback(
    () =>
      run(async () => {
        setRequest((await market<'request'>(groupId, { action: 'get', requestId })).request);
      }, say),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [groupId, requestId, run],
  );
  useEffect(() => void refresh(), [refresh]);

  const again = (
    <p>
      <button
        type="button"
        className="btn soft"
        disabled={action.busy}
        onClick={() => void refresh()}
      >
        {s.refresh}
      </button>
    </p>
  );
  const error = action.error ? <p className="error">{action.error}</p> : null;
  if (!request)
    return (
      <>
        {error}
        {action.busy ? null : again}
      </>
    );

  const inr = (paise: number) => f.money(BigInt(paise));
  const save = (r: MarketRequest) =>
    run(async () => {
      for (const award of r.awards) await saveMarketOrder(d, groupId, r, award, { ...s, locale });
    }, say);
  const accept = async (quoteId: string, seller: string, total: number) => {
    const ask = `${fill(s.acceptAsk, { name: seller })}\n${fill(s.acceptBody, { amount: inr(total) })}`;
    if (!window.confirm(ask)) return;
    let next: MarketRequest | null = null;
    const ok = await run(async () => {
      const body = { action: 'accept', requestId, quoteId };
      next = (await market<'request'>(groupId, body)).request;
      setRequest(next);
    }, say);
    if (ok && next) await save(next);
  };
  const accepted = new Map(request.awards.map((a) => [a.quoteId, a]));
  const open = rankMarketQuotes(request, todayIso()).filter((q) => !accepted.has(q.id));
  const quotes = [...request.quotes.filter((q) => accepted.has(q.id)), ...open];
  return (
    <>
      <div className="panel" style={{ marginTop: 12 }}>
        {request.lines.map((l) => (
          <p key={l.id}>
            <strong>{l.name}</strong> · {l.quantity} {f.units[l.unit] ?? l.unit}
          </p>
        ))}
        {request.city ? <p className="faint">{request.city}</p> : null}
      </div>
      {quotes.length === 0 ? (
        <p className="faint">{request.sellers === 0 ? s.noSellers : s.waiting}</p>
      ) : null}
      {quotes.map((q) => {
        const award = accepted.get(q.id);
        const orderId = award ? marketOrderId(groupId, award.orderId) : null;
        const saved = !!orderId && d.orders.some((o) => o.id === orderId);
        return (
          <div key={q.id} className="panel" style={STACK}>
            <h2>
              {q.sellerName} {award ? <Pill tone="good">{s.accepted}</Pill> : null}
              {request.awards.length === 0 && open.length > 1 && q === open[0] ? (
                <Pill>{s.best}</Pill>
              ) : null}
            </h2>
            <p className="faint">
              {[q.sellerCity, q.verified ? s.verified : null].filter(Boolean).join(' · ')}
            </p>
            <p>
              <strong style={{ fontSize: 22 }}>{inr(q.total)}</strong>{' '}
              <span className="faint">{fill(s.inclGst, { gst: inr(q.gst) })}</span>
            </p>
            {request.lines.map((l) => {
              const p = q.lines.find((x) => x.lineId === l.id);
              return (
                <p key={l.id}>
                  {l.name}:{' '}
                  {p && !p.cannotSupply && p.unitPrice != null
                    ? `${l.quantity} × ${inr(p.unitPrice)}`
                    : s.cannotSupply}
                </p>
              );
            })}
            <p className="faint">
              {[
                q.leadTimeDays == null
                  ? null
                  : q.leadTimeDays === 1
                    ? s.dayOne
                    : fill(s.days, { n: String(q.leadTimeDays) }),
                q.validUntil
                  ? fill(s.validTill, { date: f.date(q.validUntil.slice(0, 10)) })
                  : null,
                q.notes,
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
            {!award ? (
              request.awards.length === 0 ? (
                <button
                  type="button"
                  className="btn brand"
                  disabled={action.busy || !d.canManage}
                  onClick={() => void accept(q.id, q.sellerName, q.total)}
                >
                  {s.accept}
                </button>
              ) : null
            ) : saved ? (
              <p>
                {s.saved}{' '}
                <Link
                  className="btn soft"
                  href={`/c/${groupId}/vendors/${marketVendorId(groupId, award.sellerId)}/orders/${orderId}`}
                >
                  {s.openOrder}
                </Link>
              </p>
            ) : (
              <button
                type="button"
                className="btn brand"
                disabled={action.busy || !d.canManage}
                onClick={() => void save(request)}
              >
                {s.saveOrder}
              </button>
            )}
          </div>
        );
      })}
      {error}
      {again}
    </>
  );
}
