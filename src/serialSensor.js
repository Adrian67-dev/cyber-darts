/**
 * AETHER Darts - Serial Sensor Interface
 * WebSerial API pre ESP32-C3, COM port selection, auto-reconnect, sensitivity sliders
 */

import * as THREE from 'three';

export class SerialSensor {
    constructor() {
        this.port = null; this.reader = null; this.writer = null;
        this.isConnected = false; this.isReading = false; this.buffer = '';
        this.calibrationOffset = { yaw: 0, pitch: 0 };
        this.sensitivity = { drift: 1.0, pitch: 1.0, release: 1.0 };
        this.latestTelemetry = { yaw: 0, pitch: 0, speed: 0, drift: 0, release: 0, timestamp: 0 };
        this.onDataCallback = null; this.onConnectCallback = null; this.onDisconnectCallback = null; this.onErrorCallback = null; this.onPortsChangeCallback = null;
        this.history = []; this.maxHistory = 20;
        this.dataRate = 0; this.lastDataTime = 0; this.dataCount = 0;
        this.lastReleaseState = 0; this.throwDetected = false; this.throwData = null;
        this.autoReconnect = true; this.reconnectAttempts = 0; this.maxReconnectAttempts = 5; this.reconnectDelay = 2000;
        this.portInfo = null;
    }

    setCallbacks(callbacks) { this.onDataCallback = callbacks.onData || null; this.onConnectCallback = callbacks.onConnect || null; this.onDisconnectCallback = callbacks.onDisconnect || null; this.onErrorCallback = callbacks.onError || null; this.onPortsChangeCallback = callbacks.onPortsChange || null; }

    static async getAvailablePorts() { if (!('serial' in navigator)) return []; try { return await navigator.serial.getPorts(); } catch (e) { return []; } }

    async connect(port = null) {
        if (!('serial' in navigator)) throw new Error('WebSerial API nie je podporované. Použite Chrome/Edge.');
        try {
            let selectedPort = port;
            if (!selectedPort) { selectedPort = await navigator.serial.requestPort({ filters: [{ usbVendorId: 0x303A }, { usbVendorId: 0x10C4 }, { usbVendorId: 0x1A86 }, { usbVendorId: 0x0403 }] }); }
            this.port = selectedPort;
            await this.port.open({ baudRate: 115200, dataBits: 8, stopBits: 1, parity: 'none', flowControl: 'none' });
            this.portInfo = this.port.getInfo();
            this.isConnected = true;
            this.reconnectAttempts = 0;
            this.port.addEventListener('disconnect', () => this.handleDisconnect(new Error('Port odpojený')));
            this.startReading();
            const ports = await SerialSensor.getAvailablePorts(); if (this.onPortsChangeCallback) this.onPortsChangeCallback(ports);
            if (this.onConnectCallback) this.onConnectCallback(this.portInfo);
            return true;
        } catch (error) { if (this.onErrorCallback) this.onErrorCallback(error); throw error; }
    }

    async reconnect() { if (!this.port) return false; try { await this.port.open({ baudRate: 115200, dataBits: 8, stopBits: 1, parity: 'none' }); this.isConnected = true; this.reconnectAttempts = 0; this.startReading(); if (this.onConnectCallback) this.onConnectCallback(this.port.getInfo()); return true; } catch (error) { return this.attemptAutoReconnect(); } }

    async attemptAutoReconnect() { if (!this.autoReconnect || this.reconnectAttempts >= this.maxReconnectAttempts) return false; this.reconnectAttempts++; await new Promise(r => setTimeout(r, this.reconnectDelay * this.reconnectAttempts)); return this.reconnect(); }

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

    processData(text) { this.buffer += text; const lines = this.buffer.split('\n'); this.buffer = lines.pop() || ''; const now = performance.now(); this.dataCount++; if (now - this.lastDataTime >= 1000) { this.dataRate = this.dataCount; this.dataCount = 0; this.lastDataTime = now; } for (const line of lines) { const trimmed = line.trim(); if (!trimmed) continue; try { const data = JSON.parse(trimmed); this.handleTelemetry(data); } catch (e) { console.warn('Invalid JSON from sensor:', trimmed); } } }

