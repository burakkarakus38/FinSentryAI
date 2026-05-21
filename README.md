# FinSentry AI - KOBİ'ler İçin SaaS Finansal Karar Destek Sistemi
## Faz 4: Güvenlik, Regülasyon ve İzole Dağıtım Kılavuzu

FinSentry AI; KOBİ'lerin finansal verilerini analiz eden, Facebook Prophet ve Ridge regresyon modelleriyle 12 aylık kasa projeksiyonu yapan, XGBoost risk motoru ve SHAP (Explainable AI) entegrasyonuyla likidite krizi tehditlerini tespit eden kurumsal düzeyde bir karar destek sistemidir.

Bu belge, **Faz 4 (Güvenlik, Regülasyon ve İzole Dağıtım)** kapsamında sisteme entegre edilen ileri düzey güvenlik zırhlarını ve şirket içi (on-premise / air-gapped) dağıtım adımlarını içerir.

---

## 🔒 1. Güvenlik ve Regülasyon Mimarisi

Faz 4 ile sisteme kazandırılan kurumsal güvenlik katmanları şu şekildedir:

### A. Veritabanı Seviyesinde AES-256 Şifreleme (Encryption at Rest)
Finansal kayıtların gizliliği ve veri güvenliği regülasyonları (KVKK / GDPR / BDDK) gereği, hassas finansal veriler veritabanına yazılırken şifrelenir.
* **Şifreleme Kütüphanesi:** Python `cryptography` paketi (AES-256 tabanlı Fernet simetrik şifreleme).
* **Kapsam:** `financial_records` tablosundaki `debit` (borç), `credit` (alacak) ve `balance` (bakiye) alanları veri tabanında şifreli olarak tutulmaktadır.
* **Şifreleme Anahtarı:** `.env` dosyasındaki 32-baytlık base64 formatındaki `SECRET_KEY` kullanılarak yönetilir.
* **Şeffaf Entegrasyon:** SQLAlchemy için özel bir `EncryptedNumeric(TypeDecorator)` sınıfı yazılmıştır. Bu sayede FastAPI uygulaması ve Celery worker verileri okurken şifreler anlık çözülür (decrypted), yazılırken ise otomatik şifrelenir (encrypted). 

### B. Tamamen İzole ve Güvenli Docker Ağı (Air-Gapped & Internal Net)
Sistemimiz, internete erişimi olmayan tamamen kapalı yerel ağlarda (air-gapped) çalışmak üzere tasarlanmıştır.
* **Özel Dahili Ağ (Internal Network):** `docker-compose.yml` üzerinde `internal: true` parametresiyle tanımlanan `finsentry_internal` ağı kurulmuştur. Bu ağa bağlı servislerin dış dünyaya internet çıkışı kesinlikle engellenmiştir.
* **Sıfır Port Sızıntısı:** Dışarıdan doğrudan erişilebilen tüm yardımcı portlar kapatılmıştır:
  * PostgreSQL (`5432`) -> **Kapatıldı** (Sadece dahili ağda erişilebilir)
  * Redis (`6379`) -> **Kapatıldı** (Sadece dahili ağda erişilebilir)
  * FastAPI Backend (`8000`) -> **Kapatıldı** (Sadece dahili ağda erişilebilir)
* **Tek Giriş Kapısı (Single Gateway):** Sadece `frontend` container'ı hem `finsentry_internal` hem de dış dünyaya açık `finsentry_public` ağlarına bağlıdır. Dışarı sızan tek port **3000** (Next.js) portudur.
* **Server-Side API Proxy (Next.js Rewrites):** Browser üzerinden yapılan tüm backend API çağrıları, Next.js Node.js sunucusu tarafından yakalanır ve arka planda `http://backend:8000` üzerinden proxy ile iletilir. Port 8000 asla dış dünyaya ifşa edilmez.

