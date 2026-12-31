/**
 * AETHER Darts - Physics Engine
 * Simulácia fyziky šípu v 3D priestore
 */

export const PHYSICS_CONSTANTS = {
    GRAVITY: 9.81,
    AIR_DENSITY: 1.225,
    DART_MASS: 0.023, // 23g typický šíp
    DART_LENGTH: 0.155, // 15.5 cm
    DRAG_COEFFICIENT: 0.3,
    CROSS_SECTION: 0.0002, // m²
    BOARD_DISTANCE: 2.37, // Oficiálna vzdialenosť (7' 9.25")
    BOARD_HEIGHT: 1.73, // Výška bullseyu od podlahy
    RELEASE_HEIGHT: 1.6, // Priemerná výška uvoľnenia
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
        
        // Precomputed constants
        this.dragFactor = 0.5 * this.airDensity * this.dragCoeff * this.crossSection / this.mass;
    }

    /**
     * Vypočíta trajektóriu šípu
     * @param {Object} throwParams - Parametre hodu
     * @param {number} throwParams.yaw - Yaw uhol v radiánoch (ľavo/pravo)
     * @param {number} throwParams.pitch - Pitch uhol v radiánoch (hore/dole)
     * @param {number} throwParams.speed - Rýchlosť uvoľnenia (m/s)
     * @param {number} throwParams.drift - Drift lakťa v radiánoch
     * @param {number} throwParams.releaseHeight - Výška uvoľnenia
     * @returns {Object} Trajektória a dopad
     */
    calculateTrajectory(throwParams) {
        const { yaw, pitch, speed, drift, releaseHeight = this.releaseHeight } = throwParams;
        
        // Počiatočné rýchlostné vektory
        const vx = speed * Math.cos(pitch) * Math.sin(yaw);
        const vy = speed * Math.sin(pitch);
        const vz = -speed * Math.cos(pitch) * Math.cos(yaw); // Negatívne = smer k terču
        
        // Simulácia krokov
        const dt = 0.001; // 1ms kroky
        const maxSteps = 5000;
        
        let x = 0, y = releaseHeight, z = 0;
        let currentVx = vx, currentVy = vy, currentVz = vz;
        
        const trajectory = [{ x, y, z, t: 0 }];
        
        for (let step = 1; step <= maxSteps; step++) {
            const t = step * dt;
            const v = Math.sqrt(currentVx**2 + currentVy**2 + currentVz**2);
            
            if (v < 0.1) break; // Šíp zasekol
            
            // Odpor vzduchu
            const drag = this.dragFactor * v * v;
            const dragX = -drag * (currentVx / v);
            const dragY = -drag * (currentVy / v);
            const dragZ = -drag * (currentVz / v);
            
            // Gravitácia
            const gravityAcc = -this.gravity;
            
            // Drift lakťa (bočné posunutie)
            const driftAcc = drift * 2.0; // Empirická konštanta
            
            // Aktualizácia rýchlosti
            currentVx += (dragX + driftAcc) * dt;
            currentVy += (dragY + gravityAcc) * dt;
            currentVz += dragZ * dt;
            
            // Aktualizácia polohy
            x += currentVx * dt;
            y += currentVy * dt;
            z += currentVz * dt;
            
            trajectory.push({ x, y, z, t });
            
            // Kontrola dopadu do terča
            if (z <= -this.boardDistance) {
                // Interpolácia presnej pozície dopadu
                const prev = trajectory[trajectory.length - 2];
                const ratio = (prev.z + this.boardDistance) / (prev.z - z);
                const impactX = prev.x + (x - prev.x) * ratio;
                const impactY = prev.y + (y - prev.y) * ratio;
                
                return {
                    trajectory,
                    impact: { x: impactX, y: impactY, z: -this.boardDistance },
                    timeOfFlight: t,
                    finalVelocity: { x: currentVx, y: currentVy, z: currentVz },
                    hitBoard: y >= 0 && y <= 0.45 && Math.abs(impactX) <= 0.225 // Terč rozmery
                };
            }
            
            // Šíp spadla na zem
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
        }
        
        return {
            trajectory,
            impact: { x, y, z },
            timeOfFlight: maxSteps * dt,
            finalVelocity: { x: currentVx, y: currentVy, z: currentVz },
            hitBoard: false
        };
    }

    /**
     * Vypočíta skóre na základe pozície dopadu
     * @param {number} x - X pozícia na terči (metre)
     * @param {number} y - Y pozícia na terči (metre)
     * @returns {Object} Skóre a sektor
     */
    calculateScore(x, y) {
        // Konverzia na polomery v mm
        const radius = Math.sqrt(x * x + y * y) * 1000; // mm
        const angle = Math.atan2(x, -y); // 0 = hore (20), smer hodinových ručičiek
        const angleDeg = (angle * 180 / Math.PI + 360) % 360;
        
        // Standardné šípkové terč rozmery (mm)
        const R_BULL = 6.35;      // Bullseye (50)
        const R_OUTER_BULL = 15.9; // Outer Bull (25)
        const R_TRIPLE_IN = 99;    // Triple ring vnútorný
        const R_TRIPLE_OUT = 107;  // Triple ring vonkajší
        const R_DOUBLE_IN = 162;   // Double ring vnútorný
        const R_DOUBLE_OUT = 170;  // Double ring vonkajší
        
        // Sektory (začiatočný uhol pre sektor 20)
        const sectors = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
        const sectorAngle = 360 / 20; // 18°
        const sectorIndex = Math.floor((angleDeg + sectorAngle / 2) / sectorAngle) % 20;
        const sectorValue = sectors[sectorIndex];
        
        let score = 0;
        let ring = 'miss';
        let multiplier = 0;
        
        if (radius <= R_BULL) {
            score = 50;
            ring = 'bullseye';
            multiplier = 1;
        } else if (radius <= R_OUTER_BULL) {
            score = 25;
            ring = 'outer-bull';
            multiplier = 1;
        } else if (radius >= R_TRIPLE_IN && radius <= R_TRIPLE_OUT) {
            score = sectorValue * 3;
            ring = 'triple';
            multiplier = 3;
        } else if (radius >= R_DOUBLE_IN && radius <= R_DOUBLE_OUT) {
            score = sectorValue * 2;
            ring = 'double';
            multiplier = 2;
        } else if (radius < R_DOUBLE_OUT) {
            score = sectorValue;
            ring = 'single';
            multiplier = 1;
        } else {
            score = 0;
            ring = 'miss';
            multiplier = 0;
        }
        
        return {
            score,
            sector: sectorValue,
            ring,
            multiplier,
            radius: radius,
            angle: angleDeg,
            isBust: false // Bude nastavené v hernej logike
        };
    }

    /**
     * Vypočíta ideálny uhol hodu pre danú vzdialenosť a výšku
     * @param {number} distance - Vzdialenosť k terču
     * @param {number} releaseHeight - Výška uvoľnenia
     * @param {number} targetHeight - Výška cieľa
     * @param {number} speed - Rýchlosť hodu
     * @returns {number} Ideálny pitch uhol v radiánoch
     */
    calculateOptimalPitch(distance, releaseHeight, targetHeight, speed) {
        const g = this.gravity;
        const v = speed;
        const dx = distance;
        const dy = targetHeight - releaseHeight;
        
        // Balistická rovnica: dy = dx * tan(θ) - (g * dx²) / (2 * v² * cos²(θ))
        // Riešenie kvadratickej rovnice pre tan(θ)
        const v2 = v * v;
        const v4 = v2 * v2;
        const gx2 = g * dx * dx;
        
        const discriminant = v4 - g * (gx2 + 2 * dy * v2);
        
        if (discriminant < 0) {
            // Pr príliš nízka rýchlosť, vrátime aproximáciu
            return Math.atan2(dy + g * dx * dx / (2 * v2), dx);
        }
        
        const sqrtDisc = Math.sqrt(discriminant);
        const tanTheta1 = (v2 + sqrtDisc) / (g * dx);
        const tanTheta2 = (v2 - sqrtDisc) / (g * dx);
        
        // Vyberieme menší uhol (priamerejší hod)
        const theta = Math.atan(Math.min(tanTheta1, tanTheta2));
        return Math.max(0, theta); // Minimálne 0°
    }

    /**
     * Generuje body pre vizualizáciu trajektórie
     * @param {Array} trajectory - Pole bodov trajektórie
     * @param {number} maxPoints - Maximálny počet bodov
     * @returns {Array} Zredukované body
     */
    sampleTrajectory(trajectory, maxPoints = 100) {
        if (trajectory.length <= maxPoints) return trajectory;
        
        const step = trajectory.length / maxPoints;
        const sampled = [];
        
        for (let i = 0; i < maxPoints; i++) {
            const idx = Math.min(Math.floor(i * step), trajectory.length - 1);
            sampled.push(trajectory[idx]);
        }
        
        return sampled;
    }
}

