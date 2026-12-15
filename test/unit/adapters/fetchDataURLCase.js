import assert from 'assert';
import axios from '../../../index.js';

describe('fetch adapter data: URL size check (mixed-case schemes)', function () {
  before(function () {
    if (typeof fetch !== 'function') {
      this.skip();
    }
  });

  ['data:', 'DATA:', 'DaTa:', ' \tDATA:'].forEach(function (scheme) {
    it('checks the size of ' + JSON.stringify(scheme) + ' URLs before fetch', async function () {
      let calls = 0;
      const customFetch = function () {
        calls++;
        return Promise.resolve(new Response('unexpected'));
      };

      await assert.rejects(
        axios.get(scheme + 'text/plain,' + 'a'.repeat(64), {
          adapter: 'fetch',
          maxContentLength: 16,
          env: {fetch: customFetch}
        }),
        function (err) {
          return /maxContentLength size of 16 exceeded/.test(err.message);
        }
      );
      assert.strictEqual(calls, 0);
    });
  });

  it('still allows a mixed-case data: URL under the limit', async function () {
    const {data} = await axios.get('DaTa:text/plain,ok', {
      adapter: 'fetch',
      maxContentLength: 16,
      responseType: 'text'
    });

    assert.strictEqual(data, 'ok');
  });
});
