# Muayene Hatırlatıcı (KKTC)

Kuzey Kıbrıs'ta **özel binek araç, motosiklet, hibrit ve elektrikli araç** sahipleri için ücretsiz muayene dönemi hatırlatma sistemi. Resmî duyurulardaki önek–tarih pencerelerini kullanır; abonelere e-posta ve Telegram üzerinden pencere yaklaşırken haber verir.

> Bu proje resmî bir kurum hizmeti değildir. Tek doğruluk kaynağı ilgili kurumların yayımladığı duyurulardır; bağlantılar her sayfada yer alır.

## Neler var?

- **Önekle sorgulama:** Plakanın tamamı değil yalnızca öneki sorulur (ör. `K`, `DM`, `NA`). URL'de ve veritabanında plakanın tamamı tutulmaz.
- **Abonelik:** E-posta (çift onay bağlantısı) veya Telegram (`/start <bağlantı belirteci>`). Onay öncesi mesaj gönderilmez.
- **Takvime ekleme:** Sonuç sayfasından muayene penceresi tek dokunuşla Google Takvim'e veya `.ics` dosyası olarak telefon takvimine (Apple, Samsung vb.) eklenebilir. Hesap veya e-posta doğrulaması gerekmez; etkinlik tüm gün sürer ve 14 gün önce, başlangıç günü ile bitmeden 3 gün önce hatırlatma alarmları içerir.
- **Yönetim bağlantısı:** Abone, imzalı bağlantı üzerinden araçlarını görür, tek tek kaldırır veya tümünü durdurur. Her e-postada tek tıkla çıkış başlığı (`List-Unsubscribe`) vardır.
- **Hatırlatmalar:**
  - Yeni duyuru yayımlandığında eşleşen öneklere **duyuru** mesajı (yalnızca duyurudan önce etkinleşmiş aboneliklere),
  - Pencere başlangıcından **14 gün önce**,
  - Pencere **açıldığı gün**,
  - Pencere bitiminden **3 gün önce**.
- **Düzeltilmiş duyurular:** Yeni duyuru **yeni sürüm** olarak girilir. Sürüm 2+ yayımlandığında yalnızca tarihi değişen veya yeni eklenen öneklere güncelleme, listeden çıkarılan öneklere "artık listelenmiyor" mesajı gider; değişmeyenler mesaj almaz.
- **Belirsizlik ilkesi:** Henüz resmî duyurusu olmayan dönemler/önekler için tarih gösterilmez; "yeni duyuru bekleniyor" durumunda kalır. Ticari, kiralık, taksi, kamyonet vb. araç gruplarına özel araç tarihleri gösterilmez.
- **Yönetim paneli:** Duyuru ekleme, metinden pencere ayrıştırma, taslak/yayımlama, düzeltme sürümü, arşivleme, mesaj günlüğü ve başarısız gönderimi yeniden deneme.

## Teknolojiler

- Next.js 16 (App Router, TypeScript, React 19), Tailwind CSS v4
- Drizzle ORM + PostgreSQL (üretim) / PGlite (yerel geliştirme, `.data/pglite`)
- E-posta: Brevo (ücretsiz katman) veya Resend; geliştirmede `console`
- Telegram Bot API (webhook)
- Vercel Cron (günlük tetikleme)
- Vitest + ESLint

## Yerel kurulum

Gereksinimler: Node.js 20+, pnpm.

```bash
pnpm install
cp .env.example .env.local   # değerleri doldurun
pnpm db:migrate              # tabloları oluşturur (.data/pglite)
pnpm db:seed                 # 2025–2026 ve 2026–2027 resmî duyurularını yükler
pnpm dev                     # http://localhost:3000
```

Yerelde `DATABASE_URL` boş bırakılırsa PGlite kullanılır. `.env.local` içindeki geliştirme değerleriyle yönetim paneli: `http://localhost:3000/admin` (`ADMIN_EMAIL` / `ADMIN_PASSWORD`).

### Ortam değişkenleri

