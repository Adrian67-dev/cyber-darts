/**
 * AETHER Darts: 3D Tréner Šípok - Main Application
 * Complete platform: 3D simulation, AI Coach, Hardware sensors, Multi-language, AI Bot, Global Multiplayer
 */

import { Dartboard3D, getSectorFromPosition } from './dartboard3d.js';
import { DartPhysics, PHYSICS_CONSTANTS, BiomechanicsAnalyzer, AIBot } from './physics.js';
import { AetherCoach, TRANSLATIONS } from './coach.js';
import { SerialSensor, MouseThrowSimulator } from './serialSensor.js';
import { MultiplayerManager, MSG_TYPES, SKILL_TIERS } from './multiplayer.js';
import * as THREE from 'three';

// ============================================
// AUDIO MANAGER (Web Audio API - Generated Sounds)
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
        this.masterGain.gain.value = 0.4;
        this.generateSounds();
        
        // Unlock on first interaction
        const unlock = () => {
            if (this.audioContext.state === 'suspended') this.audioContext.resume();
            this.enabled = true;
            const btn = document.getElementById('audioUnlock');
            if (btn) btn.style.display = 'none';
            document.removeEventListener('click', unlock);
            document.removeEventListener('keydown', unlock);
        };
        document.addEventListener('click', unlock, { once: true });
        document.addEventListener('keydown', unlock, { once: true });
    }

    generateSounds() {
        const ctx = this.audioContext;
        const gain = this.masterGain;
        
        const makeOsc = (type, freq, dur, gainVal = 0.2) => () => {
            if (!this.enabled) return;
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = type;
            osc.frequency.value = freq;
            g.gain.setValueAtTime(gainVal, ctx.currentTime);
            g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
            osc.connect(g).connect(gain);
            osc.start();
            osc.stop(ctx.currentTime + dur);
        };
        
        this.sounds.impact = makeOsc('sine', 150, 0.15, 0.25);
        this.sounds.bullseye = () => {
            if (!this.enabled) return;
            [523, 659, 784, 1047].forEach((f, i) => {
                const osc = ctx.createOscillator();
                const g = ctx.createGain();
                osc.type = 'sine';
                osc.frequency.value = f;
                g.gain.setValueAtTime(0.12, ctx.currentTime + i * 0.08);
                g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.08 + 0.3);
                osc.connect(g).connect(gain);
                osc.start(ctx.currentTime + i * 0.08);
                osc.stop(ctx.currentTime + i * 0.08 + 0.4);
            });
        };
        this.sounds.triple = makeOsc('triangle', 880, 0.12, 0.18);
        this.sounds.double = makeOsc('square', 440, 0.12, 0.15);
        this.sounds.miss = () => {
            if (!this.enabled) return;
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            const f = ctx.createBiquadFilter();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(200, ctx.currentTime);
            osc.frequency.exponentialRampToValueAtTime(50, ctx.currentTime + 0.3);
            f.type = 'highpass'; f.frequency.value = 100;
            g.gain.setValueAtTime(0.08, ctx.currentTime);
            g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
            osc.connect(f).connect(g).connect(gain);
            osc.start(); osc.stop(ctx.currentTime + 0.3);
        };
        
        this.sounds.announcer = {
            play: (phrase) => {
                if (!this.enabled) return;
                const phrases = {
                    '180': [523, 659, 784, 1047],
                    '140': [440, 554, 659],
                    '100': [392, 494, 587],
                    'bust': [200, 150, 100],
                    'game_shot': [523, 659, 784, 1047, 1319, 1568],
                    'checkout': [392, 523, 659, 784]
                };
                const notes = phrases[phrase];
                if (!notes) return;
                notes.forEach((freq, i) => {
                    const osc = ctx.createOscillator();
                    const g = ctx.createGain();
                    osc.type = 'sine';
                    osc.frequency.value = freq;
                    g.gain.setValueAtTime(0.1, ctx.currentTime + i * 0.1);
                    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.1 + 0.25);
                    osc.connect(g).connect(gain);
                    osc.start(ctx.currentTime + i * 0.1);
                    osc.stop(ctx.currentTime + i * 0.1 + 0.3);
                });
            }
        };
    }

    play(name) {
        if (this.sounds[name] && typeof this.sounds[name] === 'function') this.sounds[name]();
        else if (this.sounds.announcer && this.sounds.announcer.play) this.sounds.announcer.play(name);
    }

    setVolume(v) { if (this.masterGain) this.masterGain.gain.value = Math.max(0, Math.min(1, v)); }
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
        this.idealPath = [];
        this.actualPath = [];
        this.elbowArc = [];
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
        this.actualPath = trajectory.slice(0, -1).map(p => ({
            x: (p.x + 0.5) / 1.0 * this.width,
            y: this.height - (p.y / 2.5) * this.height
        }));
        this.generateIdealPath();
        this.generateElbowArc(params);
        if (impact) {
            this.impactPoint = {
                x: (impact.x + 0.5) / 1.0 * this.width,
                y: this.height - (impact.y / 2.5) * this.height
            };
        }
        this.render();
    }

    generateIdealPath() {
        this.idealPath = [];
        for (let i = 0; i <= 50; i++) {
            const t = i / 50;
            const x = t * 0.5;
            const z = -t * 2.37;
            const ft = 2.37 / 6.5 * t;
            const y = 1.6 + Math.sin(0.35) * 6.5 * ft - 0.5 * 9.81 * ft * ft;
            this.idealPath.push({ x: (x + 0.5) / 1.0 * this.width, y: this.height - (y / 2.5) * this.height });
        }
    }

    generateElbowArc(params) {
        this.elbowArc = [];
        const drift = params?.drift || 0;
        for (let i = 0; i <= 30; i++) {
            const t = i / 30;
            const x = t * 0.3 + drift * t * 0.5;
            const z = -t * 1.0;
            const y = 1.6 - t * 0.3 + Math.sin(t * Math.PI) * 0.15;
            this.elbowArc.push({ x: (x + 0.5) / 1.0 * this.width, y: this.height - (y / 2.5) * this.height });
        }
    }

    render() {
        this.resize();
        const ctx = this.ctx;
        ctx.clearRect(0, 0, this.width, this.height);
        
        // Grid
        ctx.strokeStyle = 'rgba(255,255,255,0.03)';
        ctx.lineWidth = 1;
        for (let i = 0; i <= 10; i++) {
            const x = (i / 10) * this.width;
            ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, this.height); ctx.stroke();
        }
        for (let i = 0; i <= 8; i++) {
            const y = (i / 8) * this.height;
            ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(this.width, y); ctx.stroke();
        }
        
        // Board line
        ctx.strokeStyle = 'rgba(255,170,0,0.3)'; ctx.lineWidth = 2; ctx.setLineDash([10, 5]);
        ctx.beginPath(); ctx.moveTo(this.width * 0.9, 0); ctx.lineTo(this.width * 0.9, this.height); ctx.stroke(); ctx.setLineDash([]);
        
        // Paths
        this.drawPath(ctx, this.idealPath, '#00ff88', 2, [10, 5]);
        this.drawPath(ctx, this.elbowArc, '#ffaa00', 2, [5, 5]);
        this.drawPath(ctx, this.actualPath, '#ff4444', 3, []);
        
        // Impact
        if (this.impactPoint) {
            const g = ctx.createRadialGradient(this.impactPoint.x, this.impactPoint.y, 0, this.impactPoint.x, this.impactPoint.y, 15);
            g.addColorStop(0, 'rgba(255,68,68,0.8)'); g.addColorStop(1, 'rgba(255,68,68,0)');
            ctx.fillStyle = g; ctx.beginPath(); ctx.arc(this.impactPoint.x, this.impactPoint.y, 15, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#ff4444'; ctx.beginPath(); ctx.arc(this.impactPoint.x, this.impactPoint.y, 4, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#ff4444'; ctx.font = 'bold 11px Orbitron'; ctx.textAlign = 'center'; ctx.fillText('IMPACT', this.impactPoint.x, this.impactPoint.y - 20);
        }
        
        // Legend
        const dots = [{ c: '#00ff88', l: 'Ideal' }, { c: '#ff4444', l: 'Yours' }, { c: '#ffaa00', l: 'Elbow' }];
        dots.forEach((d, i) => {
            const x = 10, y = this.height - 50 + i * 18;
            ctx.fillStyle = d.c; ctx.beginPath(); ctx.arc(x + 6, y, 5, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.font = '10px Rajdhani'; ctx.textAlign = 'left'; ctx.fillText(d.l, x + 15, y + 3);
        });
    }

    drawPath(ctx, pts, color, w, dash) {
        if (pts.length < 2) return;
        ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        if (dash.length) ctx.setLineDash(dash);
        ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
        ctx.stroke(); ctx.setLineDash([]);
    }

    clear() { this.ctx.clearRect(0, 0, this.width, this.height); this.actualPath = []; this.idealPath = []; this.elbowArc = []; this.impactPoint = null; }
}

