/**
 * AETHER Darts - 3D Dartboard Renderer
 * Three.js renderovanie realistického 3D bristle dartboardu
 */

import * as THREE from 'https://unpkg.com/three@0.170.0/build/three.module.js';

export class Dartboard3D {
    constructor(canvas) {
        this.canvas = canvas;
        this.scene = null;
        this.camera = null;
        this.renderer = null;
        this.dartboard = null;
        this.darts = [];
        this.trajectoryLines = [];
        this.animationId = null;
        this.isInitialized = false;
        
        // Dartboard dimensions (mm -> meters)
        this.BOARD_RADIUS = 0.225; // 450mm diameter
        this.BOARD_THICKNESS = 0.038; // 38mm bristle thickness
        this.BULL_RADIUS = 0.00635; // 6.35mm
        this.OUTER_BULL_RADIUS = 0.0159; // 15.9mm
        this.TRIPLE_INNER_RADIUS = 0.099; // 99mm
        this.TRIPLE_OUTER_RADIUS = 0.107; // 107mm
        this.DOUBLE_INNER_RADIUS = 0.162; // 162mm
        this.DOUBLE_OUTER_RADIUS = 0.170; // 170mm
        
        // Sector values (clockwise from top)
        this.SECTORS = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
        
        // Colors
        this.COLORS = {
            singleLight: 0xc8a878,  // Svetlejšie bristle
            singleDark: 0x8b6d4a,   // Tmavšie bristle
            doubleTriple: 0xff2222, // Červené double/triple
            doubleTripleAlt: 0x0033aa, // Modré double/triple
            bullOuter: 0x00aa00,    // Zelený outer bull
            bullInner: 0xff2222,    // Červený bullseye
            wire: 0x888888,         // Drôtik
            boardBack: 0x2a1a0a,    // Zadná časť terča
            rim: 0x1a1a1a,          // Okraj terča
        };
    }

    async init() {
        if (this.isInitialized) return;
        
        // Scene
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x0a0e17);
        
        // Camera
        const aspect = this.canvas.clientWidth / this.canvas.clientHeight;
        this.camera = new THREE.PerspectiveCamera(45, aspect, 0.1, 100);
        this.camera.position.set(0, 1.73, 2.8);
        this.camera.lookAt(0, 1.73, 0);
        
        // Renderer
        this.renderer = new THREE.WebGLRenderer({
            canvas: this.canvas,
            antialias: true,
            alpha: true,
            powerPreference: 'high-performance'
        });
        this.renderer.setSize(this.canvas.clientWidth, this.canvas.clientHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.2;
        
        // Lighting
        this.setupLighting();
        
        // Build dartboard
        this.buildDartboard();
        
        // Ground plane (for shadows)
        this.addGroundPlane();
        
        // Event listeners
        window.addEventListener('resize', this.onResize.bind(this));
        
        this.isInitialized = true;
        this.animate();
        
        return this;
    }

    setupLighting() {
        // Ambient
        const ambient = new THREE.AmbientLight(0xffffff, 0.4);
        this.scene.add(ambient);
        
        // Main key light (simuluje osvetlenie terča)
        const keyLight = new THREE.DirectionalLight(0xffffff, 1.5);
        keyLight.position.set(2, 3, 3);
        keyLight.castShadow = true;
        keyLight.shadow.mapSize.width = 2048;
        keyLight.shadow.mapSize.height = 2048;
        keyLight.shadow.camera.near = 0.5;
        keyLight.shadow.camera.far = 10;
        keyLight.shadow.camera.left = -2;
        keyLight.shadow.camera.right = 2;
        keyLight.shadow.camera.top = 2;
        keyLight.shadow.camera.bottom = -1;
        keyLight.shadow.bias = -0.0005;
        this.scene.add(keyLight);
        
        // Fill light
        const fillLight = new THREE.DirectionalLight(0x88aaff, 0.5);
        fillLight.position.set(-3, 2, 1);
        this.scene.add(fillLight);
        
        // Rim light (zada)
        const rimLight = new THREE.DirectionalLight(0xffaa44, 0.3);
        rimLight.position.set(0, -1, -3);
        this.scene.add(rimLight);
        
        // Accent lights pre cyber look
        const accent1 = new THREE.PointLight(0x00ff88, 0.5, 3);
        accent1.position.set(-1.5, 1.73, 1.5);
        this.scene.add(accent1);
        
        const accent2 = new THREE.PointLight(0x00aaff, 0.5, 3);
        accent2.position.set(1.5, 1.73, 1.5);
        this.scene.add(accent2);
        
        // Animated accent lights
        this.accentLights = [accent1, accent2];
        this.accentTime = 0;
    }

