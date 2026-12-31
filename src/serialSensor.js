/**
 * AETHER Darts - Serial Sensor Interface
 * WebSerial API pre komunikáciu s ESP32-C3 USB prijímačom
 * 
 * Očakávaný formát JSON paketov (newline-delimited):
 * {"yaw": number, "pitch": number, "speed": number, "drift": number, "release": 0|1}
 * 
 * Všetky uhly v radiánoch, rýchlosť v m/s
 */

export class SerialSensor {
    constructor() {
        this.port = null;
        this.reader = null;
        this.writer = null;
        this.isConnected = false;
        this.isReading = false;
        this.buffer = '';
        
        // Kalibračné offsety
        this.calibrationOffset = { yaw: 0, pitch: 0 };
        
        // Posledná známá telemetria
        this.latestTelemetry = {
            yaw: 0,
            pitch: 0,
            speed: 0,
            drift: 0,
            release: 0,
            timestamp: 0
        };
        
        // Callbacks
        this.onDataCallback = null;
        this.onConnectCallback = null;
        this.onDisconnectCallback = null;
        this.onErrorCallback = null;
        
        // História pre smoothing
        this.history = [];
        this.maxHistory = 10;
        
        // Detekcia hodu
        this.lastReleaseState = 0;
        this.throwDetected = false;
        this.throwData = null;
    }

    /**
     * Nastaví callback funkcie
     */
    setCallbacks(callbacks) {
        this.onDataCallback = callbacks.onData || null;
        this.onConnectCallback = callbacks.onConnect || null;
        this.onDisconnectCallback = callbacks.onDisconnect || null;
        this.onErrorCallback = callbacks.onError || null;
    }

    /**
     * Pripojí sa k ESP32 cez WebSerial
     */
    async connect() {
        if (!('serial' in navigator)) {
            throw new Error('WebSerial API nie je podporované v tomto prehliadači. Použite Chrome/Edge.');
        }

        try {
            // Výber portu
            this.port = await navigator.serial.requestPort({
                filters: [
                    { usbVendorId: 0x303A }, // Espressif default
                    { usbVendorId: 0x10C4 }, // CP210x
                    { usbVendorId: 0x1A86 }, // CH340
                ]
            });

            await this.port.open({ baudRate: 115200, dataBits: 8, stopBits: 1, parity: 'none' });
            
            this.reader = this.port.readable.getReader();
            this.writer = this.port.writable.getWriter();
            
            this.isConnected = true;
            this.isReading = true;
            
            // Spustiť čítanie
            this.readLoop();
            
            if (this.onConnectCallback) {
                this.onConnectCallback(this.port.getInfo());
            }
            
            return true;
        } catch (error) {
            if (this.onErrorCallback) {
                this.onErrorCallback(error);
            }
            throw error;
        }
    }

    /**
     * Hlavná slučka čítania dát
     */
    async readLoop() {
        const decoder = new TextDecoderStream();
        const inputDone = this.port.readable.pipeTo(decoder.writable);
        const reader = decoder.readable.getReader();

        try {
            while (this.isReading) {
                const { value, done } = await reader.read();
                
                if (done) {
                    break;
                }
                
                if (value) {
                    this.processData(value);
                }
            }
        } catch (error) {
            console.error('Serial read error:', error);
            this.handleDisconnect(error);
        } finally {
            reader.releaseLock();
            await inputDone.catch(() => {});
        }
    }

    /**
     * Spracuje príchozí dáta
     */
    processData(text) {
        this.buffer += text;
        
        // Rozdelenie po riadkoch
        const lines = this.buffer.split('\n');
        this.buffer = lines.pop() || ''; // Posledný neúplný riadok zostane v buffri
        
        for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed) continue;
            
