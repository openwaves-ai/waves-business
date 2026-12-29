/**
 * Company statements as a document: an employee's statement, or the admin's
 * summary, rendered to a PDF page (HTML) or an Excel workbook from one model.
 *
 * Pure. The model is built from `@waves/core`'s statement and summary maths over
 * the entries the viewer can read, and an employee's export is filtered to their
 * own member id a second time here, so it cannot carry anyone else's rows even if
 * a caller passed too many. No photo, path or URL is ever in the model.
 */

import {
  companyStatement,
  companySummary,
  entryPayer,
  format,
  ledgerSections,
  ledgerTotals,
  ledgerWords,
  ltrText,
  paidOutTotal,
  sheetNames,
  toMajorString,
  withoutIsolates,
  type CompanyCell,
  type CompanyEntry,
  type CompanyExportModel,
  type CompanyStatementTotals,
  type CurrencyCode,
  type ExportMoneyRow,
} from '@waves/core';

export {
  renderCompanyExportHtml,
  type CompanyCell,
  type CompanyExportModel,
  type CompanyExportSection,
} from '@waves/core';

export interface CompanyExportLabels {
  readonly statement: string;
  readonly summary: string;
  readonly generatedOn: string;
  readonly balance: string;
  readonly companyOwesAll: string;
  readonly employeesOweAll: (amount: string) => string;
  readonly companyOwesYou: string;
  readonly youOweCompany: string;
  readonly settled: string;
  readonly totals: string;
  readonly byCategory: string;
  readonly employees: string;
  readonly entries: string;
  readonly pending: string;
  readonly brought: string;
  readonly colDate: string;
  readonly colType: string;
  readonly colMember: string;
  readonly colEmployeeId: string;
  readonly colPaidBy: string;
  readonly companyPayer: string;
  readonly colStatus: string;
  readonly colAmount: string;
  readonly colBalance: string;
  readonly colNote: string;
  readonly colReview: string;
  readonly colVendor: string;
  readonly colGstin: string;
  readonly colInvoice: string;
  readonly colGst: string;
  /** Mileage and reimbursed-on details printed with the note. */
  readonly detail: (entry: CompanyEntry, all: readonly CompanyEntry[]) => string;
  readonly none: string;
  readonly footer: string;
  /** Entry kind (and expense category) as printed. */
  readonly kind: (entry: CompanyEntry) => string;
  readonly category: (key: string) => string;
  readonly status: (entry: Pick<CompanyEntry, 'status'>) => string;
  /** Totals rows in print order. */
  readonly totalRows: (totals: CompanyStatementTotals) => readonly (readonly [string, bigint])[];
  /** Sentence for a closing balance (employee statement). */
}

export type CompanyExportInput =
  | {
      readonly scope: 'employee';
      readonly memberId: string;
      readonly employeeName: string;
    }
  | {
      readonly scope: 'admin';
      readonly names: ReadonlyMap<string, string>;
      readonly employeeIds?: ReadonlyMap<string, string | null | undefined>;
      /** Vendor and client money in the period (`ledgerRows`), already limited to what the viewer may see. */
      readonly ledger: readonly ExportMoneyRow[];
    };