    addGroundPlane() {
        const groundGeo = new THREE.PlaneGeometry(10, 10);
        const groundMat = new THREE.ShadowMaterial({ opacity: 0.15 });
        const ground = new THREE.Mesh(groundGeo, groundMat);
        ground.rotation.x = -Math.PI / 2;
        ground.position.y = 0;
        ground.receiveShadow = true;
        this.scene.add(ground);
    }

    buildDartboard() {
        this.dartboard = new THREE.Group();
        
        // Back board (MDF/Drevo)
        this.buildBackBoard();
        
        // Bristle surface
        this.buildBristleSurface();
        
        // Wires (drôtiky)
        this.buildWires();
        
        // Numbers ring
        this.buildNumbersRing();
        
        // Rim (okraj)
        this.buildRim();
        
        // Mounting hardware
        this.buildMountingHardware();
        
        this.dartboard.position.set(0, 1.73, 0);
        this.dartboard.rotation.y = Math.PI; // Otáčané k hráču
        this.scene.add(this.dartboard);
    }

    buildBackBoard() {
        const geo = new THREE.CylinderGeometry(this.BOARD_RADIUS, this.BOARD_RADIUS, this.BOARD_THICKNESS, 64);
        const mat = new THREE.MeshStandardMaterial({
            color: this.COLORS.boardBack,
            roughness: 0.9,
            metalness: 0.0
        });
        const back = new THREE.Mesh(geo, mat);
        back.position.z = -this.BOARD_THICKNESS / 2;
        back.receiveShadow = true;
        this.dartboard.add(back);
    }

