/**
 * AETHER Darts - AI Biomechanický Tréner
 * Analýza hodu, coaching tipy, štatistiky a checkout poradenstvo
 */

import { BiomechanicsAnalyzer } from './physics.js';

export class AetherCoach {
    constructor() {
        // Herné stav
        this.gameMode = '501';
        this.currentScore = 501;
        this.dartsInTurn = 3;
        this.turnScores = [];
        this.turnHistory = [];
        
        // Štatistiky (persistované v localStorage)
        this.stats = this.loadStats();
        
        // Konfigurácia trénera
        this.config = {
            tipsPerTurn: 3,
            maxHistoryLength: 50,
            optimalReleaseSpeed: 6.5, // m/s
            optimalPitch: 0.35,       // ~20°
            maxElbowDrift: 0.052,     // ~3°
        };
        
        // Hody v aktuálnom ťahu
        this.currentTurnThrows = [];
        
        // Callbacky pre UI
        this.onScoreUpdate = null;
        this.onTurnComplete = null;
        this.onGameWin = null;
        this.onBust = null;
        this.onCoachingTip = null;
        this.onStatsUpdate = null;
    }

    /**
     * Nastaví callback funkcie
     */
    setCallbacks(callbacks) {
        this.onScoreUpdate = callbacks.onScoreUpdate || null;
        this.onTurnComplete = callbacks.onTurnComplete || null;
        this.onGameWin = callbacks.onGameWin || null;
        this.onBust = callbacks.onBust || null;
        this.onCoachingTip = callbacks.onCoachingTip || null;
        this.onStatsUpdate = callbacks.onStatsUpdate || null;
    }

    /**
     * Nastaví herný režim
     */
    setGameMode(mode) {
        this.gameMode = mode;
        this.resetGame();
    }

    /**
     * Resetuje hru na štartovné hodnoty
     */
    resetGame() {
        switch (this.gameMode) {
            case '501':
                this.currentScore = 501;
                break;
            case '301':
                this.currentScore = 301;
                break;
            case 'around-clock':
                this.currentScore = 1; // Číslo sektora na hranie
                break;
            case 'free':
                this.currentScore = 0; // Bez skóre
                break;
        }
        this.dartsInTurn = 3;
        this.currentTurnThrows = [];
        this.turnScores = [];
        
        if (this.onScoreUpdate) {
            this.onScoreUpdate(this.currentScore, this.dartsInTurn);
        }
    }

    /**
     * Spracuje výsledok hodu
     * @param {Object} throwResult - Výsledok z physics.calculateScore
     * @param {Object} throwParams - Parametre hodu (yaw, pitch, speed, drift)
     * @returns {Object} Výsledok spracovania
     */
    processThrow(throwResult, throwParams) {
        const { score, sector, ring, multiplier, isBust } = throwResult;
        
        // Pridať do aktuálneho ťahu
        this.currentTurnThrows.push({
            score,
            sector,
            ring,
            multiplier,
            params: { ...throwParams },
            timestamp: Date.now()
        });
        
        this.dartsInTurn--;
        
        let result = {
            score,
            sector,
            ring,
            multiplier,
            dartsLeft: this.dartsInTurn,
            turnComplete: false,
            gameWon: false,
            bust: false,
            checkoutAdvice: null
        };
        
        // Spracovanie podľa herného režimu
        switch (this.gameMode) {
            case '501':
            case '301':
                result = this.processX01(score, result);
                break;
            case 'around-clock':
                result = this.processAroundClock(sector, result);
                break;
            case 'free':
                result = this.processFree(score, result);
                break;
        }
        
        // Generovať coaching tipy po každom 3. hode (alebo po ťahu)
        if (this.dartsInTurn === 0 || result.turnComplete) {
            this.generateCoachingTips();
            this.endTurn(result);
        }
        
        // Aktualizovať UI
        if (this.onScoreUpdate) {
            this.onScoreUpdate(this.currentScore, this.dartsInTurn);
        }
        
        return result;
    }

    /**
     * Spracovanie 501/301 logiky
     */
    processX01(score, result) {
        const newScore = this.currentScore - score;
        
        // Bust check: pod 0, alebo 1 (lebo double out), alebo zostane 0 bez double
        const isBust = newScore < 0 || newScore === 1 || (newScore === 0 && this.currentTurnThrows[this.currentTurnThrows.length - 1].ring !== 'double');
        
        if (isBust) {
            // BUST! Skóre sa vráti na začiatok ťahu
            this.currentScore = this.turnScores.length > 0 ? this.turnScores[this.turnScores.length - 1] : (this.gameMode === '501' ? 501 : 301);
            this.dartsInTurn = 0; // Koniec ťahu
            result.bust = true;
            result.turnComplete = true;
            
            if (this.onBust) {
                this.onBust(this.currentScore);
            }
        } else if (newScore === 0) {
            // VÝHRA!
            this.currentScore = 0;
            result.gameWon = true;
            result.turnComplete = true;
            
            // Uložiť checkout do štatistík
            this.recordCheckout(this.turnScores.length > 0 ? this.turnScores[this.turnScores.length - 1] + score : score);
            
            if (this.onGameWin) {
                this.onGameWin(this.turnScores.length + 1);
            }
        } else {
            this.currentScore = newScore;
            
            // Checkout poradenstvo
            result.checkoutAdvice = BiomechanicsAnalyzer.generateCheckoutAdvice(this.currentScore, this.dartsInTurn);
        }
        
        return result;
    }