    handleTelemetry(data) {
        const now = performance.now();
        const rawYaw = data.yaw || 0; const rawPitch = data.pitch || 0; const rawDrift = data.drift || 0;
        const yaw = (rawYaw - this.calibrationOffset.yaw) * this.sensitivity.drift;
        const pitch = (rawPitch - this.calibrationOffset.pitch) * this.sensitivity.pitch;
        const speed = data.speed || 0; const drift = rawDrift * this.sensitivity.drift; const release = data.release || 0;
        this.history.push({ yaw, pitch, speed, drift, release, timestamp: now }); if (this.history.length > this.maxHistory) this.history.shift();
        const smoothed = this.getSmoothedValues();
        this.latestTelemetry = { yaw: smoothed.yaw, pitch: smoothed.pitch, speed: smoothed.speed, drift: smoothed.drift, release, timestamp: now, dataRate: this.dataRate };
        if (this.lastReleaseState === 0 && release === 1) this.onThrowDetected();
        this.lastReleaseState = release;
        if (this.onDataCallback) this.onDataCallback(this.latestTelemetry);
    }

    getSmoothedValues() { if (this.history.length === 0) return { yaw: 0, pitch: 0, speed: 0, drift: 0 }; const recent = this.history.slice(-3); const sum = recent.reduce((acc, v) => ({ yaw: acc.yaw + v.yaw, pitch: acc.pitch + v.pitch, speed: acc.speed + v.speed, drift: acc.drift + v.drift }), { yaw: 0, pitch: 0, speed: 0, drift: 0 }); const len = recent.length; return { yaw: sum.yaw / len, pitch: sum.pitch / len, speed: sum.speed / len, drift: sum.drift / len }; }

    onThrowDetected() { this.throwData = { yaw: this.latestTelemetry.yaw, pitch: this.latestTelemetry.pitch, speed: this.latestTelemetry.speed, drift: this.latestTelemetry.drift, timestamp: this.latestTelemetry.timestamp }; this.throwDetected = true; if (this.onThrowCallback) this.onThrowCallback(this.throwData); }

    setThrowCallback(callback) { this.onThrowCallback = callback; }

    consumeThrowData() { if (this.throwDetected && this.throwData) { const data = { ...this.throwData }; this.throwDetected = false; this.throwData = null; return data; } return null; }

    hasThrow() { return this.throwDetected; }

    calibrateCenter() { this.calibrationOffset.yaw = this.latestTelemetry.yaw; this.calibrationOffset.pitch = this.latestTelemetry.pitch; console.log('Kalibrácia vykonaná:', this.calibrationOffset); return this.calibrationOffset; }

    getTelemetry() { return { ...this.latestTelemetry, dataRate: this.dataRate, sensitivity: { ...this.sensitivity }, calibration: { ...this.calibrationOffset } }; }

    getCalibration() { return { ...this.calibrationOffset }; }

    setCalibration(offset) { this.calibrationOffset = { ...offset }; }

    setSensitivity(sensitivity) { this.sensitivity = { drift: sensitivity.drift ?? this.sensitivity.drift, pitch: sensitivity.pitch ?? this.sensitivity.pitch, release: sensitivity.release ?? this.sensitivity.release }; }

    getSensitivity() { return { ...this.sensitivity }; }

    async sendCommand(command) { if (!this.port || !this.port.writable) return false; try { const writer = this.port.writable.getWriter(); const encoder = new TextEncoder(); await writer.write(encoder.encode(JSON.stringify(command) + '\n')); writer.releaseLock(); return true; } catch (error) { console.error('Failed to send command:', error); return false; } }

    async disconnect() { this.isReading = false; this.autoReconnect = false; if (this.port) { try { await this.port.close(); } catch (e) {} this.port = null; } this.isConnected = false; this.portInfo = null; if (this.onDisconnectCallback) this.onDisconnectCallback(); }

    handleDisconnect(error) { this.isConnected = false; this.isReading = false; if (this.onDisconnectCallback) this.onDisconnectCallback(error); if (this.onErrorCallback) this.onErrorCallback(error); if (this.autoReconnect && this.port) this.attemptAutoReconnect(); }

    get connected() { return this.isConnected; }
    getPortInfo() { return this.portInfo; }
    getDataRate() { return this.dataRate; }
}

