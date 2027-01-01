/**
 * AETHER Darts - Serial Sensor Interface
 * WebSerial API pre ESP32-C3, COM port selection, auto-reconnect, sensitivity sliders
 * 2-second precision calibration with deadzone filtering & exponential smoothing
 */

import * as THREE from 'three';

export class SerialSensor {
    constructor() {
        this.port = null; this.reader = null; this.writer = null;
        this.isConnected = false; this.isReading = false; this.buffer = '';
        
        // Calibration offsets (yaw, pitch, drift)
        this.calibrationOffset = { yaw: 0, pitch: 0, drift: 0 };
        this.isCalibrated = false;
        
        // Calibration routine state
        this.calibrationState = 'idle'; // 'idle' | 'countdown' | 'calibrating' | 'complete'
        this.calibrationStartTime = 0;
        this.calibrationSamples = [];
        this.calibrationTargetSamples = 30;
        this.calibrationDuration = 2000; // 2 seconds
        this.onCalibrationProgressCallback = null;
        this.onCalibrationCompleteCallback = null;
        
        // Sensitivity settings
        this.sensitivity = { drift: 1.0, pitch: 1.0, release: 1.0 };
        
        // Latest telemetry
        this.latestTelemetry = { 
            yaw: 0, pitch: 0, speed: 0, drift: 0, release: 0, timestamp: 0,
            calibratedYaw: 0, calibratedPitch: 0, calibratedDrift: 0
        };
        
        // Exponential smoothing (alpha = 0.15 for smooth but responsive)
        this.smoothingAlpha = 0.15;
        this.smoothedValues = { yaw: 0, pitch: 0, drift: 0, speed: 0 };
        this.smoothingInitialized = false;
        
        // Deadzone: ±1.2° in radians
        this.deadzoneDegrees = 1.2;
        this.deadzoneRadians = (this.deadzoneDegrees * Math.PI) / 180;
        
        // Callbacks
        this.onDataCallback = null; this.onConnectCallback = null; this.onDisconnectCallback = null; 
        this.onErrorCallback = null; this.onPortsChangeCallback = null; this.onThrowCallback = null;
        
        // History for smoothing
        this.history = []; this.maxHistory = 20;
        
        // Data rate tracking
        this.dataRate = 0; this.lastDataTime = 0; this.dataCount = 0;
        
        // Throw detection
        this.lastReleaseState = 0; 
        this.throwDetected = false; 
        this.throwData = null;
        this.lastThrowTime = 0;
        this.throwCooldown = 1200; // 1.2s minimum cooldown
        
        // Auto-reconnect
        this.autoReconnect = true; this.reconnectAttempts = 0; 
        this.maxReconnectAttempts = 5; this.reconnectDelay = 2000;
        this.portInfo = null;
    }

    setCallbacks(callbacks) { 
        this.onDataCallback = callbacks.onData || null; 
        this.onConnectCallback = callbacks.onConnect || null; 
        this.onDisconnectCallback = callbacks.onDisconnect || null; 
        this.onErrorCallback = callbacks.onError || null; 
        this.onPortsChangeCallback = callbacks.onPortsChange || null;
        this.onCalibrationProgressCallback = callbacks.onCalibrationProgress || null;
        this.onCalibrationCompleteCallback = callbacks.onCalibrationComplete || null;
    }

    setCalibrationProgressCallback(callback) { this.onCalibrationProgressCallback = callback; }
    setCalibrationCompleteCallback(callback) { this.onCalibrationCompleteCallback = callback; }

    static async getAvailablePorts() { 
        if (!('serial' in navigator)) return []; 
        try { return await navigator.serial.getPorts(); } 
        catch (e) { return []; } 
    }