            try {
                const data = JSON.parse(trimmed);
                this.handleTelemetry(data);
            } catch (e) {
                // Ignoruj neplatné JSON
                console.warn('Invalid JSON from sensor:', trimmed);
            }
        }
    }

    /**
     * Spracuje telemetriu zo senzora
     */
    handleTelemetry(data) {
        const now = performance.now();
        
        // Aplikácia kalibrácie
        const yaw = (data.yaw || 0) - this.calibrationOffset.yaw;
        const pitch = (data.pitch || 0) - this.calibrationOffset.pitch;
        const speed = data.speed || 0;
        const drift = data.drift || 0;
        const release = data.release || 0;
        
        // Ulozenie do historie pre smoothing
        this.history.push({ yaw, pitch, speed, drift, release, timestamp: now });
        if (this.history.length > this.maxHistory) {
            this.history.shift();
        }
        
        // Smoothing (priemernie posledných 3 meraní)
        const smoothed = this.getSmoothedValues();
        
        this.latestTelemetry = {
            yaw: smoothed.yaw,
            pitch: smoothed.pitch,
            speed: smoothed.speed,
            drift: smoothed.drift,
            release: release, // Release nesmediujeme - musí byť presný
            timestamp: now
        };
        
        // Detekcia hodu (rising edge release)
        if (this.lastReleaseState === 0 && release === 1) {
            this.onThrowDetected();
        }
        this.lastReleaseState = release;
        
        // Callback
        if (this.onDataCallback) {
            this.onDataCallback(this.latestTelemetry);
        }
    }

    /**
     * Vráti zhladené hodnoty z historie
     */
    getSmoothedValues() {
        if (this.history.length === 0) {
            return { yaw: 0, pitch: 0, speed: 0, drift: 0 };
        }
        
        const recent = this.history.slice(-3);
        const sum = recent.reduce((acc, v) => ({
            yaw: acc.yaw + v.yaw,
            pitch: acc.pitch + v.pitch,
            speed: acc.speed + v.speed,
            drift: acc.drift + v.drift
        }), { yaw: 0, pitch: 0, speed: 0, drift: 0 });
        
        const len = recent.length;
        return {
            yaw: sum.yaw / len,
            pitch: sum.pitch / len,
            speed: sum.speed / len,
            drift: sum.drift / len
        };
    }

    /**
     * Volané pri detekcii hodu (release rising edge)
     */
    onThrowDetected() {
        // Uložíme data hodu v momente uvoľnenia
        this.throwData = {
            yaw: this.latestTelemetry.yaw,
            pitch: this.latestTelemetry.pitch,
            speed: this.latestTelemetry.speed,
            drift: this.latestTelemetry.drift,
            timestamp: this.latestTelemetry.timestamp
        };
        
        this.throwDetected = true;
        
        // Voliteľne: callback pre hru
        if (this.onThrowCallback) {
            this.onThrowCallback(this.throwData);
        }
    }

    /**
     * Nastaví callback pre detekciu hodu
     */
    setThrowCallback(callback) {
        this.onThrowCallback = callback;
    }

    /**
     * Získa data posledného hodu a resetuje flag
     */
    consumeThrowData() {
        if (this.throwDetected && this.throwData) {
            const data = { ...this.throwData };
            this.throwDetected = false;
            this.throwData = null;
            return data;
        }
        return null;
    }

    /**
     * Skontroluje či bol hod detekovaný
     */
    hasThrow() {
        return this.throwDetected;
    }

    /**
     * Kalibruje nulový bod (aktuálna poloha = stred terča)
     */
    calibrateCenter() {
        this.calibrationOffset.yaw = this.latestTelemetry.yaw;
        this.calibrationOffset.pitch = this.latestTelemetry.pitch;
        console.log('Kalibrácia vykonaná:', this.calibrationOffset);
        return this.calibrationOffset;
    }

    /**
     * Získa aktuálnu telemetriu
     */
    getTelemetry() {
        return { ...this.latestTelemetry };
    }

    /**
     * Získa kalibračné offsety
     */
    getCalibration() {
        return { ...this.calibrationOffset };
    }

    /**
     * Nastaví kalibráciu manuálne
     */
    setCalibration(offset) {
        this.calibrationOffset = { ...offset };
    }

    /**
     * Pošle príkaz zariadeniu (ak podporuje)
     */
    async sendCommand(command) {
        if (!this.writer) return false;
        
        try {
            const encoder = new TextEncoder();
            await this.writer.write(encoder.encode(JSON.stringify(command) + '\n'));
            return true;
        } catch (error) {
            console.error('Failed to send command:', error);
            return false;
        }
    }

    /**
     * Odpojí senzor
     */
    async disconnect() {
        this.isReading = false;
        
        if (this.reader) {
            try {
                await this.reader.cancel();
            } catch (e) {}
            this.reader.releaseLock();
            this.reader = null;
        }
        
        if (this.writer) {
            this.writer.releaseLock();
            this.writer = null;
        }
        
        if (this.port) {
            try {
                await this.port.close();
            } catch (e) {}
            this.port = null;
        }
        
        this.isConnected = false;
        
        if (this.onDisconnectCallback) {
            this.onDisconnectCallback();
        }
    }

    /**
     * Spracuje neočakávané odpojenie
     */
    handleDisconnect(error) {
        this.isConnected = false;
        this.isReading = false;
        
        if (this.onDisconnectCallback) {
            this.onDisconnectCallback(error);
        }
        
        if (this.onErrorCallback) {
            this.onErrorCallback(error);
        }
    }

    /**
     * Skontroluje dostupnosť portov
     */
    static async getAvailablePorts() {
        if (!('serial' in navigator)) return [];
        try {
            return await navigator.serial.getPorts();
        } catch (e) {
            return [];
        }
    }

    /**
     * Skontroluje či je pripojený
     */
    get connected() {
        return this.isConnected;
    }
}

