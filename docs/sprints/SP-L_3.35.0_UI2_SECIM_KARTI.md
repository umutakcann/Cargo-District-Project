# SP-L · 3.35.0 (build 45) · UI-2: Bağlamsal seçim kartı
07.12.2026 · Kaynak plan: `docs/arastirma/RAKIP_ANALIZI_VE_GELISTIRME_PAKETI.md` (modül UI-2, bulgu 3 ve F003)

## İstek
"Global ölçekte, kurumsal bir şirket gibi çalışalım; UI-2'ye başlayalım."

## Ürün gereksinimi (PRD özeti)
| Alan | Karar |
|---|---|
| Sorun | Binaya dokununca 5–7 düğmelik yüzen sıra açılıyordu. Dikey 390 px ekranda depo menüsü ekrandan taşıyordu ("Kaldır" görünmüyordu). Şantiye ve şehir binaları doğrudan haritanın yarısını kaplayan bilgi panelini açıyordu. Kartta binanın adı ve durumu yoktu. |
| Hedef | Tek bakışta "bu ne, durumu ne, ne yapabilirim": başlık + tek satır durum + en çok 3 birincil eylem. |
| Desen kaynağı | Çiftlik/kasaba oyunlarındaki bağlamsal kart, Clash Royale'in net hiyerarşisi, Royal Match'in sıradaki adımı öne çıkarması (bkz. araştırma F003, F011). Görünüm kopyalanmadı; oyunun kendi paleti kullanıldı (#102C40 / #FFF5DC / #48E0CE). |
| Kapsam dışı | Yerleştirme önizlemesindeki etki rozeti. Kapsama ve yol bağlantısı yerleştirme çubuğunda zaten yazıyor; kâr tahmini simülasyonda olmayan bir sayı gerektirdiği için uydurulmadı. UI-4 katmanlarıyla birlikte ele alınacak. |

## Tasarım kuralları (kodda: `src/game/selectionCard.ts`)
1. **Birincil eylemler** (en çok 3): yapılabilir olan İçeri gir → Malzeme taşı → Yükselt (en çok 2 tane), sonra her zaman **Bilgi**.
2. Yapılabilir ana eylem yoksa ilk pasif aday birincilde kalır. Dokununca nedeni yazılır; pasiflik yalnız renkle değil, kesik çizgiyle de gösterilir.
3. **Diğer (⋯)**: Taşı / Döndür / Kaldır ve kalan işlemler. Her satırda bedel ya da iade, pasifse nedeni yazılı.
4. **Durum satırı** simülasyondan gelir (uydurma yok):
   - depo: stok ve araç sayısı;
   - konut: seviye ve sakin sayısı;
   - şantiye: malzeme ya da aşama;
   - market: bugünkü satış;
   - hizmet binası: hizmet verilen sakin sayısı.
5. **Yerleşim**:
   - 700 px'ten dar ekranda kart alt çubuğun hemen üstüne sabitlenir (başparmak bölgesi) ve kamera düğmeleri gizlenir.
   - Geniş ekranda kart, binanın yanında eski çakışma önleyici yerleşimle durur.
6. **Her bina önce kartla açılır**: şantiye ve şehir binaları da. Ayrıntılı panel "Bilgi" ile açılır. Görev, bildirim ve haberlerdeki "Göster" (`selectAndFocus`) ayrıntılı paneli yine doğrudan açar.
7. Dokunma hedefleri: birincil eylemler 56 px, ⋯ ve × 44 px, "Diğer" satırları 48 px yüksekliğinde.

## Ölçüm (tarayıcıda gözlendi; `tools/kanit/ui2_card.cjs`, aynı fikstür iki sürümde)
| Durum | 3.34.0 | 3.35.0 |
|---|---|---|
| Dikey 390×844, kendi depo | 6 düğme tek sırada; sağdakiler ekran dışında; ad ve durum yok | Kart 370×124: "Merkez Depo · Stok 40/60 · 1 araç" + İçeri gir / Yükselt / Bilgi |
| Dikey, şantiye | Ekranın yarısını kaplayan panel | Kart: "İnşaat · malzeme 0/16" + Malzeme / Bilgi |
| Dikey, oyuncu konutu | 5 düğme, ad yok | "Konut 1 · Seviye 1 · 0/14 sakin" + Yükselt / Bilgi; ⋯ altında Taşı $250, Döndür $150, Kaldır $270 iade |
| Yatay 896×414, konut | 5 düğmelik sıra | 248×124 kart; haritanın %92'si açık |
| Konsol hatası | 0 | 0 |

Ham ölçümler `docs/kanit/3.35.0/olcum_3.34.0.json` ve `olcum_3.35.0.json` dosyalarında. Görseller: `oncesi_sonrasi_dikey.png` ve `yeni_*.png`.

## Yerelleştirme
10 yeni anahtar (`sel.*`) TR ve EN olarak eklendi. Birim testi, her iki dilde ve iki tohumdaki her binada durum satırının tek satır, ≤48 karakter ve çevrilmiş olduğunu (anahtar sızıntısı yok) doğrular.

## Kalite güvencesi
- Birim: `tests/selcard335.test.ts`. Kapsadığı kurallar:
  - birincil/ikincil ayrımı ve en çok 3 birincil;
  - hiçbir işlem kaybolmuyor;
  - pasif aday kuralı;
  - durum satırı biçimi.
- Uçtan uca: `tests/e2e/v20_actions.py` yeni karta göre güncellendi. Taşı / Döndür / Kaldır artık "Diğer" altından açılıyor (`more()` yardımcısı). Diğer davranış kontrolleri değişmedi.
- Kayıt şeması değişmedi (SAVE_VERSION 15). Yeni kalıcı veri yok.

## Devir kaydı
| Alan | Kayıt |
|---|---|
| Tarih / sürüm | 07.12.2026 · 3.35.0 (build 45) · kayıt biçimi v15 (değişmedi) |
| İstek | Geliştirme paketinin ilk modülü UI-2: binaya dokununca bağlamsal seçim kartı. |
| Uygulanan roller | orchestrator → ürün (PRD) → geliştirici → test → reality-checker; ayrı ajan çalıştırılmadı, roller sırayla uygulandı |
| Değişen dosyalar | `src/game/selectionCard.ts` (yeni: eylem ayrımı + durum satırı) · `src/ui/ActionMenu.tsx` (kart) · `src/game/game.ts` (`select`: önce kart) · `src/game/actions.ts` (`hasActionMenu` > 0) · `src/ui/toy.css` (kart stili, dikeyde alta sabit) · `src/i18n/tr.ts`, `en.ts` (10 anahtar) · `tests/selcard335.test.ts` · `tests/e2e/v20_actions.py` (Diğer menüsü) · `tools/kanit/ui2_card.cjs` · sürüm dosyaları |
| Gerçekten çalıştırılan testler | `npx tsc --noEmit` → temiz · `npx vitest run` → 69 dosya / 479 test geçti · `tools/kanit/ui2_card.cjs` 3.34.0 ve 3.35.0'da → konsol hatası 0, ölçümler yukarıda · Python e2e 5 paket iki sürümde → v311_overlap geçti, diğer 4 paket iki sürümde aynı satırlarda kaldı (`docs/kanit/3.35.0/e2e_karsilastirma.txt`) |
| Çalıştırılmayanlar | Gerçek cihaz testi (cihaz yok). v20_actions'ın kart sonrası adımları kurulum hatası nedeniyle bu ortamda çalışamadı. |
| Test kısayolları | Kanıt betiği: öğretici kapatma, +20000 para, `sim.step` ile zamanı ileri sarma, konut yerini debug kancasıyla (`__cd.buildTileChanged`) bulma, şantiye malzemesini tamamlanmış sayma. Python e2e: bulut ortamında önceden kurulu Chromium'a yönlendiren `sitecustomize` ara katmanı (depoya eklenmedi). |
| Durum | kodda var · tarayıcıda gözlendi (Chromium, 896×414 ve 390×844) · cihazda doğrulanmadı |
| Açık riskler | Geniş ekranda kart artık 248 px genişliğinde; çok kalabalık sahnelerde çakışma önleyici yerleşim adayları azalabilir. Şehir binalarında ayrıntılı panel bir dokunuş uzaklaştı (bilinçli karar). QA-324-E2E: 4 Python paketi kuruluş akışına uyarlanmalı. |
| Sonraki iş | SOS-1: Günün Rotası paylaşım kartı + fotoğraf modu (araştırma bulgu 4; bizde yok, P0/P1). Paralelde QA-324-E2E. |
