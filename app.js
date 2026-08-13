// Blog metadata loaded from blog-posts.js

const POSTS_PER_PAGE = 6;
let visibleCount = POSTS_PER_PAGE;
let currentFilter = 'all';
let searchQuery = '';

// =============================================
// HTML ESCAPING (XSS Protection)
// =============================================
function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

function filteredPosts() {
    return BLOG_POSTS.filter(p => {
        const matchCat = currentFilter === 'all' || p.cat === currentFilter;
        const matchSearch = !searchQuery ||
                            p.title.toLowerCase().includes(searchQuery) ||
                            p.excerpt.toLowerCase().includes(searchQuery);
        return matchCat && matchSearch;
    }).sort((a, b) => {
        // pinned posts always first, sorted by pin number ascending
        const aPin = a.pin || Infinity;
        const bPin = b.pin || Infinity;
        return aPin - bPin;
    });
}

function renderBlog() {
    const grid = document.getElementById('blogGrid');
    const countEl = document.getElementById('blogCount');
    const loadBtn = document.getElementById('loadMoreBtn');

    const posts = filteredPosts();
    const visible = posts.slice(0, visibleCount);

    if (posts.length === 0) {
        grid.innerHTML = '<div class="no-results">📭 No articles found. Try another keyword.</div>';
        countEl.textContent = '';
        loadBtn.style.display = 'none';
        return;
    }

    grid.innerHTML = visible.map(p => `
        <a href="blog-post.html?id=${encodeURIComponent(p.id)}" class="blog-card${p.pin ? ' blog-card-pinned' : ''}" aria-label="Read article: ${escapeHtml(p.title)}">
            ${p.pin ? `<div class="blog-pin-badge">📌 Pin #${escapeHtml(p.pin)}</div>` : ''}
            <span class="bcat ${catMap[p.cat] || ''}">${escapeHtml(catLabel[p.cat] || p.cat)}</span>
            <h3>${escapeHtml(p.title)}</h3>
            <p>${escapeHtml(p.excerpt)}</p>
            <div class="blog-meta">
                <span>${escapeHtml(p.date)}</span>
                <span aria-hidden="true">·</span>
                <span>${escapeHtml(p.read)} read</span>
                <span class="blog-read-more" aria-hidden="true">Baca selengkapnya →</span>
            </div>
        </a>
    `).join('');

    countEl.textContent = `Showing ${visible.length} of ${posts.length} articles`;
    loadBtn.style.display = posts.length > visibleCount ? 'inline-flex' : 'none';
}

document.getElementById('loadMoreBtn').addEventListener('click', () => {
    visibleCount += POSTS_PER_PAGE;
    renderBlog();
});

document.getElementById('blogSearch').addEventListener('input', (e) => {
    searchQuery = e.target.value.toLowerCase().trim();
    visibleCount = POSTS_PER_PAGE; // reset pagination
    renderBlog();
});

document.getElementById('blogFilter').addEventListener('click', (e) => {
    if (!e.target.matches('.bfilt')) return;

    document.querySelectorAll('.bfilt').forEach(b => b.classList.remove('active'));
    e.target.classList.add('active');

    currentFilter = e.target.dataset.bfilt;
    visibleCount = POSTS_PER_PAGE;
    renderBlog();
});

// Initial render
renderBlog();

// =============================================
// PROJECT FILTER
// =============================================
document.getElementById('projFilter').addEventListener('click', (e) => {
    if (!e.target.matches('.filt-btn')) return;

    document.querySelectorAll('.filt-btn').forEach(b => b.classList.remove('active'));
    e.target.classList.add('active');

    const filter = e.target.dataset.filter;
    document.querySelectorAll('.proj-card').forEach(card => {
        if (filter === 'all' || card.dataset.cat === filter) {
            card.classList.remove('hidden');
        } else {
            card.classList.add('hidden');
        }
    });
});

// Canvas particles & cursor glow are handled by particles.js (shared)
// =============================================
// NAVBAR & ACTIVE STATE
// =============================================
const navbar = document.getElementById('navbar');
window.addEventListener('scroll', () => {
    if (window.scrollY > 50) {
        navbar.classList.add('scrolled');
    } else {
        navbar.classList.remove('scrolled');
    }

    // Active nav link
    let current = '';
    document.querySelectorAll('section[id]').forEach(section => {
        const sectionTop = section.offsetTop;
        if (pageYOffset >= sectionTop - 100) {
            current = section.getAttribute('id');
        }
    });

    document.querySelectorAll('.nav-link').forEach(link => {
        link.classList.remove('active');
        if (link.getAttribute('href') === `#${current}`) {
            link.classList.add('active');
        }
    });
}, { passive: true });

