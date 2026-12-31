/**
 * AETHER Darts: 3D Tréner Šípok
 * Hlavná aplikácia - spája všetky moduly dohromady
 */

import { Dartboard3D, getSectorFromPosition } from './dartboard3d.js';
import { DartPhysics, PHYSICS_CONSTANTS } from './physics.js';
import { AetherCoach } from './coach.js';
import { SerialSensor, MouseThrowSimulator } from './serialSensor.js';
import * as THREE from 'https://unpkg.com/three@0.170.0/build/three.module.js';

// ============================================
// AUDIO SYSTEM
// ============================================

class AudioManager {
    constructor() {
        this.audioContext = null;
        this.sounds = {};
        this.enabled = false;
        this.masterGain = null;
    }

    async init() {
        if (this.audioContext) return;
        
        this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
        this.masterGain = this.audioContext.createGain();
        this.masterGain.connect(this.audioContext.destination);
        this.masterGain.gain.value = 0.5;
        
        // Generovať zvuky programaticky
        this.generateSounds();
        
        // Unlock na prvý user interaction
        document.body.addEventListener('click', () => this.unlock(), { once: true });
        document.body.addEventListener('keydown', () => this.unlock(), { once: true });
    }

    unlock() {
        if (this.audioContext.state === 'suspended') {
            this.audioContext.resume();
        }
        this.enabled = true;
        const unlockBtn = document.getElementById('audioUnlock');
        if (unlockBtn) unlockBtn.style.display = 'none';
    }

    generateSounds() {
        // Dart impact - tichý "thud" do bristle
        this.sounds.impact = this.createImpactSound();
        
        // Bullseye - zvonivý zvuk
        this.sounds.bullseye = this.createBullseyeSound();
        
        // Triple - vysoký tón
        this.sounds.triple = this.createTripleSound();
        
        // Double - středný tón
        this.sounds.double = this.createDoubleSound();
        
        // Miss - hvizdanie
        this.sounds.miss = this.createMissSound();
        
        // Announcer - generované hlasy (jednoduché tóny)
        this.sounds.announcer = this.createAnnouncerSounds();
    }

    createImpactSound() {
        return () => {
            if (!this.enabled) return;
            const osc = this.audioContext.createOscillator();
            const gain = this.audioContext.createGain();
            const filter = this.audioContext.createBiquadFilter();
            
            osc.type = 'sine';
            osc.frequency.setValueAtTime(150, this.audioContext.currentTime);
            osc.frequency.exponentialRampToValueAtTime(50, this.audioContext.currentTime + 0.15);
            
            filter.type = 'lowpass';
            filter.frequency.value = 300;
            
            gain.gain.setValueAtTime(0.3, this.audioContext.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, this.audioContext.currentTime + 0.2);
            
            osc.connect(filter).connect(gain).connect(this.masterGain);
            osc.start();
            osc.stop(this.audioContext.currentTime + 0.2);
        };
    }

    createBullseyeSound() {
        return () => {
            if (!this.enabled) return;
            const notes = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6
            notes.forEach((freq, i) => {
                const osc = this.audioContext.createOscillator();
                const gain = this.audioContext.createGain();
                osc.type = 'sine';
                osc.frequency.value = freq;
                gain.gain.setValueAtTime(0.15, this.audioContext.currentTime + i * 0.08);
                gain.gain.exponentialRampToValueAtTime(0.001, this.audioContext.currentTime + i * 0.08 + 0.3);
                osc.connect(gain).connect(this.masterGain);
                osc.start(this.audioContext.currentTime + i * 0.08);
                osc.stop(this.audioContext.currentTime + i * 0.08 + 0.4);
            });
        };
    }

    createTripleSound() {
        return () => {
            if (!this.enabled) return;
            const osc = this.audioContext.createOscillator();
            const gain = this.audioContext.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(880, this.audioContext.currentTime);
            osc.frequency.exponentialRampToValueAtTime(1320, this.audioContext.currentTime + 0.1);
            gain.gain.setValueAtTime(0.2, this.audioContext.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, this.audioContext.currentTime + 0.15);
            osc.connect(gain).connect(this.masterGain);
            osc.start();
            osc.stop(this.audioContext.currentTime + 0.15);
        };
    }