export function buildCompanyExport(
  input: CompanyExportInput & {
    readonly entries: readonly CompanyEntry[];
    readonly company: string;
    readonly currency: string;
    readonly locale: string;
    readonly from: string;
    readonly to: string;
    readonly generatedOn: string;
    /** The period as the person picked it ("This month"), printed under the title. */
    readonly periodLabel: string;
    readonly labels: CompanyExportLabels;
  },
): CompanyExportModel {
  const { labels, currency, locale } = input;
  const code = currency as CurrencyCode;
  const cell = (minor: bigint): CompanyCell => ({
    text: format({ minor, currency: code }, { locale }),
    value: Number(toMajorString({ minor, currency: code })),
    exact: toMajorString({ minor, currency: code }),
  });
  const text = (value: string | null | undefined): CompanyCell => ({ text: value ?? '' });
  const abs = (minor: bigint): bigint => (minor < 0n ? -minor : minor);
  // GST and vendor columns appear only when some entry carries them.
  const gstShown = input.entries.some(
    (e) => !e.deleted && (e.gstAmount !== null || e.vendor || e.gstin || e.invoiceNo),
  );
  const gstColumns = gstShown
    ? [labels.colVendor, labels.colGstin, labels.colInvoice, labels.colGst]
    : [];
  const gstCells = (entry: CompanyEntry): CompanyCell[] =>
    gstShown
      ? [
          text(entry.vendor),
          text(entry.gstin),
          text(entry.invoiceNo),
          entry.gstAmount !== null ? cell(entry.gstAmount) : text(''),
        ]
      : [];
  const noteOf = (entry: CompanyEntry): CompanyCell =>
    text([entry.note, labels.detail(entry, input.entries)].filter(Boolean).join(' · '));

  if (input.scope === 'employee') {
    // Own rows only, whatever the caller passed.
    const own = input.entries.filter(
      (entry) => !entry.paidByCompany && entry.memberId === input.memberId,
    );
    const statement = companyStatement(own, {
      memberId: input.memberId,
      from: input.from,
      to: input.to,
    });
    const side =
      statement.side === 'settled'
        ? labels.settled
        : statement.side === 'company_owes'
          ? labels.companyOwesYou
          : labels.youOweCompany;
    return {
      title: `${labels.statement} · ${input.employeeName}`,
      subtitle: `${input.company} · ${input.periodLabel}`,
      generatedOn: input.generatedOn,
      headline: [
        [
          labels.balance,
          `${ltrText(format({ minor: abs(statement.closing), currency: code }, { locale }))} · ${side}`,
        ],
      ],
      locale,
      footer: labels.footer,
      sections: [
        {
          heading: labels.totals,
          columns: ['', labels.colAmount],
          rows: [
            ...(statement.opening !== 0n ? [[text(labels.brought), cell(statement.opening)]] : []),
            ...labels
              .totalRows(statement.totals)
              .filter(([, value]) => value !== 0n)
              .map(([label, value]) => [text(label), cell(value)]),
          ],
        },
        {
          heading: labels.entries,
          columns: [
            labels.colDate,
            labels.colType,
            labels.colNote,
            labels.colAmount,
            labels.colBalance,
            ...gstColumns,
          ],
          rows: statement.rows.map(({ entry, delta, running }) => [
            text(entry.occurredOn),
            text(labels.kind(entry)),
            noteOf(entry),
            cell(entry.kind === 'wages' ? entry.amount : delta),
            cell(running),
            ...gstCells(entry),
          ]),
        },
        {
          heading: labels.pending,
          columns: [
            labels.colDate,
            labels.colType,
            labels.colStatus,
            labels.colAmount,
            labels.colReview,
          ],
          rows: statement.pending.map((entry) => [
            text(entry.occurredOn),
            text(labels.kind(entry)),
            text(labels.status(entry)),
            cell(entry.amount),
            text(entry.reviewNote),
          ]),
        },
      ],
    };
  }

  const words = ledgerWords(locale);
  const summary = companySummary(input.entries, { from: input.from, to: input.to });
  const paid = paidOutTotal(input.entries, input.ledger, input);
  const name = (id: string): string => input.names.get(id) ?? '';
  const live = input.entries
    .filter(
      (entry) => !entry.deleted && entry.occurredOn >= input.from && entry.occurredOn <= input.to,
    )
    .sort((a, b) => a.occurredOn.localeCompare(b.occurredOn) || a.id.localeCompare(b.id));
  const totals = { ...summary.totals, byCategory: { ...summary.totals.byCategory } };
  for (const entry of live) {
    if (
      !entry.paidByCompany ||
      entry.kind !== 'expense' ||
      (entry.status !== 'approved' && entry.status !== 'reimbursed')
    )
      continue;
    totals.expenses += entry.amount;
    totals.gst += entry.gstAmount ?? 0n;
    const key = entry.category ?? 'other';
    totals.byCategory[key] = (totals.byCategory[key] ?? 0n) + entry.amount;
  }
  return {
    title: `${labels.summary} · ${input.company}`,
    subtitle: input.periodLabel,
    generatedOn: input.generatedOn,
    headline: [
      [
        labels.companyOwesAll,
        ltrText(format({ minor: summary.companyOwes, currency: code }, { locale })),
      ],
      [
        labels.employeesOweAll(
          ltrText(format({ minor: summary.employeesOwe, currency: code }, { locale })),
        ),
        '',
      ],
    ],
    locale,
    footer: labels.footer,
    sections: [
      {
        heading: labels.totals,
        columns: ['', labels.colAmount],
        rows: [
          ...labels.totalRows(totals).filter(([, value]) => value !== 0n),
          ...ledgerTotals(input.ledger, words),
          ...(paid > 0n ? [[words.paidOut, paid] as const] : []),
        ].map(([label, value]) => [text(label), cell(value)]),
      },
      {
        heading: labels.byCategory,
        columns: ['', labels.colAmount],
        rows: Object.entries(totals.byCategory).map(([key, value]) => [
          text(labels.category(key)),
          cell(value),
        ]),
      },
      {
        heading: labels.employees,
        columns: [labels.colMember, labels.colBalance, labels.colEmployeeId],
        rows: summary.rows.map((row) => [
          text(name(row.memberId)),
          cell(row.statement.closing),
          text(input.employeeIds?.get(row.memberId)),
        ]),
      },
      {
        heading: labels.entries,
        columns: [
          labels.colDate,
          labels.colMember,
          labels.colPaidBy,
          labels.colType,
          labels.colStatus,
          labels.colAmount,
          labels.colReview,
          ...gstColumns,
          labels.colEmployeeId,
        ],
        rows: live.map((entry) => [
          text(entry.occurredOn),
          text(entry.paidByCompany ? '' : name(entry.memberId)),
          text(
            { business: labels.companyPayer, member: name(entry.memberId), none: '' }[
              entryPayer(entry) ?? 'none'
            ],
          ),
          text(labels.kind(entry)),
          text(labels.status(entry)),
          cell(entry.amount),
          text([entry.reviewNote, labels.detail(entry, input.entries)].filter(Boolean).join(' · ')),
          ...gstCells(entry),
          text(entry.paidByCompany ? '' : input.employeeIds?.get(entry.memberId)),
        ]),
      },
      ...ledgerSections(
        input.ledger,
        words,
        {
          date: labels.colDate,
          vendor: labels.colVendor,
          type: labels.colType,
          status: labels.colStatus,
          number: labels.colInvoice,
          amount: labels.colAmount,
          statusOf: (status) =>
            labels.status({ status: status === 'pending' ? 'submitted' : status }),
        },
        cell,
      ),
    ],
  };
}

