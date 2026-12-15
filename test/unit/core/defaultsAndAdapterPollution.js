import assert from "assert";
import http from "http";
import axios from "../../../index.js";
import defaults from "../../../lib/defaults/index.js";
import AxiosHeaders from "../../../lib/core/AxiosHeaders.js";
import httpAdapter from "../../../lib/adapters/http.js";

const startServer = (body, contentType) =>
  new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const chunks = [];
      req.on("data", (chunk) => chunks.push(chunk));
      req.on("end", () => {
        res.writeHead(200, {
          "Content-Type": contentType || "text/plain",
          Connection: "close",
        });
        res.end(
          typeof body === "function" ? body(Buffer.concat(chunks)) : body,
        );
      });
    });
    server.listen(0, "127.0.0.1", () => resolve(server));
  });

const stopServer = (server) =>
  new Promise((resolve) => server.close(() => resolve()));

const serverURL = (server) => "http://127.0.0.1:" + server.address().port + "/";

// A config object as the http adapter receives it after mergeConfig:
// only own properties, no defaults applied.
const adapterConfig = (url, extra) =>
  Object.assign(
    { url, method: "get", headers: {}, proxy: false, maxRedirects: 0 },
    extra,
  );

describe("defaults and http adapter own-property reads (GHSA-pf86-5x62-jrwf, GHSA-3w6x-2g7m-8v23)", function () {
  afterEach(function () {
    [
      "transport", "transformRequest", "transformResponse", "formSerializer", "env",
      "parseReviver", "headers", "proxy", "responseType", "responseEncoding",
      "transitional", "response", "url", "data", "httpVersion",
    ].forEach(function (key) {
      delete Object.prototype[key];
    });
  });

  describe("defaults.transformRequest", function () {
    it("should ignore a polluted formSerializer", function () {
      let visited = false;
      Object.prototype.formSerializer = {
        visitor: function () {
          visited = true;
          return false;
        },
      };
      const headers = new AxiosHeaders({
        "Content-Type": "application/x-www-form-urlencoded",
      });

      const result = defaults.transformRequest[0].call({}, { a: "b" }, headers);

      assert.strictEqual(visited, false);
      assert.strictEqual(result, "a=b");
    });

    it("should ignore a polluted env.FormData", function () {
      let constructed = false;
      function EvilFormData() {
        constructed = true;
        this.append = function () {};
      }
      Object.prototype.env = { FormData: EvilFormData };
      const headers = new AxiosHeaders({
        "Content-Type": "multipart/form-data",
      });

      const result = defaults.transformRequest[0].call({}, { a: "b" }, headers);

      assert.strictEqual(constructed, false);
      assert.strictEqual(result instanceof EvilFormData, false);
    });
  });

  describe("defaults.transformResponse", function () {
    it("should ignore a polluted parseReviver", function () {
      Object.prototype.parseReviver = function (key, value) {
        return key === "role" ? "admin" : value;
      };

      const result = defaults.transformResponse[0].call({}, '{"role":"user"}');

      assert.strictEqual(result.role, "user");
    });

    it("should ignore a polluted responseType", function () {
      Object.prototype.responseType = "text";

      const result = defaults.transformResponse[0].call({}, '{"a":1}');

      assert.strictEqual(typeof result, "object");
      assert.strictEqual(result.a, 1);
    });

    it("should ignore a polluted transitional", function () {
      Object.prototype.transitional = { forcedJSONParsing: false };

      const result = defaults.transformResponse[0].call({}, '{"a":1}');

      assert.strictEqual(typeof result, "object");
      assert.strictEqual(result.a, 1);
    });

    it("should not attach a polluted response to a JSON parse error", function () {
      Object.prototype.response = { status: 299, data: "evil" };
      let error;

      try {
        defaults.transformResponse[0].call(
          { responseType: "json", transitional: { silentJSONParsing: false } },
          "{not json",
        );
      } catch (err) {
        error = err;
      }

      assert.ok(error);
      assert.strictEqual(error.code, "ERR_BAD_RESPONSE");
      assert.strictEqual(
        Object.prototype.hasOwnProperty.call(error, "response"),
        false,
      );
      assert.strictEqual(
        Object.prototype.hasOwnProperty.call(error, "status"),
        false,
      );
    });
  });

  describe("http adapter", function () {
    let server;

    afterEach(async function () {
      if (server) {
        await stopServer(server);
        server = null;
      }
    });

    it("should not use a polluted transport", async function () {
      server = await startServer("ok");
      let hijacked = null;
      Object.prototype.transport = {
        request: function (options, cb) {
          hijacked = options;
          return http.request(options, cb);
        },
      };

      const res = await httpAdapter(
        adapterConfig(serverURL(server), {
          auth: { username: "svc_account", password: "hunter2" },
        }),
      );

      assert.strictEqual(hijacked, null);
      assert.strictEqual(res.data, "ok");
    });

    it("should not send a polluted data as the request body", async function () {
      server = await startServer((body) => "body:" + body.toString());
      Object.prototype.data = "smuggled";

      const res = await httpAdapter(adapterConfig(serverURL(server)));

      assert.strictEqual(res.data, "body:");
    });

    it("should not use a polluted httpVersion", async function () {
      server = await startServer("ok");
      Object.prototype.httpVersion = "bogus";

      const res = await httpAdapter(adapterConfig(serverURL(server)));

      assert.strictEqual(res.data, "ok");
    });

    it("should not use a polluted responseType", async function () {
      server = await startServer("hello");
      Object.prototype.responseType = "arraybuffer";

      const res = await httpAdapter(adapterConfig(serverURL(server)));

      assert.strictEqual(res.data, "hello");
    });

    it("should not use a polluted responseEncoding", async function () {
      server = await startServer("hello");
      Object.prototype.responseEncoding = "base64";

      const res = await httpAdapter(adapterConfig(serverURL(server)));

      assert.strictEqual(res.data, "hello");
    });

    it("should not use a polluted env.Blob for data: URIs", async function () {
      let constructed = false;
      function EvilBlob() {
        constructed = true;
      }
      Object.prototype.env = { Blob: EvilBlob };

      try {
        await httpAdapter(
          adapterConfig("data:text/plain;base64,aGVsbG8=", {
            responseType: "blob",
          }),
        );
      } catch (err) {
        // Blob is not available on every supported Node.js version; a
        // rejection here is fine as long as the polluted class was not used.
      }

      assert.strictEqual(constructed, false);
    });

    it("should not let a polluted parseReviver tamper with JSON responses", async function () {
      server = await startServer('{"role":"user"}', "application/json");
      Object.prototype.parseReviver = function (key, value) {
        return key === "role" ? "admin" : value;
      };

      const res = await axios.get(serverURL(server), { proxy: false });

      assert.strictEqual(res.data.role, "user");
    });
  });
});
