# Analiz, entegrasyon ve yayına alma raporu (3. kısım)

Bu belge, HabitFlow'un 3. kısmını anlatır: analiz uçları, demo verisi, frontend ile backend'in bağlanması ve projenin yayına alınması.

| | Adres |
|---|---|
| Site (Vercel) | https://habitflow-delta-ruby.vercel.app |
| API (Render) | https://habitflow-backend-whl2.onrender.com |
| Veritabanı | Neon (PostgreSQL) |

## 1. Genel yapı

```
Tarayıcı ──> Vercel (React sitesi)
   │
   └─ HTTPS + JWT ──> Render (Express API) ──> Neon (PostgreSQL)
```

Seri, XP, seviye ve içgörü kuralları `backend/src/lib/engine.js` dosyasındadır. Uçlar kullanıcının verisini veritabanından okur (`loadState`), hesabı bu saf fonksiyonlara yaptırır. Analiz sonuçları ayrıca saklanmaz, her istekte güncel veriden hesaplanır.

## 2. Analiz uçları

Önceden sabit örnek cevap dönen uçlar gerçek hesaplamaya geçirildi.

| Uç | Ne döner |
|---|---|
| `GET /api/analytics/weekly` | Haftalık tamamlama özeti |
| `GET /api/analytics/monthly` | Aylık tamamlama özeti, alışkanlığa ve haftanın gününe göre dağılım |
| `GET /api/analytics/heatmap` | Etkinlik ısı haritası |
| `GET /api/analytics/insights` | Akıllı içgörüler (en güçlü alışkanlık, en iyi gün vb.) |
| `GET /api/wrapped/weekly` | Haftalık özet hikâyesi |
| `GET /api/moods/links` | Alışkanlık ile ruh hali ilişkisi |
| `GET /api/leaderboard/weekly` | Haftalık sıralama |

Isı haritasında tek istekte en fazla 731 gün istenebilir. Sınır olmasaydı çok geniş bir tarih aralığı sunucuyu uzun süre meşgul edebilirdi.

### Ruh hali bağlantıları
Bir alışkanlığın yapıldığı günlerdeki ortalama ruh hali, yapılmadığı günlerdekiyle karşılaştırılır. Bu bir ilişki gösterir, neden-sonuç kanıtlamaz. Kurallar: `docs/ALGORITHMS.md`, bölüm 7.

### Sıralama
- Son 7 günde kazanılan XP toplanır.
- İlk 20 kişi listelenir. Kullanıcı daha aşağıdaysa kendi satırı da eklenir.
- Demo hesabı gerçek kullanıcıların sıralamasına girmez. Demo kullanıcısı örnek rakipler görür.

## 3. Demo hesabı

"Canlı demoyu dene" düğmesi (`POST /api/auth/demo`) ortak demo hesabını her girişte 90 günlük yeni bir geçmişle sıfırlar.

- Geçmiş, uygulamanın kullandığı kurallarla gün gün oynatılır. Bu yüzden XP, seri ve rozetler birbiriyle tutarlıdır.
- Rastgelelik sabit bir başlangıç değeri kullanır, sonuç öngörülebilirdir.
- Kod: `backend/src/lib/seed.js`.

Hesap ortak olduğu için aynı anda demoya giren iki kişi birbirinin verisini sıfırlar.

## 4. Testler

| Kısım | Test sayısı |
|---|---|
| Backend | 43 (kimlik 8, alışkanlık 13, özellikler 11, analiz 11) |
| Frontend | 28 |

Backend testleri gerçek bir PostgreSQL veritabanında çalışır.

> **Dikkat:** `backend/` içindeki `npm test`, bağlandığı veritabanındaki bütün tabloları siler. `TEST_DATABASE_URL` her zaman ayrı ve boş bir veritabanını göstermelidir.

Bunlara ek olarak uçtan uca bir kontrol yapıldı: yayındaki API'de demo hesabıyla, ayrı bir yerel kopyada da yeni hesaplarla. Aynı anda 8 kez tamamlama (XP bir kez verilir), geri alma, hatalı girişler, başka kullanıcının verisine erişim ve gece yarısı tarih farkı denendi. Sayfalar telefon boyutunda, karanlık modda ve İngilizce olarak da açıldı.

Yayındaki sitede elle denenenler: kayıt olma, başlangıç paketinden alışkanlık ekleme, alışkanlık tamamlama, sayfa yenilenince verinin kalması, demo girişi, Analiz, Ruh Hali Lab, Sıralama, Haftalık Özet ve Rapor sayfaları.

## 5. Yayına alma adımları

1. **Neon:** Veritabanı oluşturulur, tablolar `npm run db:init` ile bir kez kurulur.
2. **Render:** `main` dalından bir web servisi açılır. Kök klasör `backend`, derleme `npm install`, başlatma `npm start`.
   Ortam değişkenleri: `DATABASE_URL`, `DB_SSL=true`, `JWT_SECRET`, `CORS_ORIGIN`.
3. **Kontrol:** `/health` adresi `{"ok":true}` dönmelidir.
4. **Vercel:** Kök klasör `frontend`, derleme `npm run build`, çıktı `dist`. API adresi `frontend/.env.production` dosyasından gelir.
5. `main` dalına birleştirilen her değişiklikte Vercel siteyi yeniden yayınlar.

Şifreler ve gizli anahtarlar depoya konmaz, yalnızca Render ayarlarında ve yerel `.env` dosyasında durur. `VITE_` ile başlayan değerler tarayıcıya gittiği için oraya gizli bilgi yazılmaz.

## 6. Karşılaşılan sorunlar ve çözümler

| Sorun | Çözüm |
|---|---|
| Yayındaki site, `.env.production` dosyasına rağmen örnek veriyle çalışıyordu. Vercel'deki ortam değişkeni dosyadaki değeri eziyordu. | Örnek veri modu yalnızca yerel geliştirmede açılabilir hale getirildi. Yayın sürümü her zaman gerçek API'yi kullanır (`frontend/src/services/api.js`). |
| Tarayıcı, başka adresteki API'ye yapılan istekleri varsayılan olarak engeller. | Site adresi `CORS_ORIGIN` değişkenine eklendi. Diğer adreslere izin verilmez. |
| Neon'un verdiği bağlantı adresindeki `channel_binding` parametresi. | Parametre Render'daki `DATABASE_URL` değerinden çıkarıldı. |
| İstek sınırı IP adresi başına sayılıyordu. Aynı ağdaki bir sınıfta 10 kayıttan sonra yeni kayıt engellenirdi. | Genel sınırlar yükseltildi. Girişte artık yalnızca hatalı şifre denemeleri sayılır (15 dakikada 10). |
| Demo verisini üretmek yaklaşık 1,5 saniye sürüyor ve bir testi zaman aşımına düşürüyordu. | Tarih fonksiyonları hızlandırıldı, süre yaklaşık 0,3 saniyeye indi. |

## 7. Bilinen sınırlar

- Render'ın ücretsiz planında API bir süre kullanılmayınca uyur. Sonraki ilk istek bir dakikayı bulabilir. Sunumdan önce siteyi bir kez açmak yeterlidir.
- Render'ın güvenlik duvarı, veritabanı saldırısına benzeyen metinleri (örneğin bir SQL komutu) uygulamaya ulaşmadan reddeder. Normal metinler etkilenmez.
- Vercel'in önizleme adresleri `CORS_ORIGIN` listesinde olmadığı için API'ye bağlanamaz. Deneme, asıl site adresinde yapılmalıdır.
- `backend/src/stubs/` klasöründeki eski örnek cevaplar artık kullanılmıyor.