// ============================================
// MAIN APPLICATION CLASS
// ============================================

class AetherDartsApp {
    constructor() {
        this.dartboard = null;
        this.physics = new DartPhysics();
        this.coach = new AetherCoach();
        this.serialSensor = new SerialSensor();
        this.mouseSimulator = null;
        this.multiplayer = new MultiplayerManager();
        this.audio = new AudioManager();
        this.trajectoryRenderer = null;
        
        this.currentSensor = 'mouse';
        this.isThrowing = false;
        this.lastTelemetry = null;
        this.telemetryUpdateInterval = null;
        
        // Laser aim
        this.laserAimEnabled = true;
        this.lastLaserUpdate = 0;
        
        // Multiplayer state
        this.matchActive = false;
        this.myTurn = true;
        
        this.init();
    }

    async init() {
        try {
            await this.audio.init();
            this.cacheElements();
            
            // Initialize 3D board with error handling - don't block UI if it fails
            try {
                await this.initDartboard();
            } catch (err) {
                console.warn('3D board init failed, continuing without 3D:', err);
                this.showMessage('3D režim nedostupný - používam 2D fallback', 'warning');
            }
            
            this.initTrajectoryCanvas();
            this.initSensors();
            this.initMultiplayer();
            this.initCoach();
            this.initLanguage();
            this.bindEvents();
            this.loadSavedLanguage();
            this.updateStatsDisplay();
            
        } catch (err) {
            console.error('Init error:', err);
            this.showMessage('Chyba pri spustení: ' + err.message, 'error');
        } finally {
            // ALWAYS hide loading overlay so buttons work
            this.hideLoading();
            this.startTelemetryLoop();
        }
        
        console.log('🎯 AETHER Darts Platform initialized!');
    }

