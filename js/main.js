/* Site controller: menu, keyboard shortcuts, Kuala Lumpur clock, contact form and copy-to-clipboard.
   Every module guards on its own markup, so one script serves all pages. */
(function () {
    'use strict';

    // Bahasa Malaysia pages (lang="ms") get their own words
    const ms = document.documentElement.lang.startsWith('ms');
    const t = (en, bm) => (ms ? bm : en);
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function initMenu() {
        const toggle = document.getElementById('mobile-menu-toggle');
        const overlay = document.getElementById('mobile-menu-overlay');
        const closeBtn = document.getElementById('mobile-menu-close');
        if (!toggle || !overlay) return;

        function open() {
            toggle.classList.add('active');
            overlay.classList.add('active');
            toggle.setAttribute('aria-expanded', 'true');
            overlay.setAttribute('aria-hidden', 'false');
            overlay.removeAttribute('inert');
            document.body.style.overflow = 'hidden';
            if (window.siteScroll) window.siteScroll.stop();
            if (closeBtn) setTimeout(() => closeBtn.focus(), 150);
        }

        function close(returnFocus = true) {
            toggle.classList.remove('active');
            overlay.classList.remove('active');
            toggle.setAttribute('aria-expanded', 'false');
            overlay.setAttribute('aria-hidden', 'true');
            overlay.setAttribute('inert', '');
            document.body.style.overflow = '';
            if (window.siteScroll) window.siteScroll.start();
            if (returnFocus) toggle.focus();
        }

        toggle.addEventListener('click', () => (overlay.classList.contains('active') ? close() : open()));
        if (closeBtn) closeBtn.addEventListener('click', () => close());
        // Clicking the dimmed page beside the panel closes the menu
        overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
        overlay.querySelectorAll('.mobile-nav-item, #mobile-cta-link').forEach((link) => {
            link.addEventListener('click', () => close(false));
        });
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && overlay.classList.contains('active')) close();
        });
    }

    function initShortcuts() {
        const hud = document.getElementById('command-hud');
        const overlay = document.getElementById('command-hud-overlay');
        const closeBtn = document.getElementById('hud-close');
        if (!hud || !overlay) return;

        // Each page lists its own targets in the dialog: <div class="hud-item" data-target="#id"><kbd>1</kbd>
        const sections = {};
        hud.querySelectorAll('.hud-item[data-target]').forEach((item) => {
            sections[item.querySelector('kbd').textContent.trim()] = item.dataset.target;
        });
        let trigger = null;
        const isOpen = () => hud.classList.contains('active');

        function setOpen(state) {
            hud.classList.toggle('active', state);
            hud.classList.toggle('open', state);
            overlay.classList.toggle('active', state);
            hud.setAttribute('aria-hidden', String(!state));
            overlay.setAttribute('aria-hidden', String(!state));
            hud.toggleAttribute('inert', !state);
            document.body.classList.toggle('modal-open', state);
            if (window.siteScroll) window.siteScroll[state ? 'stop' : 'start']();
            if (state) {
                trigger = document.activeElement;
                setTimeout(() => closeBtn && closeBtn.focus(), 100);
            } else if (trigger && trigger.focus) {
                trigger.focus();
            }
        }

        if (closeBtn) closeBtn.addEventListener('click', () => setOpen(false));
        overlay.addEventListener('click', () => setOpen(false));
        hud.addEventListener('click', (e) => { if (e.target === hud) setOpen(false); });

        window.addEventListener('keydown', (e) => {
            if ((e.target.closest && e.target.closest('input, textarea, select')) || e.metaKey || e.ctrlKey || e.altKey) return;
            if (e.key === '?') {
                e.preventDefault();
                setOpen(!isOpen());
                return;
            }
            if (e.key === 'Escape' && isOpen()) {
                e.preventDefault();
                setOpen(false);
                return;
            }
            const target = sections[e.key] && document.querySelector(sections[e.key]);
            if (!target) return;
            e.preventDefault();
            if (isOpen()) setOpen(false);
            if (window.siteScroll) window.siteScroll.scrollTo(target);
            else target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
        });
    }

    function initClock() {
        const clock = document.getElementById('world-clock');
        if (!clock) return;
        const format = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kuala_Lumpur', hour: '2-digit', minute: '2-digit', hour12: false });
        const tick = () => { clock.textContent = `Kuala Lumpur · ${format.format(new Date())} (UTC+8)`; };
        tick();
        setInterval(tick, 15000);
    }

    function initContactForm() {
        const form = document.getElementById('executive-form');
        if (!form) return;
        const feedback = document.getElementById('form-feedback');
        const receipt = document.getElementById('form-receipt-hud');
        const submitBtn = form.querySelector('button[type="submit"]');
        const field = (name) => form.querySelector(`[name="${name}"]`).value.trim();

        function say(kind, text) {
            if (!feedback) return;
            feedback.className = kind ? `form-feedback ${kind}` : 'form-feedback';
            feedback.textContent = text;
        }

        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            const name = field('name');
            const email = field('email');
            const org = field('organization');
            const scope = field('scope');
            const message = field('message');

            if (!name || !email || !message) {
                say('error', t('Please fill in your name, email and message.', 'Sila isi nama, e-mel dan mesej anda.'));
                return;
            }

            submitBtn.disabled = true;
            submitBtn.textContent = t('Sending…', 'Menghantar…');
            say('', '');

            try {
                const response = await fetch('https://api.web3forms.com/submit', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                    body: JSON.stringify({
                        access_key: 'c9277eab-0b48-461a-b03f-dc7143732e24',
                        subject: `[Enquiry] ${name} (${org || 'Not given'}): ${scope}`,
                        from_name: name,
                        email,
                        organization: org || 'Not given',
                        scope,
                        message,
                        source: 'https://www.vinayakbhardwaj.com/'
                    })
                });
                const result = await response.json();
                if (!response.ok || !result.success) throw new Error(result.message || 'Send failed');

                form.style.display = 'none';
                if (receipt) {
                    receipt.style.display = 'block';
                    receipt.setAttribute('tabindex', '-1');
                    receipt.focus();
                }
                submitBtn.textContent = t('Send enquiry', 'Hantar pertanyaan');
            } catch (err) {
                console.error('[contact form]', err);
                say('error', t('Your message did not send. Check your connection and try again, or message me on WhatsApp (+60 18-230 2045) or email bhardwajvinayak1947@gmail.com.', 'Mesej anda tidak dihantar. Semak sambungan anda dan cuba lagi, atau mesej saya di WhatsApp (+60 18-230 2045) atau e-mel bhardwajvinayak1947@gmail.com.'));
                submitBtn.textContent = t('Try again', 'Cuba lagi');
            } finally {
                submitBtn.disabled = false;
            }
        });

        const resetBtn = document.getElementById('btn-receipt-reset');
        if (resetBtn) {
            resetBtn.addEventListener('click', () => {
                if (receipt) receipt.style.display = 'none';
                form.style.display = '';
                form.reset();
                say('', '');
                form.querySelector('input').focus();
            });
        }

        const copyBtn = document.getElementById('btn-copy-brief');
        if (copyBtn) {
            copyBtn.addEventListener('click', () => {
                const text = [
                    `Name: ${field('name') || 'Not given'}`,
                    `Email: ${field('email') || 'Not given'}`,
                    `Organisation: ${field('organization') || 'Not given'}`,
                    `Topic: ${field('scope') || 'Not sure yet'}`,
                    '',
                    field('message') || 'No message yet.',
                    '',
                    'To: bhardwajvinayak1947@gmail.com'
                ].join('\n');
                navigator.clipboard.writeText(text).then(() => {
                    copyBtn.textContent = t('Copied', 'Disalin');
                    say('success', t('Your message is copied. Paste it into an email or WhatsApp.', 'Mesej anda telah disalin. Tampal ke dalam e-mel atau WhatsApp.'));
                    setTimeout(() => { copyBtn.textContent = t('Copy message', 'Salin mesej'); }, 2500);
                }).catch(() => {
                    say('error', t('Your browser blocked copying. Select the text in the message box and copy it manually.', 'Pelayar anda menyekat salinan. Pilih teks dalam kotak mesej dan salin sendiri.'));
                });
            });
        }
    }

    function initCopyLinks() {
        document.querySelectorAll('.copy-trigger[data-copy]').forEach((link) => {
            link.addEventListener('click', (e) => {
                if (!navigator.clipboard) return; // fall back to the mailto link
                e.preventDefault();
                const label = link.textContent;
                navigator.clipboard.writeText(link.dataset.copy).then(() => {
                    link.textContent = 'Copied to clipboard';
                    setTimeout(() => { link.textContent = label; }, 2000);
                });
            });
        });
    }

    // Drawing sheets close when they arrive: case-study steps tick and stamp, career nodes light in turn
    function initSheets() {
        const sheets = document.querySelectorAll('[data-sheet]');
        const routes = document.querySelectorAll('[data-route] > li');
        if (!sheets.length && !routes.length) return;
        if (reduceMotion || !('IntersectionObserver' in window)) return; // static markup already shows them closed

        const observer = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (!entry.isIntersecting) return;
                entry.target.classList.add('is-in');
                if (entry.target.matches('[data-sheet]')) setTimeout(() => sound.play('stamp'), 800);
                observer.unobserve(entry.target);
            });
        }, { rootMargin: '0px 0px -20% 0px', threshold: 0.35 });

        sheets.forEach((sheet) => { sheet.classList.add('is-live'); observer.observe(sheet); });
        routes.forEach((li) => { li.parentElement.classList.add('is-live'); observer.observe(li); });
    }

    // Motion language: each section is drawn (a gold line), filled (heading and media wipe in), then stamped
    function initBuild() {
        if (reduceMotion || !('IntersectionObserver' in window)) return;
        // Service rows build one by one as each arrives, not all at once with their section
        const targets = document.querySelectorAll('main > section:not(.ev-stage), main .container > section, .ev-case, .ev-services .ev-row');
        if (!targets.length) return;
        document.documentElement.classList.add('is-build');
        // Printing shows everything finished, wherever the reader had scrolled to
        window.addEventListener('beforeprint', () => {
            document.querySelectorAll('.ev-build').forEach((el) => el.classList.add('is-built'));
            document.querySelectorAll('[data-sheet], [data-route] > li').forEach((el) => el.classList.add('is-in'));
        });
        const observer = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (!entry.isIntersecting) return;
                entry.target.classList.add('is-built');
                observer.unobserve(entry.target);
            });
        }, { rootMargin: '0px 0px 40% 0px', threshold: 0 });
        // Set each section heading as separate words, so they can rise into place one after another
        const setWords = (h) => {
            if (h.dataset.words) return;
            h.dataset.words = '1';
            h.setAttribute('aria-label', h.textContent.replace(/\s+/g, ' ').trim());
            let i = 0;
            const wrap = (n) => {
                const w = document.createElement('span');
                const inner = document.createElement('span');
                w.className = 'ev-w';
                w.setAttribute('aria-hidden', 'true');
                w.style.setProperty('--wi', i++);
                inner.append(n);
                w.append(inner);
                return w;
            };
            h.replaceChildren(...Array.from(h.childNodes).flatMap((n) => (n.nodeType === 3
                ? n.textContent.split(/(\s+)/).filter(Boolean).map((p) => (/^\s/.test(p) ? ' ' : wrap(p)))
                : [wrap(n)])));
        };
        targets.forEach((el) => {
            el.querySelectorAll('h2').forEach(setWords);
            el.classList.add('ev-build');
            const line = document.createElement('span');
            line.className = 'ev-build-line';
            line.setAttribute('aria-hidden', 'true');
            el.prepend(line);
            // Anything already on screen is built at once, so nothing visible ever blinks out
            if (el.getBoundingClientRect().top < window.innerHeight * 1.4) el.classList.add('is-built');
            else observer.observe(el);
        });
    }

    // What I make: a stack of strips; one is open at a time. Hover opens on desktop, tap or Enter anywhere.
    function initStack() {
        const stack = document.querySelector('.ev-stack');
        if (!stack) return;
        const rows = Array.from(stack.children);
        const hoverable = window.matchMedia('(hover: hover) and (pointer: fine) and (min-width: 900px)');
        const open = (row) => rows.forEach((r) => {
            const on = r === row;
            r.classList.toggle('is-open', on);
            r.querySelector('.ev-stack-tab').setAttribute('aria-expanded', String(on));
        });
        // Hover follows the hand, not the layout: strips sliding under a still cursor must not open,
        // and nothing re-opens until the current strip has finished moving
        let settleUntil = 0;
        let pending = 0;
        rows.forEach((row) => {
            row.querySelector('.ev-stack-tab').addEventListener('click', () => open(row));
            row.addEventListener('pointermove', (e) => {
                if (!hoverable.matches || e.pointerType !== 'mouse' || row.classList.contains('is-open')) return;
                if (e.movementX === 0 && e.movementY === 0) return;
                const wait = settleUntil - performance.now();
                // Still moving from the last open: if the hand rests here, open this one when that settles
                if (wait > 0) {
                    clearTimeout(pending);
                    pending = setTimeout(() => { if (row.matches(':hover')) { settleUntil = performance.now() + 500; open(row); } }, wait);
                    return;
                }
                settleUntil = performance.now() + 500;
                open(row);
            });
        });
        // Collapsing only starts once the script runs, so without it every entry stays readable
        stack.classList.add('is-ready');
        window.addEventListener('beforeprint', () => stack.classList.remove('is-ready'));
        window.addEventListener('afterprint', () => stack.classList.add('is-ready'));
    }

    // Header tucks away while scrolling down, returns on any scroll up or near the top
    function initHeaderTuck() {
        const header = document.querySelector('.site-header');
        if (!header) return;
        let last = window.scrollY;
        let ticking = false;
        const update = () => {
            const y = window.scrollY;
            const menuOpen = document.body.classList.contains('menu-open') || document.querySelector('.mobile-menu-overlay.is-open, .mobile-menu-overlay.active');
            if (y < 160 || y < last - 4 || menuOpen) header.classList.remove('is-tucked');
            else if (y > last + 4) header.classList.add('is-tucked');
            last = y;
            ticking = false;
        };
        window.addEventListener('scroll', () => {
            if (!ticking) { ticking = true; requestAnimationFrame(update); }
        }, { passive: true });
    }

    // A gold thread down the left edge, drawn as far as you have scrolled (CSS scroll timeline)
    function initThread() {
        if (!document.querySelector('main')) return;
        const thread = document.createElement('div');
        thread.className = 'ev-thread';
        thread.setAttribute('aria-hidden', 'true');
        thread.innerHTML = '<span></span><i></i>';
        document.body.appendChild(thread);
    }

    // Eased wheel scrolling on mouse and trackpad; touch screens and reduced motion keep native scrolling
    function initSmoothScroll() {
        // ?native turns eased scrolling off, for comparing feel on a given machine
        if (/[?&]native\b/.test(location.search)) return;
        if (reduceMotion || typeof window.Lenis !== 'function' || !window.matchMedia('(pointer: fine)').matches) return;
        const lenis = new window.Lenis({ lerp: 0.11, smoothWheel: true, anchors: true });
        const frame = (t) => {
            lenis.raf(t);
            requestAnimationFrame(frame);
        };
        requestAnimationFrame(frame);
        window.siteScroll = lenis;
    }

    // Sound, off unless the visitor turns it on: short synthesized cues, no audio files
    const sound = {
        on: false,
        ctx: null,
        play(name) {
            if (!this.on || !this.ctx) return;
            const ctx = this.ctx;
            const now = ctx.currentTime;
            const tone = (type, from, to, length, level) => {
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.type = type;
                osc.frequency.setValueAtTime(from, now);
                osc.frequency.exponentialRampToValueAtTime(to, now + length);
                gain.gain.setValueAtTime(level, now);
                gain.gain.exponentialRampToValueAtTime(0.0001, now + length);
                osc.connect(gain).connect(ctx.destination);
                osc.start(now);
                osc.stop(now + length + 0.02);
            };
            if (name === 'stamp') { tone('sine', 140, 55, 0.18, 0.22); tone('triangle', 900, 300, 0.05, 0.05); }
            if (name === 'stone') tone('triangle', 720, 380, 0.07, 0.09);
            if (name === 'capture') { tone('triangle', 520, 180, 0.12, 0.1); tone('sine', 220, 90, 0.16, 0.12); }
            if (name === 'tick') tone('square', 1800, 1400, 0.03, 0.025);
        },
    };
    window.siteSound = sound;

    function store(key, value) {
        try {
            if (value === undefined) return localStorage.getItem(key);
            localStorage.setItem(key, value);
        } catch (err) { /* private mode or blocked storage: the choice just is not remembered */ }
        return null;
    }

    // Bottom-left tools: Blueprint (key B) and Sound
    function initTools() {
        if (!document.querySelector('main')) return;
        const bar = document.createElement('div');
        bar.className = 'ev-tools';
        bar.setAttribute('role', 'toolbar');
        bar.setAttribute('aria-label', t('Page tools', 'Alat halaman'));

        const bp = document.createElement('button');
        bp.type = 'button';
        bp.className = 'ev-tool';
        bp.setAttribute('aria-pressed', 'false');
        bp.innerHTML = `<span class="ev-tool-long">${t('See how it\'s built', 'Lihat cara ia dibina')}</span><span class="ev-tool-short">${t('How it\'s built', 'Cara dibina')}</span><kbd>B</kbd>`;

        const snd = document.createElement('button');
        snd.type = 'button';
        snd.className = 'ev-tool';
        snd.setAttribute('aria-pressed', 'false');
        snd.textContent = t('Sound', 'Bunyi');

        bar.append(bp, snd);
        // Docked, never floating over the text: beside the nav links on desktop, inside the menu panel below that
        const wide = window.matchMedia('(min-width: 1280px)');
        const place = () => {
            const desk = wide.matches && document.querySelector('.ev-desk-nav');
            const menu = document.querySelector('.mobile-menu-footer');
            if (desk) desk.before(bar);
            else if (menu) menu.prepend(bar);
            else document.body.appendChild(bar);
            bar.classList.toggle('is-docked', Boolean(desk || menu));
        };
        place();
        wide.addEventListener('change', place);

        let loading = null;
        const loadBlueprint = () => loading || (loading = new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = '/js/blueprint.js?v=1.3';
            script.onload = resolve;
            script.onerror = reject;
            document.head.appendChild(script);
        }));
        async function toggleBlueprint(force) {
            await loadBlueprint();
            const on = window.siteBlueprint.set(force === undefined ? !window.siteBlueprint.isOn() : force);
            bp.setAttribute('aria-pressed', String(on));
            bp.querySelector('.ev-tool-long').textContent = on ? t('Close blueprint', 'Tutup pelan') : t('See how it\'s built', 'Lihat cara ia dibina');
            bp.querySelector('.ev-tool-short').textContent = on ? t('Close', 'Tutup') : t('How it\'s built', 'Cara dibina');
            sound.play('tick');
        }
        bp.addEventListener('click', () => toggleBlueprint().catch(() => {}));
        window.addEventListener('keydown', (e) => {
            if ((e.target.closest && e.target.closest('input, textarea, select')) || e.metaKey || e.ctrlKey || e.altKey) return;
            if (e.key === 'b' || e.key === 'B') toggleBlueprint().catch(() => {});
            if (e.key === 'Escape' && window.siteBlueprint && window.siteBlueprint.isOn()) toggleBlueprint(false);
        });

        function setSound(on) {
            sound.on = on;
            if (on && !sound.ctx) {
                const AC = window.AudioContext || window.webkitAudioContext;
                if (AC) sound.ctx = new AC();
            }
            if (sound.ctx && sound.ctx.state === 'suspended') sound.ctx.resume();
            snd.setAttribute('aria-pressed', String(on));
            snd.textContent = on ? 'Sound on' : 'Sound';
            store('vb-sound', on ? '1' : '0');
        }
        // A remembered "on" still waits for a click: browsers only allow audio after a gesture
        snd.addEventListener('click', () => {
            setSound(!sound.on);
            sound.play('tick');
        });
    }

    // Phones: a "Start a project" pill appears after the first screen and steps aside near the form
    function initStickyCta() {
        if (!window.matchMedia('(max-width: 767px)').matches || !document.querySelector('main')) return;
        const home = location.pathname === '/' || location.pathname === '/index';
        const cta = document.createElement('a');
        cta.className = 'ev-sticky-cta';
        cta.href = home ? '#contact' : '/#contact';
        cta.textContent = t('Start a project', 'Mulakan projek');
        document.body.appendChild(cta);
        const form = document.querySelector('#contact, .ev-sub-cta');
        let frame = 0;
        const update = () => {
            frame = 0;
            const past = window.scrollY > window.innerHeight * 0.7;
            let near = false;
            if (form) {
                const r = form.getBoundingClientRect();
                near = r.top < window.innerHeight && r.bottom > 0;
            }
            cta.classList.toggle('is-on', past && !near);
        };
        window.addEventListener('scroll', () => { if (!frame) frame = requestAnimationFrame(update); }, { passive: true });
        update();
    }

    // Visitor counts and page speed from real visits: Vercel Web Analytics, cookieless, production only
    function initAnalytics() {
        if (!/(^|\.)vinayakbhardwaj\.com$/.test(location.hostname)) return;
        if (navigator.doNotTrack === '1') return;
        window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };
        const script = document.createElement('script');
        script.defer = true;
        script.src = '/_vercel/insights/script.js';
        document.head.appendChild(script);
    }

    // Leaving the tab: the title keeps working
    function initTitle() {
        const original = document.title;
        document.addEventListener('visibilitychange', () => {
            document.title = document.hidden ? t('Still building… · Vinayak Bhardwaj', 'Masih membina… · Vinayak Bhardwaj') : original;
        });
    }

    // 404: write the address that was asked for into the report
    function initNotFound() {
        const path = document.querySelector('.nf-path');
        if (!path) return;
        let address = window.location.pathname;
        try { address = decodeURI(address); } catch (err) { /* keep it encoded */ }
        path.textContent = address || '/';
    }

    document.addEventListener('DOMContentLoaded', () => {
        // Each module is independent: a page without a module's markup must not stop the rest.
        [initSmoothScroll, initMenu, initShortcuts, initClock, initContactForm, initCopyLinks, initSheets, initNotFound, initBuild, initStack, initHeaderTuck, initThread, initTools, initTitle, initStickyCta, initAnalytics].forEach((init) => {
            try { init(); } catch (err) { console.warn(`[init] ${init.name} skipped:`, err); }
        });
    });
})();