/**
 * Fallback trieda pre myš/dotyk ovládanie
 * Simuluje senzorové dáta z pohybu myši
 */
export class MouseThrowSimulator {
    constructor(canvas) {
        this.canvas = canvas;
        this.isDragging = false;
        this.startPos = { x: 0, y: 0 };
        this.currentPos = { x: 0, y: 0 };
        this.throwData = null;
        this.onThrowCallback = null;
        
        // Nastavenia simulácie
        this.config = {
            maxSpeed: 8.0,      // Max rýchlosť (m/s)
            maxAngle: 0.5,      // Max uhol (~28°)
            sensitivity: 1.0,
            minDragDistance: 30 // Minimálna vzdialenosť pre hod
        };
        
        this.bindEvents();
    }

    bindEvents() {
        // Mouse events
        this.canvas.addEventListener('mousedown', this.onMouseDown.bind(this));
        window.addEventListener('mousemove', this.onMouseMove.bind(this));
        window.addEventListener('mouseup', this.onMouseUp.bind(this));
        
        // Touch events
        this.canvas.addEventListener('touchstart', this.onTouchStart.bind(this), { passive: false });
        window.addEventListener('touchmove', this.onTouchMove.bind(this), { passive: false });
        window.addEventListener('touchend', this.onTouchEnd.bind(this));
        
        // Prevent context menu
        this.canvas.addEventListener('contextmenu', e => e.preventDefault());
    }

    onMouseDown(e) {
        if (e.button !== 0) return; // Len ľavé tlačidlo
        this.startDrag(e.clientX, e.clientY);
    }

    onTouchStart(e) {
        e.preventDefault();
        const touch = e.touches[0];
        this.startDrag(touch.clientX, touch.clientY);
    }

    startDrag(x, y) {
        const rect = this.canvas.getBoundingClientRect();
        this.isDragging = true;
        this.startPos = {
            x: x - rect.left,
            y: y - rect.top
        };
        this.currentPos = { ...this.startPos };
        this.canvas.style.cursor = 'grabbing';
    }