    createDoubleSound() {
        return () => {
            if (!this.enabled) return;
            const osc = this.audioContext.createOscillator();
            const gain = this.audioContext.createGain();
            osc.type = 'square';
            osc.frequency.setValueAtTime(440, this.audioContext.currentTime);
            osc.frequency.exponentialRampToValueAtTime(660, this.audioContext.currentTime + 0.1);
            gain.gain.setValueAtTime(0.15, this.audioContext.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, this.audioContext.currentTime + 0.15);
            osc.connect(gain).connect(this.masterGain);
            osc.start();
            osc.stop(this.audioContext.currentTime + 0.15);
        };
    }

    createMissSound() {
        return () => {
            if (!this.enabled) return;
            const osc = this.audioContext.createOscillator();
            const gain = this.audioContext.createGain();
            const filter = this.audioContext.createBiquadFilter();
            
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(200, this.audioContext.currentTime);
            osc.frequency.exponentialRampToValueAtTime(50, this.audioContext.currentTime + 0.3);
            
            filter.type = 'highpass';
            filter.frequency.value = 100;
            
            gain.gain.setValueAtTime(0.1, this.audioContext.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, this.audioContext.currentTime + 0.3);
            
            osc.connect(filter).connect(gain).connect(this.masterGain);
            osc.start();
            osc.stop(this.audioContext.currentTime + 0.3);
        };
    }

    createAnnouncerSounds() {
        const phrases = {
            '180': [523, 659, 784, 1047],
            '140': [440, 554, 659],
            '100': [392, 494, 587],
            'bust': [200, 150, 100],
            'game_shot': [523, 659, 784, 1047, 1319, 1568],
            'checkout': [392, 523, 659, 784]
        };
        
        const play = (phrase) => {
            if (!this.enabled || !phrases[phrase]) return;
            const notes = phrases[phrase];
            notes.forEach((freq, i) => {
                const osc = this.audioContext.createOscillator();
                const gain = this.audioContext.createGain();
                osc.type = 'sine';
                osc.frequency.value = freq;
                gain.gain.setValueAtTime(0.12, this.audioContext.currentTime + i * 0.12);
                gain.gain.exponentialRampToValueAtTime(0.001, this.audioContext.currentTime + i * 0.12 + 0.25);
                osc.connect(gain).connect(this.masterGain);
                osc.start(this.audioContext.currentTime + i * 0.12);
                osc.stop(this.audioContext.currentTime + i * 0.12 + 0.3);
            });
        };
        
        return { play };
    }

    play(soundName) {
        if (this.sounds[soundName] && typeof this.sounds[soundName] === 'function') {
            this.sounds[soundName]();
        } else if (this.sounds.announcer && this.sounds.announcer.play) {
            this.sounds.announcer.play(soundName);
        }
    }

    setVolume(volume) {
        if (this.masterGain) {
            this.masterGain.gain.value = Math.max(0, Math.min(1, volume));
        }
    }
}

// ============================================
// TRAJECTORY CANVAS RENDERER
// ============================================

class TrajectoryRenderer {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.width = canvas.width;
        this.height = canvas.height;
        
