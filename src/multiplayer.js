/**
 * AETHER Darts - Global Multiplayer (MQTT over WebSockets)
 * Serverless real-time multiplayer using EMQX public broker
 * MQTT loaded dynamically with fallback
 */

// Topic namespace
const TOPIC_NS = 'aether-darts-global-v1/';
const BROKER_URL = 'wss://broker.emqx.io:8084/mqtt';

// Message types
export const MSG_TYPES = {
    // Lobby
    FIND_MATCH: 'find_match',
    MATCH_FOUND: 'match_found',
    MATCH_ACCEPT: 'match_accept',
    MATCH_REJECT: 'match_reject',
    CANCEL_SEARCH: 'cancel_search',
    
    // Private rooms
    CREATE_ROOM: 'create_room',
    JOIN_ROOM: 'join_room',
    ROOM_CREATED: 'room_created',
    ROOM_JOINED: 'room_joined',
    ROOM_PLAYER_JOINED: 'room_player_joined',
    ROOM_LEAVE: 'room_leave',
    ROOM_START: 'room_start',
    
    // Game
    GAME_START: 'game_start',
    THROW: 'throw',
    TURN_END: 'turn_end',
    GAME_END: 'game_end',
    FORFEIT: 'forfeit',
    
    // Presence
    PLAYER_STATE: 'player_state',
    HEARTBEAT: 'heartbeat',
    PING: 'ping',
    PONG: 'pong',
    
    // Errors
    ERROR: 'error'
};

// Skill tiers
export const SKILL_TIERS = {
    beginner: { name: { sk: 'Začiatočník', en: 'Beginner', de: 'Anfänger', es: 'Principiante', fr: 'Débutant' }, minAvg: 0, maxAvg: 45, color: '#00cc6a' },
    intermediate: { name: { sk: 'Pokročilý', en: 'Intermediate', de: 'Fortgeschritten', es: 'Intermedio', fr: 'Intermédiaire' }, minAvg: 45, maxAvg: 75, color: '#ffaa00' },
    pro: { name: { sk: 'Majster', en: 'Master', de: 'Meister', es: 'Maestro', fr: 'Maître' }, minAvg: 75, maxAvg: 200, color: '#ff3344' }
};

export class MultiplayerManager {
    constructor() {
        this.client = null;
        this.connected = false;
        this.playerId = this.generatePlayerId();
        this.playerName = this.generatePlayerName();
        this.skillTier = 'beginner';
        this.avgScore = 0;
        
        // Match state
        this.inMatch = false;
        this.matchId = null;
        this.opponent = null;
        this.myTurn = false;
        this.matchScore = { me: 501, opponent: 501 };
        this.matchDarts = { me: 3, opponent: 3 };
        
        // Room state
        this.inRoom = false;
        this.roomCode = null;
        this.roomHost = false;
        
        // Callbacks
        this.callbacks = {
            onConnect: null,
            onDisconnect: null,
            onMatchFound: null,
            onMatchStart: null,
            onOpponentThrow: null,
            onTurnChange: null,
            onGameEnd: null,
            onError: null,
            onRoomCreated: null,
            onRoomJoined: null,
            onPlayerJoined: null,
            onPlayerLeft: null,
            onConnectionChange: null
        };
        
        // Heartbeat
        this.heartbeatInterval = null;
        this.lastPing = 0;
        this.pingInterval = null;
        this.mqttLoaded = false;
    }

    setCallbacks(callbacks) {
        this.callbacks = { ...this.callbacks, ...callbacks };
    }

    generatePlayerId() {
        return 'player_' + Math.random().toString(36).substr(2, 12) + Date.now().toString(36).substr(-6);
    }

    generatePlayerName() {
        const adjectives = ['Swift', 'Sharp', 'Steady', 'Keen', 'Eagle', 'Pro', 'Ace', 'Zen'];
        const nouns = ['Thrower', 'Archer', 'Sniper', 'Hunter', 'Master', 'Champion', 'Legend', 'Rookie'];
        return adjectives[Math.floor(Math.random() * adjectives.length)] + 
               nouns[Math.floor(Math.random() * nouns.length)] + 
               Math.floor(Math.random() * 1000);
    }

