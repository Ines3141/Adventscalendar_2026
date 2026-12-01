window.LUMI_MUSIC = (() => {
    let audioContext;
    let cleanup = () => { };

    const frequencies = [
        261.63, 293.66, 329.63, 349.23,
        392.00, 440.00, 493.88, 523.25
    ];

    const letters = {
        de: ['K', 'R', 'S', 'A', 'T', 'M', 'U', 'L'],
        en: ['K', 'R', 'S', 'E', 'D', 'M', 'A', 'L']
    };

    const melody = [4, 1, 3, 6, 5];

    function html(lang) {
        const de = lang === 'de';

        return `
            <div class="music-puzzle" id="music-puzzle">

                <div class="music-decoration">
                    &#10022; &#9835; &#10022;
                </div>

                <button type="button" id="music-play">
                    &#9654; ${de
                ? 'Ganze Melodie anh\u00f6ren'
                : 'Listen to the full melody'}
                </button>

                <p class="music-note-label">
                    ${de
                ? 'H\u00f6re dir die einzelnen T\u00f6ne an:'
                : 'Listen to the individual notes:'}
                </p>

                <div class="music-note-buttons">
                    ${melody.map((_, i) => `
                        <button type="button"
                                class="music-single-note"
                                data-position="${i}">
                            <span>&#9835;</span>
                            ${de ? 'Ton' : 'Note'} ${i + 1}
                        </button>
                    `).join('')}
                </div>

                <p id="music-status" aria-live="polite"></p>

                <div class="music-keyboard">
                    ${letters[lang].map((letter, i) => `
                        <button type="button"
                                class="music-key"
                                data-note="${i}"
                                aria-label="${letter}">
                            ${letter}
                        </button>
                    `).join('')}
                </div>

                <p class="music-answer-label">
                    ${de ? 'Dein L\u00f6sungswort:' : 'Your secret word:'}
                </p>

                <div class="music-answer" id="music-answer">
                    ${melody.map((_, i) => `
                        <div class="music-answer-slot">
                            <small>${i + 1}</small>
                            <button type="button"
                                    class="music-letter-slot"
                                    data-slot="${i}"
                                    aria-label="${de ? 'Buchstabe' : 'Letter'} ${i + 1}">
                                ?
                            </button>
                        </div>
                    `).join('')}
                </div>

                <div class="music-actions">
                    <button type="button" id="music-undo">
                        &#8630; ${de ? 'Zur\u00fcck' : 'Undo'}
                    </button>

                    <button type="button" id="music-clear">
                        ${de ? 'Neustart' : 'Reset'}
                    </button>
                </div>

                <p class="music-answer-label">
                    ${de
                ? 'Schicke deine L\u00f6sung an Ines, bevor du dein Abenteuer fortsetzt!'
                : 'Send your answer to Ines before continuing your adventure!'}
                </p>

                <button type="button" id="music-continue-adventure">
                    &#10022; ${de ? 'Abenteuer fortsetzen' : 'Continue the adventure'} &#10022;
                </button>
            </div>
        `;
    }

    function bind(lang) {
        cleanup();

        const panel = document.querySelector('#music-puzzle');
        if (!panel) return;

        const de = lang === 'de';

        const play = panel.querySelector('#music-play');
        const status = panel.querySelector('#music-status');

        const keys = [
            ...panel.querySelectorAll('.music-key')
        ];

        const noteButtons = [
            ...panel.querySelectorAll('.music-single-note')
        ];

        const slots = [
            ...panel.querySelectorAll('.music-letter-slot')
        ];

        let selected = Array(5).fill('');
        let currentSlot = 0;
        let history = [];
        let playing = false;
        let disposed = false;
        let timer;

        const voices = new Set();

        function stopVoices() {
            voices.forEach(osc => {
                try { osc.stop(); } catch (e) { }
            });
            voices.clear();
        }

        cleanup = () => {
            disposed = true;
            clearTimeout(timer);
            stopVoices();
        };

        async function prepareAudio() {
            const AudioClass =
                window.AudioContext ||
                window.webkitAudioContext;

            if (!AudioClass) {
                throw new Error('Audio unavailable');
            }

            if (!audioContext) {
                audioContext = new AudioClass();
            }

            await audioContext.resume();
        }

        function note(index, start) {
            if (disposed) return;

            const frequency = frequencies[index];
            const gain = audioContext.createGain();

            gain.gain.setValueAtTime(0.001, start);

            gain.gain.exponentialRampToValueAtTime(
                0.22, start + 0.025
            );

            gain.gain.exponentialRampToValueAtTime(
                0.001, start + 0.65
            );

            gain.connect(audioContext.destination);

            [1, 2, 3].forEach((harmonic, i) => {
                const osc = audioContext.createOscillator();
                const level = audioContext.createGain();

                osc.type = 'sine';
                osc.frequency.value = frequency * harmonic;
                level.gain.value = [1, 0.22, 0.08][i];

                osc.connect(level);
                level.connect(gain);

                voices.add(osc);

                osc.onended = () => {
                    voices.delete(osc);
                    osc.disconnect();
                    level.disconnect();

                    if (i === 2) gain.disconnect();
                };

                osc.start(start);
                osc.stop(start + 0.7);
            });
        }

        function updateAnswer() {
            slots.forEach((slot, i) => {
                slot.textContent = selected[i] || '?';

                slot.classList.toggle(
                    'music-slot-active',
                    i === currentSlot
                );

                slot.setAttribute(
                    'aria-pressed',
                    String(i === currentSlot)
                );
            });

            noteButtons.forEach((button, i) => {
                button.classList.toggle(
                    'music-note-selected',
                    i === currentSlot
                );
            });
        }

        function setPlaying(value) {
            playing = value;
            play.disabled = value;

            keys.forEach(key => key.disabled = value);

            noteButtons.forEach(button => {
                button.disabled = value;
            });

            slots.forEach(slot => slot.disabled = value);
        }

        function audioError() {
            status.textContent = de
                ? 'Der Ton konnte nicht abgespielt werden.'
                : 'Audio could not be played.';
        }

        // Play the complete melody.

        play.addEventListener('click', async () => {
            if (playing || disposed) return;

            setPlaying(true);

            try {
                await prepareAudio();
                if (disposed) return;

                stopVoices();

                status.textContent = de
                    ? 'H\u00f6re aufmerksam zu ...'
                    : 'Listen carefully ...';

                const start =
                    audioContext.currentTime + 0.1;

                melody.forEach((index, i) => {
                    note(index, start + i * 0.9);
                });

                timer = setTimeout(() => {
                    if (disposed) return;

                    setPlaying(false);

                    status.textContent = de
                        ? 'Jetzt bist du dran!'
                        : 'Now it is your turn!';
                }, 4600);

            } catch (e) {
                if (disposed) return;

                setPlaying(false);
                audioError();
            }
        });

        // Play individual notes.

        noteButtons.forEach((button, index) => {
            button.addEventListener('click', async () => {
                if (playing || disposed) return;

                currentSlot = index;
                updateAnswer();
                setPlaying(true);

                try {
                    await prepareAudio();
                    if (disposed) return;

                    stopVoices();

                    status.textContent = de
                        ? `Du h\u00f6rst Ton ${index + 1} ...`
                        : `Listening to note ${index + 1} ...`;

                    note(
                        melody[index],
                        audioContext.currentTime + 0.01
                    );

                    timer = setTimeout(() => {
                        if (disposed) return;

                        setPlaying(false);

                        status.textContent = de
                            ? 'Welche Taste klingt genauso?'
                            : 'Which key sounds the same?';
                    }, 750);

                } catch (e) {
                    if (disposed) return;

                    setPlaying(false);
                    audioError();
                }
            });
        });

        // Select any answer box.

        slots.forEach((slot, index) => {
            slot.addEventListener('click', () => {
                if (playing || disposed) return;

                currentSlot = index;
                updateAnswer();

                status.textContent = de
                    ? `W\u00e4hle Buchstabe ${index + 1}.`
                    : `Choose letter ${index + 1}.`;
            });
        });

        // Play piano keys and enter letters.

        keys.forEach((key, index) => {
            key.addEventListener('click', async () => {
                if (playing || disposed) return;

                const targetSlot = currentSlot;

                try {
                    await prepareAudio();

                    if (playing || disposed) return;

                    stopVoices();

                    note(
                        index,
                        audioContext.currentTime + 0.01
                    );

                    key.classList.add('music-key-active');

                    setTimeout(() => {
                        key.classList.remove(
                            'music-key-active'
                        );
                    }, 250);

                    if (targetSlot >= 0) {
                        history.push({
                            slot: targetSlot,
                            previous: selected[targetSlot]
                        });

                        selected[targetSlot] =
                            letters[lang][index];

                        currentSlot = targetSlot;
                        updateAnswer();
                    }

                } catch (e) {
                    if (!disposed) audioError();
                }
            });
        });

        // Undo the most recent letter change.

        panel.querySelector('#music-undo')
            .addEventListener('click', () => {
                if (playing) return;

                const last = history.pop();

                if (last) {
                    selected[last.slot] = last.previous;
                    currentSlot = last.slot;
                    updateAnswer();
                }
            });

        // Reset the entire answer.

        panel.querySelector('#music-clear')
            .addEventListener('click', () => {
                if (playing) return;

                stopVoices();

                selected = Array(5).fill('');
                currentSlot = 0;
                history = [];
                status.textContent = '';

                updateAnswer();
            });

        panel.querySelector('#music-continue-adventure')
            .addEventListener('click', () => {
                if (playing || disposed) return;
                stopVoices();
                window.LUMI_STARS.discover(8, lang);
            });

        updateAnswer();
    }

    return {
        html,
        bind,
        stop: () => cleanup()
    };
})();