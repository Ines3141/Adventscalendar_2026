window.LUMI_SNOWMAN = (() => {
    let cleanup = () => { };
    function html(lang) {
        const de = lang === 'de';
        return `<form id="snow-lock"><label for="snow-code">${de ? 'Das geheimnisvolle Schloss' : 'The mysterious lock'}</label><div class="snow-shackle"></div><div class="snow-brass"><div class="snow-wheels">${[0, 1, 2].map(i => `<div class="snow-wheel"><button type="button" data-wheel="${i}" data-step="1" aria-label="+ ${i + 1}">&#9650;</button><output>0</output><button type="button" data-wheel="${i}" data-step="-1" aria-label="- ${i + 1}">&#9660;</button></div>`).join('')}</div><input id="snow-code" inputmode="numeric" pattern="[0-9]{3}" maxlength="3" required value="000" autocomplete="off" aria-label="${de ? 'Dreistelliger Code' : 'Three-digit code'}"><button class="gold-button">${de ? '\u00d6ffnen' : 'Unlock'}</button></div><p id="snow-status" role="status"></p></form>`;
    }
    function bind(lang, effects = true) {
        const form = document.querySelector('#snow-lock');
        if (!form) return;
        const de = lang === 'de';
        const input = form.querySelector('input');
        const outputs = [...form.querySelectorAll('output')];
        function sync() { outputs.forEach((o, i) => o.textContent = input.value[i] || '0'); }
        input.oninput = () => { input.value = input.value.replace(/\D/g, '').slice(0, 3); sync(); };
        form.querySelectorAll('[data-wheel]').forEach(b => b.onclick = () => { const a = input.value.padEnd(3, '0').split(''), i = Number(b.dataset.wheel); a[i] = String((Number(a[i]) + Number(b.dataset.step) + 10) % 10); input.value = a.join(''); sync(); });
        form.onsubmit = event => {
            event.preventDefault();

            const code = input.value.trim();

            if (code !== '468' && code !== '469') {
                form.querySelector('#snow-status').textContent =
                    de ? 'Das Schloss bleibt verschlossen!'
                        : 'The lock remains closed!';
                return;
            }

            if (document.querySelector('#snow-cinema')) return;
            const overlay = document.createElement('div');
            overlay.id = 'snow-cinema';
            overlay.setAttribute('role', 'dialog'); overlay.setAttribute('aria-modal', 'true');
            overlay.setAttribute('aria-label', de ? 'Eine eisige \u00dcberraschung' : 'An icy surprise');
            overlay.innerHTML = `<div class="snow-flash"></div><div class="snow-visitor"><img class="snow-face" src="images/snowman/scary-snowman.png" alt=""><svg class="snow-warning-eyes" viewBox="0 0 1142 1378" aria-hidden="true"><path d="M 495 342 Q 526 337 565 367 M 638 329 Q 667 296 698 292" fill="none" stroke="#39251d" stroke-width="13" stroke-linecap="round"/></svg></div><button class="snow-skip">${de ? 'Animation \u00fcberspringen' : 'Skip animation'}</button><div class="snow-message" hidden><p></p><button class="gold-button" hidden>${de ? 'Stern entgegennehmen' : 'Receive the star'}</button></div>`;
            document.body.append(overlay);
            const skip = overlay.querySelector('.snow-skip'), message = overlay.querySelector('.snow-message'), next = message.querySelector('button');
            const previous = document.activeElement;
            const app = document.querySelector('#app'); if (app) app.inert = true;
            skip.focus();
            let ctx, audio, timers = [], revealed = false, stopped = false, faceTimer;
            const visitor = overlay.querySelector('.snow-face'), folder = 'images/snowman/';
            ['talk.png', 'blink.png'].forEach(f => { const img = new Image(); img.src = folder + f; });
            function stopFace() { clearInterval(faceTimer); overlay.classList.remove('snow-warning'); visitor.src = folder + 'scary-snowman.png'; }
            function animateFace() { let n = 0; faceTimer = setInterval(() => { n++; const progress = audio && Number.isFinite(audio.duration) ? audio.currentTime / audio.duration : 0; const warning = progress >= .34 && progress < .60; overlay.classList.toggle('snow-warning', warning); visitor.src = folder + (n % 19 === 0 && !warning ? 'blink.png' : n % 2 ? 'talk.png' : 'scary-snowman.png'); }, 180); }
            const later = (fn, ms) => timers.push(setTimeout(fn, ms));
            const lines = de ? 'Na endlich! Da seid ihr ja!\nHier ist euer Stern.\nUnd wehe, ihr verliert ihn noch einmal!\nAch ja \u2026 das geheime Passwort lautet \u2026\nEinen frohen vierten Advent!' : "About time! There you are!\nHere's your star.\nAnd don't you dare lose it again!\nOh, and \u2026 the secret password is \u2026\nHappy Fourth Sunday of Advent!";
            function silence() { if (ctx) { void ctx.close().catch(() => { }); ctx = null; } }
            function tone(freq, start, duration, volume, type = 'sine') {
                const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = freq; o.connect(g); g.connect(ctx.destination); g.gain.setValueAtTime(0, start); g.gain.linearRampToValueAtTime(volume, start + .04); g.gain.exponentialRampToValueAtTime(.0001, start + duration); o.start(start); o.stop(start + duration);
            }
            function crunch(start, duration, volume) {
                const b = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * duration), ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
                const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = b; f.type = 'lowpass'; f.frequency.value = 650; s.connect(f); f.connect(g); g.connect(ctx.destination); g.gain.setValueAtTime(volume, start); g.gain.exponentialRampToValueAtTime(.0001, start + duration); s.start(start);
            }
            const reminder = de ? 'Schicke das geheime Passwort an Ines!' : 'Send the secret password to Ines!';
            let finished = false;
            function finish(fallback = false) {
                if (stopped || finished) return;
                finished = true;
                if (audio) { audio.pause(); audio.onplaying = audio.onended = audio.onerror = null; }
                stopFace();
                message.querySelector('p').textContent = fallback ? lines + '\n\n' + reminder : reminder;
                message.hidden = false;
                next.hidden = false;
                next.focus();
            }
            function reveal(playVoice) {
                if (stopped || revealed) return;
                revealed = true; timers.forEach(clearTimeout); silence();
                overlay.classList.add('snow-revealed'); skip.hidden = true;
                if (playVoice && effects) {
                    audio = new Audio('audio/snowman/voice-' + lang + '.m4a');
                    audio.onplaying = () => { if (!finished && !stopped && !matchMedia('(prefers-reduced-motion: reduce)').matches) { stopFace(); animateFace(); } };
                    audio.onended = () => finish(false);
                    audio.onerror = () => finish(true);
                    audio.play().catch(() => finish(true));
                    later(() => finish(true), 45000);
                } else finish(true);
            }
            function escape(e) { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); if (!revealed) reveal(false); else cleanup(); } }
            cleanup = () => { if (stopped) return; stopped = true; stopFace(); timers.forEach(clearTimeout); silence(); if (audio) { audio.pause(); audio.onplaying = audio.onended = audio.onerror = null; } document.removeEventListener('keydown', escape, true); overlay.remove(); if (app) app.inert = false; if (previous?.isConnected) previous.focus(); };
            document.addEventListener('keydown', escape, true);
            skip.onclick = () => reveal(false);
            next.onclick = () => { cleanup(); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); window.LUMI_STARS.discover(20, lang); };
            if (effects) try { const AC = window.AudioContext || window.webkitAudioContext; ctx = new AC(); void ctx.resume().catch(() => { }); const t = ctx.currentTime; tone(55, t, 15.8, .045); tone(58, t, 15.8, .025); crunch(t + 4, 1.6, .14); crunch(t + 10, 1.4, .17);[6, 7.5, 8.8, 10, 11, 11.9, 12.7, 13.4, 14, 14.5, 14.9, 15.25].forEach((v, i) => { const at = t + v; crunch(at, .28, .035 + i * .009); tone(65, at, .22, .02 + i * .004); }); } catch (e) { silence(); }
            if (matchMedia('(prefers-reduced-motion: reduce)').matches) reveal(false); else later(() => reveal(true), 16000);
        };
    }
    return { html, bind, stop: () => cleanup() };
})();
