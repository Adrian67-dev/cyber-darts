# AETHER Darts: 3D Tréner Šípok

> **Profesionálny 3D šípkový simulátor s AI biomechanickým trénerom pre tréning a hru v reálnom čase.**

![AETHER Darts](https://img.shields.io/badge/Version-1.0.0-cyan?style=for-the-badge&logo=dart)
![License](https://img.shields.io/badge/License-MIT-green?style=for-the-badge)
![Language](https://img.shields.io/badge/Jazyk-Slovenčina-blue?style=for-the-badge)

---

## 🎯 Prehľad

**AETHER Darts** je moderná webová aplikácia spojujúca realistickú 3D fyziku šípov s pokročilou biomechanickou analýzou. Aplikácia funguje ako:

- **3D Šípkový Simulátor** - Realistické vykreslenie bristle terča s dynamickej osvetlením
- **AI Biomechanický Tréner** - Analýza každeho hodu v reálnom čase s konkrétnymi tipmi
- **Herný Systém** - 501, 301, Around the Clock, Voľný tréning
- **Hardware Integrácia** - WebSerial API pre ESP32-C3 s IMU senzorom
- **Fall-back Režim** - Myš/Dotyk ovládanie bez hardwaru

---

## ✨ Kľúčové Funkcie

### 🎮 3D Vizualizácia (Three.js)
- **Realistický bristle terč** - 20 sektorov, Single/Double/Triple krúžky, Outer Bull (25), Bullseye (50)
- **Dynamicke osvetlenie** - Tieňové mapy, rim light, accent lights s animáciou
- **Animované šípy** - Smooth vkľúčenie do terča s fyzikálnou presnosťou
- **Žiarúce trajektórie** - Gradient farebné trasy s časticovým efektom
- **60 FPS** - Optimalizované renderovanie pre plynulý zážitok

### 🤖 AI Biomechanický Tréner
- **Live analýza** po každom 3-hodovom ťahu:
  - ⏱ **Timing uvoľnenia** - Optimálny uhol a rýchlosť
  - 💪 **Stabilita lakťa** - Detekcia drifto (kritické pre presnosť!)
  - 🎯 **Checkout poradenstvo** - Najlepšie finišovanie pre zostávajúce skóre
- **Štatistiky v localStorage** - Presnosť, priemerná bodka, najlepší checkout, hrané hry
- **História ťahov** - Prehľad všetkých hodov s farebným kódovaním

### 📡 Hardware Integrácia (ESP32-C3)
- **WebSerial API** - 115200 baud, newline-delimited JSON
- **Očakávaný formát:**
```json
{"yaw": 0.15, "pitch": 0.35, "speed": 6.2, "drift": 0.02, "release": 1}
```
- **Jednotky:** Uhol v radiánoch, rýchlosť v m/s
- **Kalibrácia** - Jednotkovým tlačidlom nastavíte stred terča
- **Live telemetria** - Yaw, Pitch, Rýchlosť, Drift s farebnými indikátormi

### 🖱️ Mouse/Touch Fallback
- **Ťahaj a pusti** - Intuitívne ovládanie myšou/dotykom
- **Fyzikálne mapovanie** - Rýchlosť a uhol sa počítajú z vstupu
- **Okamžitá hratelnosť** - Žiadny hardware nie je potrebný

### 🔊 Audio Systém (Web Audio API)
- **Dart impact** - Tiché "thud" do bristle
- **Triple/Double/Bullseye** - Unikátne tónové signatúry
- **Announcer** - 180, 140, 100, BUST, GAME SHOT
- **Žiadne externé súbory** - Všetko generované programaticky

---

## 🚀 Inštalácia a Spustenie

### Požiadavky
- Moderný prehliadač s **WebSerial API** (Chrome 89+, Edge 89+, Opera 75+)
- HTTPS alebo `localhost` (WebSerial vyžaduje secure context)
- Pre hardware: **ESP32-C3** s IMU (MPU6050/BMI270) a USB-C kábel

### Rýchly štart
```bash
# Klonovanie
git clone <repository-url>
cd cyber-darts

# Spustenie lokálneho servera (vyžaduje HTTPS pre WebSerial)
npx serve -l 3000 --ssl-cert localhost.pem --ssl-key localhost-key.pem

# Alebo Python (bez SSL - WebSerial nebude fungovať)
python -m http.server 8000
```

### Vygenerovanie SSL certifikátu pre localhost
```bash
# mkcert (odporúčané)
mkcert -install
mkcert localhost

# Alebo OpenSSL
openssl req -x509 -newkey rsa:2048 -keyout localhost-key.pem -out localhost.pem -days 365 -nodes -subj "/CN=localhost"
```

Potom otvorte `https://localhost:3000`

---

## 🔧 Hardvér: ESP32-C3 Firmware

### Schéma zapojenia
```
ESP32-C3          MPU6050 / BMI270
─────────────────────────────────
3V3      ──────►  VCC
GND      ──────►  GND
GPIO 6   ──────►  SDA (I2C)
GPIO 7   ──────►  SCL (I2C)
GPIO 9   ──────►  INT (voliteľné)
```

### Arduino/PlatformIO kód
```cpp
#include <Wire.h>
#include <MPU6050_tockn.h>  // alebo BMI270 knižnica

MPU6050 mpu(Wire);

float yawOffset = 0, pitchOffset = 0;
bool calibrated = false;
unsigned long lastSend = 0;

void setup() {
    Serial.begin(115200);
    Wire.begin(6, 7);  // SDA, SCL
    
    mpu.begin();
    mpu.calcGyroOffsets(true);
    
    // Kalibrácia po 2 sekundách
    delay(2000);
    calibrateCenter();
}

void calibrateCenter() {
    mpu.update();
    yawOffset = mpu.getAngleZ();
    pitchOffset = mpu.getAngleY();
    calibrated = true;
}

void loop() {
    mpu.update();
    
    float yaw = mpu.getAngleZ() - yawOffset;
    float pitch = mpu.getAngleY() - pitchOffset;
    
    // Rýchlosť z akcelerometra (zjednodušené)
    float accelMagnitude = sqrt(
        mpu.getAccX()*mpu.getAccX() + 
        mpu.getAccY()*mpu.getAccY() + 
        mpu.getAccZ()*mpu.getAccZ()
    );
    float speed = map(accelMagnitude, 0, 20, 0, 10);  // 0-10 m/s
    
    // Drift lakťa (rozdiel medzi gyro a accel)
    float drift = mpu.getGyroX() * 0.01;
    
    // Release detekcia (tlačidlo na GPIO 9 alebo threshold)
    int release = digitalRead(9) == HIGH ? 1 : 0;
    
    // Odoslanie každých 20ms (50 Hz)
    if (millis() - lastSend > 20) {
        Serial.printf("{\"yaw\":%.4f,\"pitch\":%.4f,\"speed\":%.2f,\"drift\":%.4f,\"release\":%d}\n",
            yaw * DEG_TO_RAD, pitch * DEG_TO_RAD, speed, drift * DEG_TO_RAD, release);
        lastSend = millis();
    }
}
```

---

## 🎮 Herné Režimy

| Režim | Popis | Cieľ |
|-------|-------|------|
| **501 (Double Out)** | Klasický turnajový formát | Zredukovať 501 na 0, dokončiť Double |
| **301 (Double Out)** | Rýchlejšia verzia | Zredukovať 301 na 0, dokončiť Double |
| **Around the Clock** | Tréning sektorov 1-20 | Zásahnuť sektory v poradí + Bull + Bullseye |
| **Voľný tréning** | Bez pravidiel | Cvičenie a zábava |

### Pravidlá 501/301
- **Double Out** - Musíte skončiť na dvojitom krúžku (Double 1-20, Bullseye)
- **BUST** - Ak skóre klesne pod 0, alebo na 1, alebo skončíte na 0 bez double → skóre sa vráti na začiatok ťahu
- **3 šípy na ťah** - Po 3 hodoch prichádza tip od trénera

---

## 📊 Biomechanické Metriky

### Sledované parametre
| Parameter | Jednotka | Optimálny rozsah | Význam |
|-----------|----------|------------------|--------|
| **Yaw** | ° (stupne) | ±5° | Vodorovný cieľovanie |
| **Pitch** | ° (stupne) | 15°-25° | Uhol uvoľnenia (parabola) |
| **Rýchlosť** | m/s | 5.5-7.5 | Rýchlosť šípu v momente uvoľnenia |
| **Drift lakťa** | ° (stupne) | < 3° | **Kľúčová metrika presnosti!** |

### Prečo je Drift lakťa najdôležitejší?
Lakť musí fungovať ako **pevný bod** (fulcrum). Každý posun lakťa v bøhu mení trajektóriu šípu exponenciálne. Profi hráči majú drift **< 1°**.

---

## 🎯 Coaching Tipy - Príklady

```
❌ KRITICKÝ DRIFT LAKTIA: 5.2° von
   "Tvoj lakť sa posúva von. Upevni ho u tela - 
   predstav si, že držíš zavesku. Cviči 10 min denne."

⚠️ PRÍLIS RÝCHLY HOD: 8.1 m/s (optimál 6.5)
   "Zameraj sa na plynulý zjav bez násilného rýchlenia.
   Rýchlosť prichádza z techniky, nie z sily."

✅ VÝBORNÁ STABILITA: Drift 0.8°
   "Tvoja horná končatina je pevne upevnená - 
   to je základ presnosti! Udržuj to."

💡 CHECKOUT 124: T20, T14, D11
   "Máš 3 šípy. Klidne a presne. Prvý na T20."
```

---

## ⌨️ Klávesové Skratky

| Kláves | Akcia |
|--------|-------|
| **Space** | Hod (v režime myši) |
| **C** | Kalibrovať stred terča |
| **R** | Reštartovať hru |
| **F11** | Fullscreen |

---

## 📁 Štruktúra Projektu

```
cyber-darts/
├── index.html          # Hlavný HTML (Slovenčina)
├── style.css           # Cyberpunk styling, responsive
├── README.md           # Táto dokumentácia
└── src/
    ├── main.js         # Hlavná aplikácia, audio, UI
    ├── dartboard3d.js  # Three.js 3D renderovanie
    ├── physics.js      # Balistická fyzika, biomechanika
    ├── coach.js        # AI tréner, herná logika, štatistiky
    └── serialSensor.js # WebSerial + Mouse fallback
```

---

## 🔒 Bezpečnosť a Prívetivosť

- **Žiadne tracking** - Všetko beží lokálne v prehliadači
- **localStorage** - Štatistiky sa ukladajú len vaše
- **WebSerial** - Priamy prístup k USB iba po vašom potvrdení
- **Žiadne sieťové požiadavky** - Offline-capable (okrem Three.js CDN)

---

## 🐛 Riešenie Problemov

### WebSerial nefunguje
- ✅ Použite **Chrome/Edge** (Firefox/Safari nepodporujú WebSerial)
- ✅ Stránka musí byť na **HTTPS** alebo `localhost`
- ✅ Skontrolujte, či ESP32 je v **boot móde** (nie v programovacom)
- ✅ Skúste iný **USB kábel** (nie len nabíjací)

### Šíp netrafí terč
- Overte **vzdialenosť 2.37 m** od očiária
- Kalibrujte stred terča (**tlačidlo Kalibrovať**)
- Skontrolujte **pitch uhol** (mal by byť 15-25° hore)

### Nízka presnosť
- **Drift lakťa** - Najčastejšia príčina. Cviči pred zrkadlom.
- **Nekonzistentný uvoľnenie** - Vytvorte si rutinu (dýchanie, zrak, uvoľnenie)
- **Príliš rýchly/pomalý hod** - Cielte na 6-7 m/s

---

## 🤝 Prispievanie

1. Forknite repozitár
2. Vytvorte branch (`git checkout -b feature/nova-funkcia`)
3. Commitnite zmeny (`git commit -m 'Pridaná nová funkcia'`)
4. Pushnite (`git push origin feature/nova-funkcia`)
5. Otvorte Pull Request

---

## 📄 Licencia

**MIT License** - Slobodné používanie, úprava a distribúcia.

---

## 🙏 Podakovanie

- **Three.js** - 3D knižnica
- **ESP32-C3 / Espressif** - Hardware
- **WebSerial API** - Moderné webové API
- **Komunita šípkových hráčov** - Inspiracia a testovanie

---

## 📞 Kontakt a Podpora

- **Issues:** GitHub Issues v repozitári
- **Discord:** `#aether-darts` (ak existuje)
- **Email:** aether-darts@example.com

---

> **AETHER Darts** - *Kde sa fyzika stretáva s presnosťou.* 🎯

**Verzia 1.0.0** | **Dec 2026** | **Vyvinuté s ❤️ pre šípkovú komunitu na Slovensku**