/** A text cell that a spreadsheet would run as a formula is stored as text instead. */
export function safeCellText(value: string): string {
  const text = withoutIsolates(value);
  return /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
}

/** One CSV per section, joined by blank lines (xlsx is not a web dependency yet). */
export function buildCompanyExportCsv(model: CompanyExportModel): string {
  const q = (v: string | number): string => `"${String(v).replace(/"/g, '""')}"`;
  const line = (cells: readonly (string | number)[]): string => cells.map(q).join(',');
  const blocks: string[] = [
    [
      line([safeCellText(model.title)]),
      line([safeCellText(model.subtitle)]),
      line([model.generatedOn]),
      ...model.headline.map(([l, v]) => line([safeCellText(l), safeCellText(v)])),
    ].join('\n'),
  ];
  for (const section of model.sections) {
    blocks.push(
      [
        line([safeCellText(section.heading)]),
        line(section.columns.map(safeCellText)),
        ...section.rows.map((r) =>
          line(r.map((c) => (c.value !== undefined ? c.value : safeCellText(c.text)))),
        ),
      ].join('\n'),
    );
  }
  return `\uFEFF${blocks.join('\n\n')}\n`;
}

/** Workbook rows preserve every displayed amount as text, including values above 2^53. */
export function companyExportSheets(
  model: CompanyExportModel,
): { name: string; rows: string[][] }[] {
  const sheets = [
    {
      name: 'Summary',
      rows: [
        [model.title],
        [model.subtitle],
        [model.generatedOn],
        ...model.headline.map((pair) => pair.map(withoutIsolates)),
      ],
    },
  ];
  const names = sheetNames(['Summary', ...model.sections.map((x) => x.heading)]);
  for (const [i, section] of model.sections.entries()) {
    sheets.push({
      name: names[i + 1]!,
      rows: [
        [section.heading],
        [...section.columns],
        ...section.rows.map((row) => row.map((cell) => cell.exact ?? cell.text)),
      ],
    });
  }
  return sheets;
}