    onMouseMove(e) {
        if (!this.isDragging) return;
        const rect = this.canvas.getBoundingClientRect();
        this.currentPos = {
            x: e.clientX - rect.left,
            y: e.clientY - rect.top
        };
    }

    onTouchMove(e) {
        if (!this.isDragging) return;
        e.preventDefault();
        const touch = e.touches[0];
        const rect = this.canvas.getBoundingClientRect();
        this.currentPos = {
            x: touch.clientX - rect.left,
            y: touch.clientY - rect.top
        };
    }

    onMouseUp(e) {
        if (!this.isDragging) return;
        this.endDrag();
    }

    onTouchEnd(e) {
        if (!this.isDragging) return;
        this.endDrag();
    }

    endDrag() {
        this.isDragging = false;
        this.canvas.style.cursor = 'crosshair';
        
        // Vypočítať vektor hodu
        const dx = this.currentPos.x - this.startPos.x;
        const dy = this.currentPos.y - this.startPos.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        
        // Minimálna vzdialenosť pre validný hod
        if (distance < this.config.minDragDistance) {
            return;
        }
        
        // Normalizovať na veľkosť canvasu
        const normX = dx / this.canvas.width;
        const normY = dy / this.canvas.height;
        
        // Mapovať na fyzikálne parametre
        // X -> yaw (ľavo/pravo), Y -> pitch (hore/dole, inverzný)
        const yaw = THREE.MathUtils.clamp(normX * this.config.maxAngle * 2, -this.config.maxAngle, this.config.maxAngle);
        const pitch = THREE.MathUtils.clamp(-normY * this.config.maxAngle * 1.5, -0.2, this.config.maxAngle);
        
        // Rýchlosť závisí od rýchlosti ťahania a vzdialenosti
        const speed = THREE.MathUtils.clamp(
            (distance / Math.max(this.canvas.width, this.canvas.height)) * this.config.maxSpeed * 1.5,
            3.0, this.config.maxSpeed
        );
        
        // Drift - náhodná malá hodnota pre realizmus
        const drift = (Math.random() - 0.5) * 0.05;
        
        this.throwData = {
            yaw,
            pitch,
            speed,
            drift,
            timestamp: performance.now()
        };
        
        if (this.onThrowCallback) {
            this.onThrowCallback(this.throwData);
        }
    }

    setThrowCallback(callback) {
        this.onThrowCallback = callback;
    }

    consumeThrowData() {
        if (this.throwData) {
            const data = { ...this.throwData };
            this.throwData = null;
            return data;
        }
        return null;
    }

    hasThrow() {
        return this.throwData !== null;
    }

    // Kompatibilita s SerialSensor API
    getTelemetry() {
        if (this.isDragging) {
            const dx = this.currentPos.x - this.startPos.x;
            const dy = this.currentPos.y - this.startPos.y;
            const normX = dx / this.canvas.width;
            const normY = dy / this.canvas.height;
            
            return {
                yaw: THREE.MathUtils.clamp(normX * this.config.maxAngle * 2, -this.config.maxAngle, this.config.maxAngle),
                pitch: THREE.MathUtils.clamp(-normY * this.config.maxAngle * 1.5, -0.2, this.config.maxAngle),
                speed: 0,
                drift: 0,
                release: 0,
                timestamp: performance.now()
            };
        }
        return {
            yaw: 0, pitch: 0, speed: 0, drift: 0, release: 0, timestamp: performance.now()
        };
    }

    get connected() {
        return true; // Vždy "pripojené"
    }

    async connect() {
        return true;
    }

    async disconnect() {}

    calibrateCenter() {
        return { yaw: 0, pitch: 0 };
    }
}

// Import THREE pre MathUtils v MouseThrowSimulator
import * as THREE from 'https://unpkg.com/three@0.170.0/build/three.module.js';