    buildBristleSurface() {
        // Vytvorenie segmentov ako jednotlivé meshe pre farebné rozlíšenie
        const surfaceGroup = new THREE.Group();
        
        // Rozdelenie na radiálne segmenty
        const radialSegments = 20; // 20 sektorov
        const ringSegments = 6; // single, triple, double, bull areas
        
        for (let sector = 0; sector < radialSegments; sector++) {
            const angleStart = (sector / radialSegments) * Math.PI * 2 - Math.PI / 2;
            const angleEnd = ((sector + 1) / radialSegments) * Math.PI * 2 - Math.PI / 2;
            const isLightSector = sector % 2 === 0;
            
            // Single areas (vnútorné a vonkajšie)
            this.addBristleSector(surfaceGroup, angleStart, angleEnd, 
                this.OUTER_BULL_RADIUS, this.TRIPLE_INNER_RADIUS, isLightSector);
            this.addBristleSector(surfaceGroup, angleStart, angleEnd, 
                this.TRIPLE_OUTER_RADIUS, this.DOUBLE_INNER_RADIUS, isLightSector);
            
            // Triple ring
            this.addBristleRing(surfaceGroup, angleStart, angleEnd,
                this.TRIPLE_INNER_RADIUS, this.TRIPLE_OUTER_RADIUS, 
                sector % 2 === 0 ? this.COLORS.doubleTriple : this.COLORS.doubleTripleAlt);
            
            // Double ring
            this.addBristleRing(surfaceGroup, angleStart, angleEnd,
                this.DOUBLE_INNER_RADIUS, this.DOUBLE_OUTER_RADIUS,
                sector % 2 === 0 ? this.COLORS.doubleTriple : this.COLORS.doubleTripleAlt);
        }
        
        // Outer Bull
        const outerBullGeo = new THREE.RingGeometry(this.BULL_RADIUS, this.OUTER_BULL_RADIUS, 64);
        const outerBullMat = new THREE.MeshStandardMaterial({
            color: this.COLORS.bullOuter,
            roughness: 0.7,
            metalness: 0.1,
            side: THREE.DoubleSide
        });
        const outerBull = new THREE.Mesh(outerBullGeo, outerBullMat);
        outerBull.rotation.x = -Math.PI / 2;
        outerBull.position.z = 0.001;
        surfaceGroup.add(outerBull);
        
        // Bullseye (Inner Bull)
        const bullGeo = new THREE.CircleGeometry(this.BULL_RADIUS, 64);
        const bullMat = new THREE.MeshStandardMaterial({
            color: this.COLORS.bullInner,
            roughness: 0.5,
            metalness: 0.2,
            side: THREE.DoubleSide
        });
        const bull = new THREE.Mesh(bullGeo, bullMat);
        bull.rotation.x = -Math.PI / 2;
        bull.position.z = 0.002;
        surfaceGroup.add(bull);
        
        surfaceGroup.position.z = this.BOARD_THICKNESS / 2 + 0.0005;
        this.dartboard.add(surfaceGroup);
        this.surfaceGroup = surfaceGroup;
    }

