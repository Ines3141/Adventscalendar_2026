window.LUMI_SNOWMAN = (() => {
    let cleanup = () => { };
    function html(lang) {
        const de = lang === 'de';
        return `<form id="snow-lock"><label for="snow-code">${de ? 'Das geheimnisvolle Schloss' : 'The mysterious lock'}</label><div><input id="snow-code" inputmode="numeric" pattern="[0-9]{3}" maxlength="3" required autocomplete="off" aria-label="${de ? 'Dreistelliger Code' : 'Three-digit code'}"><button class="gold-button">${de ? '\u00d6ffnen' : 'Unlock'}</button></div><p id="snow-status" role="status"></p></form>`;
    }
    function bind(lang, effects = true) {
        const form = document.querySelector('#snow-lock');
        if (!form) return;
        const de = lang === 'de';
        const input = form.querySelector('input');
        input.oninput = () => { input.value = input.value.replace(/\D/g, '').slice(0, 3); };
        form.onsubmit = event => {
            event.preventDefault();
            if (input.value !== '468') { form.querySelector('#snow-status').textContent = de ? 'Das Schloss bleibt verschlossen!' : 'The lock remains closed!'; return; }
            if (document.querySelector('#snow-cinema')) return;
            const overlay = document.createElement('div');
            overlay.id = 'snow-cinema';
            overlay.setAttribute('role', 'dialog'); overlay.setAttribute('aria-modal', 'true');
            overlay.setAttribute('aria-label', de ? 'Eine eisige \u00dcberraschung' : 'An icy surprise');
            overlay.innerHTML = `<div class="snow-flash"></div><img class="snow-visitor" src="images/snowman/scary-snowman.png" alt=""><button class="snow-skip">${de ? 'Animation \u00fcberspringen' : 'Skip animation'}</button><div class="snow-message" hidden><p></p><button class="gold-button" hidden>${de ? 'Stern entgegennehmen' : 'Receive the star'}</button></div>`;
            document.body.append(overlay);
            const skip = overlay.querySelector('.snow-skip'), message = overlay.querySelector('.snow-message'), next = message.querySelector('button');
            const previous = document.activeElement;
            const app = document.querySelector('#app'); if (app) app.inert = true;
            skip.focus();
            let ctx, audio, timers = [], revealed = false, stopped = false;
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
            function finish() { next.hidden = false; next.focus(); }
            function reveal(playVoice) {
                if (stopped || revealed) return; revealed = true; timers.forEach(clearTimeout); silence(); overlay.classList.add('snow-revealed'); skip.hidden = true; message.hidden = false; message.querySelector('p').textContent = lines;
                if (playVoice && effects) { audio = new Audio('audio/snowman/voice-' + lang + '.m4a'); audio.onended = finish; audio.onerror = finish; audio.play().catch(finish); later(finish, 45000); } else finish();
            }
            function escape(e) { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); if (!revealed) reveal(false); else cleanup(); } }
            cleanup = () => { if (stopped) return; stopped = true; timers.forEach(clearTimeout); silence(); if (audio) { audio.pause(); audio.onended = audio.onerror = null; } document.removeEventListener('keydown', escape, true); overlay.remove(); if (app) app.inert = false; if (previous?.isConnected) previous.focus(); };
            document.addEventListener('keydown', escape, true);
            skip.onclick = () => reveal(false);
            next.onclick = () => { cleanup(); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); window.LUMI_STARS.discover(20, lang); };
            if (effects) try { const AC = window.AudioContext || window.webkitAudioContext; ctx = new AC(); void ctx.resume().catch(() => { }); const t = ctx.currentTime; tone(55, t, 11, .055); tone(58, t, 11, .035); crunch(t + 1.1, 1.6, .16); for (let i = 0; i < 6; i++) { const at = t + 3 + i * 1.05; crunch(at, .38, .045 + i * .016); tone(65, at, .24, .025 + i * .008); } } catch (e) { silence(); }
            if (matchMedia('(prefers-reduced-motion: reduce)').matches) reveal(false); else later(() => reveal(true), 11500);
        };
    }
    return { html, bind, stop: () => cleanup() };
})();
