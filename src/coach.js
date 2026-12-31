/**
 * AETHER Darts - AI Biomechanický Tréner (Multi-language)
 * Analýza hodu, coaching tipy, štatistiky, checkout poradenstvo, AI Bot
 */

import { BiomechanicsAnalyzer, AIBot } from './physics.js';

// Multi-language translations
export const TRANSLATIONS = {
    sk: {
        // UI
        'app.title': 'AETHER Darts: 3D Tréner Šípok',
        'app.titleShort': 'AETHER DARTS',
        'app.subtitle': '3D Tréner Šípok',
        'ui.gameMode': 'Herný režim:',
        'ui.score': 'Skóre:',
        'ui.darts': 'šípov',
        'ui.dartboard': '3D Šípková Terč',
        'ui.aiCoach': 'AI Biomechanický Tréner',
        'ui.trajectory': 'Live Trajektória & Lakťový Obluk',
        'ui.coachingTips': 'Tréningové Tipy',
        'ui.stats': 'Štatistiky',
        'ui.history': 'História Ťahov',
        'ui.loading': 'Načítavanie 3D terče...',
        'ui.throwMouse': 'HODIŤ (Myš/Dotyk)',
        'ui.firstThrow': 'Pripojte senzor alebo použite myš pre prvý hod. Po 3 hodoch sa zobrazia tipy.',
        'ui.noTurns': 'Žiadne ťahy ešte.',
        'ui.language': 'Jazyk',
        'ui.enableAudio': 'Kliknite pre zapnutie zvuku',
        'footer.text': 'AETHER Darts: 3D Tréner Šípok | Vyvinuté s ❤️ pre šípkových nadšencov',
        
        // Hardware
        'hardware.title': '🔧 Hardvér',
        'hardware.selectPort': 'Vybrať COM port / Pripojiť prijímač',
        'hardware.reconnect': 'Znovu pripojiť',
        'hardware.calibrate': 'Kalibrovať stred',
        'hardware.drift': 'Drift (Horizontálny cieľ)',
        'hardware.pitch': 'Pitch (Vertikálny cieľ)',
        'hardware.releaseThreshold': 'Release Threshold',
        'hardware.disconnected': 'ODPOJENÝ',
        
        // Telemetry
        'telemetry.yaw': 'Uhol ruky (Yaw)',
        'telemetry.pitch': 'Naklonenie (Pitch)',
        'telemetry.speed': 'Rýchlosť zjavu',
        'telemetry.drift': 'Drift lakťa',
        
        // Legend
        'legend.ideal': 'Ideálna trajektória',
        'legend.yours': 'Tvoja trajektória',
        'legend.elbow': 'Lakťový obluk',
        
        // Stats
        'stats.avgScore': 'Priemerná Bodka',
        'stats.accuracy': 'Presnosť',
        'stats.bestCheckout': 'Najlepší Checkout',
        'stats.gamesPlayed': 'Hrávané Hry',
        
        // Game Modes
        'mode.501': '501 (Double Out)',
        'mode.301': '301 (Double Out)',
        'mode.aroundClock': 'Tréning okolo hodín',
        'mode.free': 'Voľný tréning',
        'mode.aiBot': 'Zápas proti AI Botovi (501)',
        'mode.multiplayer': 'Multiplayer Online (501)',
        
        // Languages
        'lang.sk': 'Slovenčina',
        'lang.en': 'English',
        'lang.de': 'Deutsch',
        'lang.es': 'Español',
        'lang.fr': 'Français',
        
        // Multiplayer
        'mp.lobbyTitle': '🌐 Multiplayer Online Lobby',
        'mp.matchmaking': '🎯 Nájsť súpera podľa úrovne',
        'mp.privateRoom': '🔒 Súkromná hra s kódom',
        'mp.yourSkill': 'Tvoja úroveň:',
        'mp.calculating': 'Vypočítava sa...',
        'mp.findMatch': '🔍 Hľadať zápas',
        'mp.searching': 'Hľadám súpera...',
        'mp.cancelSearch': 'Zrušiť hľadanie',
        'mp.matchFound': '✅ Zápas nájdený!',
        'mp.accept': 'Prijať zápas',
        'mp.createRoom': '➕ Vytvoriť miestnosť',
        'mp.joinRoom': 'Pripojiť sa',
        'mp.roomCreated': 'Miestnosť vytvorená',
        'mp.shareCode': 'Zdieľaj tento kód s priateľom',
        'mp.waitingPlayer': 'Čaká sa na druhého hráča...',
        'mp.playerJoined': 'Hráč pripojený! Pripravené na štart.',
        'mp.leaveRoom': 'Opustiť miestnosť',
        'mp.yourTurn': 'Tvoj ťah',
        'mp.connected': 'Pripojený',
        'mp.forfeit': '🏳️ Odovzdať',
        
        // AI Bot
        'ai.selectDifficulty': '🤖 Vyber obtiažnosť AI Bota',
        'ai.beginner': 'Začiatočník',
        'ai.beginnerDesc': 'Priemerná bodka 30-40, občasné chyby, pomalší checkout',
        'ai.intermediate': 'Pokročilý',
        'ai.intermediateDesc': 'Priemerná bodka 50-70, stabilné hody, dobré checkouty',
        'ai.pro': 'Profesionál',
        'ai.proDesc': 'Priemerná bodka 80+, vysoko presné, 9-dart potential',
        
        // Coaching tips (will be translated dynamically)
        'coaching.speedHigh': 'Príliš Rýchly Hod',
        'coaching.speedHighDesc': 'Tvoja rýchlosť {speed} m/s je nad optimálnych {optimal} m/s. Zameraj sa na plynulý, kontrolovaný zjav bez násilného rýchlenia.',
        'coaching.speedLow': 'Príliš Pomalý Hod',
        'coaching.speedLowDesc': 'Rýchlosť {speed} m/s je pod optimálnym. Zvýš rýchlosť pažie ramenom a používaj viac peristaltického pohybu dlane.',
        'coaching.speedOptimal': 'Optimálna Rýchlosť',
        'coaching.speedOptimalDesc': 'Rýchlosť {speed} m/s je v ideálnom rozsahu. Udržuj tento tempo.',
        'coaching.pitchHigh': 'Príliš Vysoký Uhol Uvoľnenia',
        'coaching.pitchHighDesc': 'Uvoľňuješ šíp pod uhlom {angle}°. Skús uvoľniť nižšie (cca {optimal}°) pre stabilnejšiu trajektóriu.',
        'coaching.pitchLow': 'Príliš Nízky Uhol Uvoľnenia',
        'coaching.pitchLowDesc': 'Uhol {angle}° je príliš plochý. Zvýš ruku pri uvoľnení - šíp potrebuje mieriť výšku pre optimálnu parabolickú dráhu.',
        'coaching.driftCritical': 'Kritický Drift Lakťa',
        'coaching.driftCriticalDesc': 'Tvoj lakť sa posúva o {drift}° {direction}. Upevni lakť v jednom bode - predstav si, že držíš zavesku u tela. To je KĽÚČOVÉ pre presnosť!',
        'coaching.driftWarning': 'Mierny Drift Lakťa',
        'coaching.driftWarningDesc': 'Lakť sa posúva o {drift}°. Cviči pred zrkadlom: lakť musí zostávať pevne u tela počas celého hodu.',
        'coaching.driftGood': 'Výborná Stabilita Lakťa',
        'coaching.driftGoodDesc': 'Drift lakťa je len {drift}°. Tvoja horná končatina je pevne upevnená - to je základ presnosti!',
        'coaching.yawOff': 'Odchýlka Vodorovnej Rovnky',
        'coaching.yawOffDesc': 'Cieľuješ {angle}° {direction} od stredu. Over pozíciu stojiska a zarovnaj dominátne oko s cieľom.',
        'coaching.missBoard': 'Šíp Netrafil Terč',
        'coaching.missBoardDesc': 'Skús zamerať na stred terča (T20) a uvoľni šíp smierne do stredu. Over aj vzdialenosť od očiária (2.37 m).',
        'coaching.inconsistent': 'Nekonzistentné Hody',
        'coaching.inconsistentDesc': 'Tvoje hody majú veľkú rozptýlenosť ({variance} bodov). Zameraj sa na opakovateľnú rutinu: rovnaké stojisko, rovnaký zrak, rovnaké uvoľnenie.',
        'coaching.checkout': 'Checkout {score}!',
        'coaching.checkoutDesc': 'Odporúčaný finish: {checkout}. {dartsMsg}',
    },
    en: {
        'app.title': 'AETHER Darts: 3D Darts Coach',
        'app.titleShort': 'AETHER DARTS',
        'app.subtitle': '3D Darts Coach',
        'ui.gameMode': 'Game Mode:',
        'ui.score': 'Score:',
        'ui.darts': 'darts',
        'ui.dartboard': '3D Dartboard',
        'ui.aiCoach': 'AI Biomechanics Coach',
        'ui.trajectory': 'Live Trajectory & Elbow Arc',
        'ui.coachingTips': 'Coaching Tips',
        'ui.stats': 'Statistics',
        'ui.history': 'Turn History',
        'ui.loading': 'Loading 3D dartboard...',
        'ui.throwMouse': 'THROW (Mouse/Touch)',
        'ui.firstThrow': 'Connect sensor or use mouse for first throw. Tips appear after 3 darts.',
        'ui.noTurns': 'No turns yet.',
        'ui.language': 'Language',
        'ui.enableAudio': 'Click to enable audio',
        'footer.text': 'AETHER Darts: 3D Darts Coach | Developed with ❤️ for darts enthusiasts',
        'hardware.title': '🔧 Hardware',
        'hardware.selectPort': 'Select COM Port / Connect Receiver',
        'hardware.reconnect': 'Reconnect',
        'hardware.calibrate': 'Calibrate Center',
        'hardware.drift': 'Drift (Horizontal Aim)',
        'hardware.pitch': 'Pitch (Vertical Aim)',
        'hardware.releaseThreshold': 'Release Threshold',
        'hardware.disconnected': 'DISCONNECTED',
        'telemetry.yaw': 'Hand Angle (Yaw)',
        'telemetry.pitch': 'Tilt (Pitch)',
        'telemetry.speed': 'Release Speed',
        'telemetry.drift': 'Elbow Drift',
        'legend.ideal': 'Ideal Trajectory',
        'legend.yours': 'Your Trajectory',
        'legend.elbow': 'Elbow Arc',
        'stats.avgScore': 'Avg Score',
        'stats.accuracy': 'Accuracy',
        'stats.bestCheckout': 'Best Checkout',
        'stats.gamesPlayed': 'Games Played',
        'mode.501': '501 (Double Out)',
        'mode.301': '301 (Double Out)',
        'mode.aroundClock': 'Around the Clock',
        'mode.free': 'Free Practice',
        'mode.aiBot': 'Match vs AI Bot (501)',
        'mode.multiplayer': 'Multiplayer Online (501)',
        'lang.sk': 'Slovenčina',
        'lang.en': 'English',
        'lang.de': 'Deutsch',
        'lang.es': 'Español',
        'lang.fr': 'Français',
        'mp.lobbyTitle': '🌐 Multiplayer Online Lobby',
        'mp.matchmaking': '🎯 Find Match by Skill',
        'mp.privateRoom': '🔒 Private Room with Code',
        'mp.yourSkill': 'Your Skill:',
        'mp.calculating': 'Calculating...',
        'mp.findMatch': '🔍 Find Match',
        'mp.searching': 'Searching for opponent...',
        'mp.cancelSearch': 'Cancel Search',
        'mp.matchFound': '✅ Match Found!',
        'mp.accept': 'Accept Match',
        'mp.createRoom': '➕ Create Room',
        'mp.joinRoom': 'Join Room',
        'mp.roomCreated': 'Room Created',
        'mp.shareCode': 'Share this code with a friend',
        'mp.waitingPlayer': 'Waiting for another player...',
        'mp.playerJoined': 'Player joined! Ready to start.',
        'mp.leaveRoom': 'Leave Room',
        'mp.yourTurn': 'Your Turn',
        'mp.connected': 'Connected',
        'mp.forfeit': '🏳️ Forfeit',
        'ai.selectDifficulty': '🤖 Select AI Bot Difficulty',
        'ai.beginner': 'Beginner',
        'ai.beginnerDesc': 'Avg 30-40, occasional mistakes, slower checkout',
        'ai.intermediate': 'Intermediate',
        'ai.intermediateDesc': 'Avg 50-70, stable throws, good checkouts',
        'ai.pro': 'Professional',
        'ai.proDesc': 'Avg 80+, high precision, 9-dart potential',
        'coaching.speedHigh': 'Too Fast Throw',
        'coaching.speedHighDesc': 'Your speed {speed} m/s is above optimal {optimal} m/s. Focus on smooth, controlled release without forced acceleration.',
        'coaching.speedLow': 'Too Slow Throw',
        'coaching.speedLowDesc': 'Speed {speed} m/s is below optimal. Increase arm speed and use more wrist action.',
        'coaching.speedOptimal': 'Optimal Speed',
        'coaching.speedOptimalDesc': 'Speed {speed} m/s is in ideal range. Maintain this tempo.',
        'coaching.pitchHigh': 'Release Angle Too High',
        'coaching.pitchHighDesc': 'You release at {angle}°. Try lower (around {optimal}°) for more stable trajectory.',
        'coaching.pitchLow': 'Release Angle Too Low',
        'coaching.pitchLowDesc': 'Angle {angle}° is too flat. Raise arm at release - dart needs height for optimal parabola.',
        'coaching.driftCritical': 'Critical Elbow Drift',
        'coaching.driftCriticalDesc': 'Your elbow drifts {drift}° {direction}. Lock elbow to body - imagine holding a curtain. This is KEY for accuracy!',
        'coaching.driftWarning': 'Minor Elbow Drift',
        'coaching.driftWarningDesc': 'Elbow drifts {drift}°. Practice in mirror: elbow must stay fixed to body throughout throw.',
        'coaching.driftGood': 'Excellent Elbow Stability',
        'coaching.driftGoodDesc': 'Elbow drift only {drift}°. Your upper arm is rock solid - that\'s the foundation of accuracy!',
        'coaching.yawOff': 'Horizontal Alignment Off',
        'coaching.yawOffDesc': 'Aiming {angle}° {direction} of center. Check stance and align dominant eye with target.',
        'coaching.missBoard': 'Missed Board',
        'coaching.missBoardDesc': 'Aim for board center (T20) and release toward center. Check 2.37m distance and release height.',
        'coaching.inconsistent': 'Inconsistent Throws',
        'coaching.inconsistentDesc': 'Your throws have high variance ({variance} pts). Focus on repeatable routine: same stance, same sight, same release.',
        'coaching.checkout': 'Checkout {score}!',
        'coaching.checkoutDesc': 'Recommended finish: {checkout}. {dartsMsg}',
    },
    de: {
        'app.title': 'AETHER Darts: 3D Darts Trainer',
        'app.titleShort': 'AETHER DARTS',
        'app.subtitle': '3D Darts Trainer',
        'ui.gameMode': 'Spielmodus:',
        'ui.score': 'Punktzahl:',
        'ui.darts': 'Pfeile',
        'ui.dartboard': '3D Dartscheibe',
        'ui.aiCoach': 'KI-Biomechanik Trainer',
        'ui.trajectory': 'Live Flugbahn & Ellenbogenbogen',
        'ui.coachingTips': 'Trainings-Tipps',
        'ui.stats': 'Statistiken',
        'ui.history': 'Wurf-Historie',
        'ui.loading': 'Lade 3D Dartscheibe...',
        'ui.throwMouse': 'WERFEN (Maus/Touch)',
        'ui.firstThrow': 'Verbinden Sie Sensor oder nutzen Sie Maus für ersten Wurf. Tipps nach 3 Würfen.',
        'ui.noTurns': 'Noch keine Würfe.',
        'ui.language': 'Sprache',
        'ui.enableAudio': 'Klicken für Ton',
        'footer.text': 'AETHER Darts: 3D Darts Trainer | Entwickelt mit ❤️ für Dart-Enthusiasten',
        'hardware.title': '🔧 Hardware',
        'hardware.selectPort': 'COM-Port wählen / Empfänger verbinden',
        'hardware.reconnect': 'Erneut verbinden',
        'hardware.calibrate': 'Mitte kalibrieren',
        'hardware.drift': 'Drift (Horizontale Zielerfassung)',
        'hardware.pitch': 'Pitch (Vertikale Zielerfassung)',
        'hardware.releaseThreshold': 'Release-Schwelle',
        'hardware.disconnected': 'GETRENNT',
        'telemetry.yaw': 'Handwinkel (Yaw)',
        'telemetry.pitch': 'Neigung (Pitch)',
        'telemetry.speed': 'Wurfgeschwindigkeit',
        'telemetry.drift': 'Ellenbogen-Drift',
        'legend.ideal': 'Ideale Flugbahn',
        'legend.yours': 'Deine Flugbahn',
        'legend.elbow': 'Ellenbogenbogen',
        'stats.avgScore': 'Ø Punktzahl',
        'stats.accuracy': 'Genauigkeit',
        'stats.bestCheckout': 'Bester Checkout',
        'stats.gamesPlayed': 'Gespielte Spiele',
        'mode.501': '501 (Double Out)',
        'mode.301': '301 (Double Out)',
        'mode.aroundClock': 'Around the Clock',
        'mode.free': 'Freies Training',
        'mode.aiBot': 'Match gegen KI-Bot (501)',
        'mode.multiplayer': 'Multiplayer Online (501)',
        'lang.sk': 'Slowakisch',
        'lang.en': 'Englisch',
        'lang.de': 'Deutsch',
        'lang.es': 'Spanisch',
        'lang.fr': 'Französisch',
        'mp.lobbyTitle': '🌐 Multiplayer Online Lobby',
        'mp.matchmaking': '🎯 Gegner nach Skill finden',
        'mp.privateRoom': '🔒 Privates Spiel mit Code',
        'mp.yourSkill': 'Dein Skill:',
        'mp.calculating': 'Wird berechnet...',
        'mp.findMatch': '🔍 Match suchen',
        'mp.searching': 'Suche Gegner...',
        'mp.cancelSearch': 'Suche abbrechen',
        'mp.matchFound': '✅ Match gefunden!',
        'mp.accept': 'Match annehmen',
        'mp.createRoom': '➕ Raum erstellen',
        'mp.joinRoom': 'Raum betreten',
        'mp.roomCreated': 'Raum erstellt',
        'mp.shareCode': 'Teile diesen Code mit einem Freund',
        'mp.waitingPlayer': 'Warte auf zweiten Spieler...',
        'mp.playerJoined': 'Spieler beigetreten! Bereit zum Start.',
        'mp.leaveRoom': 'Raum verlassen',
        'mp.yourTurn': 'Dein Zug',
        'mp.connected': 'Verbunden',
        'mp.forfeit': '🏳️ Aufgeben',
        'ai.selectDifficulty': '🤖 KI-Schwierigkeit wählen',
        'ai.beginner': 'Anfänger',
        'ai.beginnerDesc': 'Ø 30-40, gelegentliche Fehler, langsamer Checkout',
        'ai.intermediate': 'Fortgeschritten',
        'ai.intermediateDesc': 'Ø 50-70, stabile Würfe, gute Checkouts',
        'ai.pro': 'Profi',
        'ai.proDesc': 'Ø 80+, hohe Präzision, 9-Dart Potential',
        'coaching.speedHigh': 'Wurf zu schnell',
        'coaching.speedHighDesc': 'Deine Geschwindigkeit {speed} m/s liegt über dem Optimalen {optimal} m/s. Konzentriere dich auf flüssigen, kontrollierten Release ohne forcierte Beschleunigung.',
        'coaching.speedLow': 'Wurf zu langsam',
        'coaching.speedLowDesc': 'Geschwindigkeit {speed} m/s liegt unter Optimalem. Erhöhe Armspeed und nutze mehr Handgelenkaktion.',
        'coaching.speedOptimal': 'Optimale Geschwindigkeit',
        'coaching.speedOptimalDesc': 'Geschwindigkeit {speed} m/s ist im idealen Bereich. Behalte dieses Tempo bei.',
        'coaching.pitchHigh': 'Release-Winkel zu hoch',
        'coaching.pitchHighDesc': 'Du löst bei {angle}°. Versuche niedriger (ca. {optimal}°) für stabilere Flugbahn.',
        'coaching.pitchLow': 'Release-Winkel zu niedrig',
        'coaching.pitchLowDesc': 'Winkel {angle}° ist zu flach. Hebe Arm beim Release - Pfeil braucht Höhe für optimale Parabel.',
        'coaching.driftCritical': 'Kritischer Ellenbogen-Drift',
        'coaching.driftCriticalDesc': 'Dein Ellenbogen driftet {drift}° {direction}. Fixiere Ellenbogen am Körper - stell dir vor du hältst einen Vorhang. Das ist SCHLÜSSEL für Präzision!',
        'coaching.driftWarning': 'Leichter Ellenbogen-Drift',
        'coaching.driftWarningDesc': 'Ellenbogen driftet {drift}°. Übe vor Spiegel: Ellenbogen muss fest am Körper bleiben während des ganzen Wurfs.',
        'coaching.driftGood': 'Exzellente Ellenbogen-Stabilität',
        'coaching.driftGoodDesc': 'Ellenbogen-Drift nur {drift}°. Dein Oberarm ist bombenfest - das ist die Basis für Präzision!',
        'coaching.yawOff': 'Horizontale Ausrichtung abweichend',
        'coaching.yawOffDesc': 'Zielst {angle}° {direction} neben der Mitte. Prüfe Stand und richte dominantes Auge auf Ziel aus.',
        'coaching.missBoard': 'Scheibe verfehlt',
        'coaching.missBoardDesc': 'Ziele auf Scheibenmitte (T20) und löse in Richtung Mitte. Prüfe 2,37m Abstand und Loslasshöhe.',
        'coaching.inconsistent': 'Inkonsistente Würfe',
        'coaching.inconsistentDesc': 'Deine Würfe haben hohe Varianz ({variance} Pkt). Konzentriere dich auf wiederholbare Routine: gleicher Stand, gleiche Visierung, gleicher Release.',
        'coaching.checkout': 'Checkout {score}!',
        'coaching.checkoutDesc': 'Empfohlener Finish: {checkout}. {dartsMsg}',
    },
    es: {
        'app.title': 'AETHER Darts: Entrenador 3D de Dardos',
        'app.titleShort': 'AETHER DARTS',
        'app.subtitle': 'Entrenador 3D de Dardos',
        'ui.gameMode': 'Modo de Juego:',
        'ui.score': 'Puntuación:',
        'ui.darts': 'dardos',
        'ui.dartboard': 'Diana 3D',
        'ui.aiCoach': 'Entrenador Biomecánico IA',
        'ui.trajectory': 'Trayectoria en Vivo & Arco del Codo',
        'ui.coachingTips': 'Consejos de Entrenamiento',
        'ui.stats': 'Estadísticas',
        'ui.history': 'Historial de Turnos',
        'ui.loading': 'Cargando diana 3D...',
        'ui.throwMouse': 'LANZAR (Ratón/Táctil)',
        'ui.firstThrow': 'Conecte sensor o use ratón para primer lanzamiento. Consejos tras 3 dardos.',
        'ui.noTurns': 'Sin turnos aún.',
        'ui.language': 'Idioma',
        'ui.enableAudio': 'Click para activar audio',
        'footer.text': 'AETHER Darts: Entrenador 3D de Dardos | Desarrollado con ❤️ para entusiastas de los dardos',
        'hardware.title': '🔧 Hardware',
        'hardware.selectPort': 'Seleccionar Puerto COM / Conectar Receptor',
        'hardware.reconnect': 'Reconectar',
        'hardware.calibrate': 'Calibrar Centro',
        'hardware.drift': 'Deriva (Mira Horizontal)',
        'hardware.pitch': 'Inclinación (Mira Vertical)',
        'hardware.releaseThreshold': 'Umbral de Liberación',
        'hardware.disconnected': 'DESCONECTADO',
        'telemetry.yaw': 'Ángulo Mano (Yaw)',
        'telemetry.pitch': 'Inclinación (Pitch)',
        'telemetry.speed': 'Velocidad Liberación',
        'telemetry.drift': 'Deriva Codo',
        'legend.ideal': 'Trayectoria Ideal',
        'legend.yours': 'Tu Trayectoria',
        'legend.elbow': 'Arco Codo',
        'stats.avgScore': 'Puntuación Media',
        'stats.accuracy': 'Precisión',
        'stats.bestCheckout': 'Mejor Checkout',
        'stats.gamesPlayed': 'Partidas Jugadas',
        'mode.501': '501 (Double Out)',
        'mode.301': '301 (Double Out)',
        'mode.aroundClock': 'Alrededor del Reloj',
        'mode.free': 'Práctica Libre',
        'mode.aiBot': 'Partido vs Bot IA (501)',
        'mode.multiplayer': 'Multijugador Online (501)',
        'lang.sk': 'Eslovaco',
        'lang.en': 'Inglés',
        'lang.de': 'Alemán',
        'lang.es': 'Español',
        'lang.fr': 'Francés',
        'mp.lobbyTitle': '🌐 Lobby Multijugador Online',
        'mp.matchmaking': '🎯 Buscar Rival por Nivel',
        'mp.privateRoom': '🔒 Sala Privada con Código',
        'mp.yourSkill': 'Tu Nivel:',
        'mp.calculating': 'Calculando...',
        'mp.findMatch': '🔍 Buscar Partida',
        'mp.searching': 'Buscando oponente...',
        'mp.cancelSearch': 'Cancelar búsqueda',
        'mp.matchFound': '✅ ¡Partida Encontrada!',
        'mp.accept': 'Aceptar Partida',
        'mp.createRoom': '➕ Crear Sala',
        'mp.joinRoom': 'Unirse a Sala',
        'mp.roomCreated': 'Sala Creada',
        'mp.shareCode': 'Comparte este código con un amigo',
        'mp.waitingPlayer': 'Esperando otro jugador...',
        'mp.playerJoined': '¡Jugador unido! Listo para empezar.',
        'mp.leaveRoom': 'Salir de Sala',
        'mp.yourTurn': 'Tu Turno',
        'mp.connected': 'Conectado',
        'mp.forfeit': '🏳️ Rendirse',
        'ai.selectDifficulty': '🤖 Seleccionar Dificultad Bot IA',
        'ai.beginner': 'Principiante',
        'ai.beginnerDesc': 'Media 30-40, errores ocasionales, checkout lento',
        'ai.intermediate': 'Intermedio',
        'ai.intermediateDesc': 'Media 50-70, lanzamientos estables, buenos checkouts',
        'ai.pro': 'Profesional',
        'ai.proDesc': 'Media 80+, alta precisión, potencial 9 dardos',
        'coaching.speedHigh': 'Lanzamiento Demasiado Rápido',
        'coaching.speedHighDesc': 'Tu velocidad {speed} m/s supera la óptima {optimal} m/s. Concéntrate en liberación fluida y controlada sin aceleración forzada.',
        'coaching.speedLow': 'Lanzamiento Demasiado Lento',
        'coaching.speedLowDesc': 'Velocidad {speed} m/s por debajo de óptima. Aumenta velocidad del brazo y usa más acción de muñeca.',
        'coaching.speedOptimal': 'Velocidad Óptima',
        'coaching.speedOptimalDesc': 'Velocidad {speed} m/s en rango ideal. Mantén este tempo.',
        'coaching.pitchHigh': 'Ángulo de Liberación Muy Alto',
        'coaching.pitchHighDesc': 'Liberas a {angle}°. Intenta más bajo (unos {optimal}°) para trayectoria más estable.',
        'coaching.pitchLow': 'Ángulo de Liberación Muy Bajo',
        'coaching.pitchLowDesc': 'Ángulo {angle}° demasiado plano. Sube el brazo al soltar - el dardo necesita altura para parábola óptima.',
        'coaching.driftCritical': 'Deriva Crítica del Codo',
        'coaching.driftCriticalDesc': 'Tu codo deriva {drift}° {direction}. Fija el codo al cuerpo - imagina que sostienes una cortina. ¡Es CLAVE para la precisión!',
        'coaching.driftWarning': 'Deriva Leve del Codo',
        'coaching.driftWarningDesc': 'El codo deriva {drift}°. Practica frente al espejo: el codo debe quedar fijo al cuerpo durante todo el lanzamiento.',
        'coaching.driftGood': 'Excelente Estabilidad del Codo',
        'coaching.driftGoodDesc': 'Deriva del codo solo {drift}°. Tu brazo superior es sólido - ¡esa es la base de la precisión!',
        'coaching.yawOff': 'Alineación Horizontal Desviada',
        'coaching.yawOffDesc': 'Apuntas {angle}° {direction} del centro. Verifica postura y alinea ojo dominante con objetivo.',
        'coaching.missBoard': 'Diana Fallada',
        'coaching.missBoardDesc': 'Apunta al centro (T20) y suelta hacia el centro. Verifica distancia 2,37m y altura de liberación.',
        'coaching.inconsistent': 'Lanzamientos Inconsistentes',
        'coaching.inconsistentDesc': 'Tus lanzamientos tienen alta varianza ({variance} pts). Enfócate en rutina repetible: misma postura, misma mira, mismo release.',
        'coaching.checkout': '¡Checkout {score}!',
        'coaching.checkoutDesc': 'Finish recomendado: {checkout}. {dartsMsg}',
    },
    fr: {
        'app.title': 'AETHER Darts: Entraîneur 3D de Fléchettes',
        'app.titleShort': 'AETHER DARTS',
        'app.subtitle': 'Entraîneur 3D de Fléchettes',
        'ui.gameMode': 'Mode de Jeu:',
        'ui.score': 'Score:',
        'ui.darts': 'fléchettes',
        'ui.dartboard': 'Cible 3D',
        'ui.aiCoach': 'Entraîneur Biomécanique IA',
        'ui.trajectory': 'Trajectoire Live & Arc du Coude',
        'ui.coachingTips': 'Conseils d\'Entraînement',
        'ui.stats': 'Statistiques',
        'ui.history': 'Historique des Tours',
        'ui.loading': 'Chargement cible 3D...',
        'ui.throwMouse': 'LANCER (Souris/Tactile)',
        'ui.firstThrow': 'Connectez capteur ou utilisez souris pour premier lancer. Conseils après 3 fléchettes.',
        'ui.noTurns': 'Aucun tour pour l\'instant.',
        'ui.language': 'Langue',
        'ui.enableAudio': 'Cliquer pour activer le son',
        'footer.text': 'AETHER Darts: Entraîneur 3D de Fléchettes | Développé avec ❤️ pour passionnés de fléchettes',
        'hardware.title': '🔧 Matériel',
        'hardware.selectPort': 'Choisir Port COM / Connecter Récepteur',
        'hardware.reconnect': 'Reconnecter',
        'hardware.calibrate': 'Calibrer Centre',
        'hardware.drift': 'Dérive (Visée Horizontale)',
        'hardware.pitch': 'Tangage (Visée Verticale)',
        'hardware.releaseThreshold': 'Seuil de Lâcher',
        'hardware.disconnected': 'DÉCONNECTÉ',
        'telemetry.yaw': 'Angle Main (Yaw)',
        'telemetry.pitch': 'Inclinaison (Pitch)',
        'telemetry.speed': 'Vitesse Lâcher',
        'telemetry.drift': 'Dérive Coude',
        'legend.ideal': 'Trajectoire Idéale',
        'legend.yours': 'Votre Trajectoire',
        'legend.elbow': 'Arc Coude',
        'stats.avgScore': 'Score Moyen',
        'stats.accuracy': 'Précision',
        'stats.bestCheckout': 'Meilleur Checkout',
        'stats.gamesPlayed': 'Parties Jouées',
        'mode.501': '501 (Double Out)',
        'mode.301': '301 (Double Out)',
        'mode.aroundClock': 'Autour de l\'Horloge',
        'mode.free': 'Entraînement Libre',
        'mode.aiBot': 'Match vs Bot IA (501)',
        'mode.multiplayer': 'Multijoueur En Ligne (501)',
        'lang.sk': 'Slovaque',
        'lang.en': 'Anglais',
        'lang.de': 'Allemand',
        'lang.es': 'Espagnol',
        'lang.fr': 'Français',
        'mp.lobbyTitle': '🌐 Lobby Multijoueur En Ligne',
        'mp.matchmaking': '🎯 Trouver Adversaire par Niveau',
        'mp.privateRoom': '🔒 Partie Privée avec Code',
        'mp.yourSkill': 'Votre Niveau:',
        'mp.calculating': 'Calcul en cours...',
        'mp.findMatch': '🔍 Trouver Match',
        'mp.searching': 'Recherche adversaire...',
        'mp.cancelSearch': 'Annuler la recherche',
        'mp.matchFound': '✅ Match Trouvé!',
        'mp.accept': 'Accepter Match',
        'mp.createRoom': '➕ Créer Salon',
        'mp.joinRoom': 'Rejoindre Salon',
        'mp.roomCreated': 'Salon Créé',
        'mp.shareCode': 'Partagez ce code avec un ami',
        'mp.waitingPlayer': 'En attente d\'un autre joueur...',
        'mp.playerJoined': 'Joueur connecté! Prêt à commencer.',
        'mp.leaveRoom': 'Quitter Salon',
        'mp.yourTurn': 'Votre Tour',
        'mp.connected': 'Connecté',
        'mp.forfeit': '🏳️ Abandonner',
        'ai.selectDifficulty': '🤖 Choisir Difficulté Bot IA',
        'ai.beginner': 'Débutant',
        'ai.beginnerDesc': 'Moyenne 30-40, erreurs occasionnelles, checkout lent',
        'ai.intermediate': 'Intermédiaire',
        'ai.intermediateDesc': 'Moyenne 50-70, lancers stables, bons checkouts',
        'ai.pro': 'Professionnel',
        'ai.proDesc': 'Moyenne 80+, haute précision, potentiel 9 fléchettes',
        'coaching.speedHigh': 'Lancer Trop Rapide',
        'coaching.speedHighDesc': 'Votre vitesse {speed} m/s dépasse l\'optimale {optimal} m/s. Concentrez-vous sur un lâcher fluide et contrôlé sans accélération forcée.',
        'coaching.speedLow': 'Lancer Trop Lent',
        'coaching.speedLowDesc': 'Vitesse {speed} m/s en dessous de l\'optimale. Augmentez la vitesse du bras et utilisez plus d\'action du poignet.',
        'coaching.speedOptimal': 'Vitesse Optimale',
        'coaching.speedOptimalDesc': 'Vitesse {speed} m/s dans la plage idéale. Maintenez ce tempo.',
        'coaching.pitchHigh': 'Angle de Lâcher Trop Haut',
        'coaching.pitchHighDesc': 'Vous lâchez à {angle}°. Essayez plus bas (environ {optimal}°) pour une trajectoire plus stable.',
        'coaching.pitchLow': 'Angle de Lâcher Trop Bas',
        'coaching.pitchLowDesc': 'Angle {angle}° trop plat. Levez le bras au lâcher - la fléchette a besoin de hauteur pour une parabole optimale.',
        'coaching.driftCritical': 'Dérive Critique du Coude',
        'coaching.driftCriticalDesc': 'Votre coude dérive de {drift}° {direction}. Verrouillez le coude au corps - imaginez tenir un rideau. C\'est CLÉ pour la précision!',
        'coaching.driftWarning': 'Dérive Mineure du Coude',
        'coaching.driftWarningDesc': 'Le coude dérive de {drift}°. Entraînez-vous devant un miroir: le coude doit rester fixé au corps pendant tout le lancer.',
        'coaching.driftGood': 'Excellente Stabilité du Coude',
        'coaching.driftGoodDesc': 'Dérive du coude seulement {drift}°. Votre bras supérieur est solide - c\'est la base de la précision!',
        'coaching.yawOff': 'Alignement Horizontal Décalé',
        'coaching.yawOffDesc': 'Vous visez {angle}° {direction} du centre. Vérifiez la stance et alignez l\'œil dominant sur la cible.',
        'coaching.missBoard': 'Cible Manquée',
        'coaching.missBoardDesc': 'Visez le centre (T20) et lâchez vers le centre. Vérifiez distance 2,37m et hauteur de lâcher.',
        'coaching.inconsistent': 'Lancers Incohérents',
        'coaching.inconsistentDesc': 'Vos lancers ont une forte variance ({variance} pts). Concentrez-vous sur une routine répétable: même stance, même visée, même lâcher.',
        'coaching.checkout': 'Checkout {score}!',
        'coaching.checkoutDesc': 'Finish recommandé: {checkout}. {dartsMsg}',
    }
};

