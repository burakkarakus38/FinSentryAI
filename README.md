# FinSentry AI - KOBİ'ler İçin SaaS Finansal Karar Destek Sistemi

FinSentry AI, KOBİ'lerin finansal verilerini analiz eden, Facebook Prophet ve Ridge regresyon modelleriyle 12 aylık kasa projeksiyonu yapan, XGBoost risk motoru ve SHAP (Explainable AI) entegrasyonuyla likidite krizi tehditlerini tespit eden kurumsal düzeyde bir karar destek sistemidir.

Bu kılavuz, sistemin altyapısını, kullanılan teknolojileri, güvenlik protokollerini, kurulum adımlarını ve kapalı ağ (air-gapped) dağıtım süreçlerini detaylandırmak amacıyla hazırlanmıştır.

---

## 1. Kullanılan Teknolojiler

Sistem, yüksek performans, güvenlik ve ölçeklenebilirlik sağlamak amacıyla modern ve izole bir mikroservis mimarisi üzerine kurulmuştur:

### A. Arayüz ve Sunum Katmanı (Frontend)
* **Next.js 16 (App Router):** Sunucu tarafı yönlendirmesi, optimize edilmiş render süreçleri ve yüksek performanslı kurumsal yapı.
* **React:** Bileşen tabanlı dinamik arayüz yönetimi.
* **Tailwind CSS:** Modern, göz yormayan, Bloomberg terminal ciddiyetinde elit koyu ve açık gri tema tasarımları.
* **Recharts:** Gerçekleşen, tahmin edilen ve simüle edilen nakit akışı verilerini pürüzsüz görselleştiren gelişmiş grafik kütüphanesi.
* **Lucide Icons:** Arayüz bileşenlerinde kullanılan vektörel simge kütüphanesi.

### B. Uygulama ve Sunucu Katmanı (Backend & API)
* **FastAPI:** Yüksek performanslı, asenkron (async/await) çalışan, otomatik OpenAPI dokümantasyonu sunan Python web çatısı.
* **SQLAlchemy:** PostgreSQL entegrasyonunu ve veri tabanı modellerini yöneten gelişmiş nesne-ilişkisel eşleme (ORM) aracı.
* **Uvicorn:** FastAPI uygulamasını barındıran asenkron sunucu arayüzü (ASGI).

### C. Yapay Zeka ve Analiz Katmanı (AI & ML Pipeline)
* **Facebook Prophet:** Mevsimsellik, tatil günleri ve uzun vadeli trendleri hesaba katarak 12 aylık kasa dengesi tahmini yapan zaman serisi modeli.
* **Ridge Regresyonu:** Prophet bağımlılıklarının derlenemediği veya kısıtlı kaynaklara sahip sunucu ortamlarında devreye giren, aylık harmonik mevsimsel dalgaları (sinüs/kosinüs) hesaplayan dayanıklı tahmin alternatifi.
* **XGBoost:** Finansal rasyoları analiz ederek işletmenin likidite krizine girme riskini yüksek doğrulukla sınıflandıran makine öğrenimi algoritması.
* **SHAP (SHapley Additive exPlanations):** XGBoost modelinin ürettiği risk puanlarının hangi finansal rasyodan ne ölçüde etkilendiğini açıklayan ve bar grafiklerle CFO'ya sunan açıklanabilir yapay zeka (Explainable AI) motoru.

### D. Görev Dağıtımı ve Önbellek Katmanı (Asynchronous Workers)
* **Celery:** Arka planda koşan ağır finansal analizleri, tahmin süreçlerini ve veri senkronizasyon işlemlerini asenkron olarak yürüten görev kuyruğu sistemi.
* **Redis:** Celery görevleri için hızlı mesaj aracısı (message broker) ve veri önbellekleme katmanı.

### E. Veri Depolama Katmanı (Database)
* **PostgreSQL:** Finansal kayıtları, şirket profillerini, tahminleri ve bütçe planlarını güvenli bir şekilde saklayan ilişkisel veri tabanı sistemi.

### F. Orkestrasyon ve Dağıtım Katmanı (Infrastructure)
* **Docker & Docker Compose:** Tüm sistem bileşenlerini izole konteynerler halinde çalıştıran sanallaştırma altyapısı.
* **Windows Batch & Unix Bash Betikleri:** Son kullanıcının ve sistem yöneticisinin tek tıkla sistemi kurmasını ve tarayıcıya yönlendirilmesini sağlayan çalıştırıcılar.

