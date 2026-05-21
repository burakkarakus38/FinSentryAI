#!/bin/bash
# FinSentry AI - Enterprise One-Click Launcher for Linux/macOS
# Designed for secure, offline/on-premise corporate deployments

# ANSI Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0;37m' # No Color

clear
echo -e "${BLUE}=======================================================================${NC}"
echo -e "${BLUE}              FINSENTRY AI - STRATEJİK CFO KARAR TERMİNALİ             ${NC}"
echo -e "${BLUE}=======================================================================${NC}"
echo

# 1. Check Docker status
echo -e "${BLUE}[1/3] Docker Durumu Kontrol Ediliyor...${NC}"
if ! docker info >/dev/null 2>&1; then
    echo -e "${RED}[HATA] Docker Engine calismiyor veya yuklu degil!${NC}"
    echo
    echo "Lutfen sunlari kontrol edin:"
    echo "1. Docker uygulamasinin acik ve arka planda calisir durumda oldugundan emin olun."
    echo "2. Kullanicinizin docker grubuna dahil oldugunu (Linux) veya izinlerin tam oldugunu dogrulayin."
    echo
    exit 1
fi
echo -e "${GREEN}[OK] Docker Motoru Aktif ve Calisiyor.${NC}"
echo

# 2. Check environment variables
echo -e "${BLUE}[2/3] Cevre Degiskenleri Kontrol Ediliyor (.env)...${NC}"
if [ ! -f ".env" ]; then
    if [ -f ".env.example" ]; then
        echo -e "${YELLOW}[UYARI] .env dosyasi bulunamadi. Sablondan (.env.example) kopyalaniyor...${NC}"
        cp .env.example .env
        echo -e "${GREEN}[OK] Varsayilan .env olusturuldu. Lutfen AES-256 anahtarini kontrol edin.${NC}"
    else
        echo -e "${RED}[HATA] .env veya .env.example dosyalari bulunamadi!${NC}"
        echo "Lutfen kurulum paketini kontrol edin."
        exit 1
    fi
else
    echo -e "${GREEN}[OK] .env Cevre Dosyasi Mevcut.${NC}"
fi
echo

# 3. Boot containers
echo -e "${BLUE}[3/3] FinSentry AI Izole Mikroservis Agi Baslatiliyor...${NC}"
echo "Bu islem ilk kurulumda birkac dakika surebilir. Lutfen bekleyin..."
echo
if ! docker-compose up -d --build; then
    echo -e "${RED}[HATA] Konteynerler ayağa kaldirilamadi!${NC}"
    echo "Lutfen loglari inceleyin veya Docker deamon'ini kontrol edin."
    exit 1
fi

echo
echo -e "${GREEN}[OK] Tum Servisler (Backend, Frontend, DB, Redis, Worker) Basariyla Ayağa Kalkti.${NC}"
echo
echo -e "${BLUE}=======================================================================${NC}"
echo -e "${GREEN}          SİSTEM HAZIR! ARACINIZ CANLI VE GÜVENLİ AG ÜZERİNDE ÇALIŞIYOR  ${NC}"
echo -e "${BLUE}=======================================================================${NC}"
echo "Tarayiciniz 'http://localhost:3000' adresine yonlendiriliyor..."
echo
echo "Bu terminal penceresini kapatabilirsiniz, servisler arka planda calisacaktir."
echo

# Open default browser based on OS type
URL="http://localhost:3000"
if [[ "$OSTYPE" == "darwin"* ]]; then
    # macOS
    open "$URL"
elif [[ "$OSTYPE" == "linux-gnu"* ]]; then
    # Linux
    if command -v xdg-open > /dev/null; then
        xdg-open "$URL"
    elif command -v sensible-browser > /dev/null; then
        sensible-browser "$URL"
    else
        echo -e "${YELLOW}[BİLGİ] Otomatik tarayici acilamadi. Lutfen tarayicinizi acip su adrese gidin: $URL${NC}"
    fi
else
    echo -e "${YELLOW}[BİLGİ] Lutfen tarayicinizi acip su adrese gidin: $URL${NC}"
fi

sleep 3
exit 0