export class AetherCoach {
    constructor() {
        this.gameMode = '501';
        this.currentScore = 501;
        this.dartsInTurn = 3;
        this.turnScores = [];
        this.turnHistory = [];
        this.currentTurnThrows = [];
        
        // Language
        this.language = 'sk';
        
        // Stats
        this.stats = this.loadStats();
        
        // Config
        this.config = {
            tipsPerTurn: 3,
            maxHistoryLength: 50,
            optimalReleaseSpeed: 6.5,
            optimalPitch: 0.35,
            maxElbowDrift: 0.052,
        };
        
        // AI Bot
        this.aiBot = null;
        this.aiDifficulty = 'intermediate';
        this.aiTurnActive = false;
        
        // Callbacks
        this.onScoreUpdate = null;
        this.onTurnComplete = null;
        this.onGameWin = null;
        this.onBust = null;
        this.onCoachingTip = null;
        this.onStatsUpdate = null;
        this.onLanguageChange = null;
        this.onAiThrow = null;
    }

    setCallbacks(callbacks) {
        this.onScoreUpdate = callbacks.onScoreUpdate || null;
        this.onTurnComplete = callbacks.onTurnComplete || null;
        this.onGameWin = callbacks.onGameWin || null;
        this.onBust = callbacks.onBust || null;
        this.onCoachingTip = callbacks.onCoachingTip || null;
        this.onStatsUpdate = callbacks.onStatsUpdate || null;
        this.onLanguageChange = callbacks.onLanguageChange || null;
        this.onAiThrow = callbacks.onAiThrow || null;
    }

