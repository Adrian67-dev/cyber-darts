/**
 * AETHER Darts - 3D Dartboard Renderer (Optimized)
 * Three.js renderovanie realistického 3D bristle dartboardu s laser aiming
 */

import * as THREE from 'three';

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
        
        // Laser aiming reticle
        this.laserDot = null;
        this.laserBeam = null;
        this.currentAim = { x: 0, y: 0, visible: false };
        
        // Opponent darts (multiplayer)
        this.opponentDarts = [];
        
        // Dartboard dimensions (meters)
        this.BOARD_RADIUS = 0.225;
        this.BOARD_THICKNESS = 0.038;
        this.BULL_RADIUS = 0.00635;
        this.OUTER_BULL_RADIUS = 0.0159;
        this.TRIPLE_INNER_RADIUS = 0.099;
        this.TRIPLE_OUTER_RADIUS = 0.107;
        this.DOUBLE_INNER_RADIUS = 0.162;
        this.DOUBLE_OUTER_RADIUS = 0.170;
        
        this.SECTORS = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
        
        // Colors
        this.COLORS = {
            singleLight: 0xc8a878, singleDark: 0x8b6d4a,
            doubleTriple: 0xff2222, doubleTripleAlt: 0x0033aa,
            bullOuter: 0x00aa00, bullInner: 0xff2222,
            wire: 0x888888, boardBack: 0x2a1a0a, rim: 0x1a1a1a,
        };
        
        // Reusable objects for performance
        this._tempVector = new THREE.Vector3();
        this._tempMatrix = new THREE.Matrix4();
        this._clock = new THREE.Clock();
    }

    async init() {
        if (this.isInitialized) return;
        
        // Scene
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x0a0e17);
        
        // Camera - optimized for dartboard view
        this.camera = new THREE.PerspectiveCamera(42, this.canvas.clientWidth / this.canvas.clientHeight, 0.1, 50);
        this.camera.position.set(0, 1.73, 2.8);
        this.camera.lookAt(0, 1.73, 0);
        
        // Renderer - optimized settings
        this.renderer = new THREE.WebGLRenderer({
            canvas: this.canvas,
            antialias: true,
            alpha: true,
            powerPreference: 'high-performance',
            preserveDrawingBuffer: false
        });
        this.renderer.setSize(this.canvas.clientWidth, this.canvas.clientHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.15;
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
        
        // Lighting - minimal but effective
        this.setupLighting();
        
        // Build dartboard - single batched mesh where possible
        this.buildDartboard();
        
        // Ground plane for shadows
        this.addGroundPlane();
        
        // Laser aiming reticle
        this.createLaserReticle();
        
        // Resize handler
        window.addEventListener('resize', this.onResize.bind(this), { passive: true });
        
        this.isInitialized = true;
        this.animate();
        
        return this;
    }

    setupLighting() {
        // Ambient
        const ambient = new THREE.AmbientLight(0xffffff, 0.35);
        this.scene.add(ambient);
        
        // Key light - main illumination
        const keyLight = new THREE.DirectionalLight(0xffffff, 1.8);
        keyLight.position.set(1.5, 3, 2.5);
        keyLight.castShadow = true;
        keyLight.shadow.mapSize.set(1024, 1024);
        keyLight.shadow.camera.near = 0.5;
        keyLight.shadow.camera.far = 8;
        keyLight.shadow.camera.left = -1.5;
        keyLight.shadow.camera.right = 1.5;
        keyLight.shadow.camera.top = 1.5;
        keyLight.shadow.camera.bottom = -1;
        keyLight.shadow.bias = -0.0003;
        keyLight.shadow.normalBias = 0.02;
        this.scene.add(keyLight);
        this.keyLight = keyLight;
        
        // Fill light
        const fillLight = new THREE.DirectionalLight(0x88aaff, 0.4);
        fillLight.position.set(-2.5, 2, 1);
        this.scene.add(fillLight);
        
        // Rim light
        const rimLight = new THREE.DirectionalLight(0xffaa44, 0.25);
        rimLight.position.set(0, -1, -3);
        this.scene.add(rimLight);
        
        // Accent point lights (animated)
        this.accentLights = [];
        for (let i = 0; i < 2; i++) {
            const light = new THREE.PointLight(i === 0 ? 0x00ff88 : 0x00aaff, 0.4, 3, 2);
            light.position.set(i === 0 ? -1.5 : 1.5, 1.73, 1.5);
            this.scene.add(light);
            this.accentLights.push(light);
        }
    }

    addGroundPlane() {
        const groundGeo = new THREE.PlaneGeometry(8, 8);
        const groundMat = new THREE.ShadowMaterial({ opacity: 0.12 });
        const ground = new THREE.Mesh(groundGeo, groundMat);
        ground.rotation.x = -Math.PI / 2;
        ground.position.y = 0;
        ground.receiveShadow = true;
        this.scene.add(ground);
    }

    createLaserReticle() {
        // Laser dot on board surface
        const dotGeo = new THREE.CircleGeometry(0.004, 16);
        const dotMat = new THREE.MeshBasicMaterial({
            color: 0xff0044,
            transparent: true,
            opacity: 0.9,
            depthTest: false,
            toneMapped: false
        });
        this.laserDot = new THREE.Mesh(dotGeo, dotMat);
        this.laserDot.renderOrder = 100;
        this.laserDot.visible = false;
        this.dartboard.add(this.laserDot);
        
        // Glow ring around dot
        const ringGeo = new THREE.RingGeometry(0.004, 0.008, 32);
        const ringMat = new THREE.MeshBasicMaterial({
            color: 0xff0044,
            transparent: true,
            opacity: 0.4,
            side: THREE.DoubleSide,
            depthTest: false,
            toneMapped: false
        });
        this.laserRing = new THREE.Mesh(ringGeo, ringMat);
        this.laserRing.renderOrder = 99;
        this.laserRing.visible = false;
        this.dartboard.add(this.laserRing);
        
        // Laser beam from player to board
        const beamGeo = new THREE.BufferGeometry();
        beamGeo.setAttribute('position', new THREE.Float32BufferAttribute([0,0,0, 0,0,-2.37], 3));
        const beamMat = new THREE.LineBasicMaterial({
            color: 0xff0044,
            transparent: true,
            opacity: 0.15,
            linewidth: 2,
            toneMapped: false
        });
        this.laserBeam = new THREE.Line(beamGeo, beamMat);
        this.laserBeam.visible = false;
        this.scene.add(this.laserBeam);
        
        // Animation for ring
        this.laserRing.scale.set(1, 1, 1);
    }

    buildDartboard() {
        this.dartboard = new THREE.Group();
        
        // Back board (single mesh)
        const backGeo = new THREE.CylinderGeometry(this.BOARD_RADIUS, this.BOARD_RADIUS, this.BOARD_THICKNESS, 48);
        const backMat = new THREE.MeshStandardMaterial({
            color: this.COLORS.boardBack,
            roughness: 0.9,
            metalness: 0
        });
        const back = new THREE.Mesh(backGeo, backMat);
        back.position.z = -this.BOARD_THICKNESS / 2;
        back.receiveShadow = true;
        this.dartboard.add(back);
        
        // Bristle surface - use InstancedMesh for sectors? No, keep simple but batched
        this.buildBristleSurface();
        
        // Wires
        this.buildWires();
        
        // Numbers ring
        this.buildNumbersRing();
        
        // Rim
        this.buildRim();
        
        this.dartboard.position.set(0, 1.73, 0);
        this.dartboard.rotation.y = Math.PI;
        this.scene.add(this.dartboard);
    }

    buildBristleSurface() {
        const surfaceGroup = new THREE.Group();
        const zOffset = this.BOARD_THICKNESS / 2 + 0.0005;
        
        // Pre-create materials
        const matSingleLight = new THREE.MeshStandardMaterial({ color: this.COLORS.singleLight, roughness: 0.85, metalness: 0 });
        const matSingleDark = new THREE.MeshStandardMaterial({ color: this.COLORS.singleDark, roughness: 0.85, metalness: 0 });
        const matTriple = new THREE.MeshStandardMaterial({ color: this.COLORS.doubleTriple, roughness: 0.6, metalness: 0.15 });
        const matTripleAlt = new THREE.MeshStandardMaterial({ color: this.COLORS.doubleTripleAlt, roughness: 0.6, metalness: 0.15 });
        const matDouble = new THREE.MeshStandardMaterial({ color: this.COLORS.doubleTriple, roughness: 0.6, metalness: 0.15 });
        const matDoubleAlt = new THREE.MeshStandardMaterial({ color: this.COLORS.doubleTripleAlt, roughness: 0.6, metalness: 0.15 });
        const matOuterBull = new THREE.MeshStandardMaterial({ color: this.COLORS.bullOuter, roughness: 0.7, metalness: 0.1, side: THREE.DoubleSide });
        const matBull = new THREE.MeshStandardMaterial({ color: this.COLORS.bullInner, roughness: 0.5, metalness: 0.2, side: THREE.DoubleSide });
        
        // Create sector geometries using RingGeometry with thetaStart/thetaLength
        const createSector = (rInner, rOuter, colorMat, startAngle, endAngle) => {
            const geo = new THREE.RingGeometry(rInner, rOuter, 32, 1, startAngle, endAngle - startAngle);
            const mesh = new THREE.Mesh(geo, colorMat);
            mesh.rotation.x = -Math.PI / 2;
            mesh.position.z = zOffset;
            mesh.receiveShadow = true;
            return mesh;
        };
        
        const sectorAngle = Math.PI * 2 / 20;
        
        for (let i = 0; i < 20; i++) {
            const angleStart = i * sectorAngle - Math.PI / 2;
            const angleEnd = (i + 1) * sectorAngle - Math.PI / 2;
            const isLight = i % 2 === 0;
            const isAlt = i % 2 === 1;
            
            // Single areas
            surfaceGroup.add(createSector(this.OUTER_BULL_RADIUS, this.TRIPLE_INNER_RADIUS, isLight ? matSingleLight : matSingleDark, angleStart, angleEnd));
            surfaceGroup.add(createSector(this.TRIPLE_OUTER_RADIUS, this.DOUBLE_INNER_RADIUS, isLight ? matSingleLight : matSingleDark, angleStart, angleEnd));
            
            // Triple ring
            surfaceGroup.add(createSector(this.TRIPLE_INNER_RADIUS, this.TRIPLE_OUTER_RADIUS, isAlt ? matTripleAlt : matTriple, angleStart, angleEnd));
            
            // Double ring
            surfaceGroup.add(createSector(this.DOUBLE_INNER_RADIUS, this.DOUBLE_OUTER_RADIUS, isAlt ? matDoubleAlt : matDouble, angleStart, angleEnd));
        }
        
        // Bulls
        const outerBull = new THREE.Mesh(new THREE.RingGeometry(this.BULL_RADIUS, this.OUTER_BULL_RADIUS, 48), matOuterBull);
        outerBull.rotation.x = -Math.PI / 2;
        outerBull.position.z = zOffset + 0.0005;
        surfaceGroup.add(outerBull);
        
        const bull = new THREE.Mesh(new THREE.CircleGeometry(this.BULL_RADIUS, 48), matBull);
        bull.rotation.x = -Math.PI / 2;
        bull.position.z = zOffset + 0.001;
        surfaceGroup.add(bull);
        
        surfaceGroup.position.z = 0;
        this.dartboard.add(surfaceGroup);
        this.surfaceGroup = surfaceGroup;
    }

    buildWires() {
        const wireGroup = new THREE.Group();
        const wireMat = new THREE.LineBasicMaterial({ color: this.COLORS.wire, toneMapped: false });
        
        // Radial wires
        for (let i = 0; i < 20; i++) {
            const angle = (i / 20) * Math.PI * 2 - Math.PI / 2;
            const points = [
                new THREE.Vector3(Math.sin(angle) * this.OUTER_BULL_RADIUS, -Math.cos(angle) * this.OUTER_BULL_RADIUS, 0.004),
                new THREE.Vector3(Math.sin(angle) * this.DOUBLE_OUTER_RADIUS, -Math.cos(angle) * this.DOUBLE_OUTER_RADIUS, 0.004)
            ];
            const geo = new THREE.BufferGeometry().setFromPoints(points);
            wireGroup.add(new THREE.Line(geo, wireMat));
        }
        
        // Circular wires
        const radii = [this.OUTER_BULL_RADIUS, this.TRIPLE_INNER_RADIUS, this.TRIPLE_OUTER_RADIUS, this.DOUBLE_INNER_RADIUS, this.DOUBLE_OUTER_RADIUS];
        radii.forEach(radius => {
            const points = [];
            for (let i = 0; i <= 64; i++) {
                const angle = (i / 64) * Math.PI * 2;
                points.push(new THREE.Vector3(Math.sin(angle) * radius, -Math.cos(angle) * radius, 0.004));
            }
            const geo = new THREE.BufferGeometry().setFromPoints(points);
            wireGroup.add(new THREE.Line(geo, wireMat));
        });
        
        wireGroup.position.z = this.BOARD_THICKNESS / 2 + 0.003;
        this.dartboard.add(wireGroup);
    }

    buildNumbersRing() {
        const numbersGroup = new THREE.Group();
        const radius = this.BOARD_RADIUS + 0.022;
        
        this.SECTORS.forEach((value, index) => {
            const angle = (index / 20) * Math.PI * 2 - Math.PI / 2;
            const texture = this.createNumberTexture(value);
            const spriteMat = new THREE.SpriteMaterial({ map: texture, transparent: true, toneMapped: false });
            const sprite = new THREE.Sprite(spriteMat);
            sprite.position.set(Math.sin(angle) * radius, -Math.cos(angle) * radius, this.BOARD_THICKNESS / 2 + 0.01);
            sprite.scale.set(0.075, 0.075, 1);
            numbersGroup.add(sprite);
        });
        
        this.dartboard.add(numbersGroup);
    }

    createNumberTexture(number) {
        const canvas = document.createElement('canvas');
        canvas.width = 128;
        canvas.height = 128;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = 'rgba(0,0,0,0)';
        ctx.fillRect(0, 0, 128, 128);
        ctx.font = 'bold 85px Orbitron, Arial';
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
        const rimGeo = new THREE.TorusGeometry(this.BOARD_RADIUS + 0.005, 0.008, 12, 48);
        const rimMat = new THREE.MeshStandardMaterial({ color: this.COLORS.rim, roughness: 0.4, metalness: 0.6 });
        const rim = new THREE.Mesh(rimGeo, rimMat);
        rim.rotation.x = Math.PI / 2;
        rim.receiveShadow = true;
        rim.castShadow = true;
        this.dartboard.add(rim);
        
        // Inner bead
        const beadGeo = new THREE.TorusGeometry(this.BOARD_RADIUS - 0.002, 0.003, 12, 48);
        const beadMat = new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.5, metalness: 0.3 });
        const bead = new THREE.Mesh(beadGeo, beadMat);
        bead.rotation.x = Math.PI / 2;
        bead.position.z = 0.001;
        this.dartboard.add(bead);
    }

    /**
     * Pridá šíp do terča - optimized
     */
    addDart(x, y, options = {}) {
        const dart = this.createDartMesh(options.color || 0xffdd00);
        
        const z = this.BOARD_THICKNESS / 2 + 0.001;
        const angle = Math.atan2(x, -y) + Math.PI;
        const tiltX = -y * 0.4;
        const tiltZ = -x * 0.4;
        
        dart.position.set(x, y, z);
        dart.rotation.set(tiltX, angle, tiltZ);
        
        dart.userData = { targetZ: z - 0.025, currentZ: z, sticking: true, progress: 0, isOpponent: options.isOpponent || false };
        
        this.dartboard.add(dart);
        this.darts.push(dart);
        
        // Limit to 30 darts
        if (this.darts.length > 30) {
            const old = this.darts.shift();
            this.dartboard.remove(old);
            this.disposeDart(old);
        }
        
        return dart;
    }

    /**
     * Pridá šíp súpera (multiplayer) - other color
     */
    addOpponentDart(x, y) {
        return this.addDart(x, y, { color: 0xff4444, isOpponent: true });
    }

    createDartMesh(color) {
        const group = new THREE.Group();
        
        // Barrel
        const barrelGeo = new THREE.CylinderGeometry(0.0035, 0.0045, 0.045, 12);
        const barrelMat = new THREE.MeshStandardMaterial({ color, roughness: 0.3, metalness: 0.8 });
        const barrel = new THREE.Mesh(barrelGeo, barrelMat);
        barrel.castShadow = true;
        group.add(barrel);
        
        // Tip
        const tipGeo = new THREE.ConeGeometry(0.003, 0.012, 12);
        const tipMat = new THREE.MeshStandardMaterial({ color: 0xcccccc, roughness: 0.2, metalness: 0.9 });
        const tip = new THREE.Mesh(tipGeo, tipMat);
        tip.position.y = -0.0285;
        tip.rotation.x = Math.PI;
        tip.castShadow = true;
        group.add(tip);
        
        // Shaft
        const shaftGeo = new THREE.CylinderGeometry(0.002, 0.002, 0.035, 8);
        const shaftMat = new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.4, metalness: 0.6 });
        const shaft = new THREE.Mesh(shaftGeo, shaftMat);
        shaft.position.y = 0.04;
        shaft.castShadow = true;
        group.add(shaft);
        
        // Flights (4)
        const flightGeo = new THREE.PlaneGeometry(0.03, 0.02);
        const flightMat = new THREE.MeshStandardMaterial({
            color, roughness: 0.7, metalness: 0, side: THREE.DoubleSide,
            transparent: true, opacity: 0.9
        });
        
        for (let i = 0; i < 4; i++) {
            const flight = new THREE.Mesh(flightGeo, flightMat);
            flight.position.y = 0.058;
            flight.rotation.x = -Math.PI / 2;
            flight.rotation.z = (i / 4) * Math.PI / 2;
            group.add(flight);
        }
        
        group.position.y = 0.0285;
        return group;
    }

    disposeDart(dart) {
        dart.traverse(child => {
            if (child.geometry) child.geometry.dispose();
            if (child.material) {
                if (Array.isArray(child.material)) child.material.forEach(m => m.dispose());
                else child.material.dispose();
            }
        });
    }

    /**
     * Pridá trajektóriu ako žiarúcu trasu
     */
    addTrajectory(trajectory) {
        const points = trajectory.map(p => this._tempVector.set(p.x, p.y + 1.73, p.z + 2.37).clone());
        
        const geometry = new THREE.BufferGeometry().setFromPoints(points);
        const colors = new Float32Array(points.length * 3);
        
        points.forEach((_, i) => {
            const t = i / points.length;
            const hue = 0.1 + t * 0.35; // Orange -> Green -> Cyan
            const color = new THREE.Color().setHSL(hue, 1, 0.55);
            colors[i * 3] = color.r;
            colors[i * 3 + 1] = color.g;
            colors[i * 3 + 2] = color.b;
        });
        geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        
        const material = new THREE.LineBasicMaterial({
            vertexColors: true,
            transparent: true,
            opacity: 0.8,
            toneMapped: false
        });
        
        const line = new THREE.Line(geometry, material);
        line.userData = { life: 1.0, maxLife: 3.0, initialOpacity: 0.8 };
        this.scene.add(line);
        this.trajectoryLines.push(line);
        
        // Glow line
        const glowGeo = geometry.clone();
        const glowMat = new THREE.LineBasicMaterial({ color: 0x00ff88, transparent: true, opacity: 0.25, toneMapped: false });
        const glowLine = new THREE.Line(glowGeo, glowMat);
        glowLine.userData = { life: 1.0, maxLife: 2.0, initialOpacity: 0.25 };
        this.scene.add(glowLine);
        this.trajectoryLines.push(glowLine);
        
        // Particles at key points
        this.addTrajectoryParticles(points);
        
        if (this.trajectoryLines.length > 40) {
            const old = this.trajectoryLines.splice(0, 2);
            old.forEach(l => { this.scene.remove(l); l.geometry.dispose(); l.material.dispose(); });
        }
    }

    addTrajectoryParticles(points) {
        const count = Math.min(points.length, 20);
        const positions = new Float32Array(count * 3);
        const sizes = new Float32Array(count);
        const colors = new Float32Array(count * 3);
        
        for (let i = 0; i < count; i++) {
            const idx = Math.floor(i * points.length / count);
            const p = points[idx];
            positions[i * 3] = p.x;
            positions[i * 3 + 1] = p.y;
            positions[i * 3 + 2] = p.z;
            sizes[i] = 0.015 + Math.random() * 0.015;
            const color = new THREE.Color().setHSL(0.1 + Math.random() * 0.1, 1, 0.6);
            colors[i * 3] = color.r;
            colors[i * 3 + 1] = color.g;
            colors[i * 3 + 2] = color.b;
        }
        
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geo.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
        geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        
        const mat = new THREE.PointsMaterial({
            size: 0.025, vertexColors: true, transparent: true, opacity: 0.7,
            sizeAttenuation: true, toneMapped: false
        });
        
        const particles = new THREE.Points(geo, mat);
        particles.userData = { life: 1.0, maxLife: 1.5, initialOpacity: 0.7 };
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
                    line.material.size = progress * 0.03;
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

    /**
     * Aktualizuje laser aiming reticle
     */
    updateLaserAim(x, y, visible) {
        this.currentAim = { x, y, visible };
        
        if (this.laserDot && this.laserRing && this.laserBeam) {
            this.laserDot.visible = visible;
            this.laserRing.visible = visible;
            this.laserBeam.visible = visible;
            
            if (visible) {
                // Position on board surface
                const z = this.BOARD_THICKNESS / 2 + 0.002;
                this.laserDot.position.set(x, y, z);
                this.laserRing.position.set(x, y, z);
                
                // Animate ring
                const time = performance.now() * 0.003;
                const scale = 1 + Math.sin(time) * 0.3;
                this.laserRing.scale.setScalar(scale);
                this.laserRing.material.opacity = 0.3 + Math.sin(time * 2) * 0.15;
                
                // Laser beam from player position to board
                const beamGeo = this.laserBeam.geometry;
                const positions = beamGeo.attributes.position.array;
                positions[0] = 0; positions[1] = 1.73; positions[2] = 2.37; // Player eye approx
                positions[3] = x; positions[4] = y; positions[5] = -this.BOARD_THICKNESS / 2; // Board
                beamGeo.attributes.position.needsUpdate = true;
            }
        }
    }

    animate() {
        this.animationId = requestAnimationFrame(this.animate.bind(this));
        
        const deltaTime = this._clock.getDelta();
        
        // Animate accent lights
        const time = this._clock.elapsedTime;
        this.accentLights.forEach((light, i) => {
            light.intensity = 0.4 + Math.sin(time * 2 + i * Math.PI) * 0.25;
        });
        
        // Subtle board breathing
        if (this.dartboard) {
            this.dartboard.rotation.y = Math.PI + Math.sin(time * 0.15) * 0.003;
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

    clearDarts() {
        this.darts.forEach(dart => { this.dartboard.remove(dart); this.disposeDart(dart); });
        this.darts = [];
    }

    clearTrajectories() {
        this.trajectoryLines.forEach(line => { this.scene.remove(line); line.geometry.dispose(); line.material.dispose(); });
        this.trajectoryLines = [];
    }

    setDefaultView() {
        this.camera.position.set(0, 1.73, 2.8);
        this.camera.lookAt(0, 1.73, 0);
    }

    dispose() {
        if (this.animationId) cancelAnimationFrame(this.animationId);
        this.clearDarts();
        this.clearTrajectories();
        if (this.renderer) this.renderer.dispose();
        window.removeEventListener('resize', this.onResize.bind(this));
        this.scene.traverse(obj => {
            if (obj.geometry) obj.geometry.dispose();
            if (obj.material) {
                if (Array.isArray(obj.material)) obj.material.forEach(m => m.dispose());
                else obj.material.dispose();
            }
        });
    }
}

/**
 * Získa sektor z 3D pozície
 */
export function getSectorFromPosition(x, y) {
    const radius = Math.hypot(x, y);
    const angle = Math.atan2(x, -y);
    const angleDeg = (angle * 180 / Math.PI + 360) % 360;
    const SECTORS = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
    const sectorIndex = Math.floor((angleDeg + 9) / 18) % 20;
    return { sector: SECTORS[sectorIndex], radius, angle: angleDeg, angleRad: angle };
}