---

## 2. Güvenlik ve Regülasyon Mimarisi

FinSentry AI, finansal verilerin gizliliği ve bilgi güvenliği regülasyonlarına (KVKK, GDPR, BDDK) tam uyumluluk gösterecek şekilde tasarlanmıştır:

### A. Veritabanı Seviyesinde AES-256 Şifreleme (Encryption at Rest)
Kullanıcılar tarafından yüklenen mizan ve finansal kayıtlar veri tabanına yazılırken otomatik olarak şifrelenir.
* **Şifreleme Motoru:** Python cryptography kütüphanesi (AES-256 tabanlı Fernet simetrik şifreleme algoritması).
* **Kapsam:** Finansal kayıtlar tablosundaki debit (borç), credit (alacak) ve balance (bakiye) alanları veri tabanında şifreli (at rest) olarak tutulmaktadır.
* **Şeffaf Çözümleme (Decryption at Runtime):** Yazılan özel şifreleme katmanı (EncryptedNumeric) sayesinde, FastAPI uygulaması ve Celery worker verileri okurken şifreler anlık olarak çözülür. Veri tabanına yazılırken ise otomatik şifrelenir. Şifreleme anahtarı (SECRET_KEY) çevre değişkenlerinden beslenir.

### B. Tamamen İzole ve Güvenli Docker Ağı (Network Isolation)
Sistemimiz, dış dünyaya herhangi bir veri sızdırmayacak şekilde tamamen kapalı yerel ağlarda (air-gapped) çalışmak üzere kurgulanmıştır:
* **Dahili Ağ Kısıtlaması (Internal Network):** docker-compose.yml dosyasında tanımlanan finsentry_internal ağı, internal: true parametresiyle kurulmuştur. Bu ağa bağlı servislerin dış dünyaya internet çıkışı ve dışarıdan bu servislere doğrudan erişim tamamen engellenmiştir.
* **Sıfır Port Sızıntısı:** Dışarıdan doğrudan erişilebilen tüm yardımcı portlar kapatılmıştır:
  * PostgreSQL (5432) -> Kapatıldı (Sadece dahili ağda erişilebilir)
  * Redis (6379) -> Kapatıldı (Sadece dahili ağda erişilebilir)
  * FastAPI Backend (8000) -> Kapatıldı (Sadece dahili ağda erişilebilir)
* **Tek Giriş Kapısı (Single Gateway):** Sadece frontend (Next.js) konteyneri hem finsentry_internal hem de dış dünyaya açık finsentry_public ağlarına bağlıdır. Dış dünyaya açık tek port 3000 portudur.
* **Sunucu Tarafı API Proxy Yapılandırması:** Tarayıcı üzerinden yapılan tüm backend API çağrıları, Next.js Node.js sunucusu tarafından yakalanır ve arka planda http://backend:8000 üzerinden proxy ile iletilir. Port 8000 asla dış dünyaya ifşa edilmez.

---

## 3. Sistem Yapısı

```
FinSentryAI/
├── backend/                  # FastAPI Web Sunucusu ve Database Katmanı
│   ├── models.py             # AES-256 EncryptedNumeric Şema Modelleri
│   ├── main.py               # API Router ve Celery Entegrasyonu
│   ├── Dockerfile            # Python Uvicorn Üretim İmajı
│   └── requirements.txt      # FastAPI, SQLAlchemy, Cryptography vb.
├── frontend/                 # Next.js 16 (App Router + Tailwind)
│   ├── src/app/page.tsx      # Dashboard Ekranı (Göreli API Çağrıları)
│   ├── next.config.ts        # Sunucu Tarafı API Proxy Yönlendirmeleri
│   └── Dockerfile            # Çok Aşamalı Üretim Node.js İmajı
├── workers/                  # Celery ML / Prophet & XGBoost Worker'ı
│   ├── models.py             # Eşlenik EncryptedNumeric Modelleri
│   ├── tasks.py              # ML Tahmin ve SHAP Hesaplama İşleri
│   └── Dockerfile            # Python Celery Worker İmajı
├── .env.example              # Varsayılan Yapılandırma Şablonu
├── FinSentryAI_Launcher.bat  # Windows Tek Tıkla Başlatıcı Betiği
├── FinSentryAI_Launcher.sh   # Linux/macOS Tek Tıkla Başlatıcı Betiği
└── docker-compose.yml        # İzole Dahili Ağ ve Konteyner Orkestrasyonu
```