        // Dáta pre vykreslenie
        this.idealPath = [];
        this.actualPath = [];
        this.elbowArc = [];
        this.throwParams = null;
        this.impactPoint = null;
    }

    resize() {
        const rect = this.canvas.getBoundingClientRect();
        this.width = rect.width;
        this.height = rect.height;
        this.canvas.width = this.width;
        this.canvas.height = this.height;
    }

    setThrowData(params, trajectory, impact) {
        this.throwParams = params;
        
        // Konvertovať trajektóriu na canvas súradnice
        // X: -0.5 až 0.5 metre (vodorovne) -> canvas width
        // Y: 0 až 2.5 metre (zvisle) -> canvas height
        // Z: 0 až -2.5 metre (hlbka) -> farebná označenie
        
        this.actualPath = trajectory.slice(0, -1).map(p => ({
            x: (p.x + 0.5) / 1.0 * this.width,
            y: this.height - (p.y / 2.5) * this.height,
            z: p.z
        }));
        
        // Ideálna trajektória (pre dané parametre)
        this.generateIdealPath();
        
        // Lakťový obluk (simulovaný z drift parametra)
        this.generateElbowArc();
        
        // Dopad
        if (impact) {
            this.impactPoint = {
                x: (impact.x + 0.5) / 1.0 * this.width,
                y: this.height - (impact.y / 2.5) * this.height
            };
        }
        
        this.render();
    }

    generateIdealPath() {
        // Jednoduchá parabolická krivka pre ideálny hod
        this.idealPath = [];
        const steps = 50;
        for (let i = 0; i <= steps; i++) {
            const t = i / steps;
            const x = t * 0.5; // 0.5 metre vpravo
            const z = -t * 2.37; // 2.37 metre do terča
            // Parabola: y = h + v0y*t - 0.5*g*t^2
            const flightTime = 2.37 / 6.5 * t; // priemerný čas letu
            const y = 1.6 + Math.sin(0.35) * 6.5 * flightTime - 0.5 * 9.81 * flightTime * flightTime;
            
            this.idealPath.push({
                x: (x + 0.5) / 1.0 * this.width,
                y: this.height - (y / 2.5) * this.height
            });
        }
    }

    generateElbowArc() {
        if (!this.throwParams) return;
        
        this.elbowArc = [];
        const drift = this.throwParams.drift || 0;
        const steps = 30;
        
        for (let i = 0; i <= steps; i++) {
            const t = i / steps;
            // Lakť sa pohybuje v obluku
            const x = t * 0.3; // 0.3m vpravo
            const z = -t * 1.0; // 1m dopredu
            const y = 1.6 - t * 0.3 + Math.sin(t * Math.PI) * 0.15; // Obluk
            // Pridať drift
            const driftX = drift * t * 0.5;
            
            this.elbowArc.push({
                x: (x + driftX + 0.5) / 1.0 * this.width,
                y: this.height - (y / 2.5) * this.height
            });
        }
    }

    render() {
        this.resize();
        const ctx = this.ctx;
        
        // Clear
        ctx.clearRect(0, 0, this.width, this.height);
        
        // Mriežka
        this.drawGrid(ctx);
        
        // Ideálna trajektória
        this.drawPath(ctx, this.idealPath, '#00ff88', 2, [10, 5]);
        
        // Lakťový obluk
        this.drawPath(ctx, this.elbowArc, '#ffaa00', 2, [5, 5]);
        
        // Skutočná trajektória
        this.drawPath(ctx, this.actualPath, '#ff4444', 3, []);
        
        // Dopad
        if (this.impactPoint) {
            this.drawImpact(ctx, this.impactPoint);
        }
        
        // Legenda bodky
        this.drawLegendDots(ctx);
    }

    drawGrid(ctx) {
        ctx.strokeStyle = 'rgba(255,255,255,0.03)';
        ctx.lineWidth = 1;
        
        // Vertikálne
        for (let i = 0; i <= 10; i++) {
            const x = (i / 10) * this.width;
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, this.height);
            ctx.stroke();
        }
        
        // Horizontálne
        for (let i = 0; i <= 8; i++) {
            const y = (i / 8) * this.height;
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(this.width, y);
            ctx.stroke();
        }
        
        // Terč linka
        ctx.strokeStyle = 'rgba(255,170,0,0.3)';
        ctx.lineWidth = 2;
        ctx.setLineDash([10, 5]);
        ctx.beginPath();
        ctx.moveTo(this.width * 0.9, 0);
        ctx.lineTo(this.width * 0.9, this.height);
        ctx.stroke();
        ctx.setLineDash([]);
        
        // Popisky
        ctx.fillStyle = 'rgba(255,255,255,0.4)';
        ctx.font = '10px Rajdhani';
        ctx.fillText('Hráč', 5, 15);
        ctx.fillText('Terč', this.width - 35, 15);
        ctx.fillText('2.37m', this.width * 0.9 - 20, this.height - 5);
    }

    drawPath(ctx, points, color, width, dash) {
        if (points.length < 2) return;
        
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        
        if (dash.length > 0) ctx.setLineDash(dash);
        
        ctx.beginPath();
        ctx.moveTo(points[0].x, points[0].y);
        
        for (let i = 1; i < points.length; i++) {
            ctx.lineTo(points[i].x, points[i].y);
        }
        
        ctx.stroke();
        ctx.setLineDash([]);
    }

    drawImpact(ctx, point) {
        // Kruh dopadu
        const gradient = ctx.createRadialGradient(point.x, point.y, 0, point.x, point.y, 15);
        gradient.addColorStop(0, 'rgba(255,68,68,0.8)');
        gradient.addColorStop(1, 'rgba(255,68,68,0)');
        
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(point.x, point.y, 15, 0, Math.PI * 2);
        ctx.fill();
        
        // Stred
        ctx.fillStyle = '#ff4444';
        ctx.beginPath();
        ctx.arc(point.x, point.y, 4, 0, Math.PI * 2);
        ctx.fill();
        
        // Popis
        ctx.fillStyle = '#ff4444';
        ctx.font = 'bold 11px Orbitron';
        ctx.textAlign = 'center';
        ctx.fillText('DOPAD', point.x, point.y - 20);
    }

    drawLegendDots(ctx) {
        const dots = [
            { color: '#00ff88', label: 'Ideálna' },
            { color: '#ff4444', label: 'Tvoja' },
            { color: '#ffaa00', label: 'Lakť' }
        ];
        
        dots.forEach((dot, i) => {
            const x = 10;
            const y = this.height - 50 + i * 18;
            
            ctx.fillStyle = dot.color;
            ctx.beginPath();
            ctx.arc(x + 6, y, 5, 0, Math.PI * 2);
            ctx.fill();
            
            ctx.fillStyle = 'rgba(255,255,255,0.6)';
            ctx.font = '10px Rajdhani';
            ctx.textAlign = 'left';
            ctx.fillText(dot.label, x + 15, y + 3);
        });
    }

    clear() {
        this.ctx.clearRect(0, 0, this.width, this.height);
        this.actualPath = [];
        this.idealPath = [];
        this.elbowArc = [];
        this.impactPoint = null;
    }
}

