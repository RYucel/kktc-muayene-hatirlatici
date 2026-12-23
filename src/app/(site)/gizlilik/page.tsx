import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft, Database, LockKeyhole, Mail, ShieldCheck } from "lucide-react";
import { getContactEmail } from "@/lib/config";
import { eyebrow, sectionTitle } from "@/lib/ui";

export const metadata = {
  title: "Gizlilik ve veri kullanımı",
  description:
    "Muayene Hatırlatıcı'da hangi verilerin işlendiği, neden işlendiği, kimlerle paylaşıldığı ve haklarınız.",
};

const SECTIONS: Array<{
  id: string;
  title: string;
  body: ReactNode;
}> = [
  {
    id: "ozet",
    title: "Kısa özet",
    body: (
      <>
        <p>
          Muayene Hatırlatıcı yalnızca hatırlatma hizmetini sunmak için gereken
          verileri işler: plakanızın <strong>harf öneki</strong> (ör. K, KA),
          seçtiğiniz kanalın adresi (e-posta adresi veya Telegram sohbet kimliği),
          izin kayıtları ve gönderilen mesajların kaydı.
        </p>
        <p>
          Tam plakanızı sunucuya göndermeyiz ve kaydetmeyiz. Plaka öneki, sonuç
          sayfasının adresinde yalnızca önek olarak görünür. Reklam, izleme
          çerezi veya üçüncü taraf analitiği kullanmayız; verilerinizi satmayız.
        </p>
      </>
    ),
  },
  {
    id: "veriler",
    title: "Hangi verileri işliyoruz?",
    body: (
      <ul className="list-disc space-y-2 pl-5">
        <li>
          <strong>Plaka öneki:</strong> Muayene pencerenizi resmî duyurudaki
          listeyle eşleştirmek için. Tam plaka, araç sahibinin adı, TC/kimlik
          numarası, telefon veya adres istenmez.
        </li>
        <li>
          <strong>E-posta adresi:</strong> E-posta ile abone olduysanız;
          doğrulama bağlantısı, hatırlatmalar ve yönetim bağlantıları için.
        </li>
        <li>
          <strong>Telegram sohbet kimliği:</strong> Telegram ile bağlandıysanız;
          hatırlatmaları göndermek için. Telegram kullanıcı adınız isteğe bağlı
          olarak bot mesajlarında görünebilir; veritabanımızda tutmayız.
        </li>
        <li>
          <strong>İzin ve işlem kayıtları:</strong> Abone olma, doğrulama,
          abonelikten çıkma gibi işlemlerin zamanı ve türü; onayınızı
          kanıtlayabilmek ve yanlış kullanımı önlemek için.
        </li>
        <li>
          <strong>Mesaj kayıtları:</strong> Gönderilen doğrulama, karşılama ve
          hatırlatma mesajlarının içeriği, gönderim zamanı ve durumu; aynı
          hatırlatmanın iki kez gitmesini engellemek, hataları izlemek ve
          gerektiğinde yeniden göndermek için.
        </li>
        <li>
          <strong>Teknik kayıtlar:</strong> Barındırma sağlayıcımızın
          (ör. Vercel, veritabanı sağlayıcısı) güvenlik ve çalışma kayıtları
          hizmetin doğası gereği IP adresi gibi teknik bilgiler içerebilir.
        </li>
      </ul>
    ),
  },
  {
    id: "amac",
    title: "Neden işliyoruz?",
    body: (
      <>
        <p>
          Veriler yalnızca ücretsiz muayene hatırlatma hizmetini sunmak için
          kullanılır: plakanızın önekini resmî duyurularla eşleştirmek,
          tarihleri açıklanmışsa hatırlatma göndermek, yeni duyurularda sizi
          yeniden kontrol etmek, aboneliklerinizi yönetmenizi sağlamak ve
          hizmetin güvenilirliğini korumak.
        </p>
        <p>
          E-posta adresiniz yalnızca siz doğrulama bağlantısına tıkladıktan
          sonra hatırlatma almak için kullanılır (çift onay). Onaylamadığınız
          sürece hatırlatma gönderilmez. İzin vermediğiniz hiçbir kanaldan
          pazarlama veya bilgilendirme mesajı göndermeyiz.
        </p>
      </>
    ),
  },
  {
    id: "paylasim",
    title: "Veriler kimlerle paylaşılır?",
    body: (
      <>
        <p>
          Verileriniz reklam amacıyla satılmaz veya kiralanmaz. Hizmeti
          çalıştırabilmek için aşağıdaki hizmet sağlayıcıları kullanılır; her biri
          yalnızca hizmetin ilgili parçası için gereken veriyi görür:
        </p>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong>E-posta gönderimi:</strong> İletinin iletilmesi için e-posta
            sağlayıcısı (ör. Brevo) alıcı adresini ve mesaj içeriğini alır.
          </li>
          <li>
            <strong>Telegram:</strong> Telegram mesajları Telegram&apos;ın kendi
            altyapısı üzerinden iletilir; Telegram hesabınız için geçerli olan
            gizlilik koşulları uygulanır.
          </li>
          <li>
            <strong>Barındırma ve veritabanı:</strong> Uygulama ve veritabanı
            sağlayıcıları hizmeti barındırmak için verileri saklar ve işler.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "saklama",
    title: "Saklama süresi",
    body: (
      <>
        <p>
          Abonelik verileriniz, siz abonelikten çıkana veya tüm hatırlatmalarınızı
          durdurana kadar işlenir. Abonelikten çıktığınızda aboneliğiniz kapatılır
          ve iletişim kaydınız pasif duruma alınır; kazara veya kötü niyetli
          yeniden abonelikleri ayırt edebilmek için kayıt silinmeden pasif
          tutulur. Yeniden abone olursanız aynı kayıt kullanılır; e-posta
          kanalında doğrulama tekrar istenir.
        </p>
        <p>
          Gönderim kayıtları, mükerrer mesajları engellemek ve hataları
          izleyebilmek için sınırlı bir süre tutulur. Silme talebinizde, yasal
          olarak tutmamız gerekenler dışında kayıtlarınız silinir.
        </p>
      </>
    ),
  },
  {
    id: "guvenlik",
    title: "Güvenlik",
    body: (
      <>
        <p>
          Doğrulama, yönetim ve abonelikten çıkma bağlantıları imzalı ve süreli
          belirteçler kullanır; yönetim bağlantılarında süre uzundur ve bu
          bağlantıları kimseyle paylaşmamanız gerekir. Telegram bağlantı belirteci
          tek kullanımlıktır ve 30 dakika geçerlidir. Bağlantılar yalnızca satır
          içi kimlik bilgisi içerdiğinden URL günlüklerinde de görünebilir;
          bu nedenle mesajlarınızdaki bağlantıları başkalarıyla paylaşmayın.
        </p>
        <p>
          Yönetim paneli yalnızca tek yönetici hesabıyla, HttpOnly çerezle ve
          yalnızca sunucu tarafında tutulan kimlik bilgileriyle korunur.
        </p>
      </>
    ),
  },
  {
    id: "haklar",
    title: "Haklarınız ve iletişim",
    body: (
      <>
        <p>
          Verilerinize erişme, düzeltme veya silme talebinde bulunabilirsiniz.
          Aboneliklerinizi istediğiniz zaman her mesajdaki bağlantıdan veya
          Telegram&apos;da bota <strong>/dur</strong> yazarak yönetebilirsiniz.
        </p>
        <p>
          Gizlilikle ilgili soru ve talepleriniz için bu siteyi işleten kişiyle
          iletişime geçin. Sitenin sahibi bu sayfada belirtilen barındırma
          hesabını işleten gerçek veya tüzel kişidir.
        </p>
      </>
    ),
  },
];

export default function PrivacyPage() {
  const contactEmail = getContactEmail();

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-soft transition-colors hover:text-accent"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Ana sayfaya dön
      </Link>

      <header className="mt-6">
        <p className={eyebrow}>Gizlilik</p>
        <h1 className={`${sectionTitle} mt-3 text-4xl sm:text-5xl`}>
          Gizlilik ve veri kullanımı
        </h1>
        <p className="mt-4 text-[15px] leading-relaxed text-ink-soft">
          Bu sayfa, Muayene Hatırlatıcı&apos;yı kullanırken hangi verilerin
          işlendiğini sade bir dille açıklar. Hizmet ücretsizdir; veri
          toplamanın tek amacı size hatırlatma göndermektir.
        </p>
      </header>

      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        {[
          { icon: LockKeyhole, title: "Tam plaka yok", text: "Yalnızca harf öneki" },
          { icon: Mail, title: "Çift onay", text: "Onaysız hatırlatma yok" },
          { icon: Database, title: "Reklam yok", text: "Satış ve izleme yok" },
        ].map((item) => (
          <div
            key={item.title}
            className="rounded-2xl border border-line bg-cream/70 px-4 py-3.5"
          >
            <item.icon className="size-4.5 text-teal" aria-hidden />
            <p className="mt-2 text-sm font-bold text-ink">{item.title}</p>
            <p className="text-xs text-muted">{item.text}</p>
          </div>
        ))}
      </div>

      <div className="mt-8 space-y-4">
        {SECTIONS.map((section) => (
          <section key={section.id} id={section.id} className="paper-card p-6 sm:p-7">
            <h2 className="flex items-center gap-2.5 font-display text-2xl text-ink">
              <ShieldCheck className="size-5 text-teal" aria-hidden />
              {section.title}
            </h2>
            <div className="mt-3 space-y-3 text-[15px] leading-relaxed text-ink-soft">
              {section.body}
            </div>
          </section>
        ))}
      </div>

      {contactEmail ? (
        <div className="mt-6 rounded-2xl border border-teal/20 bg-teal-soft px-5 py-4 text-sm leading-relaxed text-teal">
          Gizlilik talepleriniz için:{" "}
          <a
            href={`mailto:${contactEmail}`}
            className="font-bold underline underline-offset-2"
          >
            {contactEmail}
          </a>
        </div>
      ) : null}

      <p className="mt-8 text-xs leading-relaxed text-muted">
        Bu metin genel bilgilendirme amaçlıdır ve hizmetin teknik işleyişini
        şeffaf biçimde anlatmayı hedefler; hukuki danışmanlık değildir. Hizmeti
        yayına almadan önce kendi durumunuza göre güncellemeniz önerilir.
      </p>
    </div>
  );
}
