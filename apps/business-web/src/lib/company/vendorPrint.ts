/** Vendor receipt, statement and purchase order: the pages shared with the phone, fed from the web's flat labels. */
import * as core from '@waves/core';

type Labels = Record<string, string>;

export const renderReceiptHtml = (
  r: core.VendorReceipt,
  company: string,
  l: Labels,
  methods: Record<string, string>,
  f: core.PrintFormat,
): string =>
  core.renderReceiptHtml(r, company, { ...l, methods } as unknown as core.ReceiptLabels, f);

export const renderStatementHtml = (
  vendorName: string,
  company: string,
  rows: readonly core.VendorStatementRow[],
  balance: bigint,
  l: Labels,
  f: core.PrintFormat,
): string =>
  core.renderStatementHtml(
    vendorName,
    company,
    rows,
    balance,
    {
      ...l,
      kinds: { bill: l.bill, advance: l.advance, payment: l.payment },
    } as unknown as core.StatementLabels,
    f,
  );

export const renderOrderHtml = (
  o: core.VendorOrder,
  vendorName: string,
  company: string,
  l: Labels,
  units: Record<string, string>,
  f: core.PrintFormat,
): string =>
  core.renderOrderHtml(
    o,
    vendorName,
    company,
    { ...l, total: l.orderTotal, units } as unknown as core.OrderLabels,
    f,
  );