    addBristleSector(group, angleStart, angleEnd, rInner, rOuter, isLight) {
        const shape = new THREE.Shape();
        shape.moveTo(0, 0);
        shape.absarc(0, 0, rOuter, angleStart, angleEnd, false);
        shape.lineTo(0, 0);
        
        const geo = new THREE.ShapeGeometry(shape);
        const mat = new THREE.MeshStandardMaterial({
            color: isLight ? this.COLORS.singleLight : this.COLORS.singleDark,
            roughness: 0.85,
            metalness: 0.0,
            side: THREE.DoubleSide
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.z = 0.001;
        mesh.receiveShadow = true;
        group.add(mesh);
    }

    addBristleRing(group, angleStart, angleEnd, rInner, rOuter, color) {
        const shape = new THREE.Shape();
        shape.absarc(0, 0, rOuter, angleStart, angleEnd, false);
        shape.absarc(0, 0, rInner, angleEnd, angleStart, true);
        
        const geo = new THREE.ShapeGeometry(shape);
        const mat = new THREE.MeshStandardMaterial({
            color: color,
            roughness: 0.6,
            metalness: 0.15,
            side: THREE.DoubleSide
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.z = 0.0015;
        mesh.receiveShadow = true;
        group.add(mesh);
    }

    buildWires() {
        const wireGroup = new THREE.Group();
        const wireMat = new THREE.MeshStandardMaterial({
            color: this.COLORS.wire,
            roughness: 0.3,
            metalness: 0.9
        });
        
        // Radial wires (20)
        for (let i = 0; i < 20; i++) {
            const angle = (i / 20) * Math.PI * 2 - Math.PI / 2;
            const points = [
                new THREE.Vector3(
                    Math.sin(angle) * this.OUTER_BULL_RADIUS,
                    -Math.cos(angle) * this.OUTER_BULL_RADIUS,
                    0.004
                ),
                new THREE.Vector3(
                    Math.sin(angle) * this.DOUBLE_OUTER_RADIUS,
                    -Math.cos(angle) * this.DOUBLE_OUTER_RADIUS,
                    0.004
                )
            ];
            const geo = new THREE.BufferGeometry().setFromPoints(points);
            const wire = new THREE.Line(geo, wireMat);
            wireGroup.add(wire);
        }
        
        // Circular wires
        const radii = [
            this.OUTER_BULL_RADIUS,
            this.TRIPLE_INNER_RADIUS, this.TRIPLE_OUTER_RADIUS,
            this.DOUBLE_INNER_RADIUS, this.DOUBLE_OUTER_RADIUS
        ];
        
        radii.forEach(radius => {
            const points = [];
            for (let i = 0; i <= 64; i++) {
                const angle = (i / 64) * Math.PI * 2;
                points.push(new THREE.Vector3(
                    Math.sin(angle) * radius,
                    -Math.cos(angle) * radius,
                    0.004
                ));
            }
            const geo = new THREE.BufferGeometry().setFromPoints(points);
            const wire = new THREE.Line(geo, wireMat);
            wireGroup.add(wire);
        });
        
        wireGroup.position.z = this.BOARD_THICKNESS / 2 + 0.003;
        this.dartboard.add(wireGroup);
    }

    buildNumbersRing() {
        // Textúry čísel - použijeme Canvas textúry
        const numbersGroup = new THREE.Group();
        const radius = this.BOARD_RADIUS + 0.02;
        
        this.SECTORS.forEach((value, index) => {
            const angle = (index / 20) * Math.PI * 2 - Math.PI / 2;
            const texture = this.createNumberTexture(value);
            const spriteMat = new THREE.SpriteMaterial({ map: texture, transparent: true });
            const sprite = new THREE.Sprite(spriteMat);
            sprite.position.set(
                Math.sin(angle) * radius,
                -Math.cos(angle) * radius,
                this.BOARD_THICKNESS / 2 + 0.01
            );
            sprite.scale.set(0.08, 0.08, 1);
            numbersGroup.add(sprite);
        });
        
        this.dartboard.add(numbersGroup);
    }

    createNumberTexture(number) {
        const canvas = document.createElement('canvas');
        canvas.width = 128;
        canvas.height = 128;
        const ctx = canvas.getContext('2d');
        
        // Background
        ctx.fillStyle = 'rgba(0,0,0,0)';
        ctx.fillRect(0, 0, 128, 128);
        
        // Text
        ctx.font = 'bold 90px Orbitron, Arial';
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 4;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.strokeText(number.toString(), 64, 64);
        ctx.fillText(number.toString(), 64, 64);
        
        const texture = new THREE.CanvasTexture(canvas);
        texture.needsUpdate = true;
        return texture;
    }

    buildRim() {
        // Vonkajší kovový/plastový okraj
        const rimGeo = new THREE.TorusGeometry(this.BOARD_RADIUS + 0.005, 0.008, 16, 64);
        const rimMat = new THREE.MeshStandardMaterial({
            color: this.COLORS.rim,
            roughness: 0.4,
            metalness: 0.6
        });
        const rim = new THREE.Mesh(rimGeo, rimMat);
        rim.rotation.x = Math.PI / 2;
        rim.position.z = 0;
        rim.receiveShadow = true;
        rim.castShadow = true;
        this.dartboard.add(rim);
        
        // Vnútorný hrb (beading)
        const beadGeo = new THREE.TorusGeometry(this.BOARD_RADIUS - 0.002, 0.003, 16, 64);
        const beadMat = new THREE.MeshStandardMaterial({
            color: 0x333333,
            roughness: 0.5,
            metalness: 0.3
        });
        const bead = new THREE.Mesh(beadGeo, beadMat);
        bead.rotation.x = Math.PI / 2;
        bead.position.z = 0.001;
        this.dartboard.add(bead);
    }

    buildMountingHardware() {
        // Tri kotúce body na zade terča
        const bracketMat = new THREE.MeshStandardMaterial({
            color: 0x444444,
            roughness: 0.6,
            metalness: 0.8
        });
        
        for (let i = 0; i < 3; i++) {
            const angle = (i / 3) * Math.PI * 2;
            const bracketGeo = new THREE.BoxGeometry(0.03, 0.04, 0.02);
            const bracket = new THREE.Mesh(bracketGeo, bracketMat);
            bracket.position.set(
                Math.sin(angle) * (this.BOARD_RADIUS + 0.015),
                -Math.cos(angle) * (this.BOARD_RADIUS + 0.015),
                -this.BOARD_THICKNESS / 2 - 0.01
            );
            bracket.lookAt(0, 0, -this.BOARD_THICKNESS / 2 - 0.01);
            this.dartboard.add(bracket);
        }
    }

    /**
     * Pridá šíp do terča na zadaných súradniciach
     * @param {number} x - X pozícia na terči (metre, -0.225 až 0.225)
     * @param {number} y - Y pozícia na terči (metre, -0.225 až 0.225)
     * @param {Object} options - Voliteľné nastavenia
     * @returns {THREE.Object3D} Vytvorený šíp
     */
    addDart(x, y, options = {}) {
        const dart = this.createDartMesh(options.color || 0xffdd00);
        
        // Pozícia na terči (terč je v z=0, x/y sú v rovine terča)
        const z = this.BOARD_THICKNESS / 2 + 0.001; // Trochu pred povrchom
        
        // Uhol šípu (smeruje k centru)
        const angle = Math.atan2(x, -y) + Math.PI;
        const tiltX = -y * 0.5; // Nájaký tilt podľa výšky
        const tiltZ = -x * 0.5; // Nájaký tilt podľa bokov
        
        dart.position.set(x, y, z);
        dart.rotation.set(tiltX, angle, tiltZ);
        
        // Animácia vkľúčenia
        dart.userData = { targetZ: z - 0.025, currentZ: z, sticking: true, progress: 0 };
        
        this.dartboard.add(dart);
        this.darts.push(dart);
        
        // Limit darts
        if (this.darts.length > 30) {
            const old = this.darts.shift();
            this.dartboard.remove(old);
            this.disposeDart(old);
        }
        
        return dart;
    }

    createDartMesh(color) {
        const group = new THREE.Group();
        
        // Barrel (hlavná časť)
        const barrelGeo = new THREE.CylinderGeometry(0.0035, 0.0045, 0.045, 16);
        const barrelMat = new THREE.MeshStandardMaterial({
            color: color,
            roughness: 0.3,
            metalness: 0.8
        });
        const barrel = new THREE.Mesh(barrelGeo, barrelMat);
        barrel.castShadow = true;
        group.add(barrel);
        
        // Tip (očka)
        const tipGeo = new THREE.ConeGeometry(0.003, 0.012, 16);
        const tipMat = new THREE.MeshStandardMaterial({
            color: 0xcccccc,
            roughness: 0.2,
            metalness: 0.9
        });
        const tip = new THREE.Mesh(tipGeo, tipMat);
        tip.position.y = -0.0285;
        tip.rotation.x = Math.PI;
        tip.castShadow = true;
        group.add(tip);
        
        // Shaft (tyč)
        const shaftGeo = new THREE.CylinderGeometry(0.002, 0.002, 0.035, 8);
        const shaftMat = new THREE.MeshStandardMaterial({
            color: 0x888888,
            roughness: 0.4,
            metalness: 0.6
        });
        const shaft = new THREE.Mesh(shaftGeo, shaftMat);
        shaft.position.y = 0.04;
        shaft.castShadow = true;
        group.add(shaft);
        
        // Flight (krídla) - 4 krídla
        const flightGeo = new THREE.PlaneGeometry(0.03, 0.02);
        const flightMat = new THREE.MeshStandardMaterial({
            color: color,
            roughness: 0.7,
            metalness: 0.0,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.9
        });
        
        for (let i = 0; i < 4; i++) {
            const flight = new THREE.Mesh(flightGeo, flightMat);
            flight.position.y = 0.058;
            flight.rotation.x = -Math.PI / 2;
            flight.rotation.z = (i / 4) * Math.PI / 2;
            group.add(flight);
        }
        
        // Nastavíme pivot na koniec tipu
        group.position.y = 0.0285;
        
        return group;
    }

    disposeDart(dart) {
        dart.traverse(child => {
            if (child.geometry) child.geometry.dispose();
            if (child.material) {
                if (Array.isArray(child.material)) {
                    child.material.forEach(m => m.dispose());
                } else {
                    child.material.dispose();
                }
            }
        });
    }

    /**
     * Pridá trajektóriu hodu ako žiarúci trasu
     * @param {Array} trajectory - Pole bodov {x, y, z}
     */
    addTrajectory(trajectory) {
        const points = trajectory.map(p => new THREE.Vector3(p.x, p.y + 1.73, p.z + 2.37));
        
        // Hlavná trajektória
        const geometry = new THREE.BufferGeometry().setFromPoints(points);
        
        // Gradient farby
        const colors = [];
        points.forEach((_, i) => {
            const t = i / points.length;
            const color = new THREE.Color();
            color.setHSL(0.4 - t * 0.4, 1, 0.5); // Oranžová -> Zelená -> Modrá
            colors.push(color.r, color.g, color.b);
        });
        geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
        
        const material = new THREE.LineBasicMaterial({
            vertexColors: true,
            transparent: true,
            opacity: 0.8,
            linewidth: 3
        });
        
        const line = new THREE.Line(geometry, material);
        line.userData = { life: 1.0, maxLife: 3.0 };
        this.scene.add(line);
        this.trajectoryLines.push(line);
        
        // Glow efekt - druhá hrubšia línia
        const glowGeo = geometry.clone();
        const glowMat = new THREE.LineBasicMaterial({
            color: 0x00ff88,
            transparent: true,
            opacity: 0.3,
            linewidth: 8
        });
        const glowLine = new THREE.Line(glowGeo, glowMat);
        glowLine.userData = { life: 1.0, maxLife: 2.0 };
        this.scene.add(glowLine);
        this.trajectoryLines.push(glowLine);
        
        // Časticové body
        this.addTrajectoryParticles(points);
        
        // Limit trajectories
        if (this.trajectoryLines.length > 40) {
            const old = this.trajectoryLines.splice(0, 2);
            old.forEach(l => {
                this.scene.remove(l);
                l.geometry.dispose();
                l.material.dispose();
            });
        }
    }

    addTrajectoryParticles(points) {
        const particleCount = Math.min(points.length, 30);
        const positions = [];
        const sizes = [];
        const colors = [];
        
        for (let i = 0; i < particleCount; i++) {
            const idx = Math.floor(i * points.length / particleCount);
            const p = points[idx];
            positions.push(p.x, p.y, p.z);
            sizes.push(0.02 + Math.random() * 0.02);
            const color = new THREE.Color().setHSL(0.1 + Math.random() * 0.1, 1, 0.6);
            colors.push(color.r, color.g, color.b);
        }
        
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geo.setAttribute('size', new THREE.Float32BufferAttribute(sizes, 1));
        geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
        
        const mat = new THREE.PointsMaterial({
            size: 0.03,
            vertexColors: true,
            transparent: true,
            opacity: 0.8,
            sizeAttenuation: true
        });
        
        const particles = new THREE.Points(geo, mat);
        particles.userData = { life: 1.0, maxLife: 1.5 };
        this.scene.add(particles);
        this.trajectoryLines.push(particles);
    }

    updateTrajectories(deltaTime) {
        for (let i = this.trajectoryLines.length - 1; i >= 0; i--) {
            const line = this.trajectoryLines[i];
            line.userData.life -= deltaTime;
            
            if (line.userData.life <= 0) {
                this.scene.remove(line);
                line.geometry.dispose();
                line.material.dispose();
                this.trajectoryLines.splice(i, 1);
            } else {
                const progress = line.userData.life / line.userData.maxLife;
                if (line.material.opacity !== undefined) {
                    line.material.opacity = progress * (line.userData.initialOpacity || 0.8);
                }
                if (line.material.size !== undefined) {
                    line.material.size = progress * 0.04;
                }
            }
        }
    }

    updateDarts(deltaTime) {
        this.darts.forEach(dart => {
            if (dart.userData.sticking) {
                dart.userData.progress += deltaTime * 8;
                if (dart.userData.progress >= 1) {
                    dart.userData.progress = 1;
                    dart.userData.sticking = false;
                }
                const z = THREE.MathUtils.lerp(dart.userData.currentZ, dart.userData.targetZ, dart.userData.progress);
                dart.position.z = z;
            }
        });
    }

    animate() {
        this.animationId = requestAnimationFrame(this.animate.bind(this));
        
        const deltaTime = this.clock ? this.clock.getDelta() : 1/60;
        if (!this.clock) this.clock = new THREE.Clock();
        
        // Animate accent lights
        this.accentTime += deltaTime;
        this.accentLights.forEach((light, i) => {
            light.intensity = 0.5 + Math.sin(this.accentTime * 2 + i * Math.PI) * 0.3;
        });
        
        // Rotate dartboard slightly for effect
        if (this.dartboard) {
            this.dartboard.rotation.y = Math.PI + Math.sin(this.accentTime * 0.2) * 0.005;
        }
        
        this.updateTrajectories(deltaTime);
        this.updateDarts(deltaTime);
        
        this.renderer.render(this.scene, this.camera);
    }

    onResize() {
        if (!this.renderer || !this.camera) return;
        
        const width = this.canvas.clientWidth;
        const height = this.canvas.clientHeight;
        
        this.camera.aspect = width / height;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(width, height);
    }

    /**
     * Vyčistí všetky šípy z terča
     */
    clearDarts() {
        this.darts.forEach(dart => {
            this.dartboard.remove(dart);
            this.disposeDart(dart);
        });
        this.darts = [];
    }

    /**
     * Vyčistí trajektórie
     */
    clearTrajectories() {
        this.trajectoryLines.forEach(line => {
            this.scene.remove(line);
            line.geometry.dispose();
            line.material.dispose();
        });
        this.trajectoryLines = [];
    }

    /**
     * Nastaví kameru na predvolený pohľad
     */
    setDefaultView() {
        this.camera.position.set(0, 1.73, 2.8);
        this.camera.lookAt(0, 1.73, 0);
    }

    /**
     * Nastaví kameru na bočný pohľad (pre trajektóriu)
     */
    setSideView() {
        this.camera.position.set(2.5, 1.73, 0);
        this.camera.lookAt(0, 1.73, 0);
    }

    /**
     * Dispose - uvoľnenie zdrojov
     */
    dispose() {
        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
        }
        
        this.clearDarts();
        this.clearTrajectories();
        
        if (this.renderer) {
            this.renderer.dispose();
        }
        
        window.removeEventListener('resize', this.onResize.bind(this));
        
        this.scene.traverse(obj => {
            if (obj.geometry) obj.geometry.dispose();
            if (obj.material) {
                if (Array.isArray(obj.material)) {
                    obj.material.forEach(m => m.dispose());
                } else {
                    obj.material.dispose();
                }
            }
        });
    }
}

/**
 * Pomocná trieda pre výpočet sektora z 3D súradníc
 */
export function getSectorFromPosition(x, y) {
    const radius = Math.sqrt(x * x + y * y);
    const angle = Math.atan2(x, -y);
    const angleDeg = (angle * 180 / Math.PI + 360) % 360;
    
    const SECTORS = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
    const sectorAngle = 360 / 20;
    const sectorIndex = Math.floor((angleDeg + sectorAngle / 2) / sectorAngle) % 20;
    
    return {
        sector: SECTORS[sectorIndex],
        radius: radius,
        angle: angleDeg,
        angleRad: angle
    };
}