// =============================================
// MOBILE NAV TOGGLE
// =============================================
const navToggle = document.getElementById('navToggle');
const mobileMenu = document.getElementById('mobileMenu');
navToggle.addEventListener('click', () => {
    const isOpen = navToggle.classList.toggle('open');
    mobileMenu.classList.toggle('open');
    navToggle.setAttribute('aria-expanded', isOpen);
});
document.querySelectorAll('.mobile-link').forEach(link => {
    link.addEventListener('click', () => {
        navToggle.classList.remove('open');
        mobileMenu.classList.remove('open');
        navToggle.setAttribute('aria-expanded', 'false');
    });
});

// Close mobile menu on outside click
document.addEventListener('click', (e) => {
    if (mobileMenu.classList.contains('open') &&
        !mobileMenu.contains(e.target) &&
        !navToggle.contains(e.target)) {
        navToggle.classList.remove('open');
        mobileMenu.classList.remove('open');
        navToggle.setAttribute('aria-expanded', 'false');
    }
});

// =============================================
// TYPEWRITER EFFECT
// =============================================
const phrases = ['Web Developer', 'Web Pentester', 'Bug Bounty Hunter', 'Security Researcher'];
let phraseIndex = 0;
let letterIndex = 0;
let isDeleting = false;
let typeDelay = 120;

function typeWriter() {
    const currentPhrase = phrases[phraseIndex];
    const typeSpan = document.getElementById('typewriter');

    if (!typeSpan) return;

    if (isDeleting) {
        typeSpan.textContent = currentPhrase.substring(0, letterIndex - 1);
        letterIndex--;
        typeDelay = 50;
    } else {
        typeSpan.textContent = currentPhrase.substring(0, letterIndex + 1);
        letterIndex++;
        typeDelay = 120;
    }

    if (!isDeleting && letterIndex === currentPhrase.length) {
        isDeleting = true;
        typeDelay = 2000; // Pause at end
    } else if (isDeleting && letterIndex === 0) {
        isDeleting = false;
        phraseIndex = (phraseIndex + 1) % phrases.length;
        typeDelay = 500; // Pause before next word
    }

    setTimeout(typeWriter, typeDelay);
}
setTimeout(typeWriter, 1000);

// =============================================
// NUMBER COUNTER ANIMATION
// =============================================
const statsObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach(entry => {
        if (entry.isIntersecting) {
            const el = entry.target;
            const target = +el.getAttribute('data-target');
            let count = 0;
            const inc = target / 40;
            const updateCount = () => {
                count += inc;
                if (count < target) {
                    el.innerText = Math.ceil(count);
                    setTimeout(updateCount, 40);
                } else {
                    el.innerText = target;
                }
            };
            updateCount();
            observer.unobserve(el);
        }
    });
}, { threshold: 0.5 });

document.querySelectorAll('.stat-n').forEach(stat => statsObserver.observe(stat));

// =============================================
// SKILL TABS
// =============================================
document.querySelectorAll('.stab').forEach(tab => {
    tab.addEventListener('click', () => {
        // Remove active from all
        document.querySelectorAll('.stab').forEach(t => t.classList.remove('active'));
        document.querySelectorAll('.skill-panel').forEach(p => p.classList.remove('active'));

        // Add active to clicked
        tab.classList.add('active');
        const target = tab.getAttribute('data-tab');
        document.getElementById(`tab-${target}`).classList.add('active');

        // Trigger bar animation
        document.querySelectorAll(`#tab-${target} .bf`).forEach(bar => {
            const w = bar.getAttribute('data-w');
            bar.style.width = '0';
            setTimeout(() => { bar.style.width = w + '%'; }, 50);
        });
    });
});

