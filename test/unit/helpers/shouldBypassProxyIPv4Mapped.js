import assert from 'assert';
import shouldBypassProxy from '../../../lib/helpers/shouldBypassProxy.js';

// IPv4-mapped IPv6 normalization (upstream 9d92bcd): an attacker can use the
// IPv4-mapped IPv6 representation of an address (e.g. ::ffff:192.168.1.5)
// to dodge a NO_PROXY policy expressed in IPv4 form, or vice-versa.
describe('helpers::shouldBypassProxy IPv4-mapped IPv6 normalization', function () {
  const originalNoProxy = process.env.no_proxy;
  const originalNOProxy = process.env.NO_PROXY;

  const setNoProxy = (value) => {
    process.env.no_proxy = value;
    process.env.NO_PROXY = value;
  };

  afterEach(function () {
    if (originalNoProxy === undefined) {
      delete process.env.no_proxy;
    } else {
      process.env.no_proxy = originalNoProxy;
    }

    if (originalNOProxy === undefined) {
      delete process.env.NO_PROXY;
    } else {
      process.env.NO_PROXY = originalNOProxy;
    }
  });

  it('should bypass via IPv4-mapped IPv6 request when NO_PROXY uses the IPv4 form', function () {
    setNoProxy('192.168.1.5');
    assert.strictEqual(shouldBypassProxy('http://[::ffff:192.168.1.5]/'), true);
  });

  it('should bypass via Node-normalised IPv4-mapped hex request against an IPv4 NO_PROXY', function () {
    setNoProxy('169.254.169.254');
    assert.strictEqual(shouldBypassProxy('http://[::ffff:a9fe:a9fe]/'), true);
  });

  it('should bypass via plain IPv4 request when NO_PROXY uses the IPv4-mapped IPv6 dotted form', function () {
    setNoProxy('::ffff:192.168.1.5');
    assert.strictEqual(shouldBypassProxy('http://192.168.1.5/'), true);
  });

  it('should bypass via plain IPv4 request when NO_PROXY uses the IPv4-mapped IPv6 hex form', function () {
    setNoProxy('::ffff:a00:1');
    assert.strictEqual(shouldBypassProxy('http://10.0.0.1/'), true);
  });

  it('should bypass via plain IPv4 request when NO_PROXY uses a bracketed IPv4-mapped IPv6 entry', function () {
    setNoProxy('[::ffff:192.168.1.5]');
    assert.strictEqual(shouldBypassProxy('http://192.168.1.5/'), true);
  });

  it('should treat the uncompressed 0:0:0:0:0:ffff:<v4> form as equivalent', function () {
    setNoProxy('0:0:0:0:0:ffff:10.0.0.1');
    assert.strictEqual(shouldBypassProxy('http://10.0.0.1/'), true);
    assert.strictEqual(shouldBypassProxy('http://[::ffff:10.0.0.1]/'), true);
  });

  it('should treat compressed zero-prefix IPv4-mapped IPv6 dotted forms as equivalent', function () {
    ['0::ffff:192.168.1.5', '0:0::ffff:192.168.1.5', '0:0:0::ffff:192.168.1.5', '0:0:0:0::ffff:192.168.1.5'].forEach(function (entry) {
      setNoProxy(entry);
      assert.strictEqual(shouldBypassProxy('http://192.168.1.5/'), true);
    });
  });

  it('should treat compressed zero-prefix IPv4-mapped IPv6 hex forms as equivalent', function () {
    ['0::ffff:c0a8:105', '0:0::ffff:c0a8:105', '0:0:0::ffff:c0a8:105', '0:0:0:0::ffff:c0a8:105'].forEach(function (entry) {
      setNoProxy(entry);
      assert.strictEqual(shouldBypassProxy('http://192.168.1.5/'), true);
    });
  });

  it('should support compressed bracketed IPv4-mapped IPv6 entries with explicit ports', function () {
    setNoProxy('[0:0::ffff:192.168.1.5]:8080');
    assert.strictEqual(shouldBypassProxy('http://192.168.1.5:8080/'), true);
    assert.strictEqual(shouldBypassProxy('http://192.168.1.5:9090/'), false);
  });

  it('should NOT cross-match unrelated addresses', function () {
    setNoProxy('192.168.1.5');
    assert.strictEqual(shouldBypassProxy('http://[::ffff:192.168.1.6]/'), false);
    assert.strictEqual(shouldBypassProxy('http://[2001:db8::1]/'), false);
  });

  it('should leave non-mapped IPv6 addresses comparing as IPv6', function () {
    setNoProxy('2001:db8::1');
    assert.strictEqual(shouldBypassProxy('http://[2001:db8::1]/'), true);
    assert.strictEqual(shouldBypassProxy('http://[2001:db8::2]/'), false);
  });
});