    /**
     * Spracovanie Around the Clock
     */
    processAroundClock(sector, result) {
        const target = this.currentScore; // Aktuálny cieľový sektor
        
        if (sector === target) {
            // Trafil správny sektor
            this.currentScore++;
            
            if (this.currentScore > 20) {
                // Dokončené 1-20, teraz Bull
                this.currentScore = 25; // Označenie pre Bull
                result.checkoutAdvice = {
                    title: 'Sektory 1-20 hotové!',
                    text: 'Teraz cieli na BULL (25) a BULLSEYE (50) pre dokončenie.'
                };
            } else if (this.currentScore === 25) {
                // Trafil Bull
                this.currentScore = 50; // Označenie pre Bullseye
                result.checkoutAdvice = {
                    title: 'Outer Bull trafene!',
                    text: 'Posledný cieľ: BULLSEYE (50). Stred terča!'
                };
            } else if (this.currentScore === 50) {
                // Trafil Bullseye - VÝHRA
                result.gameWon = true;
                result.turnComplete = true;
                
                if (this.onGameWin) {
                    this.onGameWin(this.turnScores.length + 1);
                }
            } else {
                result.checkoutAdvice = {
                    title: `Sektor ${sector} trafene!`,
                    text: `Ďalší cieľ: ${this.currentScore}. ${this.dartsInTurn > 0 ? 'Pokračuj!' : 'Ďalší ťah.'}`
                };
            }
        } else {
            // Netrafil správny sektor
            result.checkoutAdvice = {
                title: `Cieľ: Sektor ${target}`,
                text: `Zasiahol si ${sector} (${this.getRingName(result.ring)}). Zameraj sa na ${target}.`
            };
        }
        
        if (this.dartsInTurn === 0) {
            result.turnComplete = true;
        }
        
        return result;
    }

    /**
     * Spracovanie voľného tréningu
     */
    processFree(score, result) {
        // Len zobrazí skóre, žiadna logika
        result.checkoutAdvice = {
            title: 'Voľný tréning',
            text: `Trafil si: ${this.getRingName(result.ring)} ${result.sector} = ${score} bodov. Skvelá prax!`
        };
        
        if (this.dartsInTurn === 0) {
            result.turnComplete = true;
        }
        
        return result;
    }

    /**
     * Ukončí ťah a uloží do histórie
     */
    endTurn(result) {
        const turnData = {
            throws: [...this.currentTurnThrows],
            totalScore: this.currentTurnThrows.reduce((sum, t) => sum + t.score, 0),
            scoreAfter: this.currentScore,
            timestamp: Date.now(),
            gameMode: this.gameMode,
            bust: result.bust,
            gameWon: result.gameWon
        };
        
        this.turnHistory.unshift(turnData);
        if (this.turnHistory.length > this.config.maxHistoryLength) {
            this.turnHistory.pop();
        }
        
        this.turnScores.push(this.currentScore);
        
        // Aktualizovať štatistiky
        this.updateStats(turnData);
        
        // Reset pre ďalší ťah
        this.dartsInTurn = 3;
        this.currentTurnThrows = [];
        
        if (this.onTurnComplete) {
            this.onTurnComplete(turnData);
        }
    }

    /**
     * Generuje coaching tipy na základe hódov v ťahu
     */
    generateCoachingTips() {
        if (this.currentTurnThrows.length === 0) return;
        
        const tips = [];
        
        // Analýza každého hodu
        this.currentTurnThrows.forEach((throwData, index) => {
            const throwTips = BiomechanicsAnalyzer.analyzeThrow(
                throwData.params,
                { hitBoard: throwData.score > 0 }, // Zjednodušené
                {
                    speed: this.config.optimalReleaseSpeed,
                    pitch: this.config.optimalPitch
                }
            );
            
            // Pridať len najdôležitejšie tipy
            throwTips.slice(0, 2).forEach(tip => {
                tips.push({
                    ...tip,
                    throwNumber: index + 1
                });
            });
        });
        
        // Celková analýza ťahu
        const avgDrift = this.currentTurnThrows.reduce((sum, t) => sum + Math.abs(t.params.drift), 0) / this.currentTurnThrows.length;
        const avgSpeed = this.currentTurnThrows.reduce((sum, t) => sum + t.params.speed, 0) / this.currentTurnThrows.length;
        const scoreVariance = this.calculateVariance(this.currentTurnThrows.map(t => t.score));
        
        if (avgDrift > this.config.maxElbowDrift) {
            tips.push({
                type: 'error',
                title: 'Kritický Drift Lakťa',
                text: `Priemerný drift: ${(avgDrift * 180/Math.PI).toFixed(1)}°. TO JE HLAVNÁ PRÍČINA NEPRESNOSTI. Cviči "lakť u tela" 10 min denne.`,
                throwNumber: 0
            });
        }
        
        if (scoreVariance > 400) { // Vysoká variabilita
            tips.push({
                type: 'warning',
                title: 'Nekonzistentné Hody',
                text: `Tvoje hody majú veľkú rozptýlenosť (${Math.sqrt(scoreVariance).toFixed(0)} bodov). Zameraj sa na opakovateľný rutinu: rovnaké stojisko, rovnaký zrak, rovnaký uvoľnenie.`
            });
        }
        
        // Odstrániť duplikáty a obmedziť počet
        const uniqueTips = this.deduplicateTips(tips).slice(0, this.config.tipsPerTurn);
        
        if (this.onCoachingTip) {
            this.onCoachingTip(uniqueTips);
        }
        
        return uniqueTips;
    }