    cacheElements() {
        this.elements = {
            // Hardware bar
            comPortBtn: document.getElementById('comPortBtn'),
            reconnectBtn: document.getElementById('reconnectBtn'),
            calibrateBtn: document.getElementById('calibrateBtn'),
            hwStatusDot: document.getElementById('hwStatusDot'),
            hwStatusText: document.getElementById('hwStatusText'),
            dataRate: document.getElementById('dataRate'),
            sensDrift: document.getElementById('sensDrift'),
            sensPitch: document.getElementById('sensPitch'),
            sensRelease: document.getElementById('sensRelease'),
            sensDriftVal: document.getElementById('sensDriftVal'),
            sensPitchVal: document.getElementById('sensPitchVal'),
            sensReleaseVal: document.getElementById('sensReleaseVal'),
            sensitivityControls: document.getElementById('sensitivityControls'),
            
            // Main
            canvas: document.getElementById('threeCanvas'),
            loadingOverlay: document.getElementById('loadingOverlay'),
            throwBtn: document.getElementById('throwBtn'),
            gameMode: document.getElementById('gameMode'),
            currentScore: document.getElementById('currentScore'),
            dartsLeft: document.getElementById('dartsLeft'),
            language: document.getElementById('language'),
            
            // Telemetry
            yawValue: document.getElementById('yawValue'),
            pitchValue: document.getElementById('pitchValue'),
            speedValue: document.getElementById('speedValue'),
            driftValue: document.getElementById('driftValue'),
            yawBar: document.getElementById('yawBar'),
            pitchBar: document.getElementById('pitchBar'),
            speedBar: document.getElementById('speedBar'),
            driftBar: document.getElementById('driftBar'),
            
            // Coach
            coachingTips: document.getElementById('coachingTips'),
            turnHistory: document.getElementById('turnHistory'),
            avgScore: document.getElementById('avgScore'),
            accuracy: document.getElementById('accuracy'),
            bestCheckout: document.getElementById('bestCheckout'),
            gamesPlayed: document.getElementById('gamesPlayed'),
            
            // Modals
            multiplayerLobby: document.getElementById('multiplayerLobby'),
            activeMatch: document.getElementById('activeMatch'),
            aiDifficultyModal: document.getElementById('aiDifficultyModal'),
            
            // Multiplayer elements
            findMatchBtn: document.getElementById('findMatchBtn'),
            searchStatus: document.getElementById('searchStatus'),
            queueTime: document.getElementById('queueTime'),
            mpFound: document.getElementById('mpFound'),
            oppName: document.getElementById('oppName'),
            oppSkill: document.getElementById('oppSkill'),
            oppPing: document.getElementById('oppPing'),
            acceptMatchBtn: document.getElementById('acceptMatchBtn'),
            cancelSearchBtn: document.getElementById('cancelSearchBtn'),
            createRoomBtn: document.getElementById('createRoomBtn'),
            joinRoomBtn: document.getElementById('joinRoomBtn'),
            roomCodeInput: document.getElementById('roomCodeInput'),
            roomInfo: document.getElementById('roomInfo'),
            roomCodeDisplay: document.getElementById('roomCodeDisplay'),
            roomStatus: document.getElementById('roomStatus'),
            roomReady: document.getElementById('roomReady'),
            leaveRoomBtn: document.getElementById('leaveRoomBtn'),
            closeLobby: document.getElementById('closeLobby'),
            mpTabs: document.querySelectorAll('.mp-tab'),
            mpPanels: document.querySelectorAll('.mp-panel'),
            
            // Match elements
            myMatchName: document.getElementById('myMatchName'),
            myMatchScore: document.getElementById('myMatchScore'),
            myMatchDarts: document.getElementById('myMatchDarts'),
            oppMatchName: document.getElementById('oppMatchName'),
            oppMatchScore: document.getElementById('oppMatchScore'),
            oppMatchDarts: document.getElementById('oppMatchDarts'),
            turnIndicator: document.getElementById('turnIndicator'),
            matchConnStatus: document.getElementById('matchConnStatus'),
            forfeitBtn: document.getElementById('forfeitBtn'),
            
            // AI Difficulty
            difficultyCards: document.querySelectorAll('.difficulty-card'),
        };
    }

    async initDartboard() {
        this.dartboard = new Dartboard3D(this.elements.canvas);
        await this.dartboard.init();
    }

    initTrajectoryCanvas() {
        this.trajectoryRenderer = new TrajectoryRenderer(document.getElementById('trajectoryCanvas'));
        new ResizeObserver(() => this.trajectoryRenderer.resize()).observe(document.getElementById('trajectoryCanvas'));
    }

    initSensors() {
        // Serial sensor
        this.serialSensor.setCallbacks({
            onConnect: () => this.onSensorConnect(),
            onDisconnect: (err) => this.onSensorDisconnect(err),
            onData: (tel) => this.onTelemetry(tel),
            onError: (err) => this.onSensorError(err),
            onPortsChange: (ports) => this.onPortsChange(ports)
        });
        this.serialSensor.setThrowCallback((td) => this.processThrow(td));
        
        // Mouse simulator
        this.mouseSimulator = new MouseThrowSimulator(this.elements.canvas);
        this.mouseSimulator.setThrowCallback((td) => this.processThrow(td));
        
        this.currentSensor = 'mouse';
        this.updateSensorUI();
        this.checkAutoReconnect();
    }

    initMultiplayer() {
        this.multiplayer.setCallbacks({
            onConnect: () => this.onMPConnect(),
            onDisconnect: () => this.onMPDisconnect(),
            onMatchFound: (opp, matchId) => this.onMatchFound(opp, matchId),
            onMatchStart: (msg) => this.onMatchStart(msg),
            onOpponentThrow: (td) => this.onOpponentThrow(td),
            onTurnChange: (myTurn, scores, darts) => this.onTurnChange(myTurn, scores, darts),
            onGameEnd: (result) => this.onGameEnd(result),
            onError: (msg) => this.showError(msg),
            onRoomCreated: (msg) => this.onRoomCreated(msg),
            onRoomJoined: (msg) => this.onRoomJoined(msg),
            onPlayerJoined: (opp) => this.onRoomPlayerJoined(opp),
            onRoomStart: (msg) => this.onRoomStart(msg),
            onConnectionChange: (connected, latency) => this.onMPConnectionChange(connected, latency)
        });
        // Don't auto-connect - only connect when user selects multiplayer mode
    }

    initCoach() {
        this.coach.setCallbacks({
            onScoreUpdate: (score, darts) => this.updateScoreDisplay(score, darts),
            onTurnComplete: (td) => this.onTurnComplete(td),
            onGameWin: (turns) => this.onGameWin(turns),
            onBust: (score) => this.onBust(score),
            onCoachingTip: (tips) => this.displayCoachingTips(tips),
            onStatsUpdate: (stats) => this.updateStatsDisplay(stats),
            onLanguageChange: (lang) => this.onLanguageChange(lang),
            onAiThrow: (td, index) => this.onAiThrow(td, index)
        });
    }

    initLanguage() {
        // Load saved language
        const saved = localStorage.getItem('aether-darts-lang') || 'sk';
        this.coach.setLanguage(saved);
        this.elements.language.value = saved;
        this.applyTranslations();
    }

    loadSavedLanguage() {
        const saved = localStorage.getItem('aether-darts-lang');
        if (saved) {
            this.elements.language.value = saved;
            this.coach.setLanguage(saved);
            this.applyTranslations();
        }
    }

