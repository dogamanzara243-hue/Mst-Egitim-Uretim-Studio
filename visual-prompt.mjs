const clean = value => String(value ?? '').replace(/\s+/g, ' ').trim();

export function buildVisualPrompt({
  heading = '',
  narration = '',
  visualDirection = '',
  aspectRatio = '16:9'
} = {}) {
  const title = clean(heading) || 'Eğitim sahnesi';
  const body = clean(narration);
  const direction = clean(visualDirection) || 'Ana kavramı sade bir şema ile açıkla.';
  const ratio = clean(aspectRatio) || '16:9';

  return [
    'Türkçe kurumsal eğitim videosu için tek sahnelik, profesyonel ve okunaklı bir eğitim infografiği oluştur.',
    'SAHNE BAŞLIĞI: ' + title,
    body ? 'SAHNENİN ANLAMI: ' + body : '',
    'GÖRSEL YÖN: ' + direction,
    'FORMAT: ' + ratio + ' oranında kompozisyon. Mobil ekranda da okunabilecek büyük tipografi, dengeli boşluklar, sade arka plan ve net görsel hiyerarşi kullan.',
    'TASARIM: Tutarlı kurumsal eğitim dili, az sayıda renk, anlaşılır semboller, kısa Türkçe etiketler. Gereksiz metin ve dekoratif kalabalık kullanma.',
    'DOĞRULUK: Yalnızca verilen metinde desteklenen kavramları göster. İçerikte bulunmayan teknik değer, standart, ekipman özelliği, güvenlik iddiası veya uygulama adımı ekleme. Metin belirsizse ayrıntı uydurmak yerine kavramsal ve nötr bir görsel hazırla.',
    'ÇIKTI: Tek bir temiz görsel; kolaj, filigran, sahte logo veya okunaksız küçük yazı olmasın.'
  ].filter(Boolean).join('\n\n');
}