// ============================================
// MAIN APPLICATION
// ============================================

class AetherDartsApp {
    constructor() {
        this.dartboard = null;
        this.physics = new DartPhysics();
        this.coach = new AetherCoach();
        this.serialSensor = new SerialSensor();
        this.mouseSimulator = null;
        this.audio = new AudioManager();
        this.trajectoryRenderer = null;
        
        this.currentSensor = null; // 'serial' | 'mouse'
        this.isThrowing = false;
        this.lastTelemetry = null;
        
        this.init();
    }

    async init() {
        // Inicializácia audio
        await this.audio.init();
        
        // Získať DOM elementy
        this.cacheElements();
        
        // Inicializácia 3D terča
        await this.initDartboard();
        
        // Inicializácia trajectory canvas
        this.initTrajectoryCanvas();
        
        // Inicializácia senzorov
        this.initSensors();
        
        // Inicializácia trénera
        this.initCoach();
        
        // Event listeners
        this.bindEvents();
        
        // Načítať uložené štatistiky
        this.updateStatsDisplay();
        
        // Skryť loading overlay
        this.hideLoading();
        
        // Spustiť telemetry update loop
        this.startTelemetryLoop();
        
        console.log('AETHER Darts inicializované!');
    }

    cacheElements() {
        this.elements = {
            canvas: document.getElementById('threeCanvas'),
            loadingOverlay: document.getElementById('loadingOverlay'),
            connectBtn: document.getElementById('connectSensorBtn'),
            calibrateBtn: document.getElementById('calibrateBtn'),
            throwBtn: document.getElementById('throwBtn'),
            statusDot: document.getElementById('statusDot'),
            statusText: document.getElementById('statusText'),
            gameMode: document.getElementById('gameMode'),
            currentScore: document.getElementById('currentScore'),
            dartsLeft: document.getElementById('dartsLeft'),
            yawValue: document.getElementById('yawValue'),
            pitchValue: document.getElementById('pitchValue'),
            speedValue: document.getElementById('speedValue'),
            driftValue: document.getElementById('driftValue'),
            yawBar: document.getElementById('yawBar'),
            pitchBar: document.getElementById('pitchBar'),
            speedBar: document.getElementById('speedBar'),
            driftBar: document.getElementById('driftBar'),
            coachingTips: document.getElementById('coachingTips'),
            turnHistory: document.getElementById('turnHistory'),
            avgScore: document.getElementById('avgScore'),
            accuracy: document.getElementById('accuracy'),
            bestCheckout: document.getElementById('bestCheckout'),
            gamesPlayed: document.getElementById('gamesPlayed')
        };
    }