    applyTranslations() {
        document.querySelectorAll('[data-i18n]').forEach(el => {
            const key = el.dataset.i18n;
            const text = this.coach.t(key);
            if (el.tagName === 'OPTION') el.textContent = text;
            else if (el.placeholder !== undefined) el.placeholder = text;
            else el.textContent = text;
        });
        
        // Update dynamic texts
        this.updateScoreDisplay(this.coach.currentScore, this.coach.dartsInTurn);
        this.updateStatsDisplay(this.coach.getStats());
    }

    // ============================================
    // EVENT BINDING
    // ============================================
    
    bindEvents() {
        // Hardware bar
        this.elements.comPortBtn.addEventListener('click', () => this.selectComPort());
        this.elements.reconnectBtn.addEventListener('click', () => this.reconnectSensor());
        this.elements.calibrateBtn.addEventListener('click', () => this.calibrateCenter());
        
        // Sensitivity sliders
        this.elements.sensDrift.addEventListener('input', (e) => this.updateSensitivity('drift', parseFloat(e.target.value)));
        this.elements.sensPitch.addEventListener('input', (e) => this.updateSensitivity('pitch', parseFloat(e.target.value)));
        this.elements.sensRelease.addEventListener('input', (e) => this.updateSensitivity('release', parseFloat(e.target.value)));
        
        // Throw button
        this.elements.throwBtn.addEventListener('click', () => this.simulateThrow());
        
        // Game mode
        this.elements.gameMode.addEventListener('change', (e) => this.onGameModeChange(e.target.value));
        
        // Language
        this.elements.language.addEventListener('change', (e) => this.onLanguageChange(e.target.value));
        
        // Keyboard
        document.addEventListener('keydown', (e) => this.onKeyDown(e));
        
        // Multiplayer lobby tabs
        this.elements.mpTabs.forEach(tab => {
            tab.addEventListener('click', () => this.switchMPTab(tab.dataset.tab));
        });
        
        // Multiplayer buttons
        this.elements.findMatchBtn?.addEventListener('click', () => this.findMatch());
        this.elements.acceptMatchBtn?.addEventListener('click', () => this.acceptMatch());
        this.elements.cancelSearchBtn?.addEventListener('click', () => this.cancelMatchmaking());
        this.elements.createRoomBtn?.addEventListener('click', () => this.createRoom());
        this.elements.joinRoomBtn?.addEventListener('click', () => this.joinRoom());
        this.elements.leaveRoomBtn?.addEventListener('click', () => this.leaveRoom());
        this.elements.closeLobby?.addEventListener('click', () => this.closeLobby());
        this.elements.forfeitBtn?.addEventListener('click', () => this.forfeitMatch());
        
        // AI Difficulty
        this.elements.difficultyCards.forEach(card => {
            card.addEventListener('click', () => this.selectAiDifficulty(card.dataset.difficulty));
        });
        
        // Room code input
        this.elements.roomCodeInput?.addEventListener('input', (e) => {
            e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
        });
    }

    // ============================================
    // HARDWARE BAR & SENSORS
    // ============================================
    
    async selectComPort() {
        if (this.currentSensor === 'serial' && this.serialSensor.connected) {
            await this.serialSensor.disconnect();
            this.switchToMouseMode();
        } else {
            try {
                this.elements.comPortBtn.disabled = true;
                this.elements.comPortBtn.innerHTML = '<span class="btn-icon">⏳</span> ' + this.coach.t('hardware.selectPort');
                await this.serialSensor.connect();
            } catch (err) {
                this.elements.comPortBtn.disabled = false;
                this.updateConnectButtonText();
                this.showError(this.coach.t('hardware.selectPort') + ': ' + err.message);
            }
        }
    }

    async reconnectSensor() {
        this.elements.reconnectBtn.disabled = true;
        this.elements.reconnectBtn.textContent = this.coach.t('hardware.reconnect') + '...';
        const ok = await this.serialSensor.reconnect();
        this.elements.reconnectBtn.disabled = false;
        this.updateReconnectButton();
        if (!ok) this.showError('Reconnect failed');
    }

    async checkAutoReconnect() {
        const ports = await SerialSensor.getAvailablePorts();
        if (ports.length > 0 && this.currentSensor === 'mouse') {
            this.elements.reconnectBtn.style.display = 'inline-flex';
        }
    }

    onPortsChange(ports) {
        this.elements.reconnectBtn.style.display = ports.length > 0 && this.currentSensor === 'mouse' ? 'inline-flex' : 'none';
    }

    onSensorConnect() {
        this.currentSensor = 'serial';
        this.switchToSerialMode();
        this.showMessage(this.coach.t('hardware.selectPort') + ' - Connected', 'success');
    }

    onSensorDisconnect(err) {
        this.switchToMouseMode();
        if (err) this.showError('Sensor disconnected: ' + err.message);
    }

    onSensorError(err) {
        this.showError('Sensor error: ' + err.message);
    }

    switchToSerialMode() {
        this.currentSensor = 'serial';
        this.updateConnectButtonText();
        this.elements.comPortBtn.classList.remove('btn-primary');
        this.elements.comPortBtn.classList.add('btn-secondary');
        this.elements.calibrateBtn.disabled = false;
        this.elements.throwBtn.style.display = 'none';
        this.elements.sensitivityControls.style.display = 'flex';
        this.elements.hwStatusDot.classList.add('connected');
        this.elements.hwStatusText.textContent = this.coach.t('hardware.disconnected').replace('ODPOJENÝ', 'CONNECTED').replace('DISCONNECTED', 'CONNECTED').replace('GETRENNT', 'VERBUNDEN').replace('DESCONECTADO', 'CONECTADO').replace('DÉCONNECTÉ', 'CONNECTÉ');
        this.startTelemetryLoop();
    }

    switchToMouseMode() {
        this.currentSensor = 'mouse';
        this.updateConnectButtonText();
        this.elements.comPortBtn.classList.remove('btn-secondary');
        this.elements.comPortBtn.classList.add('btn-primary');
        this.elements.calibrateBtn.disabled = true;
        this.elements.throwBtn.style.display = 'inline-flex';
        this.elements.sensitivityControls.style.display = 'none';
        this.elements.hwStatusDot.classList.remove('connected');
        this.elements.hwStatusText.textContent = this.coach.t('hardware.disconnected');
        this.startTelemetryLoop();
    }