export class MouseThrowSimulator {
    constructor(canvas) { this.canvas = canvas; this.isDragging = false; this.startPos = { x: 0, y: 0 }; this.currentPos = { x: 0, y: 0 }; this.throwData = null; this.onThrowCallback = null; this.config = { maxSpeed: 8.5, maxAngle: 0.55, sensitivity: 1.0, minDragDistance: 25 }; this.bindEvents(); }

    bindEvents() { this.canvas.addEventListener('mousedown', this.onMouseDown.bind(this)); window.addEventListener('mousemove', this.onMouseMove.bind(this)); window.addEventListener('mouseup', this.onMouseUp.bind(this)); this.canvas.addEventListener('touchstart', this.onTouchStart.bind(this), { passive: false }); window.addEventListener('touchmove', this.onTouchMove.bind(this), { passive: false }); window.addEventListener('touchend', this.onTouchEnd.bind(this)); this.canvas.addEventListener('contextmenu', e => e.preventDefault()); }

    onMouseDown(e) { if (e.button !== 0) return; this.startDrag(e.clientX, e.clientY); }
    onTouchStart(e) { e.preventDefault(); const touch = e.touches[0]; this.startDrag(touch.clientX, touch.clientY); }
    startDrag(x, y) { const rect = this.canvas.getBoundingClientRect(); this.isDragging = true; this.startPos = { x: x - rect.left, y: y - rect.top }; this.currentPos = { ...this.startPos }; this.canvas.style.cursor = 'grabbing'; }
    onMouseMove(e) { if (!this.isDragging) return; const rect = this.canvas.getBoundingClientRect(); this.currentPos = { x: e.clientX - rect.left, y: e.clientY - rect.top }; }
    onTouchMove(e) { if (!this.isDragging) return; e.preventDefault(); const touch = e.touches[0]; const rect = this.canvas.getBoundingClientRect(); this.currentPos = { x: touch.clientX - rect.left, y: touch.clientY - rect.top }; }
    onMouseUp(e) { if (this.isDragging) this.endDrag(); }
    onTouchEnd(e) { if (this.isDragging) this.endDrag(); }

    endDrag() { this.isDragging = false; this.canvas.style.cursor = 'crosshair'; const dx = this.currentPos.x - this.startPos.x; const dy = this.currentPos.y - this.startPos.y; const distance = Math.hypot(dx, dy); if (distance < this.config.minDragDistance) return; const normX = dx / this.canvas.width; const normY = dy / this.canvas.height; const yaw = THREE.MathUtils.clamp(normX * this.config.maxAngle * 2, -this.config.maxAngle, this.config.maxAngle); const pitch = THREE.MathUtils.clamp(-normY * this.config.maxAngle * 1.5, -0.25, this.config.maxAngle); const speed = THREE.MathUtils.clamp((distance / Math.max(this.canvas.width, this.canvas.height)) * this.config.maxSpeed * 1.8, 3.5, this.config.maxSpeed); const drift = (Math.random() - 0.5) * 0.04; this.throwData = { yaw, pitch, speed, drift, timestamp: performance.now() }; if (this.onThrowCallback) this.onThrowCallback(this.throwData); }

    setThrowCallback(callback) { this.onThrowCallback = callback; }
    consumeThrowData() { if (this.throwData) { const data = { ...this.throwData }; this.throwData = null; return data; } return null; }
    hasThrow() { return this.throwData !== null; }

    getTelemetry() { if (this.isDragging) { const dx = this.currentPos.x - this.startPos.x; const dy = this.currentPos.y - this.startPos.y; const normX = dx / this.canvas.width; const normY = dy / this.canvas.height; return { yaw: THREE.MathUtils.clamp(normX * this.config.maxAngle * 2, -this.config.maxAngle, this.config.maxAngle), pitch: THREE.MathUtils.clamp(-normY * this.config.maxAngle * 1.5, -0.25, this.config.maxAngle), speed: 0, drift: 0, release: 0, timestamp: performance.now(), dataRate: 60 }; } return { yaw: 0, pitch: 0, speed: 0, drift: 0, release: 0, timestamp: performance.now(), dataRate: 0 }; }
    get connected() { return true; }
    async connect() { return true; }
    async disconnect() {}
    calibrateCenter() { return { yaw: 0, pitch: 0 }; }
}