    async connect(port = null) {
        if (!('serial' in navigator)) throw new Error('WebSerial API nie je podporované. Použite Chrome/Edge.');
        try {
            let selectedPort = port;
            if (!selectedPort) { 
                selectedPort = await navigator.serial.requestPort({ 
                    filters: [{ usbVendorId: 0x303A }, { usbVendorId: 0x10C4 }, { usbVendorId: 0x1A86 }, { usbVendorId: 0x0403 }] 
                }); 
            }
            this.port = selectedPort;
            await this.port.open({ baudRate: 115200, dataBits: 8, stopBits: 1, parity: 'none', flowControl: 'none' });
            this.portInfo = this.port.getInfo();
            this.isConnected = true;
            this.reconnectAttempts = 0;
            this.port.addEventListener('disconnect', () => this.handleDisconnect(new Error('Port odpojený')));
            this.startReading();
            const ports = await SerialSensor.getAvailablePorts(); 
            if (this.onPortsChangeCallback) this.onPortsChangeCallback(ports);
            if (this.onConnectCallback) this.onConnectCallback(this.portInfo);
            return true;
        } catch (error) { 
            if (this.onErrorCallback) this.onErrorCallback(error); 
            throw error; 
        }
    }

    async reconnect() { 
        if (!this.port) return false; 
        try { 
            await this.port.open({ baudRate: 115200, dataBits: 8, stopBits: 1, parity: 'none' }); 
            this.isConnected = true; 
            this.reconnectAttempts = 0; 
            this.startReading(); 
            if (this.onConnectCallback) this.onConnectCallback(this.port.getInfo()); 
            return true; 
        } catch (error) { 
            return this.attemptAutoReconnect(); 
        } 
    }

    async attemptAutoReconnect() { 
        if (!this.autoReconnect || this.reconnectAttempts >= this.maxReconnectAttempts) return false; 
        this.reconnectAttempts++; 
        await new Promise(r => setTimeout(r, this.reconnectDelay * this.reconnectAttempts)); 
        return this.reconnect(); 
    }

    startReading() {
        if (this.isReading) return;
        if (!this.port || this.port.readable.locked) return;
        this.isReading = true;
        this.readLoop();
    }

    async readLoop() {
        if (this.port.readable.locked) { this.isReading = false; return; }
        const decoder = new TextDecoderStream();
        const inputDone = this.port.readable.pipeTo(decoder.writable);
        const reader = decoder.readable.getReader();
        try { 
            while (this.isReading) { 
                const { value, done } = await reader.read(); 
                if (done) break; 
                if (value) this.processData(value); 
            } 
        } catch (error) { 
            console.error('Serial read error:', error); 
            this.handleDisconnect(error); 
        } finally { 
            reader.releaseLock(); 
            await inputDone.catch(() => {}); 
            this.isReading = false;
        }
    }

    processData(text) { 
        this.buffer += text; 
        const lines = this.buffer.split('\n'); 
        this.buffer = lines.pop() || ''; 
        const now = performance.now(); 
        this.dataCount++; 
        if (now - this.lastDataTime >= 1000) { 
            this.dataRate = this.dataCount; 
            this.dataCount = 0; 
            this.lastDataTime = now; 
        } 
        for (const line of lines) { 
            const trimmed = line.trim(); 
            if (!trimmed) continue; 
            try { 
                const data = JSON.parse(trimmed); 
                this.handleTelemetry(data); 
            } catch (e) { 
                console.warn('Invalid JSON from sensor:', trimmed); 
            } 
        } 
    }

