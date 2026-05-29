import { describe, it, expect } from 'vitest';
import { PRIORITY_COLOR } from '@notepod/shared';
describe('workspace shared import', () => {
  it('resolves runtime const from @notepod/shared', () => {
    expect(PRIORITY_COLOR.urgent).toBe('#ef4444');
  });
});