    /**
     * Dynamically load MQTT.js from CDN with fallback
     */
    async loadMQTT() {
        if (this.mqttLoaded && window.mqtt) return true;
        
        // Check if already loaded globally
        if (window.mqtt) {
            this.mqttLoaded = true;
            return true;
        }
        
        return new Promise((resolve) => {
            const script = document.createElement('script');
            script.src = 'https://unpkg.com/mqtt/dist/mqtt.min.js';
            script.async = true;
            script.onload = () => {
                this.mqttLoaded = true;
                resolve(true);
            };
            script.onerror = () => {
                console.warn('Failed to load MQTT from CDN, multiplayer disabled');
                resolve(false);
            };
            document.head.appendChild(script);
        });
    }

    /**
     * Pripojí sa k MQTT brokeru
     */
    async connect() {
        if (this.connected) return true;
        
        // Load MQTT dynamically
        const mqttLoaded = await this.loadMQTT();
        if (!mqttLoaded || !window.mqtt) {
            if (this.callbacks.onError) this.callbacks.onError('MQTT knižnica sa nepodarilo načítať. Multiplayer nedostupný.');
            return false;
        }
        
        return new Promise((resolve, reject) => {
            try {
                this.client = window.mqtt.connect(BROKER_URL, {
                    clientId: this.playerId,
                    clean: true,
                    connectTimeout: 10000,
                    reconnectPeriod: 5000,
                    keepalive: 30,
                    protocolVersion: 4,
                    properties: {
                        maximumPacketSize: 1024 * 1024
                    }
                });
                
                this.client.on('connect', () => {
                    this.connected = true;
                    this.subscribeToTopics();
                    this.startHeartbeat();
                    this.startPing();
                    this.publishPlayerState();
                    if (this.callbacks.onConnect) this.callbacks.onConnect();
                    resolve(true);
                });
                
                this.client.on('message', (topic, message) => {
                    this.handleMessage(topic, message.toString());
                });
                
                this.client.on('error', (err) => {
                    console.error('MQTT Error:', err);
                    if (this.callbacks.onError) this.callbacks.onError(err.message);
                    if (!this.connected) reject(err);
                });
                
                this.client.on('close', () => {
                    this.connected = false;
                    this.stopHeartbeat();
                    this.stopPing();
                    if (this.callbacks.onDisconnect) this.callbacks.onDisconnect();
                });
                
                this.client.on('offline', () => {
                    this.connected = false;
                    if (this.callbacks.onConnectionChange) this.callbacks.onConnectionChange(false);
                });
                
            } catch (err) {
                reject(err);
            }
        });
    }

    /**
     * Odhlási sa z brokeru
     */
    disconnect() {
        if (this.inMatch) this.forfeit();
        if (this.inRoom) this.leaveRoom();
        this.stopHeartbeat();
        this.stopPing();
        if (this.client) {
            this.client.end(true);
            this.client = null;
        }
        this.connected = false;
    }

    subscribeToTopics() {
        const topics = [
            `${TOPIC_NS}player/${this.playerId}/#`,
            `${TOPIC_NS}match/${this.playerId}/#`,
            `${TOPIC_NS}room/+/player/${this.playerId}/#`,
            `${TOPIC_NS}broadcast/#`
        ];
        this.client.subscribe(topics, { qos: 1 });
    }

    startHeartbeat() {
        this.heartbeatInterval = setInterval(() => {
            this.publish(`${TOPIC_NS}player/${this.playerId}/heartbeat`, {
                type: MSG_TYPES.HEARTBEAT,
                playerId: this.playerId,
                timestamp: Date.now(),
                skillTier: this.skillTier,
                avgScore: this.avgScore
            });
        }, 5000);
    }

    stopHeartbeat() {
        if (this.heartbeatInterval) clearInterval(this.heartbeatInterval);
        this.heartbeatInterval = null;
    }

    startPing() {
        this.pingInterval = setInterval(() => {
            this.lastPing = Date.now();
            this.publish(`${TOPIC_NS}player/${this.playerId}/ping`, {
                type: MSG_TYPES.PING,
                playerId: this.playerId,
                timestamp: this.lastPing
            });
        }, 10000);
    }