    async initDartboard() {
        this.dartboard = new Dartboard3D(this.elements.canvas);
        await this.dartboard.init();
    }

    initTrajectoryCanvas() {
        const canvas = document.getElementById('trajectoryCanvas');
        this.trajectoryRenderer = new TrajectoryRenderer(canvas);
        
        // Resize observer
        const resizeObserver = new ResizeObserver(() => {
            this.trajectoryRenderer.resize();
        });
        resizeObserver.observe(canvas);
    }

    initSensors() {
        // Serial sensor callbacks
        this.serialSensor.setCallbacks({
            onConnect: () => this.onSensorConnect('serial'),
            onDisconnect: (error) => this.onSensorDisconnect('serial', error),
            onData: (telemetry) => this.onTelemetry(telemetry),
            onError: (error) => this.onSensorError('serial', error)
        });
        
        this.serialSensor.setThrowCallback((throwData) => {
            this.processThrow(throwData);
        });
        
        // Mouse simulator
        this.mouseSimulator = new MouseThrowSimulator(this.elements.canvas);
        this.mouseSimulator.setThrowCallback((throwData) => {
            this.processThrow(throwData);
        });
        
        // Predvolene: mouse mode
        this.currentSensor = 'mouse';
        this.updateSensorUI();
    }

    initCoach() {
        this.coach.setCallbacks({
            onScoreUpdate: (score, dartsLeft) => this.updateScoreDisplay(score, dartsLeft),
            onTurnComplete: (turnData) => this.onTurnComplete(turnData),
            onGameWin: (turns) => this.onGameWin(turns),
            onBust: (score) => this.onBust(score),
            onCoachingTip: (tips) => this.displayCoachingTips(tips),
            onStatsUpdate: (stats) => this.updateStatsDisplay(stats)
        });
    }