// Trigger initial skill bar animation on load/scroll
const skillObserver = new IntersectionObserver((entries) => {
    if (entries[0].isIntersecting) {
        document.querySelectorAll('.skill-panel.active .bf').forEach(bar => {
            bar.style.width = bar.getAttribute('data-w') + '%';
        });
        skillObserver.unobserve(entries[0].target);
    }
});
const skillsCompact = document.querySelector('.skills-compact');
if (skillsCompact) skillObserver.observe(skillsCompact);

// =============================================
// EXPERIENCE TABS (Multiple Instances Support)
// =============================================
const expWraps = document.querySelectorAll('.exp-interactive-wrap');

expWraps.forEach(wrap => {
    const tabs = wrap.querySelectorAll('.exp-tab');
    const contents = wrap.querySelectorAll('.exp-content-item');
    const highlighter = wrap.querySelector('.exp-tab-highlighter');

    function updateHighlighter(activeTab) {
        if (!highlighter || !activeTab) return;
        const isMobile = window.innerWidth <= 768;
        if (isMobile) {
            highlighter.style.transform = `translateX(${activeTab.offsetLeft}px)`;
            highlighter.style.width = `${activeTab.offsetWidth}px`;
            highlighter.style.height = '2px';
        } else {
            highlighter.style.transform = `translateY(${activeTab.offsetTop}px)`;
            highlighter.style.height = `${activeTab.offsetHeight}px`;
            highlighter.style.width = '2px';
        }
    }

    if (tabs.length > 0) {
        // Initial highlight
        updateHighlighter(wrap.querySelector('.exp-tab.active'));

        tabs.forEach(tab => {
            tab.addEventListener('click', (e) => {
                // Remove active classes in this specific wrap
                tabs.forEach(t => t.classList.remove('active'));
                contents.forEach(c => c.classList.remove('active'));

                // Add active class
                e.currentTarget.classList.add('active');
                const targetId = `exp-${e.currentTarget.dataset.exp}`;
                const targetContent = document.getElementById(targetId);
                if (targetContent) targetContent.classList.add('active');

                // Move highlighter
                updateHighlighter(e.currentTarget);
            });
        });

        let resizeTimer;
        window.addEventListener('resize', () => {
            clearTimeout(resizeTimer);
            resizeTimer = setTimeout(() => {
                const activeTab = wrap.querySelector('.exp-tab.active');
                updateHighlighter(activeTab);
            }, 100);
        });
    }
});

// =============================================
// KEYBOARD NAVIGATION (ESC closes mobile menu)
// =============================================
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && mobileMenu.classList.contains('open')) {
        navToggle.classList.remove('open');
        mobileMenu.classList.remove('open');
        navToggle.setAttribute('aria-expanded', 'false');
    }
});

// =============================================
// SMOOTH SCROLL FOR ANCHOR LINKS
// =============================================
document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function (e) {
        const targetId = this.getAttribute('href');
        if (targetId === '#' || targetId.length <= 1) return;
        const target = document.querySelector(targetId);
        if (target) {
            e.preventDefault();
            const offsetTop = target.offsetTop - 70;
            window.scrollTo({
                top: offsetTop,
                behavior: 'smooth'
            });
        }
    });
});

// =============================================
// CONSOLE EASTER EGG
// =============================================
console.log('%c👋 Hey there, fellow developer!', 'color: #39d353; font-size: 18px; font-weight: bold;');
console.log('%cLooking at the source? Let\'s connect!', 'color: #58a6ff; font-size: 14px;');
console.log('%c→ github.com/r1lz', 'color: #8b949e; font-size: 12px;');
