export function formatPdfPageProgress(pageNumber, pageCount) {
  const current = Math.max(0, Math.floor(Number(pageNumber) || 0));
  const total = Math.max(0, Math.floor(Number(pageCount) || 0));
  return "PDF sayfası hazırlanıyor: " + current + " / " + total;
}