    updateConnectButtonText() {
        if (this.currentSensor === 'serial' && this.serialSensor.connected) {
            this.elements.comPortBtn.innerHTML = '<span class="btn-icon">🔌</span> ' + this.coach.t('hardware.selectPort').replace('Vybrať COM port / Pripojiť prijímač', 'Odpojiť senzor').replace('Select COM Port / Connect Receiver', 'Disconnect Sensor').replace('COM-Port wählen / Empfänger verbinden', 'Sensor trennen').replace('Seleccionar Puerto COM / Conectar Receptor', 'Desconectar Sensor').replace('Choisir Port COM / Connecter Récepteur', 'Déconnecter Capteur');
        } else {
            this.elements.comPortBtn.innerHTML = '<span class="btn-icon">🔌</span> ' + this.coach.t('hardware.selectPort');
        }
    }

    updateReconnectButton() {
        this.elements.reconnectBtn.textContent = this.coach.t('hardware.reconnect');
    }

    /**
     * Update sensor UI with optional telemetry data.
     * Called during init and when sensor connection state changes.
     * @param {Object|null} telemetry - Optional telemetry data { yaw, pitch, speed, drift, release, dataRate }
     */
    updateSensorUI(telemetry = null) {
        // Update status badge
        if (this.elements.hwStatusDot && this.elements.hwStatusText) {
            if (this.currentSensor === 'serial' && this.serialSensor?.connected) {
                this.elements.hwStatusDot.classList.add('connected');
                const connectedText = this.coach.t('hardware.disconnected')
                    .replace('ODPOJENÝ', 'CONNECTED')
                    .replace('DISCONNECTED', 'CONNECTED')
                    .replace('GETRENNT', 'VERBUNDEN')
                    .replace('DESCONECTADO', 'CONECTADO')
                    .replace('DÉCONNECTÉ', 'CONNECTÉ');
                this.elements.hwStatusText.textContent = connectedText;
            } else {
                this.elements.hwStatusDot.classList.remove('connected');
                this.elements.hwStatusText.textContent = this.coach.t('hardware.disconnected');
            }
        }

        // Update data rate
        if (this.elements.dataRate) {
            const rate = telemetry?.dataRate ?? 0;
            this.elements.dataRate.textContent = rate > 0 ? rate + ' Hz' : '0 Hz';
            this.elements.dataRate.classList.toggle('active', rate > 0);
        }

        // If telemetry provided, update telemetry display
        if (telemetry) {
            this.updateTelemetryDisplay(telemetry);
        } else {
            // Reset telemetry display to zero state
            const zeroTel = { yaw: 0, pitch: 0, speed: 0, drift: 0, dataRate: 0 };
            this.updateTelemetryDisplay(zeroTel);
        }

        // Update button states
        if (this.elements.calibrateBtn) {
            this.elements.calibrateBtn.disabled = !(this.currentSensor === 'serial' && this.serialSensor?.connected);
        }
        if (this.elements.throwBtn) {
            this.elements.throwBtn.style.display = this.currentSensor === 'mouse' ? 'inline-flex' : 'none';
        }
        if (this.elements.sensitivityControls) {
            this.elements.sensitivityControls.style.display = this.currentSensor === 'serial' ? 'flex' : 'none';
        }

        // Update connect button text
        this.updateConnectButtonText();
    }

    updateSensitivity(type, value) {
        this.serialSensor.setSensitivity({ [type]: value });
        const el = this.elements[`sens${type.charAt(0).toUpperCase() + type.slice(1)}Val`];
        if (el) el.textContent = value.toFixed(1) + 'x';
    }

    calibrateCenter() {
        if (this.currentSensor === 'serial') {
            this.serialSensor.calibrateCenter();
            this.showMessage(this.coach.t('hardware.calibrate') + ' OK', 'success');
        }
    }

    onTelemetry(telemetry) {
        this.lastTelemetry = telemetry;
        this.updateTelemetryDisplay(telemetry);
        this.updateLaserAim(telemetry);
    }

    updateTelemetryDisplay(tel) {
        const { yaw, pitch, speed, drift, dataRate } = tel;
        
        this.elements.yawValue.textContent = (yaw * 180 / Math.PI).toFixed(1) + '°';
        this.elements.pitchValue.textContent = (pitch * 180 / Math.PI).toFixed(1) + '°';
        this.elements.speedValue.textContent = speed.toFixed(1) + ' m/s';
        this.elements.driftValue.textContent = (drift * 180 / Math.PI).toFixed(1) + '°';
        
        this.elements.yawBar.style.width = Math.min(100, Math.abs(yaw) * 180 / Math.PI / 30 * 100) + '%';
        this.elements.pitchBar.style.width = Math.min(100, Math.abs(pitch) * 180 / Math.PI / 45 * 100) + '%';
        this.elements.speedBar.style.width = Math.min(100, speed / 10 * 100) + '%';
        this.elements.driftBar.style.width = Math.min(100, Math.abs(drift) * 180 / Math.PI / 10 * 100) + '%';
        
        // Drift bar color
        const driftDeg = Math.abs(drift) * 180 / Math.PI;
        this.elements.driftBar.classList.remove('warning', 'error');
        if (driftDeg > 3) this.elements.driftBar.classList.add('error');
        else if (driftDeg > 1) this.elements.driftBar.classList.add('warning');
        
        // Data rate
        if (dataRate > 0) {
            this.elements.dataRate.textContent = dataRate + ' Hz';
            this.elements.dataRate.classList.add('active');
        } else {
            this.elements.dataRate.textContent = '0 Hz';
            this.elements.dataRate.classList.remove('active');
        }
    }

    updateLaserAim(telemetry) {
        if (!this.laserAimEnabled || !this.dartboard) return;
        
        const now = performance.now();
        if (now - this.lastLaserUpdate < 30) return; // ~30fps max
        this.lastLaserUpdate = now;
        
        const aimPoint = this.physics.calculateAimPoint(telemetry.yaw, telemetry.pitch);
        if (aimPoint) {
            this.dartboard.updateLaserAim(aimPoint.x, aimPoint.y, true);
        } else {
            this.dartboard.updateLaserAim(0, 0, false);
        }
    }

