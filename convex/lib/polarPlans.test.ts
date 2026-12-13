import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { readPlanChange, readPlanForProduct } from './polarPlans';

const productIDs = { plus: 'product-plus', pro: 'product-pro' };

describe('readPlanForProduct', () => {
  it('maps each configured product to its plan', () => {
    assert.equal(readPlanForProduct('product-plus', productIDs), 'plus');
    assert.equal(readPlanForProduct('product-pro', productIDs), 'pro');
  });

  it('ignores other products and unconfigured plans', () => {
    assert.equal(readPlanForProduct('product-pay-as-you-go', productIDs), null);
    assert.equal(readPlanForProduct('product-plus', null), null);
  });
});

describe('readPlanChange', () => {
  it('refuses the plan the user is already on', () => {
    assert.deepEqual(readPlanChange({ plan: 'free', polarSubscriptionId: undefined }, 'free'), { kind: 'unchanged' });
    assert.deepEqual(readPlanChange({ plan: 'pro', polarSubscriptionId: 'sub1' }, 'pro'), { kind: 'unchanged' });
  });

  it('sends a free user to checkout, even one with an ended subscription', () => {
    assert.deepEqual(readPlanChange({ plan: 'free', polarSubscriptionId: undefined }, 'plus'), {
      kind: 'checkout',
      plan: 'plus'
    });
    assert.deepEqual(readPlanChange({ plan: 'free', polarSubscriptionId: 'sub-ended' }, 'pro'), {
      kind: 'checkout',
      plan: 'pro'
    });
  });

  it('cancels a live subscription at the end of the period when moving to free', () => {
    assert.deepEqual(readPlanChange({ plan: 'plus', polarSubscriptionId: 'sub1' }, 'free'), {
      kind: 'cancel',
      subscriptionID: 'sub1'
    });
  });

  it('charges an upgrade now and schedules a downgrade for the next period', () => {
    assert.deepEqual(readPlanChange({ plan: 'plus', polarSubscriptionId: 'sub1' }, 'pro'), {
      kind: 'switch',
      plan: 'pro',
      subscriptionID: 'sub1',
      proration: 'invoice'
    });
    assert.deepEqual(readPlanChange({ plan: 'pro', polarSubscriptionId: 'sub1' }, 'plus'), {
      kind: 'switch',
      plan: 'plus',
      subscriptionID: 'sub1',
      proration: 'next_period'
    });
  });

  it('has nothing to cancel for a paid plan without a subscription', () => {
    assert.deepEqual(readPlanChange({ plan: 'plus', polarSubscriptionId: undefined }, 'free'), {
      kind: 'no_subscription'
    });
  });
});
