# 📘 FinSentry AI - CFO Karar Destek Terminali Kullanım Kılavuzu
## Güvenli, Akıllı ve İzole Finansal Karar Destek Sistemi

FinSentry AI, KOBİ'ler ve finans yöneticileri (CFO) için özel olarak geliştirilmiş; veri tabanı seviyesinde AES-256 şifrelemeye sahip, tamamen izole (on-premise / air-gapped) ortamlarda çalışabilen kurumsal bir finansal analiz ve tahminleme terminalidir.

Bu kılavuz, localhost üzerinde gördüğünüz CFO arayüzünün arkasında çalışan mekanizmaları, sisteme kendi mizan verilerinizi nasıl yükleyeceğinizi ve dashboard üzerindeki grafikleri nasıl yorumlayacağınızı en ince detayına kadar açıklamaktadır.

---

## 🔍 1. FinSentry AI Nedir ve Nasıl Çalışır?

FinSentry AI, ham muhasebe mizan kayıtlarını (Excel/CSV) alarak otomatik olarak anlamlandırır ve aşağıdaki 3 kritik finansal çıktıyı üretir:

1. **Rasyo Karnesi (Feature Engineering):** Türkiye Tek Düzen Hesap Planı (TDHP) kodlarını analiz ederek likidite ve borçluluk rasyolarını (**Cari Oran**, **Asit-Test Oranı**, **Kaldıraç Oranı**) hesaplar.
2. **Gelecek Projeksiyonu (AI Time-Series Forecast):** Facebook Prophet ve Ridge harmonik regresyon modelleriyle şirketin önümüzdeki 12 aylık kasa bakiye trendini %95 güven aralığı ile tahmin eder.
3. **Kriz Riski & Açıklanabilirlik (XGBoost & SHAP):** Önümüzdeki 3 ay içerisinde bir likidite krizi (kasada para tükenmesi/negatif bakiye) olasılığını hesaplar ve bu riski tetikleyen finansal faktörleri SHAP (Explainable AI) grafiğiyle görselleştirir.

### 🏗️ Sistem Mimarisi ve Veri Akışı
Sistemimiz, kurumsal veri gizliliğini en üst düzeyde korumak için **dış dünyaya (internete) tamamen kapalı** izole bir Docker ağı içinde çalışır:

```mermaid
graph TD
    User([Kullanıcı Tarayıcısı]) <-->|Port 3000| Frontend[Next.js Frontend]
    subgraph İzole Dahili Docker Ağı (Air-Gapped)
        Frontend <-->|API Proxy /api| Backend[FastAPI Backend]
        Backend <-->|Broker| Redis[(Redis Queue)]
        Redis <--> Celery[Celery ML Worker]
        Backend <-->|SQL / AES-256| Postgres[(PostgreSQL DB)]
        Celery <-->|SQL / AES-256| Postgres
    end
```

---

## 📊 2. CFO Stratejik Dashboard Arayüz Rehberi

Arayüze girdiğinizde sizi karşılayan bileşenler ve anlamları şunlardır:

### A. Üst KPI Kartları
* **Likidite ve Kasa Varlığı:** Yüklediğiniz en son döneme ait net nakit ve nakit benzeri varlıkların toplamıdır (100 Kasa + 102 Bankalar hesaplarının güncel bakiyesidir).
* **Yapay Zeka Risk Skoru:** XGBoost makine öğrenmesi modelinin rasyolarınızı analiz ederek ürettiği **likidite krizi olasılığıdır**. Oran %50'nin üzerindeyse arayüz otomatik olarak **KRİTİK RİSK** uyarısı verir ve kırmızı alarm durumuna geçer.
* **Temel Rasyo Karnesi:**
  * **Cari Oran (Hedef > 1.5):** Dönen Varlıklar / Kısa Vadeli Yabancı Kaynaklar. Şirketin kısa vadeli borçlarını ödeme gücünü gösterir.
  * **Asit-Test Oranı (Hedef > 1.0):** (Dönen Varlıklar - Stoklar) / Kısa Vadeli Yabancı Kaynaklar. Stoklar satılamadığı durumda borçların ödenme kabiliyetidir.

### B. 12 Aylık Projeksiyon ve Kasa Tahmin Grafiği
* **Koyu Indigo Alan (Gerçekleşen):** Şirketin geçmiş mizanlarından gelen gerçek kasa trendidir.
* **Kesikli Mor Çizgi (Tahmini Projeksiyon):** AI modellerinin gelecek 12 aya dair kasa tahmini trendidir.
* **Açık Mor Transparan Band (%95 Güven Aralığı):** Tahminin dalgalanabileceği alt ve üst sınırları gösterir. Bandın dar olması tahmin kararlılığının yüksek olduğunu, geniş olması ise belirsizliğin arttığını gösterir.

