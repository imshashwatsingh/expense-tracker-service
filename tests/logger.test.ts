import { describe, expect, it } from 'vitest';

import { logger } from '../src/common/logger.js';

describe('logger metadata', () => {
  it('omits default hostname and process id metadata', () => {
    const bindings = logger.bindings();

    expect(bindings).not.toHaveProperty('hostname');
    expect(bindings).not.toHaveProperty('pid');
  });
});
