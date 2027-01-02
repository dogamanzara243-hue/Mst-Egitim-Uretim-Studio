import test from "node:test";
import assert from "node:assert/strict";
import { buildVideoArchiveId, validateVideoBlob, createVideoArchiveRecord } from "../video-archive.mjs";

test("isolates each user's video archive on the same device", () => {
  assert.notEqual(buildVideoArchiveId("user-a", "video-1"), buildVideoArchiveId("user-b", "video-1"));
  assert.equal(buildVideoArchiveId("user-a", "video-1"), "user-a::video-1");
});

test("rejects empty or non-video blobs", () => {
  assert.equal(validateVideoBlob(new Blob([], { type: "video/webm" })), false);
  assert.equal(validateVideoBlob(new Blob(["x"], { type: "text/plain" })), false);
  assert.equal(validateVideoBlob(new Blob(["video"], { type: "video/webm" })), true);
});

test("creates safe archive metadata without losing the video blob", () => {
  const blob = new Blob(["video"], { type: "video/webm" });
  const record = createVideoArchiveRecord({
    userId: "user-a", title: "  Eğitim / Video  ", blob,
    source: "studio", createdAt: 1234
  });
  assert.equal(record.id, "user-a::1234");
  assert.equal(record.title, "Eğitim / Video");
  assert.equal(record.blob, blob);
  assert.equal(record.source, "studio");
  assert.equal(record.createdAt, 1234);
});
