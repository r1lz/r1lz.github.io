// =============================================
// SHARED PARTICLE CANVAS BACKGROUND
// Used by both index.html and blog-post.html
// =============================================

(function () {
    const canvas = document.getElementById('bg-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let particles = [];
    let rafId = null;
    let isRunning = true;

    // Respect prefers-reduced-motion
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function resizeCanvas() {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
    }
    window.addEventListener('resize', resizeCanvas);
    resizeCanvas();

    class Particle {
        constructor() {
            this.x = Math.random() * canvas.width;
            this.y = Math.random() * canvas.height;
            this.size = Math.random() * 1.5 + 0.5;
            this.vx = (Math.random() - 0.5) * 0.4;
            this.vy = (Math.random() - 0.5) * 0.4;
        }
        update() {
            this.x += this.vx;
            this.y += this.vy;
            if (this.x < 0 || this.x > canvas.width) this.vx *= -1;
            if (this.y < 0 || this.y > canvas.height) this.vy *= -1;
        }
        draw() {
            ctx.beginPath();
            ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(57, 211, 83, 0.5)';
            ctx.fill();
        }
    }

    function initParticles() {
        particles = [];
        // Responsive count — fewer on mobile for performance
        const count = Math.min(window.innerWidth / 15, 80);
        for (let i = 0; i < count; i++) {
            particles.push(new Particle());
        }
    }
    initParticles();

    function animateParticles() {
        if (!isRunning) return;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        particles.forEach(p => {
            p.update();
            p.draw();
        });

        // Connections (O(n^2) — kept lightweight via distance cap)
        for (let i = 0; i < particles.length; i++) {
            for (let j = i; j < particles.length; j++) {
                const dx = particles[i].x - particles[j].x;
                const dy = particles[i].y - particles[j].y;
                const dist = Math.sqrt(dx * dx + dy * dy);
                if (dist < 100) {
                    ctx.beginPath();
                    ctx.strokeStyle = `rgba(57, 211, 83, ${0.15 - dist / 100})`;
                    ctx.lineWidth = 0.5;
                    ctx.moveTo(particles[i].x, particles[i].y);
                    ctx.lineTo(particles[j].x, particles[j].y);
                    ctx.stroke();
                }
            }
        }
        rafId = requestAnimationFrame(animateParticles);
    }

    // Pause animation when tab is hidden (performance)
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
            isRunning = false;
            if (rafId) cancelAnimationFrame(rafId);
        } else {
            isRunning = true;
            animateParticles();
        }
    });

    // If user prefers reduced motion, draw a single static frame
    if (prefersReducedMotion) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        particles.forEach(p => p.draw());
    } else {
        animateParticles();
    }

    // =============================================
    // CURSOR FOLLOW (shared)
    // =============================================
    const cursorGlow = document.getElementById('cursorGlow');
    if (cursorGlow) {
        const isMouseDevice = window.matchMedia('(pointer: fine)').matches;
        if (isMouseDevice && !prefersReducedMotion) {
            document.addEventListener('mousemove', (e) => {
                cursorGlow.style.left = e.clientX + 'px';
                cursorGlow.style.top = e.clientY + 'px';
            });
        } else {
            cursorGlow.style.display = 'none';
        }
    }
})();
