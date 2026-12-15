import assert from 'assert';
import axios from '../../../index.js';

function captureAdapter(sink) {
  return function (config) {
    sink.config = config;
    return Promise.resolve({data: 'ok', status: 200, statusText: 'OK', headers: {}, config, request: {}});
  };
}

describe('method header buckets and Object.prototype pollution', function () {
  afterEach(function () {
    delete Object.prototype.post;
    delete Object.prototype.options;
    delete Object.prototype.query;
  });

  it('should not inject headers from a polluted method bucket (Object.prototype.post)', async function () {
    Object.prototype.post = {'X-Poisoned': 'post'};
    const sink = {};

    await axios.post('http://example.com/users', {a: 1}, {
      adapter: captureAdapter(sink),
      headers: {common: {'X-Own-Common': '1'}, post: {'X-Own-Post': '2'}}
    });

    assert.strictEqual(sink.config.headers.get('X-Poisoned'), undefined);
    assert.strictEqual(sink.config.headers.get('X-Own-Common'), '1');
    assert.strictEqual(sink.config.headers.get('X-Own-Post'), '2');
  });

  it('should not inject headers from a polluted bucket for a method without defaults (options)', async function () {
    Object.prototype.options = {'X-Poisoned': 'options'};
    const sink = {};

    await axios.options('http://example.com/users', {adapter: captureAdapter(sink)});

    assert.strictEqual(sink.config.method, 'options');
    assert.strictEqual(sink.config.headers.get('X-Poisoned'), undefined);
  });

  it('should not inject headers from a polluted bucket for a method without defaults (query)', async function () {
    Object.prototype.query = {'X-Poisoned': 'query'};
    const sink = {};

    await axios.request({url: 'http://example.com/users', method: 'query', adapter: captureAdapter(sink)});

    assert.strictEqual(sink.config.method, 'query');
    assert.strictEqual(sink.config.headers.get('X-Poisoned'), undefined);
  });
});
