/**
 * Saving money in a form that may be sent more than once. The server treats an id it has seen as
 * "already done", so an id may only be sent again with the same content.
 */
import { pairedAdvanceId, splitVendorPayment } from './vendorViews';

/**
 * One id for one request: sending the same content again (a retry after a lost answer) gets the same id,
 * and changed content or a new save after `done()` gets a new one.
 */
export class RequestIds {
  private last: { content: string; id: string } | null = null;
  constructor(private readonly newId: () => string) {}

  for(content: unknown): string {
    const text = JSON.stringify(content, (_k, v: unknown) =>
      typeof v === 'bigint' ? v.toString() : v,
    );
    if (this.last?.content !== text) this.last = { content: text, id: this.newId() };
    return this.last.id;
  }

  /** The save landed: the next one is a new request even when it says the same. */
  done(): void {
    this.last = null;
  }
}

export interface VendorPaymentPart {
  readonly entryId: string;
  readonly kind: 'payment' | 'advance';
  readonly amountMinor: bigint;
}

/**
 * One filled-in vendor payment. Paying more than is owed is two entries (a payment and an advance) that are
 * saved one after the other. Once the first is saved the split is fixed: `send` only finishes what is left,
 * whatever balance or amount it is given.
 */
export class VendorPaymentDraft {
  private readonly ids: readonly [string, string];
  private key = '';
  private parts: readonly VendorPaymentPart[] = [];
  private savedCount = 0;

  constructor(newId: () => string) {
    const first = newId();
    this.ids = [first, pairedAdvanceId(first) ?? newId()];
  }

  get saved(): readonly VendorPaymentPart[] {
    return this.parts.slice(0, this.savedCount);
  }

  get left(): readonly VendorPaymentPart[] {
    return this.parts.slice(this.savedCount);
  }

  /** Some of it is saved and some is not: the form must be locked to a retry. */
  get partSaved(): boolean {
    return this.savedCount > 0 && this.savedCount < this.parts.length;
  }

  /** Saves every part not saved yet, in order; passes on the error of the failed one, keeping what went through. */
  async send(
    input: { balance: bigint; amount: bigint; kind: 'payment' | 'advance' },
    post: (part: VendorPaymentPart) => Promise<unknown>,
  ): Promise<readonly VendorPaymentPart[]> {
    // The same amount keeps its split on a retry: the answer may have been lost after the payment landed,
    // and by then the balance is lower.
    const key = `${input.kind}:${input.amount}`;
    if (this.savedCount === 0 && this.key !== key) {
      const split = splitVendorPayment(input.balance, input.amount, input.kind);
      this.key = key;
      this.parts = (['payment', 'advance'] as const)
        .filter((kind) => split[kind] > 0n)
        .map((kind, i) => ({ entryId: this.ids[i]!, kind, amountMinor: split[kind] }));
    }
    for (const part of this.left) {
      await post(part);
      this.savedCount += 1;
    }
    return this.parts;
  }
}
