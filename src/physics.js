/**
 * AETHER Darts - Physics Engine (Optimized)
 * Simulácia fyziky šípu v 3D priestore s rýchlymi výpočtami
 */

export const PHYSICS_CONSTANTS = {
    GRAVITY: 9.81,
    AIR_DENSITY: 1.225,
    DART_MASS: 0.023,
    DART_LENGTH: 0.155,
    DRAG_COEFFICIENT: 0.3,
    CROSS_SECTION: 0.0002,
    BOARD_DISTANCE: 2.37,
    BOARD_HEIGHT: 1.73,
    RELEASE_HEIGHT: 1.6,
    // Precomputed board radii in meters
    R_BULL: 0.00635,
    R_OUTER_BULL: 0.0159,
    R_TRIPLE_IN: 0.099,
    R_TRIPLE_OUT: 0.107,
    R_DOUBLE_IN: 0.162,
    R_DOUBLE_OUT: 0.170,
    BOARD_RADIUS: 0.225,
};

export class DartPhysics {
    constructor(options = {}) {
        this.gravity = options.gravity ?? PHYSICS_CONSTANTS.GRAVITY;
        this.airDensity = options.airDensity ?? PHYSICS_CONSTANTS.AIR_DENSITY;
        this.mass = options.mass ?? PHYSICS_CONSTANTS.DART_MASS;
        this.dragCoeff = options.dragCoeff ?? PHYSICS_CONSTANTS.DRAG_COEFFICIENT;
        this.crossSection = options.crossSection ?? PHYSICS_CONSTANTS.CROSS_SECTION;
        this.boardDistance = options.boardDistance ?? PHYSICS_CONSTANTS.BOARD_DISTANCE;
        this.boardHeight = options.boardHeight ?? PHYSICS_CONSTANTS.BOARD_HEIGHT;
        this.releaseHeight = options.releaseHeight ?? PHYSICS_CONSTANTS.RELEASE_HEIGHT;
        
        // Precomputed drag factor
        this.dragFactor = 0.5 * this.airDensity * this.dragCoeff * this.crossSection / this.mass;
        
        // Sector mapping (clockwise from top/20)
        this.SECTORS = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
    }

    /**
     * Rýchly výpočet trajektórie s adaptive time stepping
     */
    calculateTrajectory(throwParams) {
        const { yaw, pitch, speed, drift, releaseHeight = this.releaseHeight } = throwParams;
        
        // Initial velocity components
        const cosPitch = Math.cos(pitch);
        const vx = speed * cosPitch * Math.sin(yaw);
        const vy = speed * Math.sin(pitch);
        const vz = -speed * cosPitch * Math.cos(yaw);
        
        // Adaptive simulation
        let x = 0, y = releaseHeight, z = 0;
        let currentVx = vx, currentVy = vy, currentVz = vz;
        
        const trajectory = [];
        const maxTime = 2.0; // Max 2 seconds flight
        const targetZ = -this.boardDistance;
        
        // Use larger time steps initially, smaller near board
        let t = 0;
        let dt = 0.005; // 5ms base step
        
        while (t < maxTime) {
            const v = Math.hypot(currentVx, currentVy, currentVz);
            if (v < 0.5) break;
            
            // Drag force
            const drag = this.dragFactor * v * v;
            const invV = 1 / v;
            const dragX = -drag * currentVx * invV;
            const dragY = -drag * currentVy * invV;
            const dragZ = -drag * currentVz * invV;
            
            // Drift acceleration (elbow movement)
            const driftAcc = drift * 2.5;
            
            // Update velocity
            currentVx += (dragX + driftAcc) * dt;
            currentVy += (dragY - this.gravity) * dt;
            currentVz += dragZ * dt;
            
            // Update position
            x += currentVx * dt;
            y += currentVy * dt;
            z += currentVz * dt;
            
            trajectory.push({ x, y, z, t });
            
            // Check board impact
            if (z <= targetZ) {
                // Linear interpolation for exact impact
                const prev = trajectory[trajectory.length - 2] || { x: 0, y: releaseHeight, z: 0 };
                const ratio = (prev.z - targetZ) / (prev.z - z);
                const impactX = prev.x + (x - prev.x) * ratio;
                const impactY = prev.y + (y - prev.y) * ratio;
                
                return {
                    trajectory,
                    impact: { x: impactX, y: impactY, z: targetZ },
                    timeOfFlight: t,
                    finalVelocity: { x: currentVx, y: currentVy, z: currentVz },
                    hitBoard: impactY >= 0 && impactY <= 0.45 && Math.abs(impactX) <= 0.225
                };
            }
            
            // Hit floor
            if (y <= 0) {
                return {
                    trajectory,
                    impact: { x, y: 0, z },
                    timeOfFlight: t,
                    finalVelocity: { x: currentVx, y: currentVy, z: currentVz },
                    hitBoard: false,
                    hitFloor: true
                };
            }
            
            // Adaptive time step - smaller near board
            const distToBoard = targetZ - z;
            if (distToBoard < 0.5) dt = 0.001;
            else if (distToBoard < 1.0) dt = 0.002;
            else dt = 0.005;
            
            t += dt;
        }
        
        return {
            trajectory,
            impact: { x, y, z },
            timeOfFlight: t,
            finalVelocity: { x: currentVx, y: currentVy, z: currentVz },
            hitBoard: false
        };
    }