---

## 4. Kurulum ve Çalıştırma Kılavuzu

Sistemi on-premise bir sunucuda veya yerel bilgisayarınızda temiz ve sıfırdan çalıştırmak için şu adımları takip edin:

### Adım 1: Gereksinimleri Kontrol Edin
Sistemde Docker ve Docker Compose kurulu ve çalışır durumda olmalıdır.

### Adım 2: Çevre Değişkenlerini Hazırlayın (.env)
Proje kök dizinindeki `.env` dosyasını oluşturun. Veritabanı şifreleme anahtarı olan `SECRET_KEY` burada tanımlanmalıdır. `.env.example` dosyasını referans alarak aşağıdaki değişkenleri doldurabilirsiniz:
```ini
POSTGRES_DB=finsentry_db
POSTGRES_USER=finsentry_user
POSTGRES_PASSWORD=finsentry_secure_pass_2026
POSTGRES_HOST=postgres
POSTGRES_PORT=5432
DATABASE_URL=postgresql://finsentry_user:finsentry_secure_pass_2026@postgres:5432/finsentry_db

REDIS_URL=redis://redis:6379/0

BACKEND_PORT=8000
FRONTEND_PORT=3000

# AES-256 Veritabanı Şifreleme Anahtarı (Base64 formatında 32 bayt)
SECRET_KEY=CGKRSbHdPm_dfoW0YK8hGXM4xGecTB4zJ-eNm2t4IZE=
```

### Adım 3: Çalıştırma Seçenekleri

#### A. Çalıştırıcı Betikler ile Başlatma (Tavsiye Edilen)
* **Windows:** Proje kök dizinindeki `FinSentryAI_Launcher.bat` dosyasına çift tıklayın. Betik, Docker durumunu denetleyecek, sistemleri üretim modunda derleyip başlatacak ve tarayıcıyı `http://localhost:3000` adresine yönlendirecektir.
* **Linux ve macOS:** Terminali açıp aşağıdaki komutları çalıştırarak sistemi başlatabilirsiniz:
  ```bash
  chmod +x FinSentryAI_Launcher.sh
  ./FinSentryAI_Launcher.sh
  ```

#### B. Manuel Olarak Başlatma
Konteynerleri doğrudan komut satırından derlemek ve arka planda ayağa kaldırmak için:
```bash
docker compose up -d --build
```
Konteynerlerin durumunu kontrol etmek için:
```bash
docker compose ps
```

---

## 5. Güvenlik ve Fonksiyonel Doğrulama Adımları

Sistemin güvenlik protokollerinin ve veri akışının başarıyla çalıştığını test etmek için aşağıdaki adımları sırasıyla uygulayabilirsiniz:

### 1. Mizan Verisi Yükleme
Tarayıcınızdan `http://localhost:3000` adresine gidin. Sağ üstteki "Canlı ERP / Banka Senkronizasyonu" butonunu kullanabilir veya bilgisayarınızdaki bir mizan dosyasını sürükleyip bırakarak yükleyebilirsiniz. Alternatif olarak terminal üzerinden test dosyasını yüklemek için:
```bash
curl -X POST "http://localhost:3000/api/v1/upload?company_id=1" -F "file=@test_financials.csv"
```

### 2. Veritabanı Seviyesinde Şifreleme Doğrulaması (At Rest)
Hassas verilerin veritabanında şifreli tutulduğunu görmek için PostgreSQL konteynerine bağlanıp sorgu yapın:
```bash
docker compose exec postgres psql -U finsentry_user -d finsentry_db -c "SELECT id, period, account_code, debit, credit, balance FROM financial_records LIMIT 5;"
```
**Beklenen Durum:** `debit`, `credit` ve `balance` alanlarındaki sayısal veriler açık sayılar olarak değil, Fernet base64 formatında şifrelenmiş karmaşık karakter dizileri olarak görünmelidir.

