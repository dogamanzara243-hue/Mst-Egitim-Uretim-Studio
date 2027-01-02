// Best-effort cleanup for MediaRecorder instances when rendering exits early.
export function stopRecorderSafely(recorder) {
  if (!recorder || recorder.state === "inactive" || typeof recorder.stop !== "function") return false;
  try {
    recorder.stop();
    return true;
  } catch {
    // Cleanup must never replace the original rendering error.
    return false;
  }
}