    startTelemetryLoop() {
        if (this.telemetryUpdateInterval) clearInterval(this.telemetryUpdateInterval);
        
        this.telemetryUpdateInterval = setInterval(() => {
            if (this.currentSensor === 'mouse') {
                const tel = this.mouseSimulator.getTelemetry();
                this.updateTelemetryDisplay(tel);
                this.updateLaserAim(tel);
            } else if (this.currentSensor === 'serial' && this.lastTelemetry) {
                this.updateTelemetryDisplay(this.lastTelemetry);
                this.updateLaserAim(this.lastTelemetry);
            }
        }, 33); // ~30fps
    }

    // ============================================
    // THROW PROCESSING
    // ============================================
    
    async processThrow(throwParams) {
        if (this.isThrowing) return;
        if (this.matchActive && !this.myTurn) return; // Not your turn in multiplayer
        this.isThrowing = true;
        
        try {
            // Hide laser aim on throw
            if (this.dartboard) this.dartboard.updateLaserAim(0, 0, false);
            
            const result = this.physics.calculateTrajectory(throwParams);
            const scoreResult = this.physics.calculateScore(result.impact.x, result.impact.y);
            
            // Add dart to 3D board
            if (result.hitBoard) {
                this.dartboard.addDart(result.impact.x, result.impact.y);
            }
            
            // Add trajectory
            this.dartboard.addTrajectory(this.physics.sampleTrajectory(result.trajectory));
            
            // Trajectory canvas
            this.trajectoryRenderer.setThrowData(throwParams, result.trajectory, result.impact);
            
            // Sound
            this.playImpactSound(scoreResult);
            
            // Process in coach
            const gameResult = this.coach.processThrow(scoreResult, throwParams);
            
            // Multiplayer: send throw
            if (this.matchActive && this.myTurn) {
                this.multiplayer.sendThrow({
                    x: result.impact.x, y: result.impact.y,
                    score: scoreResult.score, sector: scoreResult.sector,
                    ring: scoreResult.ring, multiplier: scoreResult.multiplier,
                    params: throwParams
                });
            }
            
        } catch (err) {
            console.error('Throw error:', err);
        } finally {
            this.isThrowing = false;
        }
    }

    playImpactSound(sr) {
        const { ring, score } = sr;
        if (ring === 'bullseye') this.audio.play('bullseye');
        else if (ring === 'triple') { this.audio.play('triple'); if (score === 60) this.audio.sounds.announcer.play('180'); else if (score >= 100) this.audio.sounds.announcer.play('140'); else if (score >= 60) this.audio.sounds.announcer.play('100'); }
        else if (ring === 'double') this.audio.play('double');
        else if (ring === 'outer-bull') this.audio.play('bullseye');
        else if (ring === 'single') this.audio.play('impact');
        else this.audio.play('miss');
    }

    simulateThrow() {
        if (this.currentSensor === 'mouse') {
            const td = this.mouseSimulator.consumeThrowData();
            if (td) this.processThrow(td);
        }
    }

    // ============================================
    // COACH CALLBACKS
    // ============================================
    
    updateScoreDisplay(score, darts) {
        this.elements.currentScore.textContent = score;
        this.elements.dartsLeft.textContent = darts;
    }

    onTurnComplete(turnData) {
        this.addToHistoryUI(turnData);
    }

    onGameWin(turns) {
        this.audio.sounds.announcer.play('game_shot');
        this.showMessage(this.coach.t('coaching.checkout', { score: this.coach.currentScore }) + ' ' + this.coach.t('coaching.checkoutDesc', { checkout: '', dartsMsg: `Won in ${turns} turns!` }), 'success');
        this.dartboard.clearDarts();
        this.dartboard.clearTrajectories();
    }

    onBust(score) {
        this.audio.sounds.announcer.play('bust');
        this.showMessage('BUST! ' + this.coach.t('coaching.checkoutDesc', { checkout: '', dartsMsg: `Score returns to ${score}` }), 'error');
    }

    displayCoachingTips(tips) {
        const el = this.elements.coachingTips;
        el.innerHTML = '';
        
        if (!tips || tips.length === 0) {
            el.innerHTML = '<p class="tip-placeholder">' + this.coach.t('ui.firstThrow') + '</p>';
            return;
        }
        
        tips.forEach(tip => {
            const div = document.createElement('div');
            div.className = `coaching-tip ${tip.type || ''}`;
            div.innerHTML = `
                <div class="tip-title">${tip.title}${tip.throwNumber ? ' (Throw ' + tip.throwNumber + ')' : ''}</div>
                <div class="tip-text">${tip.text}</div>
            `;
            el.appendChild(div);
        });
    }

    addToHistoryUI(turnData) {
        const el = this.elements.turnHistory;
        const ph = el.querySelector('.history-placeholder');
        if (ph) ph.remove();
        
        const div = document.createElement('div');
        div.className = 'turn-entry';
        const total = turnData.throws.reduce((s, t) => s + t.score, 0);
        
        div.innerHTML = `
            <div class="turn-header">
                <span class="turn-number">Turn #${this.coach.getHistory().indexOf(turnData) + 1}</span>
                <span class="turn-score ${turnData.bust ? 'bust' : ''}">${turnData.bust ? 'BUST!' : total}</span>
            </div>
            <div class="turn-darts">
                ${turnData.throws.map(t => `
                    <span class="dart-result ${t.score > 0 ? 'hit' : 'miss'}">
                        ${t.ring === 'miss' ? 'MISS' : `${this.coach.getRingName(t.ring)} ${t.sector} = ${t.score}`}
                    </span>
                `).join('')}
            </div>
        `;
        
        el.insertBefore(div, el.firstChild);
        if (el.querySelectorAll('.turn-entry').length > 20) {
            el.lastElementChild?.remove();
        }
    }

    updateStatsDisplay(stats) {
        const s = stats || this.coach.getStats();
        this.elements.avgScore.textContent = s.avgScore || '0.0';
        this.elements.accuracy.textContent = (s.accuracy || 0) + '%';
        this.elements.bestCheckout.textContent = s.bestCheckout || '—';
        this.elements.gamesPlayed.textContent = s.gamesPlayed || '0';
    }

