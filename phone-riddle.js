window.LUMI_PHONE = (() => {
    let cleanup = () => { }, context;
    const messages = { en: '22255544422255 999933777666', de: '377788332225533 6688555555' };
    function html(lang) {
        const de = lang === 'de';
        return `<div id="lumi-phone-puzzle">
          <div class="lp-message"><small>${de ? 'Eingehende Nachricht' : 'Incoming message'}</small><div id="lp-code"></div></div>
          <div class="lp-phone"><div class="lp-speaker"></div><div class="lp-screen"><div id="lp-digits"></div><small id="lp-status" role="status"></small></div>
          <div class="lp-keys"><button type="button" id="lp-call" aria-label="Call" class="lp-green">&#9742;</button><button type="button" id="lp-delete" aria-label="Delete">&#9003;</button><button type="button" id="lp-end" aria-label="Hang up" class="lp-red">&#9742;</button>
          ${['1', '2 ABC', '3 DEF', '4 GHI', '5 JKL', '6 MNO', '7 PQRS', '8 TUV', '9 WXYZ', '*', '0', '#'].map(k => `<button type="button" data-key="${k[0]}">${k[0]}<small>${k.slice(2)}</small></button>`).join('')}</div></div>
          <div id="lp-success" hidden><p>${de ? 'Schicke das geheime Passwort an Ines, bevor du dein Abenteuer fortsetzt!' : 'Send the secret password to Ines before continuing your adventure!'}</p><button type="button" class="gold-button" id="lp-continue">&#10022; ${de ? 'Abenteuer fortsetzen' : 'Continue the adventure'} &#10022;</button></div></div>`;
    }
    function bind(lang) {
        cleanup();
        const panel = document.querySelector('#lumi-phone-puzzle');
        if (!panel) return;
        const de = lang === 'de', $ = id => panel.querySelector('#' + id);
        let digits = '', count = 0, busy = false, disposed = false, callTimer, audio, generation = 0;
        const message = messages[lang];
        const reveal = setInterval(() => {
            $('lp-code').textContent = message.slice(0, ++count).replace(' ', '\n');
            if (count >= message.length) clearInterval(reveal);
        }, 800);
        function tone(freq, duration = .12, second = 0) {
            try {
                const AC = window.AudioContext || window.webkitAudioContext;
                if (!AC) return;
                context ||= new AC();
                void context.resume().catch(() => { });
                const start = context.currentTime;
                [freq, second].filter(Boolean).forEach(f => {
                    const osc = context.createOscillator(), gain = context.createGain();
                    osc.frequency.value = f; gain.gain.value = .045;
                    osc.connect(gain); gain.connect(context.destination);
                    osc.onended = () => { osc.disconnect(); gain.disconnect(); };
                    osc.start(start); osc.stop(start + duration);
                });
            } catch (e) { }
        }
        function cancelCall() {
            generation++; clearTimeout(callTimer);
            if (audio) { audio.onended = audio.onerror = null; audio.pause(); audio = null; }
            busy = false;
        }
        cleanup = () => { disposed = true; clearInterval(reveal); cancelCall(); };
        function update() { $('lp-digits').textContent = digits; }
        panel.querySelectorAll('[data-key]').forEach(b => b.addEventListener('click', () => {
            if (busy || disposed) return;
            const key = b.dataset.key, i = '123456789*0#'.indexOf(key);
            tone([697, 770, 852, 941][Math.floor(i / 3)], .12, [1209, 1336, 1477][i % 3]);
            digits = (digits + key).slice(0, 40); update(); $('lp-status').textContent = '';
        }));
        $('lp-delete').onclick = () => { if (!busy) { digits = digits.slice(0, -1); update(); } };
        $('lp-end').onclick = () => { cancelCall(); digits = ''; update(); $('lp-status').textContent = ''; };
        $('lp-call').onclick = () => {
            if (busy || disposed || !digits) return;

            busy = true;
            const correct = digits === '0';
            const token = ++generation;

            const valid = () =>
                !disposed && token === generation;

            $('lp-status').textContent =
                de ? 'Verbindungsaufbau ...' : 'Connecting ...';

            tone(425, .65);

            function finish(status) {
                if (!valid()) return;
                cancelCall();
                digits = '';
                update();
                $('lp-status').textContent = status;
            }

            if (!correct) {
                callTimer = setTimeout(() => {
                    if (!valid()) return;

                    tone(480, .45, 620);

                    finish(de
                        ? 'Kein Anschluss unter dieser Nummer.'
                        : 'Number not in service.');
                }, 700);

                return;
            }

            function fail() {
                finish(de
                    ? 'Audio nicht verf\u00fcgbar. Bitte erneut versuchen.'
                    : 'Audio unavailable. Please try again.');
            }

            audio = new Audio('audio/phone/christmas-tree.m4a');

            const recording = audio;

            recording.onerror = fail;

            recording.onended = () => {
                if (!valid()) return;

                recording.onended = () => {
                    if (!valid()) return;

                    $('lp-success').hidden = false;

                    finish(de ? 'Verbunden' : 'Connected');
                };

                recording.src =
                    'audio/phone/correct-' + lang + '.m4a';

                recording.play().catch(fail);
            };

            $('lp-status').textContent =
                de ? 'Verbunden' : 'Connected';

            recording.play().catch(fail);
        };

        $('lp-continue').onclick = () => {
            if (busy || disposed) return;

            document.dispatchEvent(
                new KeyboardEvent('keydown', {
                    key: 'Escape',
                    bubbles: true
                })
            );
        };
    }
    return { html, bind, stop: () => cleanup() };
})();