    // ============================================
    // LANGUAGE
    // ============================================
    
    setLanguage(lang) {
        if (TRANSLATIONS[lang]) {
            this.language = lang;
            localStorage.setItem('aether-darts-lang', lang);
            if (this.onLanguageChange) this.onLanguageChange(lang);
        }
    }

    getLanguage() {
        return this.language;
    }

    t(key, params = {}) {
        const dict = TRANSLATIONS[this.language] || TRANSLATIONS.sk;
        let text = dict[key] || TRANSLATIONS.sk[key] || key;
        
        // Replace parameters
        Object.entries(params).forEach(([k, v]) => {
            text = text.replace(new RegExp(`\\{${k}\\}`, 'g'), v);
        });
        
        return text;
    }

    // ============================================
    // GAME MODES
    // ============================================
    
    setGameMode(mode) {
        this.gameMode = mode;
        this.resetGame();
        
        // Initialize AI Bot if needed
        if (mode === 'ai-bot') {
            this.aiBot = new AIBot(this.aiDifficulty);
            this.aiTurnActive = false;
        } else {
            this.aiBot = null;
        }
    }

    setAiDifficulty(difficulty) {
        this.aiDifficulty = difficulty;
        if (this.aiBot) {
            this.aiBot.setDifficulty(difficulty);
        }
    }