    stopPing() {
        if (this.pingInterval) clearInterval(this.pingInterval);
        this.pingInterval = null;
    }

    publish(topic, payload) {
        if (!this.connected || !this.client) return false;
        this.client.publish(topic, JSON.stringify(payload), { qos: 1, retain: false });
        return true;
    }

    handleMessage(topic, messageStr) {
        try {
            const msg = JSON.parse(messageStr);
            
            // Ping/Pong for latency measurement
            if (msg.type === MSG_TYPES.PING && msg.targetId === this.playerId) {
                this.publish(`${TOPIC_NS}player/${msg.playerId}/pong`, {
                    type: MSG_TYPES.PONG,
                    playerId: this.playerId,
                    targetId: msg.playerId,
                    originalTimestamp: msg.timestamp,
                    timestamp: Date.now()
                });
                return;
            }
            
            if (msg.type === MSG_TYPES.PONG && msg.targetId === this.playerId) {
                const latency = Date.now() - msg.originalTimestamp;
                if (this.callbacks.onConnectionChange) {
                    this.callbacks.onConnectionChange(true, latency);
                }
                return;
            }
            
            // Handle by type
            switch (msg.type) {
                case MSG_TYPES.MATCH_FOUND:
                    this.handleMatchFound(msg);
                    break;
                case MSG_TYPES.MATCH_ACCEPT:
                    this.handleMatchAccept(msg);
                    break;
                case MSG_TYPES.MATCH_REJECT:
                    this.handleMatchReject(msg);
                    break;
                case MSG_TYPES.GAME_START:
                    this.handleGameStart(msg);
                    break;
                case MSG_TYPES.THROW:
                    this.handleOpponentThrow(msg);
                    break;
                case MSG_TYPES.TURN_END:
                    this.handleTurnEnd(msg);
                    break;
                case MSG_TYPES.GAME_END:
                    this.handleGameEnd(msg);
                    break;
                case MSG_TYPES.FORFEIT:
                    this.handleForfeit(msg);
                    break;
                case MSG_TYPES.ROOM_CREATED:
                    this.handleRoomCreated(msg);
                    break;
                case MSG_TYPES.ROOM_JOINED:
                    this.handleRoomJoined(msg);
                    break;
                case MSG_TYPES.ROOM_PLAYER_JOINED:
                    this.handleRoomPlayerJoined(msg);
                    break;
                case MSG_TYPES.ROOM_START:
                    this.handleRoomStart(msg);
                    break;
                case MSG_TYPES.ERROR:
                    if (this.callbacks.onError) this.callbacks.onError(msg.message);
                    break;
            }
        } catch (e) {
            console.warn('Invalid MQTT message:', messageStr);
        }
    }

    // ============================================
    // SKILL TIER CALCULATION
    // ============================================
    
    updateSkillTier(avgScore) {
        this.avgScore = avgScore;
        if (avgScore >= 75) this.skillTier = 'pro';
        else if (avgScore >= 45) this.skillTier = 'intermediate';
        else this.skillTier = 'beginner';
    }

    getSkillTierLabel(lang = 'sk') {
        return SKILL_TIERS[this.skillTier].name[lang] || this.skillTier;
    }

    getSkillColor() {
        return SKILL_TIERS[this.skillTier].color;
    }

    // ============================================
    // MATCHMAKING
    // ============================================
    
    findMatch() {
        if (!this.connected) return false;
        this.publish(`${TOPIC_NS}matchmaking`, {
            type: MSG_TYPES.FIND_MATCH,
            playerId: this.playerId,
            playerName: this.playerName,
            skillTier: this.skillTier,
            avgScore: this.avgScore,
            timestamp: Date.now()
        });
        return true;
    }

    cancelMatchmaking() {
        this.publish(`${TOPIC_NS}matchmaking`, {
            type: MSG_TYPES.CANCEL_SEARCH,
            playerId: this.playerId,
            timestamp: Date.now()
        });
    }

