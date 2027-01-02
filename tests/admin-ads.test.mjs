import test from "node:test";
import assert from "node:assert/strict";
import { normalizeAdPayload, isSafeAdUrl } from "../admin-ads.mjs";

test("ad payload trims text and preserves supported status and placement", () => {
  assert.deepEqual(normalizeAdPayload({
    title: "  Eğitim duyurusu  ",
    description: "  Yeni eğitim içerikleri  ",
    image_url: "https://example.com/banner.png",
    target_url: "https://example.com/course",
    placements: ["home", "studio"],
    status: "published"
  }), {
    title: "Eğitim duyurusu",
    description: "Yeni eğitim içerikleri",
    image_url: "https://example.com/banner.png",
    target_url: "https://example.com/course",
    placements: ["home", "studio"],
    status: "published"
  });
});

test("ad payload rejects invalid title, status, placement and unsafe URLs", () => {
  assert.throws(() => normalizeAdPayload({ title: "x" }), /reklam/i);
  assert.throws(() => normalizeAdPayload({
    title: "Geçerli başlık", description: "Açıklama",
    image_url: "javascript:alert(1)", target_url: "https://example.com",
    placement: "homepage", status: "published"
  }), /URL/i);
  assert.throws(() => normalizeAdPayload({
    title: "Geçerli başlık", description: "Açıklama",
    image_url: "https://example.com/a.png", target_url: "https://example.com",
    placements: ["footer"], status: "active"
  }), /durum|konum/i);
});

test("only absolute HTTP and HTTPS URLs are accepted", () => {
  assert.equal(isSafeAdUrl("https://example.com/ad"), true);
  assert.equal(isSafeAdUrl("http://example.com/ad"), true);
  assert.equal(isSafeAdUrl("javascript:alert(1)"), false);
  assert.equal(isSafeAdUrl("/relative/path"), false);
});

test("ad placements support multiple known sidebar pages and reject unknown pages", () => {
  const payload = normalizeAdPayload({
    title: "Sayfa reklamı",
    description: "Birden çok sayfada göster",
    image_url: "https://example.com/banner.png",
    target_url: "https://example.com",
    placements: ["home", "studio", "presentation"],
    status: "published"
  });
  assert.deepEqual(payload.placements, ["home", "studio", "presentation"]);
  assert.throws(() => normalizeAdPayload({
    title: "Geçersiz sayfa",
    image_url: "https://example.com/banner.png",
    target_url: "https://example.com",
    placements: ["not-a-page"],
    status: "published"
  }), /sayfa|konum/i);
});