    resetGame() {
        switch (this.gameMode) {
            case '501': this.currentScore = 501; break;
            case '301': this.currentScore = 301; break;
            case 'around-clock': this.currentScore = 1; break;
            case 'free': this.currentScore = 0; break;
            case 'ai-bot': this.currentScore = 501; break;
            case 'multiplayer': this.currentScore = 501; break;
        }
        this.dartsInTurn = 3;
        this.currentTurnThrows = [];
        
        if (this.onScoreUpdate) {
            this.onScoreUpdate(this.currentScore, this.dartsInTurn);
        }
    }

    // ============================================
    // THROW PROCESSING
    // ============================================
    
    processThrow(throwResult, throwParams) {
        const { score, sector, ring, multiplier } = throwResult;
        
        this.currentTurnThrows.push({
            score, sector, ring, multiplier,
            params: { ...throwParams },
            timestamp: Date.now()
        });
        
        this.dartsInTurn--;
        
        let result = {
            score, sector, ring, multiplier,
            dartsLeft: this.dartsInTurn,
            turnComplete: false,
            gameWon: false,
            bust: false,
            checkoutAdvice: null
        };
        
        switch (this.gameMode) {
            case '501':
            case '301':
            case 'ai-bot':
            case 'multiplayer':
                result = this.processX01(score, result);
                break;
            case 'around-clock':
                result = this.processAroundClock(sector, result);
                break;
            case 'free':
                result = this.processFree(score, result);
                break;
        }
        
        if (this.dartsInTurn === 0 || result.turnComplete) {
            this.generateCoachingTips();
            this.endTurn(result);
        }
        
        if (this.onScoreUpdate) {
            this.onScoreUpdate(this.currentScore, this.dartsInTurn);
        }
        
        return result;
    }