/**
 * Pomocné funkcie pre biomechanickú analýzu
 */
export class BiomechanicsAnalyzer {
    static analyzeThrow(throwParams, result, optimalParams) {
        const tips = [];
        const { yaw, pitch, speed, drift } = throwParams;
        
        // Analýza rýchlosti
        const optimalSpeed = optimalParams.speed || 6.5;
        const speedDiff = speed - optimalSpeed;
        if (Math.abs(speedDiff) > 1.0) {
            if (speedDiff > 0) {
                tips.push({
                    type: 'warning',
                    title: 'Príliš Rýchly Hod',
                    text: `Tvoja rýchlosť ${speed.toFixed(1)} m/s je nad optimálnych ${optimalSpeed} m/s. Zameraj sa na plynulý, kontrolovaný zjav bez násilného rýchlenia.`
                });
            } else {
                tips.push({
                    type: 'warning',
                    title: 'Príliš Pomalý Hod',
                    text: `Rýchlosť ${speed.toFixed(1)} m/s je pod optimálnym. Zvýš rýchlosť pažie ramenom a používaj viac peristaltického pohybu dlane.`
                });
            }
        } else {
            tips.push({
                type: 'success',
                title: 'Optimálna Rýchlosť',
                text: `Rýchlosť ${speed.toFixed(1)} m/s je v ideálnom rozsahu. Udržuj tento tempo.`
            });
        }
        
        // Analýza uholu uvoľnenia (pitch)
        const optimalPitch = optimalParams.pitch || 0.35; // ~20°
        const pitchDiff = pitch - optimalPitch;
        if (Math.abs(pitchDiff) > 0.1) { // ~5.7°
            if (pitchDiff > 0) {
                tips.push({
                    type: 'warning',
                    title: 'Príliš Vysoký Uhol Uvoľnenia',
                    text: `Uvoľňuješ šíp pod uhlom ${(pitch * 180/Math.PI).toFixed(1)}°. Skús uvoľniť nižšie (cca ${(optimalPitch * 180/Math.PI).toFixed(1)}°) pre stabilnejšiu trajektóriu.`
                });
            } else {
                tips.push({
                    type: 'warning',
                    title: 'Príliš Nízky Uhol Uvoľnenia',
                    text: `Uhol ${(pitch * 180/Math.PI).toFixed(1)}° je príliš plochý. Zvýš ruku pri uvoľnení - šíp potrebuje mieriť výšku pre optimálnu parabolickú dráhu.`
                });
            }
        }
        
        // Analýza driftu lakťa
        const driftDeg = drift * 180 / Math.PI;
        if (Math.abs(driftDeg) > 3) {
            tips.push({
                type: 'error',
                title: 'Nestabilita Lakťa (Drift)',
                text: `Tvoj lakť sa posúva o ${Math.abs(driftDeg).toFixed(1)}° ${driftDeg > 0 ? 'von (vpravo)' : 'vnútor (vľavo)'}. Upevni lakť v jednom bode - predstav si, že držíš zavesku u tela. To je KĽÚČOVÉ pre presnosť!`
            });
        } else if (Math.abs(driftDeg) > 1) {
            tips.push({
                type: 'warning',
                title: 'Mierny Drift Lakťa',
                text: `Lakť sa posúva o ${Math.abs(driftDeg).toFixed(1)}°. Cviči pred zrkadlom: lakť musí zostávať pevne u tela počas celého hodu.`
            });
        } else {
            tips.push({
                type: 'success',
                title: 'Výborná Stabilita Lakťa',
                text: `Drift lakťa je len ${Math.abs(driftDeg).toFixed(1)}°. Tvoja horná končatina je pevne upevnená - to je základ presnosti!`
            });
        }
        
        // Analýza yaw (ľavý/pravý posun)
        const yawDeg = yaw * 180 / Math.PI;
        if (Math.abs(yawDeg) > 5) {
            tips.push({
                type: 'warning',
                title: 'Odchýlka Vodorovnej Rorovne',
                text: `Cieľuješ ${Math.abs(yawDeg).toFixed(1)}° ${yawDeg > 0 ? 'vpravo' : 'vľavo'} od stredu. Over pozíciu stojiska a zarovnaj dominátne oko s cieľom.`
            });
        }
        
        // Kontrola dopadu
        if (!result.hitBoard) {
            tips.push({
                type: 'error',
                title: 'Šíp Netrafil Terč',
                text: 'Skús zamerať na stred terča (T20) a uvoľni šíp smierenej do stredu. Over aj vzdialenosť od očiária (2.37 m).'
            });
        }
        
        return tips;
    }