### C. Kurumsal Üretim Modu Hazırlığı (Production Build)
Next.js ve FastAPI servisleri, geliştirme (dev) modundan çıkarılarak yüksek performanslı kurumsal üretim moduna geçirilmiştir:
* **Next.js Multi-Stage Build:** `frontend/Dockerfile` çok aşamalı derleme yapısına geçirilmiştir. `.next` derleme dosyaları optimize edilmiş ve `npm run start` ile çalıştırılmaktadır. Gereksiz bağımlılıklar imaj boyutunu küçültmek amacıyla son imajdan elenmiştir.
* **Uvicorn Production Modu:** FastAPI uvicorn sunucusundaki `--reload` geliştirme bayrağı kaldırılarak performans ve kararlılık artırılmıştır.

---

## 📁 2. Sistem Yapısı

```
FinSentryAI/
├── backend/                  # FastAPI Web Sunucusu ve Database Katmanı
│   ├── models.py             # AES-256 EncryptedNumeric Şema Modelleri
│   ├── main.py               # API Router ve Celery Entegrasyonu
│   ├── Dockerfile            # Python Uvicorn Production Image
│   └── requirements.txt      # FastAPI, SQLAlchemy, Cryptography vb.
├── frontend/                 # Next.js 16 (App Router + Tailwind)
│   ├── src/app/page.tsx      # Dashboard Ekranı (Relative /api fetches)
│   ├── next.config.ts        # Server-side API Proxy Rewrites
│   └── Dockerfile            # Multi-stage Production Node.js Image
├── workers/                  # Celery ML / Prophet & XGBoost Worker'ı
│   ├── models.py             # Eşlenik EncryptedNumeric Modelleri
│   ├── tasks.py              # ML Tahmin ve SHAP Hesaplama İşleri
│   └── Dockerfile            # Python Celery Worker Image
├── .env                      # Ortam ve Şifreleme Parametreleri
└── docker-compose.yml        # İzole Dahili Ağ ve Container Orkestrasyonu
```

---

## 🛠️ 3. Dağıtım ve Çalıştırma Kılavuzu

Sistemi on-premise bir sunucuda veya yerel bilgisayarınızda temiz ve sıfırdan çalıştırmak için şu adımları takip edin:

### Adım 1: Gereksinimleri Kontrol Edin
Sistemde **Docker** ve **Docker Compose** kurulu olmalıdır.

### Adım 2: Çevre Değişkenlerini Hazırlayın (`.env`)
Proje kök dizinindeki `.env` dosyasını oluşturun veya doğrulayın. (Veritabanı şifreleme anahtarı olan `SECRET_KEY` burada tanımlanmalıdır):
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

# AES-256 Database Encryption Key (Base64-encoded 32 bytes)
SECRET_KEY=CGKRSbHdPm_dfoW0YK8hGXM4xGecTB4zJ-eNm2t4IZE=
```

### Adım 3: Temiz Kurulum ve Çalıştırma
Sistemi sıfırdan derlemek, eski veritabanı şemalarını temizlemek ve izole modda ayağa kaldırmak için şu komutu çalıştırın:
```bash
# Eski veritabanı volume'larını temizler ve sistemi üretim modunda derleyip başlatır
docker compose down -v
docker compose up -d --build
```

Konteynerler ayağa kalktıktan sonra servislerin durumunu kontrol edebilirsiniz:
```bash
docker compose ps
```

---

## 🧪 4. Güvenlik ve Fonksiyonel Doğrulama Planı

Sistemin güvenlik zırhlarının ve veri akışının başarıyla çalıştığını test etmek için aşağıdaki adımları sırasıyla uygulayın:

### 1. Mizan Verisi Yükleme Testi
Next.js port 3000 üzerinden dışarıya açık olduğu için, tarayıcınızdan `http://localhost:3000` adresine gidin. Veya doğrudan bir `curl` komutu kullanarak test mizan dosyasını (`test_financials.csv`) yükleyin:

```bash
curl -X POST "http://localhost:3000/api/v1/upload?company_id=1" -F "file=@test_financials.csv"
```
*(Bu istek Next.js 3000 portuna gider, Next.js bunu backend container'ının 8000 portuna proxy ile iletir ve Celery worker arka planda Prophet & XGBoost modellerini çalıştırır).*

### 2. Veritabanında AES-256 Şifreleme Doğrulaması (At Rest)
Finansal verilerin veritabanında şifreli (at rest) saklandığından emin olmak için PostgreSQL içerisindeki ham veriyi sorgulayın:

```bash
# Docker PostgreSQL container'ına bağlanıp veritabanını sorgulayalım
docker compose exec postgres psql -U finsentry_user -d finsentry_db -c "SELECT id, period, account_code, account_name, debit, credit, balance FROM financial_records LIMIT 5;"
```

**Beklenen Çıktı (Şifrelenmiş Hali):**
`debit`, `credit` ve `balance` kolonları artık `1250.00` gibi açık sayılar olarak değil, Fernet base64 formatında şifrelenmiş karmaşık dizeler (`gAAAAABm...`) olarak görünmelidir:
```
 id |   period   | account_code |  account_name  |          debit           |          credit          |         balance          
----+------------+--------------+----------------+--------------------------+--------------------------+--------------------------
  1 | 2026-05-01 | 100          | KASA           | gAAAAABmOT...            | gAAAAABmOT...            | gAAAAABmOT...
  2 | 2026-05-01 | 102          | BANKALAR       | gAAAAABmOT...            | gAAAAABmOT...            | gAAAAABmOT...
```

### 3. API Dashboard Çıktı Doğrulaması (Decrypted at Runtime)
Sistemin verileri okurken şifreyi çözebildiğini doğrulamak için Next.js arayüzünü yenileyin veya API proxy endpoint'ini sorgulayın:

```bash
curl http://localhost:3000/api/v1/dashboard/1
```

**Beklenen Çıktı (Çözülmüş Hali):**
API dashboard endpoint'i, verileri okurken çözdüğü için rasyoları, tarihsel kasa dengesini ve tahminleri temiz float sayıları halinde (`"cash_balance": 523100.50` gibi) dönmelidir. Bu, kripto motorunun kullanıcıya ve dashboard'a tamamen şeffaf (transparent) çalıştığını gösterir!

### 4. Ağ Güvenliği ve Port Tarama Doğrulaması
Dışarıdan backend (`8000`), postgres (`5432`) veya redis (`6379`) portlarına erişilemediğini doğrulamak için yerel makinenizden test edin:

```bash
# Bu bağlantıların TAMAMI zaman aşımına uğramalı (Connection Refused veya Timeout)
curl http://localhost:8000/
telnet localhost 5432
telnet localhost 6379
```
Bu, izole Docker ağ yapımızın başarıyla uygulandığının ve siber güvenlik sızıntılarının 100% önlendiğinin kanıtıdır.

---

## 📦 5. Air-Gapped Taşınabilir Dağıtım (Portable Executable Deployment)

FinSentry AI, internet bağlantısı olmayan tamamen yalıtılmış kurumsal ağlarda (Air-Gapped / On-Premise) çalıştırılmak üzere taşınabilir paket haline getirilebilir. Bu yöntem sayesinde projenin kaynak kodlarını (fikri mülkiyet ve kod güvenliğini korumak amacıyla) müşteriye veya son kullanıcıya teslim etmeden, sadece derlenmiş Docker imajları (Docker Images) ve çalıştırıcı betikler (Launchers) ile güvenli bir kurulum sağlayabilirsiniz.

### A. Dağıtım Paketinin Hazırlanması (Geliştirici Tarafı)

Müşteriye teslim edilecek paketi oluşturmak için projenin kurulu olduğu geliştirme ortamında aşağıdaki adımları sırasıyla izleyin:

1. **Sistemin Sıfırdan Derlenmesi:**
   Öncelikle tüm mikroservislerin en güncel kodlarla üretim (production) modunda derlendiğinden emin olun:
   ```bash
   docker compose build
   ```

2. **Docker İmajlarının Tek Bir Pakette (.tar) Birleştirilmesi:**
   Projeyi oluşturan frontend, backend, worker imajlarını ve PostgreSQL ile Redis gibi altyapı servislerini tek bir sıkıştırılmış arşiv dosyasına kaydedin:
   ```bash
   docker save -o finsentry_images.tar \
     finsentryai-frontend:latest \
     finsentryai-backend:latest \
     finsentryai-worker:latest \
     postgres:16-alpine \
     redis:7-alpine
   ```
   *Bu komut, tüm servisleri ve işletim sistemi katmanlarını içeren `finsentry_images.tar` adında tek bir paket (yaklaşık 1.5 - 2 GB) üretecektir.*

3. **Müşteriye Teslim Edilecek Kurulum Paketinin Hazırlanması:**
   Müşteriye kaynak kodları **göndermeden**, sadece aşağıdaki dosyaları içeren bir klasör (veya ZIP/tar.gz arşivi) oluşturun:
   ```
   FinSentryAI_Deployment_Package/
   ├── docker-compose.yml          # Konteyner orkestrasyon dosyası
   ├── .env.example                # Varsayılan şablon (Müşteri kendi SECRET_KEY değerini buraya yazar)
   ├── FinSentryAI_Launcher.bat    # Windows tek tıkla kurulum ve başlatma betiği
   ├── FinSentryAI_Launcher.sh     # Linux/macOS tek tıkla kurulum ve başlatma betiği
   ├── USER_GUIDE.md               # Kullanım kılavuzu
   └── finsentry_images.tar        # Derlenmiş Docker imaj arşiv paketi (1. Adımda oluşturulan)
   ```

---

### B. Çevrimdışı Kurulum ve Yayına Alma (Müşteri / Sunucu Tarafı)

Müşteri tarafında, internete tamamen kapalı hedef sunucuda sistemi çalıştırmak için aşağıdaki adımları uygulayın:

1. **Gereksinimler:**
   - Hedef makinede sadece **Docker** ve **Docker Compose** kurulu olmalıdır (İnternet bağlantısına veya herhangi bir paket yöneticisine gerek yoktur).

2. **İmajların Sunucuya Yüklenmesi:**
   Terminali açın ve `FinSentryAI_Deployment_Package` klasörüne giderek aşağıdaki komutla tüm servis imajlarını Docker motoruna çevrimdışı (offline) olarak aktarın:
   ```bash
   docker load -i finsentry_images.tar
   ```
   *Bu işlem imaj katmanlarını açacak ve Docker yerel deposuna (`docker images`) kaydedecektir.*

3. **Çevre Değişkenlerinin Yapılandırılması:**
   `.env.example` dosyasının adını `.env` olarak değiştirin ve kurumsal güvenlik standartlarına uygun benzersiz bir AES-256 şifreleme anahtarı (`SECRET_KEY`) ve güçlü veritabanı şifreleri belirleyin.

4. **Sistemin Tek Tıkla Başlatılması:**
   - **Windows Kullanıcıları:** `FinSentryAI_Launcher.bat` dosyasına çift tıklayarak sistemi otomatik olarak ayağa kaldırabilir. Betik, Docker durumunu denetleyecek, sistemleri çevrimdışı modda başlatacak ve tarayıcıyı `http://localhost:3000` adresine yönlendirecektir.
   - **Linux / macOS Kullanıcıları:** Terminalden aşağıdaki komutla betiği çalıştırabilir:
     ```bash
     chmod +x FinSentryAI_Launcher.sh
     ./FinSentryAI_Launcher.sh
     ```

5. **Konteyner Durumu Doğrulama:**
   Çevrimdışı kurulumun başarıyla tamamlandığını doğrulamak için:
   ```bash
   docker compose ps
   ```
   *Tüm konteynerlerin (Frontend, Backend, Worker, DB, Redis) `Up` (Çalışıyor) durumunda olduğunu gözlemlemelisiniz.*

---

*FinSentry AI - Güvenli, Akıllı ve İzole CFO Karar Destek Terminali.*
