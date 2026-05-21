@echo off
:: FinSentry AI - Enterprise One-Click Launcher for Windows
:: Designed for secure, offline/on-premise corporate deployments

title FinSentry AI - CFO Decision Support Terminal
color 0F
cls

echo =======================================================================
echo              FINSENTRY AI - STRATEJİK CFO KARAR TERMİNALİ
echo =======================================================================
echo.
echo [1/3] Docker Durumu Kontrol Ediliyor...
docker info >nul 2>&1
if %errorlevel% neq 0 (
    color 0C
    echo.
    echo [HATA] Docker Desktop calismiyor veya yuklu degil!
    echo.
    echo Lutfen sunlari kontrol edin:
    echo 1. Docker Desktop uygulamasinin acik oldugundan emin olun.
    echo 2. Docker komut satiri aracinin sistem PATH degiskenine ekli oldugunu dogrulayin.
    echo.
    echo Cikmak icin bir tusa basin...
    pause >nul
    exit /b 1
)
echo [OK] Docker Motoru Aktif ve Calisiyor.
echo.

echo [2/3] Cevre Degiskenleri Kontrol Ediliyor (.env)...
if not exist ".env" (
    if exist ".env.example" (
        echo [UYARI] .env dosyasi bulunamadi. Sablondan (.env.example) kopyalaniyor...
        copy .env.example .env >nul
        echo [OK] Varsayilan .env olusturuldu. Lutfen AES-256 anahtarlarini kontrol edin.
    ) else (
        color 0C
        echo [HATA] .env veya .env.example dosyalari bulunamadi!
        echo Lutfen kurulum paketini kontrol edin.
        pause >nul
        exit /b 1
    )
) else (
    echo [OK] .env Cevre Dosyasi Mevcut.
)
echo.

echo [3/3] FinSentry AI Izole Mikroservis Agi Baslatiliyor...
echo Bu islem ilk kurulumda birkac dakika surebilir. Lutfen bekleyin...
echo.
docker-compose up -d --build
if %errorlevel% neq 0 (
    color 0C
    echo.
    echo [HATA] Konteynerler ayağa kaldirilamadi!
    echo Lutfen loglari inceleyin veya Docker Desktop'i kontrol edin.
    pause >nul
    exit /b 1
)
echo.
echo [OK] Tum Servisler (Backend, Frontend, DB, Redis, Worker) Basariyla Ayağa Kalkti.
echo.
echo =======================================================================
echo          SİSTEM HAZIR! ARACINIZ CANLI VE GÜVENLİ AG ÜZERİNDE ÇALIŞIYOR
echo =======================================================================
echo Tarayiciniz 'http://localhost:3000' adresine yonlendiriliyor...
echo.
echo Bu terminal penceresini kapatabilirsiniz, servisler arka planda calisacaktir.
echo.

start http://localhost:3000

timeout /t 5 >nul
exit /b 0