| Değişken | Açıklama |
| --- | --- |
| `APP_URL` | Sitenin dışarıdan erişilebilen adresi (sonda `/` olmadan). Bağlantılar ve Telegram webhook adresi için kullanılır. |
| `TOKEN_SECRET` | Abonelik/yönetim/çıkış bağlantılarını ve yönetici çerezini imzalayan gizli değer (en az 16, önerilen 32+ rastgele karakter). |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Tek yönetici hesabı. |
| `CRON_SECRET` | `/api/cron/reminders` için `Authorization: Bearer <değer>`. Vercel Cron bu başlığı otomatik gönderir. |
| `DATABASE_URL` | PostgreSQL bağlantısı. Boşsa yerelde PGlite; üretimde zorunlu. |
| `EMAIL_PROVIDER` | `brevo`, `resend` veya `console`. |
| `EMAIL_FROM` | Gönderici adı ve adresi, ör. `Muayene Hatırlatıcı <merhaba@alanadiniz>` |
| `BREVO_API_KEY` / `RESEND_API_KEY` | Seçilen sağlayıcının API anahtarı. |
| `TELEGRAM_BOT_TOKEN` | BotFather'dan alınan belirteç. |
| `TELEGRAM_BOT_USERNAME` | Bot kullanıcı adı (`@` olmadan). Bağlantı üretimi için gerekir. |
| `TELEGRAM_WEBHOOK_SECRET` | Webhook isteğini doğrulayan gizli değer (`X-Telegram-Bot-Api-Secret-Token`). Üretimde zorunlu. |
| `CONTACT_EMAIL` | (İsteğe bağlı) Sayfalarda gösterilecek iletişim adresi. |

## Komutlar

```bash
pnpm dev                 # geliştirme sunucusu
pnpm build               # üretim derlemesi
pnpm start               # üretim sunucusu
pnpm lint                # ESLint
pnpm typecheck           # TypeScript denetimi
pnpm test                # Vitest (PGlite bellek içi veritabanı ile)
pnpm db:generate         # şema değişikliğinde Drizzle göçü üretir
pnpm db:migrate          # göçleri uygular
pnpm db:seed             # resmî duyuru tohumlarını ekler (var olanları atlar)
pnpm db:reset            # yalnızca geliştirme: tüm verileri siler
pnpm telegram:webhook    # Telegram webhook adresini ayarlar (HTTPS APP_URL gerekir)
pnpm exec tsx scripts/run-reminders.ts --date=2027-07-19   # işi elle çalıştır
```

## Yönetim paneli

`/admin` altında:

- **Genel bakış:** aktif duyurular, abone/abonelik sayıları, son gönderimler.
- **Duyurular:** yeni duyuru ekleme; pencere metni şu biçimdedir:

  ```text
  02/08/2027 - 10/08/2027
  K L M N P R S

  # yorum satırı
  11/08/2027 - 19/08/2027
  DM DN DP
  ```

  `GG/AA/YYYY` veya `YYYY-MM-DD` kabul edilir; önekler satır sonunda virgülle de yazılabilir.
- **Yayımlama / düzeltme:** Taslak önce kontrol edilir. Resmî duyuru düzeltildiyse "yeni sürüm taslağı" oluşturulup tarihler güncellenir ve yayımlanır. Yeni sürümde resmî yayım tarihi uydurulmaz (`publishedOn` boş kalır).
- **Mesajlar:** tüm gönderim kayıtları; başarısız olanlar tek tek yeniden denenebilir. Başarısız mesajlar günlük iş tarafından otomatik tekrarlanmaz, yönetici denetimi bekler.

## Ücretsiz yayına alma önerisi (Vercel + Neon + Brevo)

