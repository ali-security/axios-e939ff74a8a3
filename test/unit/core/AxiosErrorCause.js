import assert from 'assert';
import AxiosError from '../../../lib/core/AxiosError.js';

describe('AxiosError.from cause descriptor', function () {
  afterEach(function () {
    delete Object.prototype.get;
    delete Object.prototype.set;
  });

  it('should not throw when Object.prototype.get is polluted', function () {
    Object.prototype.get = {};
    const original = new Error('connect ECONNREFUSED');
    const err = AxiosError.from(original, 'ECONNREFUSED');
    assert.strictEqual(err.cause, original);
    assert.strictEqual(err.code, 'ECONNREFUSED');
  });

  it('should not throw when Object.prototype.set is polluted', function () {
    Object.prototype.set = {};
    const original = new Error('boom');
    const err = AxiosError.from(original);
    assert.strictEqual(err.cause, original);
  });
});
