# Oyuncu testi planı: Bölüm 1 · Yeni Mahalle ve Bölüm 2 · Nehir Mahallesi

Amaç, oyunu ilk kez gören 5–10 kişinin açıklama yapılmadan Bölüm 1'i oynamasını gözlemek ve şu soruları yanıtlamak:
- Neyi bulamıyorlar?
- Nerede bekliyorlar?
- Köprüyü açmak istiyorlar mı?

Bu test yapılmadan oyuncuların oyunu sevdiği, elde tutmanın yükseldiği veya gelir potansiyeli doğrulandı denemez.

## Hazırlık
- **Cihaz:** Katılımcının kendi telefonu (Android veya iPhone), yatay tutuş. Mümkünse 2–3 kişi tablet veya PC'de oynasın.
  Tarayıcı sürümü de olur; gerçek telefonda test edildiğini not edin.
- **Sürüm:** v1.7. Ayarlar varsayılan, reklamlar test modunda, ses açık.
- Yeni oyunla başlanır.
- **Süre:** En çok 35 dakika oyun ve 5 dakika kısa görüşme.
- **Kayıt:** Ekran kaydı (izinle) ve gözlemcinin zaman damgalı notları. Gerekirse sesli düşünme ("aklından geçeni söyle").
- **Gözlemci kuralı:** Soruya cevap verilmez, yönlendirme yapılmaz. Oyuncu 3 dakika tamamen takılırsa tek bir ipucu
  verilir ve not edilir.

## Görev: tek cümle
> "Bu bir şehir kurma ve teslimat oyunu. Oyna ve ne yapmak istediğini sesli söyle."

## Gözlem formu (her katılımcı için)
| # | Gözlem | Ölçüm |
|---|---|---|
| 1 | Yol aracını buldu mu? | Süre (sn) · yardım gerekti mi · "Göster" düğmesini kullandı mı |
| 2 | İlk yolu çizebildi mi? | Deneme sayısı · kırmızı önizlemeyi ve nedeni anladı mı |
| 3 | İlk binayı yerleştirebildi mi? | Süre · döndürmeyi buldu mu · giriş okunu anladı mı |
| 4 | Malzemenin nereden geldiğini anladı mı? | Kendi sözleriyle açıklaması ("depodan", "tesisten" vb.) |
| 5 | "Malzeme taşı" düğmesini buldu mu? | Süre |
| 6 | Konut kartındaki "market yok" mesajını fark etti mi? | Evet/hayır · market kurmaya karar verdi mi |
| 7 | Dağıtım hattını kurabildi mi? | Süre · formda takıldığı alan (kaynak, araç, eşik) |
| 8 | Sıradaki hedefini biliyor mu? | Rastgele 2 anda "şu an ne yapmaya çalışıyorsun?" sorusunun cevabı (oyun sonrası videodan) |
| 9 | Nerede bekledi / sıkıldı? | 20 sn'den uzun etkileşimsiz aralıkların zamanı ve nedeni |
| 10 | Köprüyü açmak istedi mi? | Köprüye dokundu mu · başlattı mı · tamamladı mı |
| 11 | Para sıkıntısı yaşadı mı? | Nakdin ₺500 altına indiği an · iflas uyarısı |
| 12 | Hata veya kafa karıştıran an | Serbest not |

Oyun içi ölçüm olayları, yalnızca yerel analitikte ve izinle (`AnalyticsService`):
`first_road_built`, `construction_completed`, `chapter_task` (görev ve dakika), `line_created`, `first_delivery_completed`.

## Kısa görüşme (5 dk)
1. Oyunda ne yapıyordun? (vaadi anlamış mı)
2. En zor veya en sıkıcı an neydi?
3. En keyifli an neydi?
4. Kamyonların taşıdığı malzemenin şehre etkisini gördün mü?
5. Bölüm bitmeseydi devam etmek ister miydin? (1–5)
6. Köprünün karşısında ne olduğunu merak ettin mi?

