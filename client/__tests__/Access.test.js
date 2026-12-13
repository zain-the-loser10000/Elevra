import { hasAccess } from '../src/utilities/custom-hooks/custom-access/useAccess.hook';

const past = '2020-01-01T00:00:00.000Z';
const future = '2999-01-01T00:00:00.000Z';

test('a trial gives access only until it ends', () => {
  const trial = { subscriptionPlan: 'free_trial' };
  expect(hasAccess({ ...trial, trialExpiration: future })).toBe(true);
  expect(hasAccess({ ...trial, trialExpiration: past })).toBe(false);
});

test('a paid plan gives access while its status is live', () => {
  const paid = { subscriptionPlan: 'yearly', trialExpiration: past };
  expect(hasAccess({ ...paid, subscriptionStatus: 'active' })).toBe(true);
  expect(hasAccess({ ...paid, subscriptionStatus: 'unpaid' })).toBe(false);
});