    bindEvents() {
        // Connect button
        this.elements.connectBtn.addEventListener('click', () => this.toggleSensorConnection());
        
        // Calibrate button
        this.elements.calibrateBtn.addEventListener('click', () => this.calibrateCenter());
        
        // Throw button (pre mouse mode)
        this.elements.throwBtn.addEventListener('click', () => this.simulateThrow());
        
        // Game mode change
        this.elements.gameMode.addEventListener('change', (e) => {
            this.coach.setGameMode(e.target.value);
            this.dartboard.clearDarts();
            this.dartboard.clearTrajectories();
            this.trajectoryRenderer.clear();
        });
        
        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => {
            if (e.code === 'Space' && this.currentSensor === 'mouse' && !this.isThrowing) {
                e.preventDefault();
                this.simulateThrow();
            }
            if (e.code === 'KeyC') {
                this.calibrateCenter();
            }
            if (e.code === 'KeyR') {
                this.coach.resetGame();
                this.dartboard.clearDarts();
                this.dartboard.clearTrajectories();
                this.trajectoryRenderer.clear();
            }
        });
    }

    // ============================================
    // SENSOR MANAGEMENT
    // ============================================

    async toggleSensorConnection() {
        if (this.currentSensor === 'serial' && this.serialSensor.connected) {
            await this.serialSensor.disconnect();
            this.switchToMouseMode();
        } else if (this.currentSensor === 'mouse') {
            try {
                this.elements.connectBtn.disabled = true;
                this.elements.connectBtn.innerHTML = '<span class="btn-icon">⏳</span> Pripájam...';
                
                await this.serialSensor.connect();
                // onSensorConnect sa volá callbackom
            } catch (error) {
                this.elements.connectBtn.disabled = false;
                this.elements.connectBtn.innerHTML = '<span class="btn-icon">🔌</span> Pripojiť ESP32 senzor (USB)';
                this.showError('Nepodarilo sa pripojiť senzor: ' + error.message);
            }
        }
    }

    onSensorConnect(type) {
        this.currentSensor = 'serial';
        this.switchToSerialMode();
    }

    onSensorDisconnect(type, error) {
        this.switchToMouseMode();
        if (error) {
            this.showError('Senzor odpojený: ' + error.message);
        }
    }

    onSensorError(type, error) {
        this.showError('Chyba senzora: ' + error.message);
    }

    switchToSerialMode() {
        this.currentSensor = 'serial';
        this.elements.connectBtn.innerHTML = '<span class="btn-icon">🔌</span> Odpojiť senzor';
        this.elements.connectBtn.disabled = false;
        this.elements.connectBtn.classList.remove('btn-primary');
        this.elements.connectBtn.classList.add('btn-secondary');
        this.elements.calibrateBtn.disabled = false;
        this.elements.throwBtn.style.display = 'none';
        this.elements.statusDot.classList.add('connected');
        this.elements.statusText.textContent = 'Senzor: Pripojený (ESP32-C3)';
    }

    switchToMouseMode() {
        this.currentSensor = 'mouse';
        this.elements.connectBtn.innerHTML = '<span class="btn-icon">🔌</span> Pripojiť ESP32 senzor (USB)';
        this.elements.connectBtn.disabled = false;
        this.elements.connectBtn.classList.remove('btn-secondary');
        this.elements.connectBtn.classList.add('btn-primary');
        this.elements.calibrateBtn.disabled = true;
        this.elements.throwBtn.style.display = 'inline-flex';
        this.elements.statusDot.classList.remove('connected');
        this.elements.statusText.textContent = 'Senzor: Odpojený (Režim myši/dotyku)';
    }

    calibrateCenter() {
        if (this.currentSensor === 'serial') {
            this.serialSensor.calibrateCenter();
            this.showMessage('Stred terča kalibrovaný!', 'success');
        }
    }

    // ============================================
    // TELEMETRY & THROW PROCESSING
    // ============================================

    onTelemetry(telemetry) {
        this.lastTelemetry = telemetry;
        this.updateTelemetryDisplay(telemetry);
    }

    updateTelemetryDisplay(telemetry) {
        const { yaw, pitch, speed, drift, release } = telemetry;
        
        // Hodnoty
        this.elements.yawValue.textContent = (yaw * 180 / Math.PI).toFixed(1) + '°';
        this.elements.pitchValue.textContent = (pitch * 180 / Math.PI).toFixed(1) + '°';
        this.elements.speedValue.textContent = speed.toFixed(1) + ' m/s';
        this.elements.driftValue.textContent = (drift * 180 / Math.PI).toFixed(1) + '°';
        
        // Progress bary (normalizované)
        this.elements.yawBar.style.width = Math.min(100, Math.abs(yaw) * 180 / Math.PI / 30 * 100) + '%';
        this.elements.pitchBar.style.width = Math.min(100, Math.abs(pitch) * 180 / Math.PI / 45 * 100) + '%';
        this.elements.speedBar.style.width = Math.min(100, speed / 10 * 100) + '%';
        this.elements.driftBar.style.width = Math.min(100, Math.abs(drift) * 180 / Math.PI / 10 * 100) + '%';
        
        // Farby podľa hodnôt
        this.updateBarColor(this.elements.driftBar, Math.abs(drift) * 180 / Math.PI, 3, 1);
    }

    updateBarColor(bar, value, warningThreshold, errorThreshold) {
        bar.classList.remove('warning', 'error');
        if (value > errorThreshold) {
            bar.classList.add('error');
        } else if (value > warningThreshold) {
            bar.classList.add('warning');
        }
    }

    startTelemetryLoop() {
        setInterval(() => {
            if (this.currentSensor === 'mouse') {
                const telemetry = this.mouseSimulator.getTelemetry();
                this.updateTelemetryDisplay(telemetry);
            }
        }, 50); // 20 FPS pre UI
    }

    async processThrow(throwParams) {
        if (this.isThrowing) return;
        this.isThrowing = true;
        
        try {
            // Fyzikálna simulácia
            const result = this.physics.calculateTrajectory(throwParams);
            
            // Skóre
            const scoreResult = this.physics.calculateScore(result.impact.x, result.impact.y);
            
            // Pridať šíp do 3D terča
            if (result.hitBoard) {
                this.dartboard.addDart(result.impact.x, result.impact.y);
            }
            
            // Pridať trajektóriu
            this.dartboard.addTrajectory(this.physics.sampleTrajectory(result.trajectory));
            
            // Zobraziť v trajectory canvas
            this.trajectoryRenderer.setThrowData(throwParams, result.trajectory, result.impact);
            
            // Zvuk
            this.playImpactSound(scoreResult);
            
            // Spracovať v trénerovi
            const gameResult = this.coach.processThrow(scoreResult, throwParams);
            
            // Checkout zvuk
            if (gameResult.checkoutAdvice) {
                // Voliteľne: hrať announcer
            }
            
        } catch (error) {
            console.error('Throw processing error:', error);
        } finally {
            this.isThrowing = false;
        }
    }

    playImpactSound(scoreResult) {
        const { ring, score } = scoreResult;
        
        if (ring === 'bullseye') {
            this.audio.play('bullseye');
        } else if (ring === 'triple') {
            this.audio.play('triple');
            if (score === 60) this.audio.sounds.announcer.play('180');
            else if (score >= 100) this.audio.sounds.announcer.play('140');
            else if (score >= 60) this.audio.sounds.announcer.play('100');
        } else if (ring === 'double') {
            this.audio.play('double');
        } else if (ring === 'outer-bull') {
            this.audio.play('bullseye');
        } else if (ring === 'single') {
            this.audio.play('impact');
        } else {
            this.audio.play('miss');
        }
    }

    simulateThrow() {
        if (this.currentSensor === 'mouse') {
            const throwData = this.mouseSimulator.consumeThrowData();
            if (throwData) {
                this.processThrow(throwData);
            }
        }
    }

    // ============================================
    // COACH CALLBACKS
    // ============================================

    updateScoreDisplay(score, dartsLeft) {
        this.elements.currentScore.textContent = score;
        this.elements.dartsLeft.textContent = dartsLeft;
    }

    onTurnComplete(turnData) {
        // Pridať do histórie UI
        this.addToHistoryUI(turnData);
    }

    onGameWin(turns) {
        this.audio.sounds.announcer.play('game_shot');
        this.showMessage(`VÝHRA! Dokončené za ${turns} ťahov! 🎉`, 'success');
        this.dartboard.clearDarts();
        this.dartboard.clearTrajectories();
    }

    onBust(score) {
        this.audio.sounds.announcer.play('bust');
        this.showMessage(`BUST! Skóre sa vracia na ${score}`, 'error');
    }

    displayCoachingTips(tips) {
        const container = this.elements.coachingTips;
        container.innerHTML = '';
        
        if (tips.length === 0) {
            container.innerHTML = '<p class="tip-placeholder">Ďalšie tipy po skončení ťahu...</p>';
            return;
        }
        
        tips.forEach(tip => {
            const div = document.createElement('div');
            div.className = `coaching-tip ${tip.type || ''}`;
            div.innerHTML = `
                <div class="tip-title">${tip.title}${tip.throwNumber ? ` (Hod ${tip.throwNumber})` : ''}</div>
                <div class="tip-text">${tip.text}</div>
            `;
            container.appendChild(div);
        });
    }

    addToHistoryUI(turnData) {
        const container = this.elements.turnHistory;
        
        // Odstrániť placeholder
        const placeholder = container.querySelector('.history-placeholder');
        if (placeholder) placeholder.remove();
        
        const div = document.createElement('div');
        div.className = 'turn-entry';
        
        const totalScore = turnData.throws.reduce((sum, t) => sum + t.score, 0);
        const bustClass = turnData.bust ? 'bust' : '';
        
        div.innerHTML = `
            <div class="turn-header">
                <span class="turn-number">Ťah #${this.coach.getHistory().indexOf(turnData) + 1}</span>
                <span class="turn-score ${bustClass}">${turnData.bust ? 'BUST!' : totalScore}</span>
            </div>
            <div class="turn-darts">
                ${turnData.throws.map(t => `
                    <span class="dart-result ${t.score > 0 ? 'hit' : 'miss'}">
                        ${t.ring === 'miss' ? 'MIMO' : `${this.coach.getRingName(t.ring)} ${t.sector} = ${t.score}`}
                    </span>
                `).join('')}
            </div>
        `;
        
        container.insertBefore(div, container.firstChild);
        
        // Obmedziť počet zobrazených
        const entries = container.querySelectorAll('.turn-entry');
        if (entries.length > 20) {
            entries[entries.length - 1].remove();
        }
    }

    updateStatsDisplay(stats) {
        const s = stats || this.coach.getStats();
        this.elements.avgScore.textContent = s.avgScore || '0.0';
        this.elements.accuracy.textContent = (s.accuracy || 0) + '%';
        this.elements.bestCheckout.textContent = s.bestCheckout || '-';
        this.elements.gamesPlayed.textContent = s.gamesPlayed || '0';
    }

    // ============================================
    // UI HELPERS
    // ============================================

    hideLoading() {
        this.elements.loadingOverlay.classList.add('hidden');
        setTimeout(() => {
            this.elements.loadingOverlay.style.display = 'none';
        }, 300);
    }

    showMessage(message, type = 'info') {
        // Vytvoriť dočasnú notifikáciu
        const notification = document.createElement('div');
        notification.className = `notification notification-${type}`;
        notification.style.cssText = `
            position: fixed;
            top: 80px;
            left: 50%;
            transform: translateX(-50%);
            padding: 1rem 2rem;
            border-radius: 8px;
            font-family: 'Orbitron', monospace;
            font-weight: 600;
            z-index: 1000;
            animation: slideDown 0.3s ease-out;
            background: ${type === 'error' ? 'linear-gradient(135deg, #ff3344, #ff6666)' : 
                          type === 'success' ? 'linear-gradient(135deg, #00ff88, #00cc6a)' : 
                          'linear-gradient(135deg, #00aaff, #0088cc)'};
            color: #0a0e17;
            box-shadow: 0 5px 30px rgba(0,0,0,0.3);
        `;
        notification.textContent = message;
        document.body.appendChild(notification);
        
        setTimeout(() => {
            notification.style.animation = 'slideUp 0.3s ease-in forwards';
            setTimeout(() => notification.remove(), 300);
        }, 3000);
    }

    showError(message) {
        this.showMessage(message, 'error');
    }
}

// ============================================
// ENTRY POINT
// ============================================

// Pridať animácie pre notifikácie
const style = document.createElement('style');
style.textContent = `
@keyframes slideDown {
    from { opacity: 0; transform: translateX(-50%) translateY(-20px); }
    to { opacity: 1; transform: translateX(-50%) translateY(0); }
}
@keyframes slideUp {
    from { opacity: 1; transform: translateX(-50%) translateY(0); }
    to { opacity: 0; transform: translateX(-50%) translateY(-20px); }
}
.telemetry-fill.error { background: linear-gradient(90deg, #ff3344, #ff6666) !important; }
.telemetry-fill.warning { background: linear-gradient(90deg, #ffaa00, #ffcc00) !important; }
`;
document.head.appendChild(style);

// Spustiť aplikáciu
document.addEventListener('DOMContentLoaded', () => {
    window.aetherDarts = new AetherDartsApp();
});

// Export pre debug
export { AetherDartsApp };