    processX01(score, result) {
        const newScore = this.currentScore - score;
        const lastThrow = this.currentTurnThrows[this.currentTurnThrows.length - 1];
        const isDouble = lastThrow.ring === 'double' || lastThrow.ring === 'bullseye';
        
        const isBust = newScore < 0 || newScore === 1 || (newScore === 0 && !isDouble);
        
        if (isBust) {
            this.currentScore = this.turnScores.length > 0 ? this.turnScores[this.turnScores.length - 1] : (this.gameMode === '501' ? 501 : 301);
            this.dartsInTurn = 0;
            result.bust = true;
            result.turnComplete = true;
            if (this.onBust) this.onBust(this.currentScore);
        } else if (newScore === 0) {
            this.currentScore = 0;
            result.gameWon = true;
            result.turnComplete = true;
            this.recordCheckout(this.turnScores.length > 0 ? this.turnScores[this.turnScores.length - 1] + score : score);
            if (this.onGameWin) this.onGameWin(this.turnScores.length + 1);
        } else {
            this.currentScore = newScore;
            result.checkoutAdvice = BiomechanicsAnalyzer.generateCheckoutAdvice(this.currentScore, this.dartsInTurn);
        }
        
        return result;
    }

    processAroundClock(sector, result) {
        const target = this.currentScore;
        
        if (sector === target) {
            this.currentScore++;
            
            if (this.currentScore > 20) {
                this.currentScore = 25;
                result.checkoutAdvice = { title: this.t('coaching.checkout', { score: 25, checkout: 'Bull', dartsMsg: this.t('coaching.checkoutDesc', { checkout: 'Bull', dartsMsg: '' }) }), text: '' };
            } else if (this.currentScore === 25) {
                this.currentScore = 50;
                result.checkoutAdvice = { title: this.t('coaching.checkout', { score: 50, checkout: 'Bullseye', dartsMsg: '' }), text: '' };
            } else if (this.currentScore === 50) {
                result.gameWon = true;
                result.turnComplete = true;
                if (this.onGameWin) this.onGameWin(this.turnScores.length + 1);
            } else {
                result.checkoutAdvice = { title: `${this.t('coaching.checkout', { score: sector, checkout: '', dartsMsg: '' })}`, text: `${this.dartsInTurn > 0 ? 'Continue!' : 'Next turn.'}` };
            }
        } else {
            result.checkoutAdvice = { title: `Target: Sector ${target}`, text: `Hit ${sector} (${this.getRingName(ring)}). Aim for ${target}.` };
        }
        
        if (this.dartsInTurn === 0) result.turnComplete = true;
        return result;
    }

