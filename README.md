# shortList

Sürüşte video özeti uygulaması. Kullanıcılar YouTube videolarının linkini yapıştırdığında, uygulama transkripti çeker, ana fikri özetler, zaman damgalı bölümler çıkarır ve doğal sesli anlatım üretir.

## Özellikler
- YouTube video linki ile özet üretimi
- Türkçe ana özet ve bölüm listesi
- TTS ile sesli anlatım
- Geçmiş ekranı ve kayıtlı videolar
- Mobil görünüm ve PWA desteği

## Proje Yapısı
- backend: FastAPI sunucusu, transcript/summary/TTS akışı
- frontend: React + CRA arayüzü
- memory: gereksinim ve PRD notları
- test_reports: test çıktıları

## Geliştirme Ortamı

### Backend
```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
python server.py
```

### Frontend
```bash
cd frontend
cp .env.example .env
npm install
npm start
```

## Ortam Değişkenleri
Aşağıdaki örnek dosyalar çıkarılmıştır:
- backend/.env.example
- frontend/.env.example

Gizli değerleri kendi ortamınızda doldurun.

## GitHub’a yükleme
```bash
git init
git add .
git commit -m "Initial commit"
git branch -M main
git remote add origin <GITHUB_REPO_URL>
git push -u origin main
```

> Not: repository içindeki .env dosyaları GitHub’a gönderilmez; örnek dosyalarla doldurulmalıdır.