### C. Yapay Zeka Karar Faktörleri (SHAP - Explainable AI)
Bu grafik, AI modelinin neden "Kritik Risk" veya "Düşük Risk" dediğini açıklar:
* **Yeşil Barlar (Risk Azaltıcı):** Şirketinizi güvende tutan rasyoları temsil eder (Örn: Cari oranınızın yüksek olması riski düşürür).
* **Kırmızı Barlar (Risk Artırıcı):** Şirketinizi kriz tehdidine sürükleyen zayıf rasyoları temsil eder (Örn: Kaldıraç oranının 1.0'dan büyük olması).

### D. Yapay Zeka CFO Akıllı Önerileri
Risk durumuna göre dinamik olarak değişen stratejik bir karar destek modülüdür. Eğer kasa bakiyeniz risk altındaysa, yapay zeka size nakit yaratmak için acil finansal manevralar önerir (faktoring kullanımı, stok eritmeye yönelik indirim kampanyaları veya borç yapılandırma).

---

## 📥 3. Kendi Finansal Verinizi (Mizan) Yükleme Kılavuzu

Sistemdeki grafiklerin değişmesi ve kendi şirketinizin finansal analizini görebilmek için veritabanına mizan verisi yüklemeniz gerekmektedir. 

### A. Desteklenen Dosya Formatı
Sistem **CSV**, **XLSX (Excel)** veya **XLS** formatındaki dosyaları kabul eder. 

### B. Kolon Başlıkları ve Format Kuralları
Dosyanızın ilk satırında aşağıdaki kolon isimleri yer almalıdır. FinSentry AI, Türkçe karakterleri ve farklı yazım formatlarını otomatik eşleyen esnek bir veri temizleme hattına (data pipeline) sahiptir:

| Zorunlu Kolon Adı | Kabul Edilen Alternatifler | Açıklama | Örnek Format |
| :--- | :--- | :--- | :--- |
| **Dönem** | period, donem, Tarih, Yıl-Ay | Kaydın ait olduğu yıl ve ay | `2026-05-01` veya `01/05/2026` |
| **Hesap Kodu** | account_code, hesap_kodu, Kod | TDHP Hesap Numarası | `100`, `102`, `120`, `150`, `300` |
| **Hesap Adı** | account_name, hesap_adi, Ad | Hesabın Muhasebe Tanımı | `Kasa Hesabı`, `Bankalar`, `Satıcılar` |
| **Borç** | debit, borc, Borc | Hesabın borç hareketi tutarı | `1250.50` veya `"1.250,50"` |
| **Alacak** | credit, alacak, Alacak | Hesabın alacak hareketi tutarı | `0` veya `"500,00"` |
| **Bakiye** | balance, bakiye, Bakiye | Hesabın kalan net bakiyesi | `1250.50` veya `"-2.500,50"` |

> [!IMPORTANT]
> **Sayı Formatı Esnekliği:** Tutar hanelerinde hem İngilizce nokta formatı (`1250.50`) hem de standart Türkçe binlik/ondalık ayracı formatı (`"1.250,50"`) tam uyumlu çalışır. Sistem arkadaki veri temizleme motoruyla metinleri otomatik olarak temizleyip sayıya dönüştürür.

### C. Hesap Planı (TDHP) Kodlarının Rasyolara Etkisi
Yükleyeceğiniz mizan verilerinde rasyoların doğru hesaplanabilmesi için aşağıdaki standart hesap kodlarının bulunması gerekir:
* **Dönen Varlıklar:** `1` ile başlayan tüm kodlar (Örn: `100 Kasa`, `102 Bankalar`, `120 Alıcılar`, `150 Stoklar`) Cari Oran payını oluşturur.
* **Stoklar:** `15` ile başlayan tüm kodlar (Örn: `150 İlk Madde ve Malzeme`, `153 Ticari Mallar`) Asit-Test Oranında dönen varlıklardan düşülür.
* **Kısa Vadeli Borçlar:** `3` ile başlayan tüm kodlar (Örn: `300 Banka Kredileri`, `320 Satıcılar`) Cari Oran ve Asit-Test paydasını oluşturur.
* **Toplam Borçlar:** `3` ve `4` (Uzun Vadeli Borçlar) ile başlayan kodların tamamı Kaldıraç Oranı payını oluşturur.

---

## 🚀 4. Adım Adım Veri Yükleme ve Arayüzü Güncelleme İşlemi

Sistemde port 8000 (Backend) dış dünyaya tamamen kapalı ve izole olduğu için, verilerinizi iki farklı yöntemle güvenli bir şekilde sisteme yükleyebilirsiniz:

### 🌟 Yöntem A: Arayüz Üzerinden Görsel Sürükle-Bırak (Önerilen)
Yapay zeka terminalimizin en üst sağ köşesinde konumlanan modern **Veri Entegrasyonu** paneli sayesinde teknik bilgiye ihtiyaç duymadan dosyalarınızı doğrudan tarayıcı üzerinden yükleyebilirsiniz:

1. **Dosya Seçimi / Sürükleme:** Excel (`.xlsx`, `.xls`) veya CSV formatındaki mizan dosyanızı sürükleyip panelin içerisine bırakın. Ya da panele tıklayarak bilgisayarınızdan dosyayı seçin.
2. **Dosya Doğrulaması:** Dosyanızın adı ve boyutu anında arayüzde doğrulanıp listelenir.
3. **Analizi Tetikleme:** Beliren **"Dosyayı Yükle ve Analiz Et"** butonuna tıklayın.
4. **İlerleme Çubuğu & Bildirim:** Süreç başlar ve resmi ilerleme çubuğu üzerinde adım adım işlem durumu takip edilir. Yükleme tamamlandığında yeşil renkli başarı bildirimi gösterilir.
5. **Otomatik Yenileme:** Yükleme bittiğinde sistem arka planda Celery Worker'ı tamamlar ve 3 saniye sonra **ekrandaki tüm grafikleri otomatik olarak yeniler**!

---

### 💻 Yöntem B: Terminal Üzerinden Hızlı Gönderim (cURL)
Dilerseniz, bir terminal (PowerShell, Command Prompt veya Terminal) açarak mizan dosyanızı doğrudan cURL komutuyla da gönderebilirsiniz:

**Windows PowerShell:**
```powershell
curl.exe -X POST "http://localhost:3000/api/v1/upload?company_id=1" -F "file=@test_financials.csv"
```

**Linux / macOS / Git Bash:**
```bash
curl -X POST "http://localhost:3000/api/v1/upload?company_id=1" -F "file=@test_financials.csv"
```

*(Not: Kendi dosyanızı yüklemek istiyorsanız `@test_financials.csv` kısmını `@kendi_dosyaniz.csv` olarak değiştirin. API size `202 Accepted` yanıtı döndükten sonra dashboard'daki sağ üstte bulunan döner **Yenile (Refresh)** butonuna basarak ekranı güncelleyebilirsiniz).*

* Veritabanında AES-256 şifreli duran veriler anlık çözülerek dashboard grafiklerinize yansır.
* Rasyolarınız, 12 aylık yeni kasa grafiğiniz ve risk önerileriniz anında güncellenir!

---

## 🔒 5. Güvenlik ve Gizlilik Doğrulama Rehberi

FinSentry AI, askeri düzeyde veri güvenliği sağlar. Bunu kendi gözlerinizle doğrulamak için şu kontrolleri yapabilirsiniz:

### 1. Verilerimin Veritabanında Şifreli (At Rest) Tutulduğunu Nasıl Görebilirim?
Sistem açıkken terminalden şu komutu çalıştırarak Docker PostgreSQL veritabanına bağlanıp ham tabloyu sorgulayın:
```bash
docker compose exec postgres psql -U finsentry_user -d finsentry_db -c "SELECT id, period, account_code, debit, credit, balance FROM financial_records LIMIT 3;"
```
Gelen tabloda göreceğiniz üzere `debit` (borç), `credit` (alacak) ve `balance` (bakiye) alanları `1250` veya `500` gibi açık sayılar yerine tamamen okunamaz şifreli base64 Fernet dizeleri (`gAAAAABq...`) olarak görünmektedir. Yani veritabanı dosyaları çalınsa dahi, `.env` dosyasındaki `SECRET_KEY` olmadan veriler asla okunamaz.

### 2. Dışarıdan Veritabanı veya API Portuna Sızıntı Var Mı?
Sisteminizin kurulu olduğu bilgisayardan dış ağdaki birinin sızıp sızamayacağını doğrulamak için şu komutları deneyin:
```bash
# Backend doğrudan portuna erişim denemesi (Engellenmelidir)
curl http://localhost:8000/

# PostgreSQL portuna doğrudan erişim denemesi (Engellenmelidir)
powershell -Command "Test-NetConnection -ComputerName localhost -Port 5432"
```
Bu portlara host makineden dahi erişilemez (Connection Refused). Sistem sadece Next.js sunucusunun 3000 portundan hizmet verir.

---

## 🛠️ 6. Olası Sorunlar ve Çözümleri

### ❌ Soru: Arayüzde "Sistem Hatası - Yüklü Şirket Verisi Bulunamadı" hatası alıyorum. Neden?
**Çözüm:** Bu hata, sisteme henüz hiçbir veri yüklenmediğini gösterir. Sistem ilk çalıştığında veritabanı tamamen boştur. **4. Adım**'da yer alan `curl` yükleme komutunu çalıştırarak sisteme mizan verisi gönderin, ardından "Yeniden Dene" butonuna basın. Dashboard anında yüklenecektir.

### ❌ Soru: Excel yüklediğimde veriler güncellenmedi.
**Çözüm:** Docker loglarını inceleyerek Celery worker'ın hata alıp almadığını kontrol edin:
```bash
docker compose logs -f worker
```
Dosyanızdaki kolon isimlerinin `Dönem, Hesap Kodu, Hesap Adı, Borç, Alacak, Bakiye` olduğundan ve boş satırlar içermediğinden emin olun.

---

*FinSentry AI ile şirketinizin finansal geleceği yapay zeka güvencesiyle 100% güvende ve izole.*