    /**
     * Rýchly výpočet skóre z pozície dopadu
     */
    calculateScore(x, y) {
        const R = PHYSICS_CONSTANTS;
        const radius = Math.hypot(x, y);
        const angle = Math.atan2(x, -y);
        const angleDeg = (angle * 180 / Math.PI + 360) % 360;
        
        const sectorAngle = 18; // 360/20
        const sectorIndex = Math.floor((angleDeg + sectorAngle / 2) / sectorAngle) % 20;
        const sectorValue = this.SECTORS[sectorIndex];
        
        let score = 0, ring = 'miss', multiplier = 0;
        
        if (radius <= R.R_BULL) {
            score = 50; ring = 'bullseye'; multiplier = 1;
        } else if (radius <= R.R_OUTER_BULL) {
            score = 25; ring = 'outer-bull'; multiplier = 1;
        } else if (radius >= R.R_TRIPLE_IN && radius <= R.R_TRIPLE_OUT) {
            score = sectorValue * 3; ring = 'triple'; multiplier = 3;
        } else if (radius >= R.R_DOUBLE_IN && radius <= R.R_DOUBLE_OUT) {
            score = sectorValue * 2; ring = 'double'; multiplier = 2;
        } else if (radius < R.R_DOUBLE_OUT) {
            score = sectorValue; ring = 'single'; multiplier = 1;
        }
        
        return { score, sector: sectorValue, ring, multiplier, radius, angle: angleDeg };
    }

    /**
     * Vypočíta ideálny pitch pre danú rýchlosť a vzdialenosť
     */
    calculateOptimalPitch(distance, releaseHeight, targetHeight, speed) {
        const g = this.gravity;
        const v = speed;
        const dx = distance;
        const dy = targetHeight - releaseHeight;
        const v2 = v * v;
        const v4 = v2 * v2;
        const gx2 = g * dx * dx;
        const discriminant = v4 - g * (gx2 + 2 * dy * v2);
        
        if (discriminant < 0) {
            return Math.atan2(dy + g * dx * dx / (2 * v2), dx);
        }
        
        const sqrtDisc = Math.sqrt(discriminant);
        const tanTheta = (v2 - sqrtDisc) / (g * dx); // Lower angle
        return Math.max(0, Math.atan(tanTheta));
    }

    /**
     * Vzorkovanie trajektórie pre vizualizáciu
     */
    sampleTrajectory(trajectory, maxPoints = 80) {
        if (trajectory.length <= maxPoints) return trajectory;
        const step = trajectory.length / maxPoints;
        const sampled = new Array(maxPoints);
        for (let i = 0; i < maxPoints; i++) {
            const idx = Math.min(Math.floor(i * step), trajectory.length - 1);
            sampled[i] = trajectory[idx];
        }
        return sampled;
    }

    /**
     * Vypočíta cieľovú pozíciu (laser aim) z aktuálnych parametrov hodu
     */
    calculateAimPoint(yaw, pitch, releaseHeight = this.releaseHeight) {
        // Rýchly analýtický výpočet bez simulácie
        const cosPitch = Math.cos(pitch);
        const vx = Math.sin(yaw) * cosPitch;
        const vy = Math.sin(pitch);
        const vz = -cosPitch * Math.cos(yaw);
        
        if (vz >= 0) return null; // Not aiming at board
        
        const t = this.boardDistance / Math.abs(vz);
        const x = vx * t;
        const y = releaseHeight + vy * t - 0.5 * this.gravity * t * t;
        
        // Apply drag correction (approximate)
        const dragCorrection = 1 - this.dragFactor * this.boardDistance * 0.5;
        
        return {
            x: x * dragCorrection,
            y: Math.max(0, y),
            z: -this.boardDistance
        };
    }
}

