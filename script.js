// Cyber Shift Rock-Paper-Scissors Logic

document.addEventListener('DOMContentLoaded', () => {
    // --- GAME STATE ---
    let scorePlayer = 0;
    let scoreCpu = 0;
    let roundCount = 1;
    let matchTarget = 2; // Default "Best of 3" (needs 2 wins to win series)
    let isGameActive = true;
    let isMuted = false;
    let isWeaponSelectable = true;

    const WEAPONS = ['rock', 'paper', 'scissors'];

    // --- DOM SELECTORS ---
    const seriesTabs = document.querySelectorAll('.series-selector .btn-tab');
    const scorePlayerText = document.getElementById('score-player');
    const scoreCpuText = document.getElementById('score-cpu');
    const countRoundText = document.getElementById('count-round');
    
    const cardPlayer = document.getElementById('card-player');
    const cardCpu = document.getElementById('card-cpu');

    const arenaPlayer = document.getElementById('arena-player');
    const arenaCpu = document.getElementById('arena-cpu');
    const visualPlayer = document.getElementById('visual-player');
    const visualCpu = document.getElementById('visual-cpu');
    const roundStatusText = document.getElementById('round-status-text');

    const btnRock = document.getElementById('btn-rock');
    const btnPaper = document.getElementById('btn-paper');
    const btnScissors = document.getElementById('btn-scissors');
    const weaponButtons = [btnRock, btnPaper, btnScissors];

    const btnSound = document.getElementById('btn-sound');
    const soundOnIcon = document.getElementById('sound-on-icon');
    const soundOffIcon = document.getElementById('sound-off-icon');
    const btnResetScores = document.getElementById('btn-reset-scores');

    const overlay = document.getElementById('overlay-screen');
    const overlayResultText = document.getElementById('overlay-result-text');
    const overlaySubtext = document.getElementById('overlay-subtext');
    const btnOverlayClose = document.getElementById('btn-overlay-close');

    const canvas = document.getElementById('confetti-canvas');
    const ctx = canvas.getContext('2d');

    // --- SVGS ---
    const rockSVG = `
        <svg viewBox="0 0 24 24" fill="none" stroke-width="2" class="visual-rock">
            <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
        </svg>
    `;
    const paperSVG = `
        <svg viewBox="0 0 24 24" fill="none" stroke-width="2" class="visual-paper">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <polyline points="14 2 14 8 20 8" />
            <line x1="16" y1="13" x2="8" y2="13" />
            <line x1="16" y1="17" x2="8" y2="17" />
            <polyline points="10 9 9 9 8 9" />
        </svg>
    `;
    const scissorsSVG = `
        <svg viewBox="0 0 24 24" fill="none" stroke-width="2" class="visual-scissors">
            <circle cx="6" cy="6" r="3" />
            <circle cx="6" cy="18" r="3" />
            <line x1="9.8" y1="8.2" x2="20" y2="17" />
            <line x1="9.8" y1="15.8" x2="20" y2="7" />
        </svg>
    `;
    const placeholderSVG = `
        <svg class="placeholder-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
            <circle cx="12" cy="12" r="10" />
            <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
            <line x1="12" y1="17" x2="12.01" y2="17" />
        </svg>
    `;
    // Fist/Rock representation during shaking
    const shakingSVG = `
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" class="placeholder-icon">
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        </svg>
    `;

    // --- WEB AUDIO API SYNTHESIZER ---
    let audioCtx = null;

    function initAudio() {
        if (!audioCtx) {
            audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        }
    }

    function playTone(frequency, type, duration, startTimeOffset = 0, volume = 0.15) {
        if (isMuted) return;
        initAudio();
        if (audioCtx.state === 'suspended') {
            audioCtx.resume();
        }

        const osc = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();
        
        osc.type = type;
        osc.frequency.setValueAtTime(frequency, audioCtx.currentTime + startTimeOffset);
        
        gainNode.gain.setValueAtTime(volume, audioCtx.currentTime + startTimeOffset);
        gainNode.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + startTimeOffset + duration);
        
        osc.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        
        osc.start(audioCtx.currentTime + startTimeOffset);
        osc.stop(audioCtx.currentTime + startTimeOffset + duration);
    }

    function playClickSound() {
        playTone(600, 'sine', 0.08);
    }

    function playShakeTick(offset) {
        // Quick mechanical tap during hand shake
        playTone(180, 'triangle', 0.06, offset, 0.1);
    }

    function playRoundWinSound() {
        // Fast, happy minor-to-major neon arpeggio
        const tempo = 0.08;
        playTone(392.00, 'sine', 0.15, 0);       // G4
        playTone(523.25, 'sine', 0.15, tempo);   // C5
        playTone(659.25, 'sine', 0.25, tempo*2); // E5
    }

    function playRoundLoseSound() {
        // Sad quick sweep down
        playTone(220, 'sine', 0.15, 0);
        playTone(180, 'sine', 0.25, 0.08);
    }

    function playTieSound() {
        // Double middle beep
        playTone(330, 'triangle', 0.1, 0);
        playTone(330, 'triangle', 0.1, 0.12);
    }

    function playSeriesWinSound() {
        // Epic arpeggio cascade
        const tempo = 0.1;
        playTone(261.63, 'sawtooth', 0.3, 0, 0.1);     // C4
        playTone(329.63, 'sawtooth', 0.3, tempo, 0.1);   // E4
        playTone(392.00, 'sawtooth', 0.3, tempo*2, 0.1); // G4
        playTone(523.25, 'sawtooth', 0.3, tempo*3, 0.1); // C5
        playTone(659.25, 'sawtooth', 0.4, tempo*4, 0.1); // E5
        playTone(783.99, 'sawtooth', 0.5, tempo*5, 0.08); // G5
        playTone(1046.50, 'sawtooth', 0.6, tempo*6, 0.05); // C6
    }

    function playSeriesLoseSound() {
        // Deep tragic arcade slide
        if (isMuted) return;
        initAudio();
        if (audioCtx.state === 'suspended') audioCtx.resume();

        const osc = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();
        osc.connect(gainNode);
        gainNode.connect(audioCtx.destination);

        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(220, audioCtx.currentTime);
        osc.frequency.linearRampToValueAtTime(55, audioCtx.currentTime + 0.6);

        gainNode.gain.setValueAtTime(0.15, audioCtx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.6);

        osc.start();
        osc.stop(audioCtx.currentTime + 0.65);
    }

    function playResetSound() {
        playTone(150, 'triangle', 0.15);
        playTone(450, 'triangle', 0.2, 0.1);
    }

    // --- CONFETTI PARTICLE SYSTEM ---
    let particles = [];
    let confettiAnimationId = null;

    function resizeCanvas() {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
    }
    window.addEventListener('resize', resizeCanvas);
    resizeCanvas();

    class Particle {
        constructor() {
            this.x = canvas.width / 2;
            this.y = canvas.height * 0.4;
            this.size = Math.random() * 8 + 6;
            this.speedX = (Math.random() - 0.5) * 14;
            this.speedY = (Math.random() - 0.5) * 14 - 4;
            this.rotation = Math.random() * 360;
            this.rotationSpeed = (Math.random() - 0.5) * 10;
            
            const colors = ['#00f3ff', '#ff5e00', '#bd00ff', '#ffd700', '#39ff14'];
            this.color = colors[Math.floor(Math.random() * colors.length)];
            this.opacity = 1;
            this.gravity = 0.2;
            this.decay = Math.random() * 0.01 + 0.008;
        }

        update() {
            this.speedY += this.gravity;
            this.x += this.speedX;
            this.y += this.speedY;
            this.rotation += this.rotationSpeed;
            this.opacity -= this.decay;
        }

        draw() {
            ctx.save();
            ctx.translate(this.x, this.y);
            ctx.rotate((this.rotation * Math.PI) / 180);
            ctx.globalAlpha = this.opacity;
            ctx.fillStyle = this.color;
            ctx.shadowBlur = 8;
            ctx.shadowColor = this.color;
            ctx.fillRect(-this.size / 2, -this.size / 2, this.size, this.size);
            ctx.restore();
        }
    }

    function spawnConfetti() {
        particles = [];
        for (let i = 0; i < 150; i++) {
            particles.push(new Particle());
        }
        if (confettiAnimationId) {
            cancelAnimationFrame(confettiAnimationId);
        }
        animateConfetti();
    }

    function animateConfetti() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        particles.forEach((p, idx) => {
            p.update();
            p.draw();
            if (p.opacity <= 0) {
                particles.splice(idx, 1);
            }
        });
        if (particles.length > 0) {
            confettiAnimationId = requestAnimationFrame(animateConfetti);
        } else {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
        }
    }

    // --- GAMEPLAY MECHANICS ---

    function handleWeaponSelect(e) {
        if (!isWeaponSelectable || !isGameActive) return;

        const playerWeapon = e.currentTarget.getAttribute('data-weapon');
        executeDuel(playerWeapon);
    }

    function executeDuel(playerWeapon) {
        isWeaponSelectable = false;
        
        // Pick CPU weapon
        const cpuWeapon = WEAPONS[Math.floor(Math.random() * WEAPONS.length)];

        // Clean prior winner highlights
        arenaPlayer.classList.remove('active-win');
        arenaCpu.classList.remove('active-win');

        // Setup shaking animations and shake sounds
        visualPlayer.innerHTML = shakingSVG;
        visualCpu.innerHTML = shakingSVG;
        
        visualPlayer.classList.add('shake-player');
        visualCpu.classList.add('shake-cpu');

        roundStatusText.textContent = "SHAKE...";
        roundStatusText.className = "";

        // Play countdown beeps corresponding to shake timings
        playShakeTick(0);
        playShakeTick(0.4);
        playShakeTick(0.8);

        setTimeout(() => {
            // Remove shaking
            visualPlayer.classList.remove('shake-player');
            visualCpu.classList.remove('shake-cpu');

            // Set final weapons SVGs
            setVisualWeapon(visualPlayer, playerWeapon);
            setVisualWeapon(visualCpu, cpuWeapon);

            // Compute winner
            const result = getRoundResult(playerWeapon, cpuWeapon);

            if (result === 'player') {
                scorePlayer++;
                scorePlayerText.textContent = scorePlayer;
                arenaPlayer.classList.add('active-win');
                roundStatusText.textContent = `${playerWeapon.toUpperCase()} BEATS ${cpuWeapon.toUpperCase()}! YOU WIN ROUND!`;
                roundStatusText.className = "status-win";
                playRoundWinSound();
            } else if (result === 'cpu') {
                scoreCpu++;
                scoreCpuText.textContent = scoreCpu;
                arenaCpu.classList.add('active-win');
                roundStatusText.textContent = `${cpuWeapon.toUpperCase()} BEATS ${playerWeapon.toUpperCase()}! CPU WINS ROUND!`;
                roundStatusText.className = "status-lose";
                playRoundLoseSound();
            } else {
                roundStatusText.textContent = "IT'S A TIE ROUND!";
                roundStatusText.className = "status-tie";
                playTieSound();
            }

            // Check Series Winning state
            const targetScore = matchTarget; // 2 for best of 3, 3 for best of 5, Infinity for endless
            
            if (targetScore !== Infinity && (scorePlayer >= targetScore || scoreCpu >= targetScore)) {
                endSeries(scorePlayer >= targetScore);
            } else {
                // Prepare for next round
                setTimeout(() => {
                    if (!isGameActive) return;
                    roundCount++;
                    countRoundText.textContent = roundCount;
                    
                    // Reset duel arena visual cards to default placeholders
                    visualPlayer.innerHTML = placeholderSVG;
                    visualCpu.innerHTML = placeholderSVG;
                    arenaPlayer.classList.remove('active-win');
                    arenaCpu.classList.remove('active-win');
                    
                    roundStatusText.textContent = "Select your weapon...";
                    roundStatusText.className = "";
                    
                    isWeaponSelectable = true;
                }, 1600);
            }

        }, 1200); // 1.2s corresponds to 3 alternate shakes of 0.4s each
    }

    function setVisualWeapon(element, weapon) {
        if (weapon === 'rock') element.innerHTML = rockSVG;
        else if (weapon === 'paper') element.innerHTML = paperSVG;
        else if (weapon === 'scissors') element.innerHTML = scissorsSVG;
    }

    function getRoundResult(player, cpu) {
        if (player === cpu) return 'tie';
        if (
            (player === 'rock' && cpu === 'scissors') ||
            (player === 'paper' && cpu === 'rock') ||
            (player === 'scissors' && cpu === 'paper')
        ) {
            return 'player';
        }
        return 'cpu';
    }

    function endSeries(didPlayerWin) {
        isGameActive = false;
        isWeaponSelectable = false;

        setTimeout(() => {
            if (didPlayerWin) {
                overlayResultText.textContent = "VICTORY!";
                overlayResultText.className = "win-series-player";
                overlaySubtext.textContent = `You beat CPU in a spectacular match!`;
                playSeriesWinSound();
                spawnConfetti();
            } else {
                overlayResultText.textContent = "DEFEAT!";
                overlayResultText.className = "win-series-cpu";
                overlaySubtext.textContent = `CPU dominated the match sequence. Try again!`;
                playSeriesLoseSound();
            }
            overlay.classList.remove('hidden');
        }, 1200);
    }

    function restartSeries() {
        scorePlayer = 0;
        scoreCpu = 0;
        roundCount = 1;
        isGameActive = true;
        isWeaponSelectable = true;

        scorePlayerText.textContent = '0';
        scoreCpuText.textContent = '0';
        countRoundText.textContent = '1';

        visualPlayer.innerHTML = placeholderSVG;
        visualCpu.innerHTML = placeholderSVG;
        
        arenaPlayer.classList.remove('active-win');
        arenaCpu.classList.remove('active-win');
        
        roundStatusText.textContent = "Select your weapon to begin...";
        roundStatusText.className = "";

        overlay.classList.add('hidden');

        if (confettiAnimationId) {
            cancelAnimationFrame(confettiAnimationId);
            ctx.clearRect(0, 0, canvas.width, canvas.height);
        }
    }

    function resetScores() {
        playResetSound();
        restartSeries();
    }

    function changeSeriesTarget(e) {
        const target = e.currentTarget.getAttribute('data-target');
        let parsedTarget;

        if (target === 'infinite') {
            parsedTarget = Infinity;
        } else {
            parsedTarget = Math.ceil(parseInt(target) / 2); // Best of 3 -> target 2, Best of 5 -> target 3
        }

        if (parsedTarget === matchTarget) return;

        playClickSound();
        matchTarget = parsedTarget;

        seriesTabs.forEach(btn => btn.classList.remove('active'));
        e.currentTarget.classList.add('active');

        resetScores();
    }

    function toggleMute() {
        isMuted = !isMuted;
        if (isMuted) {
            soundOnIcon.classList.add('hidden');
            soundOffIcon.classList.remove('hidden');
        } else {
            soundOnIcon.classList.remove('hidden');
            soundOffIcon.classList.add('hidden');
            playTone(440, 'sine', 0.1);
        }
    }

    // --- EVENT REGISTRATIONS ---
    weaponButtons.forEach(btn => btn.addEventListener('click', handleWeaponSelect));
    seriesTabs.forEach(btn => btn.addEventListener('click', changeSeriesTarget));
    
    btnSound.addEventListener('click', toggleMute);
    btnResetScores.addEventListener('click', resetScores);
    btnOverlayClose.addEventListener('click', restartSeries);
});