### 3. Arayüz ve API Doğrulaması (Decrypted at Runtime)
FastAPI ve Next.js proxy katmanlarının veriyi anlık çözebildiğini doğrulamak için:
```bash
curl http://localhost:3000/api/v1/dashboard/1
```
**Beklenen Durum:** Çıktıda yer alan değerler (rasyolar, kasa dengeleri ve tahminler) temiz sayılar olarak çözülmüş ve sunulmuş olmalıdır. Bu, kripto motorunun kullanıcıya tamamen şeffaf çalıştığını kanıtlar.

### 4. Ağ Port İzolasyonu Doğrulaması
Dışarıdan doğrudan backend (8000) veya veritabanı (5432) portlarına erişilemediğini doğrulamak için yerel makinenizden test edin:
```bash
curl http://localhost:8000/
telnet localhost 5432
telnet localhost 6379
```
**Beklenen Durum:** Bu bağlantı denemelerinin tamamı başarısız olmalı ve zaman aşımına uğramalıdır. Sadece Next.js frontend portu (3000) üzerinden sisteme erişim sağlanabilmelidir.

---

## 6. Air-Gapped Taşınabilir Dağıtım (Portable Executable Deployment)

FinSentry AI, internet bağlantısı olmayan tamamen yalıtılmış kurumsal ağlarda (Air-Gapped / On-Premise) çalıştırılmak üzere taşınabilir paket haline getirilebilir. Bu yöntem sayesinde projenin kaynak kodlarını son kullanıcıya veya müşteriye teslim etmeden, sadece derlenmiş Docker imajları ve çalıştırıcı betikler ile güvenli bir kurulum sağlayabilirsiniz.

### A. Dağıtım Paketinin Hazırlanması (Geliştirici Tarafı)
Müşteriye teslim edilecek paketi oluşturmak için geliştirme ortamında aşağıdaki adımları izleyin:

1. **Sistemin Sıfırdan Derlenmesi:**
   ```bash
   docker compose build
   ```

2. **Docker İmajlarının Tek Bir Pakette (.tar) Birleştirilmesi:**
   ```bash
   docker save -o finsentry_images.tar \
     finsentryai-frontend:latest \
     finsentryai-backend:latest \
     finsentryai-worker:latest \
     postgres:16-alpine \
     redis:7-alpine
   ```

3. **Müşteriye Teslim Edilecek Paket Klasörü:**
   Müşteriye kaynak kodları göndermeden, sadece aşağıdaki dosyaları içeren bir klasör (veya arşiv) oluşturun:
   ```
   FinSentryAI_Deployment_Package/
   ├── docker-compose.yml          # Konteyner orkestrasyon dosyası
   ├── .env.example                # Varsayılan şablon dosyası
   ├── FinSentryAI_Launcher.bat    # Windows tek tıkla başlatıcı betiği
   ├── FinSentryAI_Launcher.sh     # Linux/macOS tek tıkla başlatıcı betiği
   ├── USER_GUIDE.md               # Kullanım kılavuzu
   └── finsentry_images.tar        # Derlenmiş Docker imaj arşiv paketi
   ```

### B. Çevrimdışı Kurulum ve Yayına Alma (Müşteri / Sunucu Tarafı)
İnternete kapalı hedef sunucuda sistemi çalıştırmak için aşağıdaki adımları uygulayın:

1. **İmajların Sunucuya Yüklenmesi:**
   `FinSentryAI_Deployment_Package` klasörüne gidin ve imajları çevrimdışı olarak Docker motoruna aktarın:
   ```bash
   docker load -i finsentry_images.tar
   ```

2. **Çevre Değişkenlerinin Yapılandırılması:**
   `.env.example` dosyasının adını `.env` olarak değiştirin ve kurumsal güvenlik standartlarına uygun benzersiz bir `SECRET_KEY` ve güçlü veritabanı şifreleri tanımlayın.

3. **Sistemin Başlatılması:**
   * Windows üzerinde `FinSentryAI_Launcher.bat` dosyasına çift tıklayarak sistemi başlatabilirsiniz.
   * Linux veya macOS üzerinde terminalden `./FinSentryAI_Launcher.sh` betiğini çalıştırabilirsiniz.

---

FinSentry AI - Güvenli, Akıllı ve İzole CFO Karar Destek Terminali.