/**
 * Biomechanická analýza hodu
 */
export class BiomechanicsAnalyzer {
    static analyzeThrow(throwParams, result, optimalParams) {
        const tips = [];
        const { yaw, pitch, speed, drift } = throwParams;
        
        // Speed analysis
        const optimalSpeed = optimalParams.speed || 6.5;
        const speedDiff = speed - optimalSpeed;
        if (Math.abs(speedDiff) > 1.0) {
            tips.push({
                type: speedDiff > 0 ? 'warning' : 'warning',
                title: speedDiff > 0 ? 'Príliš Rýchly Hod' : 'Príliš Pomalý Hod',
                text: speedDiff > 0 
                    ? `Rýchlosť ${speed.toFixed(1)} m/s je nad optimálnych ${optimalSpeed} m/s. Zameraj sa na plynulý, kontrolovaný zjav.`
                    : `Rýchlosť ${speed.toFixed(1)} m/s je pod optimálnym. Zvýš rýchlosť pažie ramenom.`
            });
        } else {
            tips.push({
                type: 'success',
                title: 'Optimálna Rýchlosť',
                text: `Rýchlosť ${speed.toFixed(1)} m/s je v ideálnom rozsahu. Udržuj tento tempo.`
            });
        }
        
        // Pitch analysis
        const optimalPitch = optimalParams.pitch || 0.35;
        const pitchDiff = pitch - optimalPitch;
        if (Math.abs(pitchDiff) > 0.1) {
            tips.push({
                type: 'warning',
                title: pitchDiff > 0 ? 'Príliš Vysoký Uhol Uvoľnenia' : 'Príliš Nízky Uhol Uvoľnenia',
                text: pitchDiff > 0
                    ? `Uvoľňuješ pod uhlom ${(pitch * 180/Math.PI).toFixed(1)}°. Skús nižšie (~${(optimalPitch * 180/Math.PI).toFixed(1)}°).`
                    : `Uhol ${(pitch * 180/Math.PI).toFixed(1)}° je príliš plochý. Zvýš ruku pri uvoľnení.`
            });
        }
        
        // Elbow drift analysis (CRITICAL)
        const driftDeg = drift * 180 / Math.PI;
        if (Math.abs(driftDeg) > 3) {
            tips.push({
                type: 'error',
                title: 'Kritický Drift Lakťa',
                text: `Lakť sa posúva o ${Math.abs(driftDeg).toFixed(1)}° ${driftDeg > 0 ? 'von (vpravo)' : 'vnútor (vľavo)'}. Upevni lakť u tela - to je KĽÚČOVÉ pre presnosť!`
            });
        } else if (Math.abs(driftDeg) > 1) {
            tips.push({
                type: 'warning',
                title: 'Mierny Drift Lakťa',
                text: `Lakť sa posúva o ${Math.abs(driftDeg).toFixed(1)}°. Cviči: lakť musí zostávať pevne u tela.`
            });
        } else {
            tips.push({
                type: 'success',
                title: 'Výborná Stabilita Lakťa',
                text: `Drift je len ${Math.abs(driftDeg).toFixed(1)}°. Horná končatina je pevne upevnená!`
            });
        }
        
        // Yaw analysis
        const yawDeg = yaw * 180 / Math.PI;
        if (Math.abs(yawDeg) > 5) {
            tips.push({
                type: 'warning',
                title: 'Odchýlka Vodorovnej Rovnky',
                text: `Cieľuješ ${Math.abs(yawDeg).toFixed(1)}° ${yawDeg > 0 ? 'vpravo' : 'vľavo'} od stredu. Over pozíciu stojiska.`
            });
        }
        
        if (!result.hitBoard) {
            tips.push({
                type: 'error',
                title: 'Šíp Netrafil Terč',
                text: 'Zamerať na stred (T20), over vzdialenosť 2.37 m a výšku uvoľnenia.'
            });
        }
        
        return tips;
    }