    handleTelemetry(data) {
        const now = performance.now();
        
        // Raw values from sensor
        const rawYaw = data.yaw || 0; 
        const rawPitch = data.pitch || 0; 
        const rawDrift = data.drift || 0;
        const speed = data.speed || 0; 
        const release = data.release || 0;

        // Apply calibration offsets
        let calibratedYaw = rawYaw - this.calibrationOffset.yaw;
        let calibratedPitch = rawPitch - this.calibrationOffset.pitch;
        let calibratedDrift = rawDrift - this.calibrationOffset.drift;

        // Apply deadzone filtering (±1.2°)
        calibratedYaw = this.applyDeadzone(calibratedYaw);
        calibratedPitch = this.applyDeadzone(calibratedPitch);
        calibratedDrift = this.applyDeadzone(calibratedDrift);

        // Apply exponential smoothing
        if (!this.smoothingInitialized) {
            this.smoothedValues = { yaw: calibratedYaw, pitch: calibratedPitch, drift: calibratedDrift, speed };
            this.smoothingInitialized = true;
        } else {
            this.smoothedValues.yaw = this.lerp(this.smoothedValues.yaw, calibratedYaw, this.smoothingAlpha);
            this.smoothedValues.pitch = this.lerp(this.smoothedValues.pitch, calibratedPitch, this.smoothingAlpha);
            this.smoothedValues.drift = this.lerp(this.smoothedValues.drift, calibratedDrift, this.smoothingAlpha);
            this.smoothedValues.speed = this.lerp(this.smoothedValues.speed, speed, this.smoothingAlpha);
        }

        // Store in history for additional smoothing
        this.history.push({ 
            yaw: this.smoothedValues.yaw, 
            pitch: this.smoothedValues.pitch, 
            speed: this.smoothedValues.speed, 
            drift: this.smoothedValues.drift, 
            release, 
            timestamp: now 
        }); 
        if (this.history.length > this.maxHistory) this.history.shift();

        // Update latest telemetry with both raw and calibrated/smoothed values
        this.latestTelemetry = { 
            yaw: this.smoothedValues.yaw, 
            pitch: this.smoothedValues.pitch, 
            speed: this.smoothedValues.speed, 
            drift: this.smoothedValues.drift, 
            release, 
            timestamp: now, 
            dataRate: this.dataRate,
            // Calibrated values for laser aiming
            calibratedYaw: this.smoothedValues.yaw,
            calibratedPitch: this.smoothedValues.pitch,
            calibratedDrift: this.smoothedValues.drift,
            // Raw values for debugging
            rawYaw, rawPitch, rawDrift
        };

        // Handle calibration routine if active
        if (this.calibrationState === 'calibrating') {
            this.handleCalibrationSampling(rawYaw, rawPitch, rawDrift, now);
        }

        // Throw detection: rising edge (release === 1 after release === 0) with 1.2s cooldown
        if (this.lastReleaseState === 0 && release === 1) {
            const timeSinceLastThrow = now - this.lastThrowTime;
            if (timeSinceLastThrow >= this.throwCooldown) {
                this.onThrowDetected();
                this.lastThrowTime = now;
            }
        }
        this.lastReleaseState = release;
        
        if (this.onDataCallback) this.onDataCallback(this.latestTelemetry);
    }

    applyDeadzone(value) {
        if (Math.abs(value) < this.deadzoneRadians) {
            return 0;
        }
        // Smooth transition out of deadzone to avoid discontinuity
        const sign = value > 0 ? 1 : -1;
        const absValue = Math.abs(value);
        const deadzone = this.deadzoneRadians;
        // Scale the value above deadzone to maintain continuity
        return sign * (absValue - deadzone) * (absValue / (absValue - deadzone * 0.5));
    }

    lerp(start, end, alpha) {
        return start + (end - start) * alpha;
    }

    handleCalibrationSampling(rawYaw, rawPitch, rawDrift, now) {
        if (this.calibrationSamples.length === 0) {
            this.calibrationStartTime = now;
        }
        
        this.calibrationSamples.push({ yaw: rawYaw, pitch: rawPitch, drift: rawDrift });
        
        // Calculate progress (0-1)
        const elapsed = now - this.calibrationStartTime;
        const progress = Math.min(1, elapsed / this.calibrationDuration);
        
        // Notify progress callback
        if (this.onCalibrationProgressCallback) {
            this.onCalibrationProgressCallback({
                progress,
                samples: this.calibrationSamples.length,
                targetSamples: this.calibrationTargetSamples,
                elapsed,
                duration: this.calibrationDuration,
                phase: 'calibrating'
            });
        }
        
        // Check if calibration is complete (30 samples OR 2 seconds elapsed)
        if (this.calibrationSamples.length >= this.calibrationTargetSamples && elapsed >= this.calibrationDuration) {
            this.completeCalibration();
        }
    }

