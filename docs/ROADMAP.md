# Yol haritası (v1.8 · "Teslimatların şehrin geleceğini şekillendiriyor")

> **Güncel ürün yol haritası (3.40.2):** `docs/arastirma/RAKIP_ANALIZI_VE_GELISTIRME_PAKETI.md` §4 (24 modül) ve `docs/arastirma/SHIPPING_MANAGER_ANALIZI_VE_GELISTIRME_RAPORU.md`. Bu dosya v1.8 dönemi paket planının arşividir.

Her paket ancak arayüzden erişilebilir, simülasyonda gerçek etkisi olan, kayıtla korunan ve testi olan hâliyle eklenir.
Boş düğme veya menü olarak önceden eklenmez. Bir paket doğrulanmadan sonrakine geçilmez.

## Yapılan
| Sürüm | Paket | Kapsam |
|---|---|---|
| v1.8 | **Paket 1: mahalle kimliği + haritada hat + dönüş yükü** | Bir mahallede (iki mahalle de destekli) iki uzmanlık: gastronomi (taze gıda) ve turizm (park + eğlence tedariki); dokunarak hat kurma, önizleme ve varsayımlar, renkli/gizlenebilir hatlar; tek dönüş yükü türü: marketten/eğlence merkezinden ambalaj → depoda geri dönüşüm |
| v1.7 | Bölüm 2 · Nehir Mahallesi, 6 hizmet yapısı, trafik kapasitesi | (bkz. CHANGES_v1.7.md) |

## Sıradaki paketler (brif sırası; uygulanmadı)
| Sıra | Paket | Kapsam | Ön koşul |
|---|---|---|---|
| 0 | **Oyuncu testi** | Paket 1 için 5–10 kişiyle: kimlik anlaşılıyor mu, hat aracı ilk denemede bulunuyor mu, dönüş yükü tahmini güven veriyor mu | — |
| 2 | **Dönüş yükü genişlemesi** | İşletmeden iade ürün, inşaattan geri kazanılabilir malzeme; birden çok aday yük arasında seçim | Paket 1 |
| 3 | **Döngüsel şehir ekonomisi** | Toplama merkezi (yerleştirilebilir), ambalajın işlenip belirli üretimlerde kullanılması; toplama/taşıma/işleme maliyeti; birikim/temizlenme görseli (bugünkü koli yığınının genişlemesi) | Paket 2 |
| 4 | **Turizm ve üretim/ticaret kimlikleri** | Üretim bölgesi (malzeme ve üretim bağlantıları), ticaret bölgesi (paket dağıtımı); kimliğe bağlı fırsatlar | Paket 1 |
| 5 | **Oyuncunun hazırladığı etkinlikler** | Festival, gece pazarı, fuar: alan seçimi, ihtiyaçların önceden görünmesi, tedarik hazırlığı; oyuncu hazır olunca başlar (saat zorunluluğu yok) | Kimlikler |
| 6 | **Hava kargo** | Terminal + tek dış rota: kamyon → terminal → uçuş kapasitesi/maliyeti/hareket zamanı → varış; ithal yükün son müşteriye kamyonla taşınması; kayıt/yükleme yükü çoğaltmaz | Paket 1 hatları |
| 7 | **Şehir içi dağıtım merkezleri** | Büyük kamyon → mahalle girişindeki merkez → küçük araç; doğrudan ve aktarmalı dağıtım karşılaştırması | Hava kargo veya Paket 1 |
| 8 | **Trafik açıklaması (devam)** | v1.7 trafik modeline oyuncu kamyonlarının katılması, darboğaz raporu, yükseltmenin ölçülmüş etkisi; sivil araçlar hesaba katılmaz (yalnızca görsel, bugünkü gibi) | — |
| 9 | **Büyük projeler** | Merkez istasyon, sahil pazarı, hava kargo merkezi: çok aşamalı, farklı malzemeler, seçime göre farklı avantaj | Kereste/çelik malzeme |
| 10 | **Operasyon danışmanı** | Kurallara dayalı, gerçek simülasyon verisinden kısa öneriler; öneri ilgili yere götürür ve dayandığı veriyi gösterir; harici YZ servisi yok | Paket 1 verileri |
| 11 | **Deneme planı modu** | Duraklatılmışken yol/bina planı; toplam maliyet, bağlantı ve eksik koşullar; onayda yeniden kontrol; kesin trafik/kâr tahmini gösterilmez | Geri alma (var) |
| 12 | **Gelişim hikâyesi ve fotoğraf modu** | Dönüm noktaları, hafif zaman çizelgesi, arayüzsüz fotoğraf; depolama sınırlı | — |
| 13 | **Gerçek cihaz testi ve yayın** | Android/iOS cihazlarda FPS, bellek, pil; mağaza hesapları; gerçek reklam/satın alma doğrulaması | Mağaza hesapları |

## Gelir modeli
Mahalle mimari temaları, araç/uçak kaplamaları, festival dekor setleri, depo/terminal cepheleri ve fotoğraf çerçeveleri ancak
içerik hazır olunca satılır; satın almadan önce önizlenir ve kayıtla korunur. Yol, hat, dönüş yükü, temel hizmetler, danışman,
kayıt ve şehir büyümesi ücretsiz kalır. v1.8'de yeni satılık içerik eklenmedi (mevcut: araç kaplamaları ve depo cepheleri).