    static generateCheckoutAdvice(score, dartsLeft) {
        const checkouts = {
            170: 'T20, T20, Bull', 167: 'T20, T19, Bull', 164: 'T20, T18, Bull',
            161: 'T20, T17, Bull', 160: 'T20, T20, D20', 158: 'T20, T20, D19',
            157: 'T20, T19, D20', 156: 'T20, T20, D18', 155: 'T20, T19, D19',
            154: 'T20, T18, D20', 153: 'T20, T19, D18', 152: 'T20, T20, D16',
            151: 'T20, T17, D20', 150: 'T20, T18, D18', 149: 'T20, T19, D16',
            148: 'T20, T16, D20', 147: 'T20, T17, D18', 146: 'T20, T18, D16',
            145: 'T20, T15, D20', 144: 'T20, T20, D12', 143: 'T20, T17, D16',
            142: 'T20, T14, D20', 141: 'T20, T19, D12', 140: 'T20, T16, D16',
            139: 'T20, T13, D20', 138: 'T20, T18, D12', 137: 'T19, T16, D20',
            136: 'T20, T16, D14', 135: 'T20, T15, D15', 134: 'T20, T14, D16',
            133: 'T20, T19, D8', 132: 'T20, T16, D12', 131: 'T20, T13, D16',
            130: 'T20, T18, D8', 129: 'T19, T16, D12', 128: 'T18, T14, D16',
            127: 'T20, T17, D8', 126: 'T19, T19, D12', 125: 'T25, T20, D10',
            124: 'T20, T16, D8', 123: 'T19, T16, D12', 122: 'T20, T14, D10',
            121: 'T20, T17, D5', 120: 'T20, S20, D20', 119: 'T19, T10, D16',
            118: 'T20, T18, D2', 117: 'T20, T17, D3', 116: 'T20, T16, D4',
            115: 'T20, T15, D5', 114: 'T20, T14, D6', 113: 'T20, T13, D7',
            112: 'T20, T12, D8', 111: 'T20, T19, D6', 110: 'T20, T10, D20',
            109: 'T20, T19, D4', 108: 'T20, T18, D4', 107: 'T20, T17, D4',
            106: 'T20, T16, D5', 105: 'T20, T15, D6', 104: 'T20, T14, D7',
            103: 'T20, T13, D8', 102: 'T20, T12, D9', 101: 'T20, T11, D10',
            100: 'T20, T20, D5'
        };
        
        if (score <= 170 && score >= 100 && checkouts[score]) {
            return {
                title: `Checkout ${score}!`,
                text: `Odporúčaný finish: ${checkouts[score]}. ${dartsLeft === 3 ? 'Máš 3 šípy - klidne.' : dartsLeft === 2 ? 'Zostávajú 2 šípy - zameraj sa!' : 'POSLEDNÝ ŠÍP - dýchaj a uvoľni!'}`
            };
        } else if (score < 100 && score > 0) {
            const doubles = {2:'D1',4:'D2',6:'D3',8:'D4',10:'D5',12:'D6',14:'D7',16:'D8',18:'D9',20:'D10',22:'D11',24:'D12',26:'D13',28:'D14',30:'D15',32:'D16',34:'D17',36:'D18',38:'D19',40:'D20',50:'Bull'};
            if (doubles[score]) {
                return { title: `Checkout ${score}!`, text: `Hraj priamo na ${doubles[score]}. ${dartsLeft === 1 ? 'POSLEDNÝ ŠÍP - dýchaj hlboko!' : 'Máš ešte šípy na nastavenie.'}` };
            }
            return { title: `Zostáva ${score}`, text: `Skús získať párne číslo pre double finish. Máš ${dartsLeft} šíp${dartsLeft > 1 ? 'y' : ''}.` };
        }
        return null;
    }
}

/**
 * AI Bot s 3 obtiažnosťami
 */
export class AIBot {
    constructor(difficulty = 'intermediate') {
        this.setDifficulty(difficulty);
        this.physics = new DartPhysics();
    }
    
    setDifficulty(difficulty) {
        this.difficulty = difficulty;
        const configs = {
            beginner: { avgScore: 35, accuracy: 0.65, drift: 0.08, speedVar: 1.2, pitchVar: 0.15, checkoutSkill: 0.3 },
            intermediate: { avgScore: 55, accuracy: 0.82, drift: 0.035, speedVar: 0.6, pitchVar: 0.08, checkoutSkill: 0.65 },
            pro: { avgScore: 85, accuracy: 0.94, drift: 0.012, speedVar: 0.25, pitchVar: 0.03, checkoutSkill: 0.9 }
        };
        this.config = configs[difficulty] || configs.intermediate;
    }
    