    handleMatchFound(msg) {
        // msg contains: matchId, opponentId, opponentName, opponentSkill, opponentAvg
        this.matchId = msg.matchId;
        this.opponent = {
            id: msg.opponentId,
            name: msg.opponentName,
            skillTier: msg.opponentSkill,
            avgScore: msg.opponentAvg
        };
        
        if (this.callbacks.onMatchFound) {
            this.callbacks.onMatchFound(this.opponent, msg.matchId);
        }
    }

    acceptMatch(matchId) {
        this.publish(`${TOPIC_NS}match/${matchId}`, {
            type: MSG_TYPES.MATCH_ACCEPT,
            playerId: this.playerId,
            matchId: matchId,
            timestamp: Date.now()
        });
    }

    rejectMatch(matchId) {
        this.publish(`${TOPIC_NS}match/${matchId}`, {
            type: MSG_TYPES.MATCH_REJECT,
            playerId: this.playerId,
            matchId: matchId,
            timestamp: Date.now()
        });
        this.matchId = null;
        this.opponent = null;
    }

    handleMatchAccept(msg) {
        // Both players accepted, game starts
        this.inMatch = true;
        this.matchId = msg.matchId;
        this.matchScore = { me: 501, opponent: 501 };
        this.matchDarts = { me: 3, opponent: 3 };
        
        if (this.callbacks.onMatchStart) {
            this.callbacks.onMatchStart(msg);
        }
    }

    handleMatchReject(msg) {
        this.matchId = null;
        this.opponent = null;
        // Show notification
    }

    // ============================================
    // PRIVATE ROOMS
    // ============================================
    
    createRoom() {
        if (!this.connected) return false;
        this.roomCode = this.generateRoomCode();
        this.roomHost = true;
        
        this.publish(`${TOPIC_NS}room/${this.roomCode}`, {
            type: MSG_TYPES.CREATE_ROOM,
            playerId: this.playerId,
            playerName: this.playerName,
            roomCode: this.roomCode,
            skillTier: this.skillTier,
            avgScore: this.avgScore,
            timestamp: Date.now()
        });
        return true;
    }

    joinRoom(roomCode) {
        if (!this.connected) return false;
        this.roomCode = roomCode.toUpperCase();
        this.roomHost = false;
        
        this.publish(`${TOPIC_NS}room/${this.roomCode}`, {
            type: MSG_TYPES.JOIN_ROOM,
            playerId: this.playerId,
            playerName: this.playerName,
            roomCode: this.roomCode,
            skillTier: this.skillTier,
            avgScore: this.avgScore,
            timestamp: Date.now()
        });
        return true;
    }

    leaveRoom() {
        if (this.roomCode) {
            this.publish(`${TOPIC_NS}room/${this.roomCode}`, {
                type: MSG_TYPES.ROOM_LEAVE,
                playerId: this.playerId,
                roomCode: this.roomCode,
                timestamp: Date.now()
            });
        }
        this.inRoom = false;
        this.roomCode = null;
        this.roomHost = false;
    }

    generateRoomCode() {
        const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // No confusing chars
        let code = '';
        for (let i = 0; i < 4; i++) {
            code += chars[Math.floor(Math.random() * chars.length)];
        }
        return code;
    }

    handleRoomCreated(msg) {
        this.inRoom = true;
        this.roomCode = msg.roomCode;
        this.roomHost = true;
        if (this.callbacks.onRoomCreated) this.callbacks.onRoomCreated(msg);
    }

    handleRoomJoined(msg) {
        this.inRoom = true;
        this.roomCode = msg.roomCode;
        this.roomHost = false;
        if (this.callbacks.onRoomJoined) this.callbacks.onRoomJoined(msg);
    }

    handleRoomPlayerJoined(msg) {
        this.opponent = {
            id: msg.playerId,
            name: msg.playerName,
            skillTier: msg.skillTier,
            avgScore: msg.avgScore
        };
        if (this.callbacks.onPlayerJoined) this.callbacks.onPlayerJoined(this.opponent);
    }

