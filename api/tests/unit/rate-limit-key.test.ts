import { describe, test } from "node:test";
import assert from "node:assert/strict";
import type { Request } from "express";
import { API_LIMIT_DIRECT, API_LIMIT_WEBSITE, apiLimitFor, clientIp, rateLimitKey } from "../../src/middleware/rateLimit";

const KEY = "k".repeat(40);

function req(headers: Record<string, string>, ip = "10.0.0.1"): Request {
  const lower = Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v]));
  return { ip, headers: lower, header: (name: string) => lower[name.toLowerCase()] } as unknown as Request;
}

describe("rate limit keys", () => {
  test("the website's forwarded visitor IP is used only with the right shared key", () => {
    assert.equal(clientIp(req({ "X-Mehflix-Proxy-Key": KEY, "X-Mehflix-Client-Ip": "203.0.113.9" }), KEY), "203.0.113.9");
    assert.equal(clientIp(req({ "X-Mehflix-Proxy-Key": "wrong".repeat(8), "X-Mehflix-Client-Ip": "203.0.113.9" }), KEY), "10.0.0.1");
    assert.equal(clientIp(req({ "X-Mehflix-Client-Ip": "203.0.113.9" }), KEY), "10.0.0.1");
    // No key configured on the API: the header is ignored.
    assert.equal(clientIp(req({ "X-Mehflix-Proxy-Key": KEY, "X-Mehflix-Client-Ip": "203.0.113.9" }), undefined), "10.0.0.1");
    // Not an IP address: ignored.
    assert.equal(clientIp(req({ "X-Mehflix-Proxy-Key": KEY, "X-Mehflix-Client-Ip": "evil; rm -rf" }), KEY), "10.0.0.1");
  });

  test("only calls proven to come from the website get the larger per-user budget", () => {
    assert.equal(apiLimitFor(req({ "X-Mehflix-Proxy-Key": KEY }), KEY), API_LIMIT_WEBSITE);
    assert.equal(apiLimitFor(req({ "X-Mehflix-Proxy-Key": "wrong".repeat(8) }), KEY), API_LIMIT_DIRECT);
    assert.equal(apiLimitFor(req({}), KEY), API_LIMIT_DIRECT);
    assert.equal(apiLimitFor(req({ "X-Mehflix-Proxy-Key": KEY }), undefined), API_LIMIT_DIRECT);
  });

  test("signed-in callers get a bucket per token, others per IP", () => {
    const a = rateLimitKey(req({ Authorization: "Bearer aaaaaaaaaaaaaaaaaaaaaaaa.bbbb.cccc" }));
    const b = rateLimitKey(req({ Authorization: "Bearer zzzzzzzzzzzzzzzzzzzzzzzz.bbbb.cccc" }));
    assert.match(a, /^t:/);
    assert.notEqual(a, b);
    assert.ok(!a.includes("aaaa"), "the token itself is never used as the key");
    assert.equal(rateLimitKey(req({}, "10.0.0.7")), rateLimitKey(req({}, "10.0.0.7")));
    assert.match(rateLimitKey(req({}, "10.0.0.7")), /^ip:/);
  });
});