    /**
     * Vygeneruje 3 hody pre AI bota
     */
    generateTurn(currentScore, targetSector = null) {
        const throws = [];
        let remainingScore = currentScore;
        
        for (let i = 0; i < 3; i++) {
            const throwData = this.generateThrow(remainingScore, i, targetSector);
            throws.push(throwData);
            
            if (throwData.scoreResult.score > 0) {
                remainingScore -= throwData.scoreResult.score;
                if (remainingScore <= 0) break;
            }
        }
        
        return throws;
    }
    
    generateThrow(score, dartIndex, targetSector) {
        const cfg = this.config;
        
        // Determine target
        let targetX = 0, targetY = 0;
        const isCheckout = score <= 170;
        
        if (isCheckout && Math.random() < cfg.checkoutSkill) {
            // Aim for checkout
            const checkout = BiomechanicsAnalyzer.generateCheckoutAdvice(score, 3 - dartIndex);
            if (checkout) {
                // Parse checkout target (simplified)
                targetX = (Math.random() - 0.5) * 0.02; // Small variance around center
                targetY = 0.08; // T20 area
            }
        } else if (targetSector) {
            // Around the clock target
            const angle = this.getSectorAngle(targetSector);
            targetX = Math.sin(angle) * 0.12;
            targetY = -Math.cos(angle) * 0.12;
        } else {
            // Standard play - aim for T20 mostly
            const aimT20 = Math.random() < 0.7;
            if (aimT20) {
                targetX = (Math.random() - 0.5) * 0.015;
                targetY = 0.08 + (Math.random() - 0.5) * 0.01;
            } else {
                // Random sector
                const sector = Math.floor(Math.random() * 20);
                const angle = this.getSectorAngle(this.physics.SECTORS[sector]);
                targetX = Math.sin(angle) * 0.12;
                targetY = -Math.cos(angle) * 0.12;
            }
        }
        
        // Add skill-based variance
        const accuracy = cfg.accuracy;
        const variance = (1 - accuracy) * 0.08;
        targetX += (Math.random() - 0.5) * variance * 2;
        targetY += (Math.random() - 0.5) * variance * 2;
        
        // Clamp to board
        targetX = Math.max(-0.22, Math.min(0.22, targetX));
        targetY = Math.max(0, Math.min(0.45, targetY));
        
        // Reverse calculate throw params to hit target
        const throwParams = this.reverseCalculateThrow(targetX, targetY, cfg);
        
        // Simulate physics
        const result = this.physics.calculateTrajectory(throwParams);
        const scoreResult = this.physics.calculateScore(result.impact.x, result.impact.y);
        
        return { throwParams, result, scoreResult };
    }
    
    reverseCalculateThrow(targetX, targetY, cfg) {
        const dist = this.physics.boardDistance;
        const releaseH = this.physics.releaseHeight;
        
        // Calculate required velocity components
        const t = dist / 6.5; // Approximate flight time
        const vz = -dist / t;
        
        // Account for gravity
        const vy = (targetY - releaseH + 0.5 * this.physics.gravity * t * t) / t;
        const vx = targetX / t;
        
        // Apply skill-based variations
        const speed = Math.hypot(vx, vy, vz) * (1 + (Math.random() - 0.5) * cfg.speedVar * 0.2);
        const pitch = Math.atan2(vy, Math.hypot(vx, vz)) + (Math.random() - 0.5) * cfg.pitchVar;
        const yaw = Math.atan2(vx, -vz) + (Math.random() - 0.5) * cfg.drift * 2;
        const drift = (Math.random() - 0.5) * cfg.drift;
        
        return { yaw, pitch, speed: Math.max(4, Math.min(9, speed)), drift };
    }
    
    getSectorAngle(sectorValue) {
        const index = this.physics.SECTORS.indexOf(sectorValue);
        if (index === -1) return 0;
        return (index / 20) * Math.PI * 2 - Math.PI / 2;
    }
    
    getDifficultyLabel(lang = 'sk') {
        const labels = {
            sk: { beginner: 'Začiatočník', intermediate: 'Pokročilý', pro: 'Profesionál' },
            en: { beginner: 'Beginner', intermediate: 'Intermediate', pro: 'Professional' },
            de: { beginner: 'Anfänger', intermediate: 'Fortgeschritten', pro: 'Profi' },
            es: { beginner: 'Principiante', intermediate: 'Intermedio', pro: 'Profesional' },
            fr: { beginner: 'Débutant', intermediate: 'Intermédiaire', pro: 'Professionnel' }
        };
        return labels[lang]?.[this.difficulty] || this.difficulty;
    }
}