    /**
     * Odstráni duplicitné tipy
     */
    deduplicateTips(tips) {
        const seen = new Set();
        return tips.filter(tip => {
            const key = tip.title;
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
        });
    }

    /**
     * Vypočíta varianciu
     */
    calculateVariance(values) {
        if (values.length === 0) return 0;
        const mean = values.reduce((a, b) => a + b, 0) / values.length;
        return values.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / values.length;
    }

    /**
     * Aktualizuje štatistiky
     */
    updateStats(turnData) {
        this.stats.gamesPlayed++;
        this.stats.totalTurns++;
        this.stats.totalDarts += turnData.throws.length;
        this.stats.totalScore += turnData.totalScore;
        
        // Presnosť (percento hódov, ktoré trafili terč)
        const hits = turnData.throws.filter(t => t.score > 0).length;
        this.stats.totalHits += hits;
        this.stats.accuracy = (this.stats.totalHits / this.stats.totalDarts * 100).toFixed(1);
        
        // Priemerná bodka
        this.stats.avgScore = (this.stats.totalScore / this.stats.totalTurns).toFixed(1);
        
        // Najlepší checkout
        if (turnData.gameWon && turnData.totalScore > (this.stats.bestCheckout || 0)) {
            this.stats.bestCheckout = turnData.totalScore;
        }
        
        // Uložiť do localStorage
        this.saveStats();
        
        if (this.onStatsUpdate) {
            this.onStatsUpdate(this.stats);
        }
    }

    /**
     * Zapíše checkout do štatistík
     */
    recordCheckout(score) {
        if (!this.stats.checkouts) this.stats.checkouts = {};
        this.stats.checkouts[score] = (this.stats.checkouts[score] || 0) + 1;
        this.saveStats();
    }

    /**
     * Načíta štatistiky z localStorage
     */
    loadStats() {
        try {
            const stored = localStorage.getItem('aether-darts-stats');
            if (stored) {
                return JSON.parse(stored);
            }
        } catch (e) {
            console.warn('Failed to load stats:', e);
        }
        
        return {
            gamesPlayed: 0,
            totalTurns: 0,
            totalDarts: 0,
            totalScore: 0,
            totalHits: 0,
            accuracy: 0,
            avgScore: 0,
            bestCheckout: 0,
            checkouts: {}
        };
    }

    /**
     * Uloží štatistiky do localStorage
     */
    saveStats() {
        try {
            localStorage.setItem('aether-darts-stats', JSON.stringify(this.stats));
        } catch (e) {
            console.warn('Failed to save stats:', e);
        }
    }

    /**
     * Vráti aktuálne štatistiky
     */
    getStats() {
        return { ...this.stats };
    }

    /**
     * Vráti históriu ťahov
     */
    getHistory() {
        return [...this.turnHistory];
    }

    /**
     * Vráti hody v aktuálnom ťahu
     */
    getCurrentTurnThrows() {
        return [...this.currentTurnThrows];
    }

    /**
     * Preloží názov krúžku do slovenčiny
     */
    getRingName(ring) {
        const names = {
            'single': 'Single',
            'double': 'Double',
            'triple': 'Triple',
            'outer-bull': 'Outer Bull',
            'bullseye': 'Bullseye',
            'miss': 'Mimo'
        };
        return names[ring] || ring;
    }

    /**
     * Vráti dostupné herné režimy
     */
    static getGameModes() {
        return [
            { id: '501', name: '501 (Double Out)', description: 'Klasický 501 s double finish' },
            { id: '301', name: '301 (Double Out)', description: 'Rýchlejšia verzia 301' },
            { id: 'around-clock', name: 'Tréning okolo hodín', description: 'Sektory 1-20 + Bull + Bullseye' },
            { id: 'free', name: 'Voľný tréning', description: 'Bez pravidiel, len cvičenie' }
        ];
    }
}