    startCalibration() {
        if (this.calibrationState !== 'idle') return false;
        if (!this.isConnected) return false;
        
        this.calibrationState = 'calibrating';
        this.calibrationSamples = [];
        this.calibrationStartTime = 0;
        this.smoothingInitialized = false; // Reset smoothing for fresh calibration
        
        // Notify start of calibration (countdown phase)
        if (this.onCalibrationProgressCallback) {
            this.onCalibrationProgressCallback({
                progress: 0,
                samples: 0,
                targetSamples: this.calibrationTargetSamples,
                elapsed: 0,
                duration: this.calibrationDuration,
                phase: 'countdown'
            });
        }
        
        return true;
    }

    completeCalibration() {
        if (this.calibrationSamples.length === 0) {
            this.calibrationState = 'idle';
            return { yaw: 0, pitch: 0, drift: 0 };
        }
        
        // Average all collected samples
        const sum = this.calibrationSamples.reduce((acc, v) => ({
            yaw: acc.yaw + v.yaw,
            pitch: acc.pitch + v.pitch,
            drift: acc.drift + v.drift
        }), { yaw: 0, pitch: 0, drift: 0 });
        
        const count = this.calibrationSamples.length;
        this.calibrationOffset = {
            yaw: sum.yaw / count,
            pitch: sum.pitch / count,
            drift: sum.drift / count
        };
        
        this.isCalibrated = true;
        this.calibrationState = 'complete';
        
        console.log('Kalibrácia dokončená (30 vzoriek / 2s):', this.calibrationOffset);
        
        // Notify completion
        if (this.onCalibrationCompleteCallback) {
            this.onCalibrationCompleteCallback({
                success: true,
                offset: { ...this.calibrationOffset },
                samples: count
            });
        }
        
        // Reset to idle after a moment
        setTimeout(() => {
            this.calibrationState = 'idle';
        }, 500);
        
        return { ...this.calibrationOffset };
    }

    getCalibrationState() {
        return this.calibrationState;
    }

    getCalibrationProgress() {
        if (this.calibrationState === 'calibrating' && this.calibrationStartTime > 0) {
            const elapsed = performance.now() - this.calibrationStartTime;
            return {
                progress: Math.min(1, elapsed / this.calibrationDuration),
                samples: this.calibrationSamples.length,
                targetSamples: this.calibrationTargetSamples,
                elapsed,
                duration: this.calibrationDuration
            };
        }
        return {
            progress: this.calibrationState === 'complete' ? 1 : 0,
            samples: this.calibrationSamples.length,
            targetSamples: this.calibrationTargetSamples,
            elapsed: this.calibrationDuration,
            duration: this.calibrationDuration
        };
    }

    onThrowDetected() { 
        this.throwData = { 
            yaw: this.latestTelemetry.yaw, 
            pitch: this.latestTelemetry.pitch, 
            speed: this.latestTelemetry.speed, 
            drift: this.latestTelemetry.drift, 
            timestamp: this.latestTelemetry.timestamp 
        }; 
        this.throwDetected = true; 
        if (this.onThrowCallback) this.onThrowCallback(this.throwData); 
    }

    setThrowCallback(callback) { this.onThrowCallback = callback; }

    consumeThrowData() { 
        if (this.throwDetected && this.throwData) { 
            const data = { ...this.throwData }; 
            this.throwDetected = false; 
            this.throwData = null; 
            return data; 
        } 
        return null; 
    }

    hasThrow() { return this.throwDetected; }