    static generateCheckoutAdvice(score, dartsLeft) {
        const checkouts = {
            170: 'T20, T20, Bull',
            167: 'T20, T19, Bull',
            164: 'T20, T18, Bull',
            161: 'T20, T17, Bull',
            160: 'T20, T20, D20',
            158: 'T20, T20, D19',
            157: 'T20, T19, D20',
            156: 'T20, T20, D18',
            155: 'T20, T19, D19',
            154: 'T20, T18, D20',
            153: 'T20, T19, D18',
            152: 'T20, T20, D16',
            151: 'T20, T17, D20',
            150: 'T20, T18, D18',
            149: 'T20, T19, D16',
            148: 'T20, T16, D20',
            147: 'T20, T17, D18',
            146: 'T20, T18, D16',
            145: 'T20, T15, D20',
            144: 'T20, T20, D12',
            143: 'T20, T17, D16',
            142: 'T20, T14, D20',
            141: 'T20, T19, D12',
            140: 'T20, T16, D16',
            139: 'T20, T13, D20',
            138: 'T20, T18, D12',
            137: 'T19, T16, D20',
            136: 'T20, T16, D14',
            135: 'T20, T15, D15',
            134: 'T20, T14, D16',
            133: 'T20, T19, D8',
            132: 'T20, T16, D12',
            131: 'T20, T13, D16',
            130: 'T20, T18, D8',
            129: 'T19, T16, D12',
            128: 'T18, T14, D16 / T20, T18, D7',
            127: 'T20, T17, D8',
            126: 'T19, T19, D12',
            125: 'T25, T20, D10 / T18, T17, D14',
            124: 'T20, T16, D8',
            123: 'T19, T16, D12',
            122: 'T20, T14, D10',
            121: 'T20, T17, D5',
            120: 'T20, S20, D20 / T20, T20, D0',
            119: 'T19, T10, D16 / T17, T12, D16',
            118: 'T20, T18, D2 / T19, T19, D8',
            117: 'T20, T17, D3 / T19, T12, D18',
            116: 'T20, T16, D4 / T19, T19, D6',
            115: 'T20, T15, D5 / T19, T12, D16',
            114: 'T20, T14, D6 / T18, T18, D6',
            113: 'T20, T13, D7 / T19, T16, D8',
            112: 'T20, T12, D8 / T18, T18, D7',
            111: 'T20, T19, D6 / T19, T14, D12',
            110: 'T20, T10, D20 / T20, T18, D5',
            109: 'T20, T19, D4 / T19, T16, D8',
            108: 'T20, T18, D4 / T19, T19, D4',
            107: 'T20, T17, D4 / T19, T12, D14',
            106: 'T20, T16, D5 / T18, T18, D5',
            105: 'T20, T15, D6 / T19, T14, D10',
            104: 'T20, T14, D7 / T18, T18, D4',
            103: 'T20, T13, D8 / T19, T16, D5',
            102: 'T20, T12, D9 / T18, T14, D12',
            101: 'T20, T11, D10 / T17, T14, D12',
            100: 'T20, T20, D5 / T18, T18, D8'
        };
        
        if (score <= 170 && score >= 100 && checkouts[score]) {
            return {
                title: `Checkout ${score}!`,
                text: `Odporúčaný finish: ${checkouts[score]}. ${dartsLeft === 3 ? 'Máš 3 šípy - klidne a presne.' : dartsLeft === 2 ? 'Zostávajú 2 šípy - zameraj sa!' : 'POSLEDNÝ ŠÍP - dýchaj a uvoľni!'}`
            };
        } else if (score < 100 && score > 0) {
            // Jednoduchý checkout pod 100
            const doubles = {
                2: 'D1', 4: 'D2', 6: 'D3', 8: 'D4', 10: 'D5', 12: 'D6', 14: 'D7', 16: 'D8',
                18: 'D9', 20: 'D10', 22: 'D11', 24: 'D12', 26: 'D13', 28: 'D14', 30: 'D15',
                32: 'D16', 34: 'D17', 36: 'D18', 38: 'D19', 40: 'D20', 50: 'Bull'
            };
            if (doubles[score]) {
                return {
                    title: `Checkout ${score}!`,
                    text: `Hraj priamo na ${doubles[score]}. ${dartsLeft === 1 ? 'POSLEDNÝ ŠÍP - dýchaj hlboko, zameraj sa na stred dvojitého krúžku!' : 'Máš ešte šípy na nastavenie.'}`
                };
            }
            
            // Iné skóre pod 100
            return {
                title: `Zostáva ${score}`,
                text: `Skús získať párne číslo pre double finish. Napr. ${score - 32} + D16, alebo ${score - 40} + D20. Máš ${dartsLeft} šíp${dartsLeft > 1 ? 'y' : ''}.`
            };
        }
        
        return null;
    }
}