    handleRoomStart(msg) {
        this.inMatch = true;
        this.matchId = `room_${this.roomCode}_${Date.now()}`;
        this.matchScore = { me: 501, opponent: 501 };
        this.matchDarts = { me: 3, opponent: 3 };
        this.myTurn = msg.firstPlayer === this.playerId;
        
        if (this.callbacks.onMatchStart) this.callbacks.onMatchStart(msg);
    }

    // ============================================
    // GAME PLAY
    // ============================================
    
    sendThrow(throwData) {
        if (!this.inMatch || !this.matchId) return false;
        
        const payload = {
            type: MSG_TYPES.THROW,
            playerId: this.playerId,
            matchId: this.matchId,
            throwData: {
                x: throwData.x,
                y: throwData.y,
                score: throwData.score,
                sector: throwData.sector,
                ring: throwData.ring,
                multiplier: throwData.multiplier,
                params: throwData.params,
                timestamp: Date.now()
            },
            scoreAfter: this.matchScore.me,
            dartsLeft: this.matchDarts.me - 1
        };
        
        this.publish(`${TOPIC_NS}match/${this.matchId}`, payload);
        return true;
    }

    handleOpponentThrow(msg) {
        // Update opponent score
        this.matchScore.opponent = msg.scoreAfter;
        this.matchDarts.opponent = msg.dartsLeft;
        
        if (this.callbacks.onOpponentThrow) {
            this.callbacks.onOpponentThrow(msg.throwData);
        }
    }

    endTurn(myScore, myDartsLeft) {
        if (!this.inMatch || !this.matchId) return;
        
        this.matchScore.me = myScore;
        this.matchDarts.me = myDartsLeft;
        this.myTurn = false;
        
        this.publish(`${TOPIC_NS}match/${this.matchId}`, {
            type: MSG_TYPES.TURN_END,
            playerId: this.playerId,
            matchId: this.matchId,
            score: myScore,
            dartsLeft: myDartsLeft,
            timestamp: Date.now()
        });
    }

    handleTurnEnd(msg) {
        // Opponent ended turn, now our turn
        this.matchDarts.opponent = 3;
        this.myTurn = true;
        
        if (this.callbacks.onTurnChange) {
            this.callbacks.onTurnChange(true, this.matchScore, this.matchDarts);
        }
    }

    handleGameStart(msg) {
        this.inMatch = true;
        this.matchId = msg.matchId;
        this.opponent = msg.opponent;
        this.myTurn = msg.firstPlayer === this.playerId;
        this.matchScore = { me: 501, opponent: 501 };
        this.matchDarts = { me: 3, opponent: 3 };
        
        if (this.callbacks.onMatchStart) this.callbacks.onMatchStart(msg);
    }

    handleGameEnd(msg) {
        const winner = msg.winnerId === this.playerId ? 'me' : 'opponent';
        this.inMatch = false;
        this.matchId = null;
        
        if (this.callbacks.onGameEnd) {
            this.callbacks.onGameEnd({ winner, finalScore: msg.finalScore, turns: msg.turns });
        }
    }

    forfeit() {
        if (!this.inMatch || !this.matchId) return;
        
        this.publish(`${TOPIC_NS}match/${this.matchId}`, {
            type: MSG_TYPES.FORFEIT,
            playerId: this.playerId,
            matchId: this.matchId,
            timestamp: Date.now()
        });
        
        this.inMatch = false;
        this.matchId = null;
    }

    handleForfeit(msg) {
        this.inMatch = false;
        this.matchId = null;
        
        if (this.callbacks.onGameEnd) {
            this.callbacks.onGameEnd({ winner: 'me', forfeit: true });
        }
    }

    publishPlayerState() {
        this.publish(`${TOPIC_NS}player/${this.playerId}/state`, {
            type: MSG_TYPES.PLAYER_STATE,
            playerId: this.playerId,
            playerName: this.playerName,
            skillTier: this.skillTier,
            avgScore: this.avgScore,
            inMatch: this.inMatch,
            inRoom: this.inRoom,
            timestamp: Date.now()
        });
    }

    getConnectionQuality() {
        // Based on last ping
        return this.lastPing > 0 ? Date.now() - this.lastPing : 0;
    }
}