import { describe, expect, it } from 'vitest';

import { newClientPlan } from '../src/index';

const form = {
  editing: false,
  attached: false,
  name: 'Priya',
  need: '',
  hasValue: false,
  canManage: true,
};

describe('saving the Add client form', () => {
  it('saves just a client from a name', () => {
    expect(newClientPlan(form)).toEqual({ withInquiry: false, ready: true, stage: 'client' });
  });
  it('keeps an employee at the only stage the server lets them create, without an inquiry', () => {
    expect(newClientPlan({ ...form, canManage: false })).toEqual({
      withInquiry: false,
      ready: true,
      stage: 'inquiry',
    });
  });
  it('starts with an inquiry when something was asked for, or has a value', () => {
    for (const asked of [{ need: 'Paint two rooms' }, { hasValue: true }])
      expect(newClientPlan({ ...form, ...asked })).toEqual({
        withInquiry: true,
        ready: true,
        stage: 'inquiry',
      });
  });
  it('needs the text only when the customer is already saved', () => {
    expect(newClientPlan({ ...form, attached: true }).ready).toBe(false);
    expect(newClientPlan({ ...form, attached: true, need: 'Doors' }).ready).toBe(true);
  });
  it('needs a name, and never adds an inquiry to an edit', () => {
    expect(newClientPlan({ ...form, name: ' ' }).ready).toBe(false);
    expect(newClientPlan({ ...form, editing: true, need: 'Doors' }).withInquiry).toBe(false);
  });

  // The server lets an employee create a client only at "inquiry"; owners and managers either way.
  it.each([
    ['owner', true, '', 'client'],
    ['owner', true, 'Paint', 'inquiry'],
    ['manager', true, '', 'client'],
    ['manager', true, 'Paint', 'inquiry'],
    ['employee', false, '', 'inquiry'],
    ['employee', false, 'Paint', 'inquiry'],
  ] as const)('%s (can manage: %s) with need "%s" saves at %s', (_role, canManage, need, stage) => {
    const plan = newClientPlan({ ...form, canManage, need });
    expect(plan).toEqual({ withInquiry: need !== '', ready: true, stage });
  });
});