1. **Veritabanı:** Neon (veya benzeri) ücretsiz PostgreSQL oluşturun, `DATABASE_URL` değerini ayarlayın.
2. **E-posta:** Brevo ücretsiz hesabında gönderici alan adını/adresini doğrulayın, `BREVO_API_KEY` ve `EMAIL_FROM` değerlerini girin, `EMAIL_PROVIDER=brevo` yapın.
3. **Vercel:** Projeyi içe aktarın. Ortam değişkenlerini (tüm tablo + `APP_URL=https://alanadiniz`) ekleyin. Göçleri uygulamak için bir kez `pnpm db:migrate` ve `pnpm db:seed` komutlarını üretim `DATABASE_URL` ile çalıştırın (ör. yerelden veya CI adımından).
4. **Cron:** `vercel.json` içindeki zamanlama `0 5 * * *` (UTC) = Kıbrıs saatiyle yaklaşık 07:00–08:00. Vercel Hobby planında cron zamanlaması bir saatlik pencere içinde tetiklenebilir; sistem aynı gün için mükerrer mesaj göndermez. `CRON_SECRET` tanımlıysa uç nokta yalnızca doğru `Authorization: Bearer` başlığıyla çalışır.
5. **Telegram (isteğe bağlı):** BotFather ile bot oluşturun, `TELEGRAM_BOT_TOKEN` ve `TELEGRAM_BOT_USERNAME` girin, rastgele bir `TELEGRAM_WEBHOOK_SECRET` seçin, HTTPS `APP_URL` ile `pnpm telegram:webhook` çalıştırın. Kullanıcılar `/start`, `/aboneliklerim`, `/dur` komutlarını kullanabilir; gruplarda çalışmaz.

## Hatırlatma mantığı ve mükerrerlik

- Kampanya anahtarları: `announce:{duyuruId}:{pencereId}`, `start-14:...`, `open:...`, `last-days:...`, `removed:{duyuruId}`. Doğrulama/karşılama gibi işlemsel mesajlar rastgele ek alır.
- Her gönderim `deliveries` tablosuna yazılır; günlük iş daha önce oluşturulmuş kayıtları aday üretiminde dikkate alır, veritabanındaki tekil indeks eşzamanlı çalışmalara karşı ikinci güvencedir.
- Aynı gün etkinleştirilen abonelik o günün zamanlanmış hatırlatmasını almaz; karşılama mesajı yeterlidir. Kaçırılan geçmiş tarihler geriye dönük gönderilmez.
- Abone kimliği: e-posta adresi (küçük harfe normalize) veya Telegram sohbet kimliği. Bir kişi birden fazla öneke abone olabilir.

## Veri kaynağı ve uyarılar

- `src/lib/data/private-schedule.ts` yalnızca **özel araçlar (D bölümü)** için resmî duyuru verilerini içerir: 2026–2027 dönemi 8 pencere/145 önek, 2025–2026 dönemi 8 pencere/148 önek.
- Kaynak PDF'ler taranmış/OCR metinlerdir; yanlış okunmuş önek veya tarih riskine karşı her yeni duyuru yönetim panelinde insan tarafından kontrol edilmelidir. Uygulama önekleri ve tarihleri resmî kaynaktan aktarıldığı şekliyle saklar.
- Resmî yayım günü doğrulanamadığı için tohum duyurularda `publishedOn` boştur (`null`); arayüzde yayım günü gösterilmez, kaynak bağlantısı gösterilir.
- 2027 sonrası (ör. 2028 önekleri) duyuru yayımlanana kadar "yeni duyuru bekleniyor" durumundadır.
- Gizlilik: plakanın tamamı istenmez; e-posta/Telegram bilgileri yalnızca hatırlatma amacıyla tutulur, üçüncü taraflarla paylaşılmaz. Çıkış bağlantısı her zaman erişilebilirdir.

## Proje yapısı

```text
src/app/(site)/...       genel sayfalar (sorgulama, doğrulama, yönetim, çıkış, gizlilik)
src/app/admin/(panel)/   yönetim paneli
src/app/actions/         sunucu eylemleri
src/app/api/             cron, telegram webhook, unsubscribe, health
src/lib/domain/          tarih, plaka, pencere metni ayrıştırma
src/lib/services/        bildirim, abonelik, telegram, hatırlatma, yönetim mantığı
src/lib/channels/        e-posta/Telegram gönderimi ve şablonlar
src/lib/db/              Drizzle şeması ve bağlantı yönetimi
drizzle/                 SQL göçleri
scripts/                 tohumlama, göç, webhook, hatırlatma betikleri
tests/                   Vitest testleri
```