    processFree(score, result) {
        result.checkoutAdvice = { title: 'Free Practice', text: `Hit: ${this.getRingName(ring)} ${result.sector} = ${score} pts. Great practice!` };
        if (this.dartsInTurn === 0) result.turnComplete = true;
        return result;
    }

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
        if (this.turnHistory.length > this.config.maxHistoryLength) this.turnHistory.pop();
        
        this.turnScores.push(this.currentScore);
        this.updateStats(turnData);
        
        this.dartsInTurn = 3;
        this.currentTurnThrows = [];
        
        if (this.onTurnComplete) this.onTurnComplete(turnData);
        
        // AI Bot turn
        if (this.gameMode === 'ai-bot' && !result.gameWon && this.aiBot) {
            this.startAiTurn();
        }
    }

    // ============================================
    // AI BOT TURN
    // ============================================
    
    async startAiTurn() {
        this.aiTurnActive = true;
        
        // Small delay for realism
        await new Promise(r => setTimeout(r, 800 + Math.random() * 1200));
        
        const throws = this.aiBot.generateTurn(this.currentScore);
        
        for (let i = 0; i < throws.length; i++) {
            const throwData = throws[i];
            
            // Callback for animation
            if (this.onAiThrow) {
                await this.onAiThrow(throwData, i);
            }
            
            // Process throw
            const scoreResult = throwData.scoreResult;
            const throwParams = throwData.throwParams;
            
            const result = this.processThrow(scoreResult, throwParams);
            
            if (result.gameWon || result.bust || this.dartsInTurn === 0) {
                break;
            }
            
            // Delay between darts
            if (i < 2) await new Promise(r => setTimeout(r, 600 + Math.random() * 800));
        }
        
        this.aiTurnActive = false;
    }

    // ============================================
    // COACHING TIPS
    // ============================================
    
    generateCoachingTips() {
        if (this.currentTurnThrows.length === 0) return;
        
        const tips = [];
        
        this.currentTurnThrows.forEach((throwData, index) => {
            const throwTips = BiomechanicsAnalyzer.analyzeThrow(
                throwData.params,
                { hitBoard: throwData.score > 0 },
                { speed: this.config.optimalReleaseSpeed, pitch: this.config.optimalPitch }
            );
            
            throwTips.slice(0, 2).forEach(tip => {
                tips.push({ ...tip, throwNumber: index + 1 });
            });
        });
        
        // Overall analysis
        const avgDrift = this.currentTurnThrows.reduce((sum, t) => sum + Math.abs(t.params.drift), 0) / this.currentTurnThrows.length;
        const avgSpeed = this.currentTurnThrows.reduce((sum, t) => sum + t.params.speed, 0) / this.currentTurnThrows.length;
        const scoreVariance = this.calculateVariance(this.currentTurnThrows.map(t => t.score));
        
        if (avgDrift > this.config.maxElbowDrift) {
            tips.push({
                type: 'error',
                title: this.t('coaching.driftCritical'),
                text: this.t('coaching.driftCriticalDesc', { drift: (avgDrift * 180/Math.PI).toFixed(1), direction: '' }),
                throwNumber: 0
            });
        }
        
        if (scoreVariance > 400) {
            tips.push({
                type: 'warning',
                title: this.t('coaching.inconsistent'),
                text: this.t('coaching.inconsistentDesc', { variance: Math.sqrt(scoreVariance).toFixed(0) })
            });
        }
        
        // Checkout advice as tip
        if (this.currentScore > 0 && this.currentScore <= 170) {
            const checkout = BiomechanicsAnalyzer.generateCheckoutAdvice(this.currentScore, this.dartsInTurn);
            if (checkout) {
                tips.push({
                    type: 'success',
                    title: this.t('coaching.checkout', { score: this.currentScore }),
                    text: this.t('coaching.checkoutDesc', { checkout: checkout.text.split(': ')[1]?.split('.')[0] || '', dartsMsg: checkout.text.split('. ')[1] || '' })
                });
            }
        }
        
        const uniqueTips = this.deduplicateTips(tips).slice(0, this.config.tipsPerTurn);
        
        if (this.onCoachingTip) this.onCoachingTip(uniqueTips);
        
        return uniqueTips;
    }

    deduplicateTips(tips) {
        const seen = new Set();
        return tips.filter(tip => {
            const key = tip.title;
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
        });
    }

    calculateVariance(values) {
        if (values.length === 0) return 0;
        const mean = values.reduce((a, b) => a + b, 0) / values.length;
        return values.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / values.length;
    }

    // ============================================
    // STATS
    // ============================================
    
    updateStats(turnData) {
        this.stats.gamesPlayed++;
        this.stats.totalTurns++;
        this.stats.totalDarts += turnData.throws.length;
        this.stats.totalScore += turnData.totalScore;
        
        const hits = turnData.throws.filter(t => t.score > 0).length;
        this.stats.totalHits += hits;
        this.stats.accuracy = (this.stats.totalHits / this.stats.totalDarts * 100).toFixed(1);
        this.stats.avgScore = (this.stats.totalScore / this.stats.totalTurns).toFixed(1);
        
        if (turnData.gameWon && turnData.totalScore > (this.stats.bestCheckout || 0)) {
            this.stats.bestCheckout = turnData.totalScore;
        }
        
        this.saveStats();
        
        if (this.onStatsUpdate) this.onStatsUpdate(this.stats);
    }

    recordCheckout(score) {
        if (!this.stats.checkouts) this.stats.checkouts = {};
        this.stats.checkouts[score] = (this.stats.checkouts[score] || 0) + 1;
        this.saveStats();
    }

    loadStats() {
        try {
            const stored = localStorage.getItem('aether-darts-stats');
            if (stored) return JSON.parse(stored);
        } catch (e) {}
        return {
            gamesPlayed: 0, totalTurns: 0, totalDarts: 0, totalScore: 0,
            totalHits: 0, accuracy: 0, avgScore: 0, bestCheckout: 0, checkouts: {}
        };
    }

    saveStats() {
        try { localStorage.setItem('aether-darts-stats', JSON.stringify(this.stats)); } catch (e) {}
    }

    getStats() { return { ...this.stats }; }
    getHistory() { return [...this.turnHistory]; }
    getCurrentTurnThrows() { return [...this.currentTurnThrows]; }
    
    getRingName(ring) {
        const names = {
            sk: { single: 'Single', double: 'Double', triple: 'Triple', 'outer-bull': 'Outer Bull', bullseye: 'Bullseye', miss: 'Mimo' },
            en: { single: 'Single', double: 'Double', triple: 'Triple', 'outer-bull': 'Outer Bull', bullseye: 'Bullseye', miss: 'Miss' },
            de: { single: 'Single', double: 'Double', triple: 'Triple', 'outer-bull': 'Outer Bull', bullseye: 'Bullseye', miss: 'Daneben' },
            es: { single: 'Simple', double: 'Doble', triple: 'Triple', 'outer-bull': 'Bull Externo', bullseye: 'Bullseye', miss: 'Fallo' },
            fr: { single: 'Simple', double: 'Double', triple: 'Triple', 'outer-bull': 'Bull Externe', bullseye: 'Bullseye', miss: 'Manqué' }
        };
        return names[this.language]?.[ring] || names.sk[ring] || ring;
    }

    static getGameModes() {
        return [
            { id: '501', name: '501 (Double Out)', desc: 'Classic 501 with double finish' },
            { id: '301', name: '301 (Double Out)', desc: 'Faster 301 version' },
            { id: 'around-clock', name: 'Around the Clock', desc: 'Sectors 1-20 + Bull + Bullseye' },
            { id: 'free', name: 'Free Practice', desc: 'No rules, just practice' },
            { id: 'ai-bot', name: 'vs AI Bot (501)', desc: '1v1 match against AI' },
            { id: 'multiplayer', name: 'Multiplayer Online (501)', desc: 'Global skill-based matchmaking' }
        ];
    }
}