    calibrateCenter() { 
        // Legacy single-sample calibration (kept for backward compatibility)
        this.calibrationOffset.yaw = this.latestTelemetry.rawYaw ?? this.latestTelemetry.yaw;
        this.calibrationOffset.pitch = this.latestTelemetry.rawPitch ?? this.latestTelemetry.pitch;
        this.calibrationOffset.drift = this.latestTelemetry.rawDrift ?? this.latestTelemetry.drift;
        this.isCalibrated = true;
        console.log('Legacy kalibrácia vykonaná:', this.calibrationOffset);
        return this.calibrationOffset; 
    }

    getTelemetry() { 
        return { 
            ...this.latestTelemetry, 
            dataRate: this.dataRate, 
            sensitivity: { ...this.sensitivity }, 
            calibration: { ...this.calibrationOffset },
            isCalibrated: this.isCalibrated,
            calibrationState: this.calibrationState
        }; 
    }

    getCalibration() { return { ...this.calibrationOffset }; }

    setCalibration(offset) { this.calibrationOffset = { ...offset }; this.isCalibrated = true; }

    setSensitivity(sensitivity) { 
        this.sensitivity = { 
            drift: sensitivity.drift ?? this.sensitivity.drift, 
            pitch: sensitivity.pitch ?? this.sensitivity.pitch, 
            release: sensitivity.release ?? this.sensitivity.release 
        }; 
    }

    getSensitivity() { return { ...this.sensitivity }; }

    async sendCommand(command) { 
        if (!this.port || !this.port.writable) return false; 
        try { 
            const writer = this.port.writable.getWriter(); 
            const encoder = new TextEncoder(); 
            await writer.write(encoder.encode(JSON.stringify(command) + '\n')); 
            writer.releaseLock(); 
            return true; 
        } catch (error) { 
            console.error('Failed to send command:', error); 
            return false; 
        } 
    }

    async disconnect() { 
        this.isReading = false; 
        this.autoReconnect = false; 
        if (this.port) { 
            try { await this.port.close(); } catch (e) {} 
            this.port = null; 
        } 
        this.isConnected = false; 
        this.portInfo = null; 
        if (this.onDisconnectCallback) this.onDisconnectCallback(); 
    }

    handleDisconnect(error) { 
        this.isConnected = false; 
        this.isReading = false; 
        if (this.onDisconnectCallback) this.onDisconnectCallback(error); 
        if (this.onErrorCallback) this.onErrorCallback(error); 
        if (this.autoReconnect && this.port) this.attemptAutoReconnect(); 
    }

    get connected() { return this.isConnected; }
    getPortInfo() { return this.portInfo; }
    getDataRate() { return this.dataRate; }
}

export class MouseThrowSimulator {
    constructor(canvas) { 
        this.canvas = canvas; 
        this.isDragging = false; 
        this.startPos = { x: 0, y: 0 }; 
        this.currentPos = { x: 0, y: 0 }; 
        this.throwData = null; 
        this.onThrowCallback = null; 
        this.config = { maxSpeed: 8.5, maxAngle: 0.55, sensitivity: 1.0, minDragDistance: 25 }; 
        this.bindEvents(); 
    }

    bindEvents() { 
        this.canvas.addEventListener('mousedown', this.onMouseDown.bind(this)); 
        window.addEventListener('mousemove', this.onMouseMove.bind(this)); 
        window.addEventListener('mouseup', this.onMouseUp.bind(this)); 
        this.canvas.addEventListener('touchstart', this.onTouchStart.bind(this), { passive: false }); 
        window.addEventListener('touchmove', this.onTouchMove.bind(this), { passive: false }); 
        window.addEventListener('touchend', this.onTouchEnd.bind(this)); 
        this.canvas.addEventListener('contextmenu', e => e.preventDefault()); 
    }