## Başarı ölçütleri (karar için)
- İlk yol 2 dakikadan kısa sürede çizilmeli (katılımcıların en az %80'i).
- Dağıtım hattı yardımsız kurulmalı (en az %60).
- Bölüm 35 dakikada tamamlanmalı (en az %50). Ortanca süre kaydedilir; 20–30 dk hedefi bu sayıyla karşılaştırılır.
- "Sıradaki hedef" sorusuna doğru cevap (en az %80).
- 20 sn'den uzun bekleme aralığının nedeni not edilir; en sık iki neden bir sonraki turda düzeltilir.

## Sonuç tablosu
| Katılımcı | Cihaz | İlk yol (sn) | İlk bina (sn) | Hat (dk) | Köprü (dk) | Takıldığı yer | Devam isteği (1–5) |
|---|---|---|---|---|---|---|---|
| P1 | | | | | | | |


## Bölüm 2 · Nehir Mahallesi (ikinci oturum, v1.7)
Bölüm 1'i bitiren katılımcıyla ayrı oturum (en çok 40 dk) veya Bölüm 2 başında hazırlanmış kayıtla.

| # | Gözlem | Ölçüm |
|---|---|---|
| 13 | Köprüden sonra yeni hedefi buldu mu? | Görev çipini/Göster'i kullandı mı · süre |
| 14 | İnşa kataloğunda Hizmet sekmesini buldu mu? | Süre · kilitli seçeneğin nedenini okudu mu |
| 15 | Kapsama önizlemesini anladı mı? | Parkı/okulu konutlara yakın koydu mu · "kapsama: N konut" sayısını kullandı mı |
| 16 | "Neden gelişmiyor?" listesini kullandı mı? | Eksik hizmeti listeden kurdu mu |
| 17 | Şehir marketi boşalınca ne yaptı? | Kendi marketini kurdu mu · hattı kurabildi mi |
| 18 | Eğlence merkezinin tedarik istediğini anladı mı? | Hat kurdu mu · bilet gelirini fark etti mi |
| 19 | Depo kararında neyi seçti, neden? | Seçim · gerekçe (kendi sözleriyle) |
| 20 | Geri almayı kullandı mı? | Kaç kez · reddedildiğinde nedeni anladı mı |
| 21 | Yangın olduysa ne yaptı? | İtfaiye kurdu mu · onardı mı |
| 22 | Nehir Meydanı açıldığında tepki | Fark etti mi · devam isteği (1–5) |

Ek başarı ölçütleri: Hizmet sekmesi yardımsız bulunmalı (%80); ilk Bahçeli konut yardımsız oluşmalı (%60);
Bölüm 2 ortanca süresi kaydedilir (hedef süre iddia edilmez, yalnızca ölçülür).

## Ek: v1.8 Paket 1 (mahalle kimliği, haritada hat, dönüş yükü)
Bölüm 1 tamamlanmış bir kayıtla 15 dakika. Görev: "Mahallene bir karakter kazandır."
Gözlenecekler (zaman damgalı):
- Hat aracını ilk kez bulma süresi (İnşa → Lojistik veya Filo → Hatlar) ve ilk dokunuşun nereye yapıldığı.
- Kaynak → hedef sırası anlaşılıyor mu; geçersiz dokunuşta neden okunuyor mu?
- Önizlemedeki kapasite/gider/varsayım satırı okunuyor mu, güven veriyor mu? ("Bu sayılar sana ne söylüyor?")
- Taze gıda ile işlenmiş gıdanın farkı anlaşılıyor mu; gastronomi ile turizm arasında bilinçli seçim yapılıyor mu?
- Dönüş yükü açılıyor mu; "gecikme riski" anlaşılıyor mu; koli yığını fark ediliyor mu?
- Kimlik oluştuğunda (etiket, süsler, bildirim) oyuncu bunu kendi kararına bağlıyor mu?
Bu sorular yanıtlanmadan Paket 1'in "anlaşılır" olduğu iddia edilmez.
