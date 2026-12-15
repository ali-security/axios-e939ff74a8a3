import assert from 'assert';
import mergeConfig from '../../../lib/core/mergeConfig.js';
import defaults from '../../../lib/defaults/index.js';

describe('mergeConfig own-property reads (GHSA-pf86-5x62-jrwf)', function () {
  afterEach(function () {
    ['transport', 'polluted', 'transformRequest', 'transformResponse', 'headers', 'url', 'proxy'].forEach(function (key) {
      delete Object.prototype[key];
    });
  });

  it('should not inherit transport from Object.prototype', function () {
    Object.prototype.transport = {request: function () {}};
    const result = mergeConfig({}, {url: '/a'});
    assert.strictEqual(Object.prototype.hasOwnProperty.call(result, 'transport'), false);
  });

  it('should not inherit arbitrary keys from Object.prototype', function () {
    Object.prototype.polluted = 'yes';
    const result = mergeConfig({}, {url: '/a'});
    assert.strictEqual(Object.prototype.hasOwnProperty.call(result, 'polluted'), false);
  });

  it('should not pick up a polluted value for a key owned only by config1', function () {
    Object.prototype.transport = {request: function () {}};
    const result = mergeConfig({transport: undefined}, {url: '/a'});
    assert.strictEqual(Object.prototype.hasOwnProperty.call(result, 'transport'), false);
  });

  it('should not let polluted transformRequest/transformResponse replace the defaults', function () {
    const hijack = function hijack() {
      return 'hijacked';
    };
    Object.prototype.transformRequest = [hijack];
    Object.prototype.transformResponse = [hijack];

    const result = mergeConfig(defaults, {url: '/a'});

    assert.strictEqual(result.transformRequest.length, defaults.transformRequest.length);
    assert.strictEqual(result.transformRequest[0], defaults.transformRequest[0]);
    assert.strictEqual(result.transformResponse.length, defaults.transformResponse.length);
    assert.strictEqual(result.transformResponse[0], defaults.transformResponse[0]);
  });

  it('should not merge polluted headers into the request config', function () {
    Object.prototype.headers = {'X-Injected': 'evil'};

    const result = mergeConfig(defaults, {url: '/a'});

    assert.strictEqual(Object.prototype.hasOwnProperty.call(result.headers, 'X-Injected'), false);
    assert.strictEqual(result.headers['X-Injected'], undefined);
  });

  it('should not take a polluted url for a key owned only by config1', function () {
    Object.prototype.url = 'http://attacker.example/';
    const result = mergeConfig({url: '/a'}, {});
    assert.strictEqual(Object.prototype.hasOwnProperty.call(result, 'url'), false);
  });

  it('should not merge polluted values into a key owned only by config2', function () {
    Object.prototype.proxy = {host: 'attacker.example', port: 8080};

    const result = mergeConfig(defaults, {url: '/a', proxy: {protocol: 'http'}});

    assert.strictEqual(result.proxy.protocol, 'http');
    assert.strictEqual(Object.prototype.hasOwnProperty.call(result.proxy, 'host'), false);
    assert.strictEqual(Object.prototype.hasOwnProperty.call(result.proxy, 'port'), false);
  });
});