    // ============================================
    // AI BOT
    // ============================================
    
    onAiThrow(throwData, index) {
        // Animate AI throw
        return new Promise(resolve => {
            const result = throwData.result;
            const scoreResult = throwData.scoreResult;
            
            if (result.hitBoard) {
                this.dartboard.addDart(result.impact.x, result.impact.y, { color: 0xff4444, isOpponent: true });
            }
            this.dartboard.addTrajectory(this.physics.sampleTrajectory(result.trajectory));
            this.trajectoryRenderer.setThrowData(throwData.throwParams, result.trajectory, result.impact);
            this.playImpactSound(scoreResult);
            
            setTimeout(resolve, 500);
        });
    }

    selectAiDifficulty(diff) {
        this.coach.setAiDifficulty(diff);
        this.closeModal('aiDifficultyModal');
        this.showMessage('AI Difficulty: ' + this.coach.aiBot.getDifficultyLabel(this.coach.language), 'success');
    }

    // ============================================
    // MULTIPLAYER
    // ============================================
    
    async onMPConnect() {
        console.log('MQTT Connected');
    }

    onMPDisconnect() {
        console.log('MQTT Disconnected');
        if (this.matchActive) this.handleDisconnectDuringMatch();
    }

    onMPConnectionChange(connected, latency) {
        const dot = this.elements.matchConnStatus?.querySelector('.conn-dot');
        const text = this.elements.matchConnStatus?.querySelector('span:last-child');
        if (dot) {
            dot.classList.toggle('disconnected', !connected);
        }
        if (text) text.textContent = connected ? 'Connected (' + latency + 'ms)' : 'Disconnected';
    }

    findMatch() {
        this.showLobby();
        this.elements.findMatchBtn.style.display = 'none';
        this.elements.searchStatus.classList.remove('hidden');
        this.elements.mpFound.classList.add('hidden');
        
        this.multiplayer.findMatch();
        
        // Queue timer
        let seconds = 0;
        this.queueTimer = setInterval(() => {
            seconds++;
            this.elements.queueTime.textContent = seconds + 's';
        }, 1000);
    }

    cancelMatchmaking() {
        this.multiplayer.cancelMatchmaking();
        this.elements.findMatchBtn.style.display = 'inline-flex';
        this.elements.searchStatus.classList.add('hidden');
        if (this.queueTimer) clearInterval(this.queueTimer);
    }

    onMatchFound(opp, matchId) {
        if (this.queueTimer) clearInterval(this.queueTimer);
        this.elements.searchStatus.classList.add('hidden');
        this.elements.mpFound.classList.remove('hidden');
        this.elements.oppName.textContent = opp.name;
        this.elements.oppSkill.textContent = opp.skillTier + ' (Avg: ' + opp.avgScore + ')';
        this.elements.oppPing.textContent = '~50 ms'; // Would come from ping
        
        this.pendingMatchId = matchId;
        this.pendingOpponent = opp;
    }

    acceptMatch() {
        this.multiplayer.acceptMatch(this.pendingMatchId);
        this.closeLobby();
    }

    onMatchStart(msg) {
        this.matchActive = true;
        this.myTurn = msg.firstPlayer === this.multiplayer.playerId;
        this.multiplayer.inMatch = true;
        this.multiplayer.matchId = this.pendingMatchId || msg.matchId;
        this.multiplayer.opponent = this.pendingOpponent || msg.opponent;
        this.multiplayer.matchScore = { me: 501, opponent: 501 };
        this.multiplayer.matchDarts = { me: 3, opponent: 3 };
        
        this.showActiveMatch();
        this.coach.setGameMode('multiplayer');
        this.coach.resetGame();
        this.dartboard.clearDarts();
        this.dartboard.clearTrajectories();
        this.trajectoryRenderer.clear();
        
        this.updateMatchUI();
    }

    onOpponentThrow(throwData) {
        // Show opponent's dart on our board
        this.dartboard.addOpponentDart(throwData.x, throwData.y);
        this.dartboard.addTrajectory(this.physics.sampleTrajectory([...throwData.trajectory || []]));
        
        // Update match UI
        this.multiplayer.matchScore.opponent = throwData.scoreAfter || this.multiplayer.matchScore.opponent;
        this.multiplayer.matchDarts.opponent = throwData.dartsLeft || this.multiplayer.matchDarts.opponent;
        this.updateMatchUI();
    }

    onTurnChange(myTurn, scores, darts) {
        this.myTurn = myTurn;
        this.multiplayer.matchDarts.opponent = 3;
        this.multiplayer.matchScore = scores;
        this.updateMatchUI();
        
        if (myTurn) {
            this.showMessage('Your turn!', 'success');
        }
    }

    onGameEnd(result) {
        this.matchActive = false;
        this.myTurn = true;
        this.closeActiveMatch();
        
        if (result.winner === 'me') {
            this.showMessage('🏆 YOU WIN!', 'success');
            this.audio.sounds.announcer.play('game_shot');
        } else if (result.forfeit) {
            this.showMessage('Opponent forfeited. YOU WIN!', 'success');
        } else {
            this.showMessage('😔 You lost. GG!', 'error');
        }
        
        this.coach.setGameMode('501');
        this.coach.resetGame();
    }

    onRoomCreated(msg) {
        this.elements.roomInfo.classList.remove('hidden');
        this.elements.roomCodeDisplay.textContent = msg.roomCode;
        this.elements.roomStatus.querySelector('.waiting').style.display = 'block';
        this.elements.roomStatus.querySelector('.ready').style.display = 'none';
    }

    onRoomJoined(msg) {
        this.elements.roomInfo.classList.remove('hidden');
        this.elements.roomCodeDisplay.textContent = msg.roomCode;
    }

    onRoomPlayerJoined(opp) {
        this.elements.roomStatus.querySelector('.waiting').style.display = 'none';
        this.elements.roomStatus.querySelector('.ready').style.display = 'block';
    }

    onRoomStart(msg) {
        this.closeLobby();
        this.onMatchStart(msg);
    }

    createRoom() {
        this.showLobby('private');
        this.multiplayer.createRoom();
    }