    onMouseDown(e) { if (e.button !== 0) return; this.startDrag(e.clientX, e.clientY); }
    onTouchStart(e) { e.preventDefault(); const touch = e.touches[0]; this.startDrag(touch.clientX, touch.clientY); }
    startDrag(x, y) { 
        const rect = this.canvas.getBoundingClientRect(); 
        this.isDragging = true; 
        this.startPos = { x: x - rect.left, y: y - rect.top }; 
        this.currentPos = { ...this.startPos }; 
        this.canvas.style.cursor = 'grabbing'; 
    }
    onMouseMove(e) { if (!this.isDragging) return; const rect = this.canvas.getBoundingClientRect(); this.currentPos = { x: e.clientX - rect.left, y: e.clientY - rect.top }; }
    onTouchMove(e) { if (!this.isDragging) return; e.preventDefault(); const touch = e.touches[0]; const rect = this.canvas.getBoundingClientRect(); this.currentPos = { x: touch.clientX - rect.left, y: touch.clientY - rect.top }; }
    onMouseUp(e) { if (this.isDragging) this.endDrag(); }
    onTouchEnd(e) { if (this.isDragging) this.endDrag(); }

    endDrag() { 
        this.isDragging = false; 
        this.canvas.style.cursor = 'crosshair'; 
        const dx = this.currentPos.x - this.startPos.x; 
        const dy = this.currentPos.y - this.startPos.y; 
        const distance = Math.hypot(dx, dy); 
        if (distance < this.config.minDragDistance) return; 
        const normX = dx / this.canvas.width; 
        const normY = dy / this.canvas.height; 
        const yaw = THREE.MathUtils.clamp(normX * this.config.maxAngle * 2, -this.config.maxAngle, this.config.maxAngle); 
        const pitch = THREE.MathUtils.clamp(-normY * this.config.maxAngle * 1.5, -0.25, this.config.maxAngle); 
        const speed = THREE.MathUtils.clamp((distance / Math.max(this.canvas.width, this.canvas.height)) * this.config.maxSpeed * 1.8, 3.5, this.config.maxSpeed); 
        const drift = (Math.random() - 0.5) * 0.04; 
        this.throwData = { yaw, pitch, speed, drift, timestamp: performance.now() }; 
        if (this.onThrowCallback) this.onThrowCallback(this.throwData); 
    }

    setThrowCallback(callback) { this.onThrowCallback = callback; }
    consumeThrowData() { if (this.throwData) { const data = { ...this.throwData }; this.throwData = null; return data; } return null; }
    hasThrow() { return this.throwData !== null; }

    getTelemetry() { 
        if (this.isDragging) { 
            const dx = this.currentPos.x - this.startPos.x; 
            const dy = this.currentPos.y - this.startPos.y; 
            const normX = dx / this.canvas.width; 
            const normY = dy / this.canvas.height; 
            return { 
                yaw: THREE.MathUtils.clamp(normX * this.config.maxAngle * 2, -this.config.maxAngle, this.config.maxAngle), 
                pitch: THREE.MathUtils.clamp(-normY * this.config.maxAngle * 1.5, -0.25, this.config.maxAngle), 
                speed: 0, drift: 0, release: 0, 
                timestamp: performance.now(), 
                dataRate: 60,
                calibratedYaw: THREE.MathUtils.clamp(normX * this.config.maxAngle * 2, -this.config.maxAngle, this.config.maxAngle), 
                calibratedPitch: THREE.MathUtils.clamp(-normY * this.config.maxAngle * 1.5, -0.25, this.config.maxAngle), 
                calibratedDrift: 0 
            }; 
        } 
        return { 
            yaw: 0, pitch: 0, speed: 0, drift: 0, release: 0, 
            timestamp: performance.now(), 
            dataRate: 0,
            calibratedYaw: 0, calibratedPitch: 0, calibratedDrift: 0
        }; 
    }
    get connected() { return true; }
    async connect() { return true; }
    async disconnect() {}
    calibrateCenter() { return { yaw: 0, pitch: 0, drift: 0 }; }
}