import assert from "node:assert/strict";
import test from "node:test";
import { visitorAddress } from "../lib/visitor-address.ts";

const address = headers => visitorAddress(new Headers(headers));

test("visitors behind Cloudflare are told apart", () => {
  assert.equal(address({ "x-forwarded-for": "198.51.100.1, 172.64.0.9", "cf-connecting-ip": "198.51.100.1" }), "198.51.100.1");
  assert.equal(address({ "x-forwarded-for": "198.51.100.2, 172.64.0.9", "cf-connecting-ip": "198.51.100.2" }), "198.51.100.2");
  assert.equal(address({ "x-forwarded-for": "2606:4700::1", "cf-connecting-ip": "2001:db8::7" }), "2001:db8::7");
  assert.equal(address({ "x-forwarded-for": "::ffff:172.64.0.9", "cf-connecting-ip": "198.51.100.1" }), "198.51.100.1");
});
test("a direct visitor cannot choose their address", () => {
  assert.equal(address({ "x-forwarded-for": "10.0.0.1, 203.0.113.5", "cf-connecting-ip": "198.51.100.1" }), "203.0.113.5");
  assert.equal(address({ "x-forwarded-for": "172.64.0.9, 203.0.113.5", "cf-connecting-ip": "198.51.100.1" }), "203.0.113.5");
  assert.equal(address({ "x-forwarded-for": "203.0.113.5", "x-bridgeway-visitor": "198.51.100.1" }), "203.0.113.5");
});
test("a bad or missing address is not passed on", () => {
  assert.equal(address({}), null);
  assert.equal(address({ "x-forwarded-for": "unknown", "cf-connecting-ip": "198.51.100.1" }), null);
  assert.equal(address({ "x-forwarded-for": "172.64.0.9", "cf-connecting-ip": "nonsense" }), "172.64.0.9");
});