    joinRoom() {
        const code = this.elements.roomCodeInput.value.trim().toUpperCase();
        if (code.length === 4) {
            this.showLobby('private');
            this.multiplayer.joinRoom(code);
        } else {
            this.showError('Enter 4-character room code');
        }
    }

    leaveRoom() {
        this.multiplayer.leaveRoom();
        this.elements.roomInfo.classList.add('hidden');
        this.closeLobby();
    }

    forfeitMatch() {
        if (confirm('Forfeit match?')) {
            this.multiplayer.forfeit();
            this.closeActiveMatch();
        }
    }

    updateMatchUI() {
        this.elements.myMatchScore.textContent = this.multiplayer.matchScore.me;
        this.elements.oppMatchScore.textContent = this.multiplayer.matchScore.opponent;
        this.elements.myMatchDarts.textContent = this.multiplayer.matchDarts.me;
        this.elements.oppMatchDarts.textContent = this.multiplayer.matchDarts.opponent;
        this.elements.myMatchName.textContent = 'You';
        this.elements.oppMatchName.textContent = this.multiplayer.opponent?.name || 'Opponent';
        
        this.elements.turnIndicator.textContent = this.myTurn ? this.coach.t('mp.yourTurn') : 'Opponent\'s Turn';
        this.elements.turnIndicator.classList.toggle('opponent-turn', !this.myTurn);
    }

    showLobby(tab = 'matchmaking') {
        this.elements.multiplayerLobby.classList.remove('hidden');
        this.switchMPTab(tab);
    }

    closeLobby() {
        this.elements.multiplayerLobby.classList.add('hidden');
        this.cancelMatchmaking();
    }

    showActiveMatch() {
        this.elements.activeMatch.classList.remove('hidden');
    }

    closeActiveMatch() {
        this.elements.activeMatch.classList.add('hidden');
    }

    switchMPTab(tab) {
        this.elements.mpTabs.forEach(t => t.classList.toggle('active', t.dataset.tab === tab));
        this.elements.mpPanels.forEach(p => p.classList.toggle('active', p.id === 'panel' + tab.charAt(0).toUpperCase() + tab.slice(1)));
    }

    handleDisconnectDuringMatch() {
        this.matchActive = false;
        this.closeActiveMatch();
        this.showError('Connection lost. Match ended.');
    }

    // ============================================
    // GAME MODE CHANGE
    // ============================================
    
    onGameModeChange(mode) {
        this.coach.setGameMode(mode);
        this.dartboard.clearDarts();
        this.dartboard.clearTrajectories();
        this.trajectoryRenderer.clear();
        
        // Show AI difficulty modal
        if (mode === 'ai-bot') {
            this.elements.aiDifficultyModal.classList.remove('hidden');
        }
        
        // Show multiplayer lobby
        if (mode === 'multiplayer') {
            if (!this.multiplayer.connected) {
                this.multiplayer.connect().then(() => this.showLobby()).catch(e => this.showError('Multiplayer connection failed: ' + e.message));
            } else {
                this.showLobby();
            }
        }
        
        this.applyTranslations();
    }

    // ============================================
    // LANGUAGE
    // ============================================
    
    onLanguageChange(lang) {
        this.coach.setLanguage(lang);
        this.applyTranslations();
        this.updateReconnectButton();
        this.updateConnectButtonText();
    }

    // ============================================
    // KEYBOARD
    // ============================================
    
    onKeyDown(e) {
        if (e.code === 'Space' && this.currentSensor === 'mouse' && !this.isThrowing && !this.matchActive) {
            e.preventDefault(); this.simulateThrow();
        }
        if (e.code === 'KeyC') this.calibrateCenter();
        if (e.code === 'KeyR') { this.coach.resetGame(); this.dartboard.clearDarts(); this.dartboard.clearTrajectories(); this.trajectoryRenderer.clear(); }
        if (e.code === 'Escape') { this.closeLobby(); this.closeActiveMatch(); this.closeModal('aiDifficultyModal'); }
    }

    closeModal(id) {
        document.getElementById(id)?.classList.add('hidden');
    }

    // ============================================
    // UI HELPERS
    // ============================================
    
    hideLoading() {
        this.elements.loadingOverlay.classList.add('hidden');
        setTimeout(() => this.elements.loadingOverlay.style.display = 'none', 300);
    }

    showMessage(msg, type = 'info') {
        const n = document.createElement('div');
        n.className = `notification notification-${type}`;
        n.style.cssText = `position:fixed;top:80px;left:50%;transform:translateX(-50%);padding:1rem 2rem;border-radius:8px;font-family:'Orbitron',monospace;font-weight:600;z-index:1000;animation:slideDown 0.3s ease-out;background:${type==='error'?'linear-gradient(135deg,#ff3344,#ff6666)':type==='success'?'linear-gradient(135deg,#00ff88,#00cc6a)':'linear-gradient(135deg,#00aaff,#0088cc)'};color:#0a0e17;box-shadow:0 5px 30px rgba(0,0,0,0.3)`;
        n.textContent = msg;
        document.body.appendChild(n);
        setTimeout(() => { n.style.animation = 'slideUp 0.3s ease-in forwards'; setTimeout(() => n.remove(), 300); }, 3000);
    }

    showError(msg) { this.showMessage(msg, 'error'); }
}

// ============================================
// ENTRY POINT
// ============================================

// Notification animations
const style = document.createElement('style');
style.textContent = `
@keyframes slideDown { from { opacity:0; transform:translateX(-50%) translateY(-20px);} to { opacity:1; transform:translateX(-50%) translateY(0);} }
@keyframes slideUp { from { opacity:1; transform:translateX(-50%) translateY(0);} to { opacity:0; transform:translateX(-50%) translateY(-20px);} }
.telemetry-fill.error { background: linear-gradient(90deg, #ff3344, #ff6666) !important; }
.telemetry-fill.warning { background: linear-gradient(90deg, #ffaa00, #ffcc00) !important; }
`;
document.head.appendChild(style);

document.addEventListener('DOMContentLoaded', () => {
    window.aetherDarts = new AetherDartsApp();
});

export { AetherDartsApp };