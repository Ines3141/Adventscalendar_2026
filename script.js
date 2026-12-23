// Lumi Advent Calendar — edit riddle instructions in RIDDLE_TEXT below.
// Edit leaderboard names in leaderboard.js.

"use strict";
const EDITOR_MODE = false;
let today = null; // { year, month (0–11), day } in deutscher Zeit, einmal pro Seitenaufruf

/** Original, synthesized sound effects. All sound requires an explicit opt-in. */
let context;
let musicEnabled = localStorage.getItem('winter-music') !== 'off';
let audioSettingsOpen = false;
let enabled = localStorage.getItem('winter-sound') !== 'off';
function soundEnabled() { return enabled; }
function toggleSound() {
    enabled = !enabled;
    localStorage.setItem('winter-sound', enabled ? 'on' : 'off');
    if (enabled)
        playSound('arrival');
    return enabled;
}
function tone(ctx, hz, start, duration, volume, shape = 'sine', endHz) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = shape;
    osc.frequency.setValueAtTime(hz, start);
    if (endHz)
        osc.frequency.exponentialRampToValueAtTime(endHz, start + duration);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + Math.min(.035, duration / 4));
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + .01);
}
const files = { door: 'wooden-door-creak.wav', magic: 'magic-chime.wav', success: 'success-chime.wav', choir: 'angelic-ahh.wav' };
function playSound(kind) {
    if (!enabled)
        return;
    const file = files[kind];
    if (file) {
        const a = new Audio(`${'./'}audio/${file}`);
        a.volume = kind === 'door' ? .55 : kind === 'choir' ? .48 : .32;
        void a.play().catch(() => { });
        return;
    }
    try {
        context ?? (context = new AudioContext());
        const ctx = context;
        if (ctx.state === 'suspended')
            void ctx.resume();
        const now = ctx.currentTime + .025;
        if (kind === 'door') {
            // Low, wavering wooden-hinge creak, synthesized locally (no external recording).
            const osc = ctx.createOscillator();
            const filter = ctx.createBiquadFilter();
            const gain = ctx.createGain();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(105, now);
            osc.frequency.linearRampToValueAtTime(78, now + .28);
            osc.frequency.linearRampToValueAtTime(137, now + .49);
            osc.frequency.linearRampToValueAtTime(88, now + .68);
            filter.type = 'lowpass';
            filter.frequency.value = 420;
            gain.gain.setValueAtTime(.0001, now);
            gain.gain.linearRampToValueAtTime(.045, now + .12);
            gain.gain.linearRampToValueAtTime(.022, now + .42);
            gain.gain.exponentialRampToValueAtTime(.0001, now + .7);
            osc.connect(filter).connect(gain).connect(ctx.destination);
            osc.start(now);
            osc.stop(now + .71);
            return;
        }
        const melodies = {
            door: [330, 440, 554, 659], success: [523, 659, 784, 1047, 1319],
            hint: [880, 740, 988], toggle: [523, 784], wrong: [330, 294],
            arrival: [392, 494, 587, 784, 988, 1175], flutter: [660, 880, 740, 1047, 880],
            magic: [784, 988, 1175, 1568], return: [784, 587, 494], choir: [392, 494, 587, 784]
        };
        const step = kind === 'arrival' ? .16 : kind === 'success' ? .13 : .105;
        const duration = kind === 'arrival' ? .62 : kind === 'wrong' ? .23 : .39;
        melodies[kind].forEach((hz, i) => tone(ctx, hz, now + i * step, duration, kind === 'arrival' ? .038 : .035, kind === 'wrong' ? 'triangle' : 'sine'));
        if (kind === 'flutter' || kind === 'arrival') {
            for (let i = 0; i < 6; i++)
                tone(ctx, 1100 + i * 130, now + i * .085, .16, .008, 'triangle', 1700 + i * 120);
        }
        if (kind === 'success' || kind === 'magic') {
            for (let i = 0; i < 9; i++)
                tone(ctx, 850 + i * 85, now + i * .06, .24, .007, 'sine');
        }
    }
    catch { /* Sound is optional; never interrupt gameplay. */ }
}


const root = document.querySelector('#app');
const base = './';
let lang = localStorage.getItem('winter-lang') === 'en' ? 'en' : 'de';
let name = localStorage.getItem('winter-player-name') || '';
let welcomed = localStorage.getItem('winter-new-welcome') === 'yes';
let active = 0;
let riddleOpen = false;
let storyStep = 0;
let puzzleOnly = false;
let dialogue = null;
let storyTimer = null;
let storyPaused = false;
let storyGeneration = 0;
function stopDialogue() {
    storyGeneration++;
    clearTimeout(storyTimer);
    if (dialogue) { dialogue.pause(); dialogue = null; }
}
function storyContent() {
    const chapter = window.LUMI_STORIES?.[active];
    const story = chapter?.[lang];
    const t = tr[lang];
    if (!story) return `${elf()}<h2>${esc(t.story)}</h2><p>${esc(t.storyText)}</p>`;
    const de = lang === 'de';
    const image = story.image || chapter.image;
    return `${image ? `<img class="story-illustration" src="${base}${esc(image)}" alt="Lumi" />` : ''}<h2>${esc(story.title)}</h2><div class="story-controls"><button id="story-pause">${de ? 'Pause' : 'Pause'}</button><button id="story-restart">↻ ${de ? 'Von vorne' : 'Replay'}</button></div><div id="story-transcript" role="log" aria-live="polite"></div>`;
}
function runStory() {
    const transcript = document.querySelector('#story-transcript');
    const steps = window.LUMI_STORIES?.[active]?.[lang]?.steps;
    if (!transcript || !steps) return;
    const generation = storyGeneration;
    const de = lang === 'de';
    const playerName = name.trim() || (localStorage.getItem('winter-player-name') || '').trim() || tr[lang].noName;
    const valid = () => generation === storyGeneration && transcript.isConnected;
    const pause = document.querySelector('#story-pause');
    const open = document.querySelector('#open-riddle');
    storyPaused = false;
    storyStep = 0;
    const schedule = (ms) => { clearTimeout(storyTimer); if (!storyPaused && valid()) storyTimer = setTimeout(next, ms); };
    function next() {
        if (!valid() || storyPaused) return;
        if (storyStep >= steps.length) { pause.disabled = true; open.textContent = (active === 24 ? (de ? 'Wie geht die Geschichte weiter?' : 'How does the story continue?') : tr[lang].open) + ' ✧'; open.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); return; }
        const step = steps[storyStep++];
        const line = document.createElement('div');
        const speaker = step.speaker || (step.audio ? 'lumi' : 'narrator');
        line.className = 'story-entry story-' + speaker;
        if (step.effect === 'bang') {
            line.classList.add('story-bang');

            const card = document.querySelector('.modal-card');

            if (card && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
                card.animate([
                    { transform: 'translateX(0)' },
                    { transform: 'translateX(-7px)' },
                    { transform: 'translateX(7px)' },
                    { transform: 'translateX(-5px)' },
                    { transform: 'translateX(5px)' },
                    { transform: 'translateX(0)' }
                ], {
                    duration: 450,
                    easing: 'ease-out'
                });
            }
        }
        if (speaker !== 'narrator') {
            const label = document.createElement('small');
            label.textContent = speaker === 'lumi'
                ? 'Lumi'
                : speaker === 'fox'
                    ? (lang === 'de' ? 'Herr Fuchs' : 'Mr. Fox')
                    : speaker === 'nikolaus'
                        ? (lang === 'de' ? 'Nikolaus' : 'St. Nicholas')
                        : speaker === 'caller'
                            ? (lang === 'de' ? 'Unbekannter Anrufer' : 'Unknown Caller')
                            : speaker === 'creature'
                                ? '???'
                                : playerName;
            line.append(label);
        }
        const text = document.createElement('p'); text.textContent = step.text.replaceAll('{name}', () => playerName); line.append(text); transcript.append(line);
        requestAnimationFrame(() => {
            line.scrollIntoView({
                block: 'end',
                behavior: 'smooth'
            });
        });
        const reading = Math.max(1000, text.textContent.split(/\s+/).length * 160 + 350);
        if (!step.audio || !soundEnabled()) { schedule(reading); return; }
        backgroundMusic.pause();
        const audio = new Audio(base + 'audio/story/' + step.audio); dialogue = audio;
        let finished = false;
        const done = () => { if (finished || !valid() || dialogue !== audio) return; finished = true; clearTimeout(storyTimer); audio.pause(); dialogue = null; startBackgroundMusic(); schedule(step.after || 100); };
        audio.addEventListener('ended', done, { once: true }); audio.addEventListener('error', done, { once: true });
        audio.play().catch(() => { if (!valid() || dialogue !== audio) return; dialogue = null; startBackgroundMusic(); schedule(reading); });
        storyTimer = setTimeout(done, 30000);
    }
    pause.addEventListener('click', () => {
        storyPaused = !storyPaused; pause.textContent = storyPaused ? (de ? 'Fortsetzen' : 'Resume') : 'Pause';
        clearTimeout(storyTimer);
        if (storyPaused) { if (dialogue) dialogue.pause(); }
        else if (dialogue) { const audio = dialogue; audio.play().catch(() => { if (dialogue === audio) { dialogue = null; startBackgroundMusic(); schedule(1500); } }); storyTimer = setTimeout(() => { if (dialogue === audio) { audio.pause(); dialogue = null; startBackgroundMusic(); schedule(1200); } }, 30000); }
        else schedule(1200);
    });
    schedule(500);
}
let cinematic = false;
let peeking = false;
let sent = new Set(JSON.parse(localStorage.getItem('winter-sent-days') || '[]'));
let preview = EDITOR_MODE && localStorage.getItem('winter-preview') === 'yes';
let leaders = [];
let leaderboardOpen = false;
function countdown() {
    const n = countdownDays(); if (n === 0)
        return ''; const de = lang === 'de'; return `<section class="tear-countdown" aria-label="${de ? 'Countdown bis Dezember' : 'Countdown to December'}"><div class="tear-pin">✦</div><div class="tear-top">${de ? 'NOCH' : 'ONLY'}</div><div class="tear-number">${n}</div><div class="tear-bottom">${de ? (n === 1 ? 'TAG BIS ZUM ADVENT' : 'TAGE BIS ZUM ADVENT') : (n === 1 ? 'DAY UNTIL ADVENT' : 'DAYS UNTIL ADVENT')}</div><div class="tear-perforation">✂ ┄ ┄ ┄ ┄ ┄ ┄</div><p>${de ? 'Lumi zählt die Tage bis zum ersten Türchen!' : 'Lumi is counting down to the first door!'}</p><button class="countdown-share" id="share-countdown">${de ? '✉ Einladung teilen' : '✉ Share invitation'}</button></section>`;
}
function leaderboard() { const de = lang === 'de'; return `<section class="leaderboard" id="leaderboard"><div class="leaderboard-heading"><div><span class="eyebrow">✦ ${de ? 'STERNENRANGLISTE' : 'STAR RANKINGS'} ✦</span><h2>🏆 ${de ? 'Lumis Sternen-Champions' : 'Lumi’s Star Champions'}</h2></div><button id="toggle-leaderboard" aria-expanded="${leaderboardOpen}">${leaderboardOpen ? (de ? 'Weniger' : 'Less') : (de ? 'Rangliste ansehen' : 'View rankings')} ${leaderboardOpen ? '⌃' : '⌄'}</button></div><p>${de ? 'Schick Ines deine Antwort. Die Rangliste wird von Hand aktualisiert.' : 'Send Ines your answer. The leaderboard is updated manually.'}</p>${leaderboardOpen ? `<div class="leaderboard-list">${leaders.length ? leaders.map((entry, i) => `<div class="leaderboard-entry"><span class="leaderboard-rank">${['🥇', '🥈', '🥉'][i] || '#' + (i + 1)}</span><strong>${esc(entry.name)}</strong><span>⭐ ${entry.stars}</span></div>`).join('') : `<div class="leaderboard-empty">${de ? 'Noch keine Champions! Sei dabei und sichere dir deinen Platz.' : 'No champions yet! Join in and claim your place.'}</div>`}</div>` : ''}</section>`; }
function loadLeaderboard() {
    leaders = (window.LUMI_LEADERBOARD || [])
        .filter(x => x && typeof x.name === 'string' && Number.isFinite(x.stars) && x.stars >= 0 && x.stars <= 72)
        .map(x => ({ name: x.name.slice(0, 28), stars: x.stars }))
        .sort((a, b) => b.stars - a.stars).slice(0, 50);
}
const tr = {
    en: { title: 'The Three Lost Winter Stars', subtitle: 'A little winter mystery, just for you', hello: 'A winter adventure is waiting for you.', welcome: 'Oh no! Lumi dropped the three stars, and their magical pieces scattered across the winter world! Help her find the missing star fragments. Behind each Advent door, a new riddle brings you one step closer to making the Winter Star shine again.', enter: 'Enter your name', placeholder: 'Your name', begin: 'Begin the adventure', skip: 'Skip', calendar: 'Your Advent Calendar', doors: 'Choose a door to discover today’s surprise', preview: 'Preview all doors', door: 'Door', locked: 'Opens in December', back: 'Back to calendar', story: 'A little message from Lumi', storyText: 'A new piece of winter magic is waiting behind this door. Are you ready to take a closer look?', open: 'Open riddle', send: 'Send to me', sent: 'A little sparkle for you! ✨', sentNote: 'This is a celebration only — nothing is sent yet.', close: 'Close', riddle: 'Your A4 riddle will appear here', empty: 'Add your finished PowerPoint puzzle as an image when you are ready.', print: 'Print A4', nameNote: 'Your name stays on this device.', change: 'Change name', replay: 'Welcome page', language: 'Deutsch', day: 'Day', hint: 'Click the small × to return to the door.', noName: 'Winter guest', watch: 'Watch the film', skipFilm: 'Skip film', filmTitle: 'The Three Lost Winter Stars', filmHelp: 'oh no! Lumi dropped the stars, and their pieces scattered everywhere! Help her find the missing fragments and make the Winter Star shine again.', replayFilm: 'Replay film' },
    de: { title: 'Die drei verlorenen Wintersterne', subtitle: 'Ein kleines Wintergeheimnis nur für dich', hello: 'Ein Winterabenteuer wartet auf dich.', welcome: 'Oh nein! Lumi hat die drei Sterne fallen lassen! Ihre magischen Splitter sind überall in der Winterwelt verstreut. Hilf Lumi, die verlorenen Sternensplitter wiederzufinden! Hinter jedem Adventstürchen wartet ein Rätsel, das euch dem leuchtenden Winterstern ein Stück näherbringt.', enter: 'Wie heißt du?', placeholder: 'Dein Name', begin: 'Abenteuer beginnen', skip: 'Überspringen', calendar: 'Dein Adventskalender', doors: 'Wähle ein Türchen und entdecke die Überraschung', preview: 'Alle Türchen ansehen', door: 'Türchen', locked: 'Öffnet im Dezember', back: 'Zurück zum Kalender', story: 'Eine Nachricht von Lumi', storyText: 'Hinter diesem Türchen wartet ein neuer Funke Wintermagie. Bist du bereit?', open: 'Rätsel öffnen', send: 'An mich senden', sent: 'Ein kleiner Zauberfunke für dich! ✨', sentNote: 'Das ist nur eine Animation – es wird noch nichts verschickt.', close: 'Schließen', riddle: 'Hier erscheint dein A4-Rätsel', empty: 'Füge später dein fertiges PowerPoint-Rätsel als Bild ein.', print: 'A4 drucken', nameNote: 'Dein Name bleibt auf diesem Gerät.', change: 'Namen ändern', replay: 'Willkommensseite', language: 'English', day: 'Tag', hint: 'Mit dem kleinen × kommst du zurück.', noName: 'Wintergast', watch: 'Film ansehen', skipFilm: 'Film überspringen', filmTitle: 'Die drei verlorenen Wintersterne', filmHelp: 'oh nein! Lumi hat die Sterne fallen lassen! Hilf ihr, die verlorenen Sternensplitter wiederzufinden, damit der Winterstern wieder leuchten kann.', replayFilm: 'Film erneut ansehen' }
};
const esc = (v) => v.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function countdownDays() {
    if (!today) return 0;
    const year = today.month === 11 ? today.year + 1 : today.year;
    const target = Date.UTC(year, 11, 1);
    const todayUtc = Date.UTC(today.year, today.month, today.day);
    return Math.max(0, Math.round((target - todayUtc) / 86400000));
}

function available(day) {
    if (preview) return true;
    return !!today && today.month === 11 && today.day >= day;
}



async function loadToday() {
    try {
        const res = await fetch('./', { method: 'HEAD', cache: 'no-store' });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const header = res.headers.get('Date');
        if (!header) throw new Error('Kein Date-Header');
        const parts = new Intl.DateTimeFormat('en-US', {
            timeZone: 'Europe/Berlin', year: 'numeric', month: 'numeric', day: 'numeric'
        }).formatToParts(new Date(Date.parse(header)));
        const get = t => Number(parts.find(p => p.type === t).value);
        today = { year: get('year'), month: get('month') - 1, day: get('day') };
        console.log('Heute (Webseite):', today);
    } catch (err) {
        console.log('Webseite nicht erreichbar, nehme Gerätedatum:', err);
        const now = new Date();
        today = { year: now.getFullYear(), month: now.getMonth(), day: now.getDate() };
        console.log('Heute (Gerät):', today);
    }
}

// Secret testing command for Lumi's creator
window.lumiEditor = function (enabled = true) {
    preview = enabled;
    render();
    console.log(
        enabled
            ? "🎄 Lumi editor mode ON — all doors unlocked!"
            : "🎄 Lumi editor mode OFF — normal calendar!"
    );
};
// Players named "InesTimBanana" get the editor mode (all doors unlocked) automatically.
function unlockForEditorName() {
    if (name.trim() === 'InesTimBanana' && !preview)
        window.lumiEditor(true);
}
function elf(size = 'small') { return `<img class="elf elf-${size}" src="${base}lumi-illustrated.png" alt="Lumi, the winter elf" />`; }
function snow() { return `<div class="floating-snow" aria-hidden="true">${Array.from({ length: 22 }, (_, i) => `<i style="--i:${i};--x:${(i * 37) % 100}%;--d:${(i * 7) % 15}s;--t:${12 + (i % 8) * 2}s">${i % 3 === 0 ? '❄' : '✧'}</i>`).join('')}</div>`; }
function soundButton() {
    const de = lang === 'de';
    return `<div class="audio-settings"><button type="button" id="audio-settings-toggle" class="sound-toggle" aria-label="${de ? 'Toneinstellungen' : 'Audio settings'}" aria-expanded="${audioSettingsOpen}" aria-controls="audio-settings-panel">⚙️</button><div id="audio-settings-panel" class="audio-settings-panel" ${audioSettingsOpen ? '' : 'hidden'}><strong>${de ? 'Toneinstellungen' : 'Audio settings'}</strong><label><input type="checkbox" id="music-toggle" ${musicEnabled ? 'checked' : ''}><span>${de ? 'Hintergrundmusik (Klarinette)' : 'Background music (clarinet)'}</span></label><label><input type="checkbox" id="effects-toggle" ${soundEnabled() ? 'checked' : ''}><span>${de ? 'Soundeffekte' : 'Sound effects'}</span></label></div></div>`;
}
function welcome() { const t = tr[lang]; return `<main class="welcome-page">${snow()}<div class="snow-fall" aria-hidden="true">✧ ❄ ✦ ❄ ✧</div><div class="welcome-panel"><div class="brand">✦ ${esc(t.title)} ✦</div>${elf('big')}<h1>${t.hello}</h1><p>${t.welcome}</p><label for="name-input">${t.enter}</label><input id="name-input" maxlength="28" autocomplete="nickname" placeholder="${t.placeholder}" value="${esc(name)}" /><small>${t.nameNote}</small>${countdown()}<div class="welcome-actions"><button id="begin" class="gold-button">${t.begin} ✨</button><button id="peek-calendar" class="text-button">${lang === 'de' ? 'Möchtest du schon mal lunsen? 👀' : 'Want a little sneak peek? 👀'}</button></div><button id="language" class="language-button">${t.language}</button>${soundButton()}</div></main>`; }
function film() { const t = tr[lang]; const person = esc(name || t.noName); return `<main class="film-page"><section class="film-panel"><video id="lumi-film" controls playsinline autoplay preload="auto" aria-label="${t.filmTitle}"><source src="${base}cinematics/lumi-${lang}.mp4" type="video/mp4" /></video><button id="finish-film" class="film-skip-button">${t.skipFilm}</button></section></main>`; }
function calendar() {
    const t = tr[lang]; return `<main class="calendar-page">${snow()}<header class="topbar"><div class="brand">✦ ${esc(t.title)} ✦</div><div class="top-actions">${soundButton()}<button id="language">${t.language}</button><button id="replay-film">${t.replayFilm}</button><button id="replay">${t.replay}</button></div></header><section class="calendar-heading">${elf()}<div><p class="eyebrow">✧ ${esc(name || t.noName)} ✧</p><h1>${t.calendar}</h1><p>${t.doors}</p></div></section>${peeking ? `<div class="peek-banner">${lang === 'de' ? 'Psst … nur mal lunsen! Die Türchen öffnen sich im Dezember.' : 'Psst … just a sneak peek! The doors open in December.'} <button id="back-to-countdown">${lang === 'de' ? 'Zurück zum Countdown' : 'Back to countdown'}</button></div>` : ''}${window.LUMI_STARS?.collection(lang) || ''}${leaderboard()}<div class="doors">${Array.from({ length: 24 }, (_, i) => { const d = i + 1, enabled = available(d); return `<button class="door ${enabled ? '' : 'locked'} ${sent.has(d) ? 'sent' : ''}" data-day="${d}" ${enabled ? '' : 'disabled'} aria-label="${t.door} ${d}"><span class="door-face"><span class="door-ornament">✦</span><strong>${d}</strong><span class="door-bottom">${sent.has(d) ? '♥' : enabled ? '✧' : '❄'}</span><span class="door-knob"></span></span></button>`; }).join('')}</div>

<div class="calendar-footer">
  ${EDITOR_MODE ? `<label><input id="preview" type="checkbox" ${preview ? 'checked' : ''}/> ${t.preview}</label>` : ''}
  <button id="change-name">${t.change}</button>
</div></main>`;
}

// EDIT HERE: Each day's riddle title and instructions. Keep story text separate.
const RIDDLE_TEXT = {
    1: {
        en: [
            'The Lost Words',
            'Can you find all the words scattered in the snow?\n\nTREE · EVENT · TRAVEL · KIND · GIFT · FAIR · SAND · CANDY · TEAR\n\nColour in the squares containing the hidden words using any colour you like.\n\nSuddenly, a labyrinth appears! Find the shortest path through it to discover the final missing word.\n\nWhat is the missing word? Send your answer to Ines and collect stars for Lumi’s adventure!'
        ],
        de: [
            'Die verlorenen Wörter',
            'Kannst du alle Wörter wiederfinden, die im Schnee verstreut liegen?\n\nBAUM · UMZUG · WUNSCH · LIED · MOND · LIEB · JAHR · STERN · LAUB\n\nMale die Kästchen mit den gefundenen Wörtern in einer Farbe deiner Wahl aus.\n\nPlötzlich erscheint ein Labyrinth! Finde den kürzesten Weg hindurch und entdecke das letzte vermisste Wort.\n\nWelches Wort wird gesucht? Schicke deine Lösung an Ines und sammle Sterne für Lumis Abenteuer!'
        ]
    },
    2: {
        en: [
            'Lumi’s Frosty Snowflake Magic',
            'Help Lumi unlock the magical power of the snowflakes!\n\nFind all pairs of snowflakes with identical patterns.\n\nCreate a new number from each pair by placing the smaller number in front of the larger one.\n\nAdd all the resulting numbers together and finally subtract the number of the snowflake that has no partner.\n\nExample: If 1 and 3 form a pair and 4 and 6 form another, calculate: 13 + 46 = 59.\n\nWhat magical number is hidden among Lumi’s snowflakes?\n\nSend your answer to Ines!'
        ],
        de: [
            'Lumis frostiger Schneeflockenzauber',
            'Hilf Lumi, die magische Kraft der Schneeflocken zu entfesseln!\n\nFinde alle Schneeflockenpaare mit identischem Muster.\n\nBilde aus den Zahlen jedes P\u00e4rchens eine neue Zahl, indem du die kleinere Zahl vor die gr\u00f6\u00dfere setzt.\n\nAddiere alle so entstandenen Zahlen und ziehe zum Schluss die Zahl der Schneeflocke ab, die keinen Partner hat.\n\nBeispiel: Geh\u00f6ren 1 und 3 sowie 4 und 6 zusammen, rechnest du: 13 + 46 = 59.\n\nWelche magische Zahl verbirgt sich hinter Lumis Schneeflocken?\n\nSchicke deine L\u00f6sung an Ines!'
        ]
    },
    3: {
        en: [
            "At Mr. Fox's",
            'The fox serves a variety of treats. What do they all have in common?\n\nSend your answer to Ines!'
        ],
        de: [
            'Bei Herrn Fuchs',
            'Der Fuchs serviert verschiedene Leckereien. Was haben sie alle gemeinsam?\n\nSchicke deine L\u00f6sung an Ines!'
        ]
    },
    4: {
        en: [
            'The Mysterious Lock',
            'Help unlock the mysterious lock!\n\nThe first gear sets the entire mechanism in motion.\n\nIn which direction does the marked gear at the end rotate - clockwise or counterclockwise?\n\nSend your answer to Ines!'
        ],
        de: [
            'Das geheimnisvolle Schloss',
            'Hilf dabei, das geheimnisvolle Schloss zu entriegeln!\n\nDas erste Zahnrad setzt den gesamten Mechanismus in Bewegung.\n\nIn welche Richtung dreht sich das markierte Zahnrad am Ende - im Uhrzeigersinn oder gegen den Uhrzeigersinn?\n\nSchicke deine L\u00f6sung an Ines!'
        ]
    },
    5: {
        en: [
            'The Broken Bridge',
            'To repair the bridge, connect the matching pairs.\n\nWhat individual pieces can you discover on the bridges?\n\nPay special attention to their order!\n\nWhat can you recognise?\n\nSend your answer to Ines!'
        ],
        de: [
            'Die kaputte Br\u00fccke',
            'Um die Br\u00fccke zu reparieren, verbinde die passenden P\u00e4rchen.\n\nWelche Einzelteile kannst du auf den Br\u00fccken entdecken?\n\nAchte dabei besonders auf die Reihenfolge!\n\nWas kannst du erkennen?\n\nSchicke deine L\u00f6sung an Ines!'
        ]
    },
    6: {
        en: [
            'The Secret of the Christmas Lights',
            'Help St. Nicholas make his Christmas lights shine!\n\nThe numbers along the edges indicate the lengths of groups of consecutive lit bulbs in each row and column.\n\nThe groups must appear in the indicated order. There must be at least one unlit bulb between two groups.\n\nFor example, the numbers 1 and 2 indicate one single lit bulb followed by a group of two consecutive lit bulbs.\n\nHave you found all the lit bulbs? Now take a closer look at the pattern of lit and unlit bulbs in each row.\n\nWhat hidden message can you discover?\n\nSend your answer to Ines!'
        ],
        de: [
            'Das Geheimnis der Lichterkette',
            'Hilf dem Nikolaus, seine Lichterkette zum Leuchten zu bringen!\n\nDie Zahlen am Rand geben an, wie viele Gl\u00fchbirnen in einer Gruppe direkt hintereinander leuchten sollen.\n\nDie Gruppen m\u00fcssen in der angegebenen Reihenfolge angeordnet sein. Zwischen zwei Gruppen muss mindestens eine Gl\u00fchbirne ausgeschaltet bleiben.\n\nBeispiel: Die Zahlen 1 und 2 bedeuten, dass zun\u00e4chst eine einzelne Gl\u00fchbirne und anschlie\u00dfend eine Gruppe aus zwei direkt nebeneinanderliegenden Gl\u00fchbirnen leuchten sollen.\n\nHast du alle leuchtenden Gl\u00fchbirnen gefunden? Dann betrachte das Muster aus leuchtenden und ausgeschalteten Gl\u00fchbirnen in den einzelnen Zeilen genauer.\n\nWelche Botschaft verbirgt sich darin?\n\nSchicke deine L\u00f6sung an Ines!'
        ]
    },
    7: {
        en: [
            'The Mysterious Note',
            'Take a closer look at the note.\n\nSend your answer to Ines!'
        ],
        de: [
            'Der geheimnisvolle Zettel',
            'Schau dir den Zettel genauer an.\n\nSchicke deine L\u00f6sung an Ines!'
        ]
    },
    8: {
        en: [
            'The Magical Piano',
            'Listen carefully to the mysterious melody.\n\nYou can also listen to each note individually. Find the matching keys on the magical piano.\n\nA secret word is hidden behind the correct notes.\n\nWhat is the secret word?\n\nSend your answer to Ines!'
        ],
        de: [
            'Das magische Klavier',
            'H\u00f6r dir die geheimnisvolle Melodie aufmerksam an.\n\nDu kannst dir auch jeden Ton einzeln anh\u00f6ren. Finde die passenden Tasten auf dem magischen Klavier.\n\nHinter den richtigen T\u00f6nen verbirgt sich ein geheimes Wort.\n\nWelches Wort wird gesucht?\n\nSchicke deine L\u00f6sung an Ines!'
        ]
    },
    9: {
        en: [
            'Christmas Sudoku',
            'Lumi is solving a Christmas Sudoku! Help her find the missing symbols in the circles.\n\nSend your answer to Ines!'
        ],
        de: [
            'Weihnachts-Sudoku',
            'Lumi l\u00f6st ein Weihnachts-Sudoku! Hilf ihr dabei und finde die fehlenden Symbole in den Kreisen.\n\nSchicke deine L\u00f6sung an Ines!'
        ]
    },
    10: {
        en: [
            "Lumi's Favourite Puzzles",
            'Time for some maths! Find the pattern and work out the missing number.\n\nSend your answer to Ines!'
        ],
        de: [
            'Lumis Lieblingsr\u00e4tsel',
            'Jetzt wird gerechnet! Erkenne das Muster und finde die fehlende Zahl.\n\nSchicke deine L\u00f6sung an Ines!'
        ]
    },
    11: {
        en: [
            'The Christmas Crossword',
            'Solve the crossword. The numbered letters reveal the secret word.\n\nSend your answer to Ines!'
        ],
        de: [
            'Das Weihnachts-Kreuzwortr\u00e4tsel',
            'L\u00f6se das Kreuzwortr\u00e4tsel. Die nummerierten Buchstaben ergeben das geheime L\u00f6sungswort.\n\nSchicke deine L\u00f6sung an Ines!'
        ]
    },
    12: {
        en: [
            'The Matchstick Puzzle',
            'Move exactly three matchsticks to turn these three equilateral triangles into four equilateral triangles of any size.\n\nThe matchsticks must not cross or overlap.\n\nSend your solution to Ines!'
        ],
        de: [
            'Das Streichholzr\u00e4tsel',
            'Lege genau drei Streichh\u00f6lzer um, sodass aus den drei gleichseitigen Dreiecken vier gleichseitige Dreiecke beliebiger Gr\u00f6\u00dfe entstehen.\n\nDabei d\u00fcrfen sich die Streichh\u00f6lzer weder kreuzen noch \u00fcberlappen.\n\nSchicke deine L\u00f6sung an Ines!'
        ]
    },
    13: {
        en: [
            'The Signpost Chaos',
            'Connect the matching pairs using straight lines.\n\nSome of the lines will cross. How many intersections can you count?\n\nSend your answer to Ines!'
        ],
        de: [
            'Das Wegweiser-Chaos',
            'Verbinde die zusammengeh\u00f6renden Paare mit geraden Linien.\n\nDabei werden sich einige Linien kreuzen. Wie viele Kreuzungspunkte kannst du z\u00e4hlen?\n\nSchicke deine L\u00f6sung an Ines!'
        ]
    },
    14: {
        en: [
            'The Cube Puzzle',
            'Which of the following shapes cannot be folded into a cube?\n\nSend your answer to Ines!'
        ],
        de: [
            'Das W\u00fcrfelr\u00e4tsel',
            'Welches der abgebildeten Netze l\u00e4sst sich nicht zu einem W\u00fcrfel zusammenfalten?\n\nSchicke deine L\u00f6sung an Ines!'
        ]
    },
    15: {
        en: [
            'The Mysterious Labyrinth',
            'Find your way through the labyrinth and unravel the secrets that lie along the path.\n\nSend your final answer to Ines!'
        ],
        de: [
            'Das geheimnisvolle Labyrinth',
            'Finde den richtigen Weg durch das Labyrinth und l\u00f6se die Geheimnisse, die auf dem Weg liegen.\n\nSchicke deine endg\u00fcltige L\u00f6sung an Ines!'
        ]
    },
    16: {
        en: [
            'The Mysterious Phone',
            'Dial the correct number and press the green button.'
        ],
        de: [
            'Das geheimnisvolle Telefon',
            'W\u00e4hle die richtige Nummer und dr\u00fccke die gr\u00fcne Taste.'
        ]
    },
    17: {
        en: [
            'Follow the Light',
            'Follow the beam of light through the labyrinth.\n\nEvery time the beam changes direction, move your marker one position forward.\n\nWhenever the beam crosses its previous path, pop the balloon at your marker\'s current position.\n\nWhat secret message is hidden behind the numbers?\n\nSend your decoded answer to Ines!'
        ],
        de: [
            'Folge dem Licht',
            'Verfolge den Lichtstrahl durch das Labyrinth.\n\nJedes Mal, wenn der Lichtstrahl seine Richtung \u00e4ndert, r\u00fcckst du mit deinem Marker eine Position weiter.\n\nImmer wenn der Lichtstrahl seinen bisherigen Weg kreuzt, bringst du den Luftballon an der aktuellen Position deines Markers zum Platzen.\n\nWelche geheime Botschaft verbirgt sich hinter den Zahlen?\n\nSchicke deine entschl\u00fcsselte L\u00f6sung an Ines!'
        ]
    },
    18: {
        en: [
            'The Secret of the Four Shapes',
            'Each of the four shapes hides a secret and gives you a little clue.\n\nCan you discover what the four shapes represent?\n\nPlace all the following words in the correct spaces. Remember that a word can belong to several categories at the same time!\n\nHoney \u2013 Balloon \u2013 Chair \u2013 Cabbage \u2013 Tiger \u2013 Cheese \u2013 Carpet \u2013 Pasta \u2013 Kettle \u2013 Banana \u2013 Turkey\n\n There can be only one word in one section. Send your answer to Ines!'
        ],
        de: [
            'Das Geheimnis der vier Formen',
            'Jede der vier Formen verbirgt ein Geheimnis und gibt dir einen kleinen Hinweis.\n\nFindest du heraus, wof\u00fcr die vier Formen stehen?\n\nOrdne alle folgenden W\u00f6rter den richtigen Feldern zu. Beachte dabei, dass ein Wort auch zu mehreren Kategorien gleichzeitig geh\u00f6ren kann!\n\nKabel \u2013 Nuss \u2013 Garten \u2013 Honig \u2013 Hammer \u2013 Gem\u00fcse \u2013 Banane \u2013 Tiger \u2013 Karotte \u2013 Kessel \u2013 Salat\n\n Nur ein Wort per Fläche! Schicke deine L\u00f6sung an Ines!'
        ]
    },
    19: {
        en: [
            'The Mysterious Message',
            'Solve the rebus puzzles.\n\nWhat mysterious message is the creature trying to tell you?\n\nSend your answer to Ines!'
        ],
        de: [
            'Die geheimnisvolle Botschaft',
            'Entschl\u00fcssle die Bilderr\u00e4tsel.\n\nWelche geheimnisvolle Botschaft m\u00f6chte euch die Kreatur \u00fcbermitteln?\n\nSchicke deine L\u00f6sung an Ines!'
        ]
    },
    21: {
        en: [
            'The Mysterious Message',
            'Solve the rebus puzzles.\n\nWhat mysterious message is the creature trying to tell you?\n\nSend your answer to Ines!'
        ],
        de: [
            'Die geheimnisvolle Botschaft',
            'Entschl\u00fcssle die Bilderr\u00e4tsel.\n\nWelche geheimnisvolle Botschaft m\u00f6chte euch die Kreatur \u00fcbermitteln?\n\nSchicke deine L\u00f6sung an Ines!'
        ]
    },
    22: {
        de: [
            'Die magischen Wunderkerzen',
            'Du hast zwei magische Wunderkerzen und ein Feuerzeug.\n\nJede Wunderkerze brennt genau 60 Minuten lang, wenn sie an einem Ende angez\u00fcndet wird.Allerdings brennen sie ungleichm\u00e4\u00dfig ab.So k\u00f6nnte die erste H\u00e4lfte beispielsweise 50 Minuten brennen und die zweite nur 10 Minuten.\n\nDie Wunderkerzen k\u00f6nnen an beiden Enden angez\u00fcndet werden.\n\nWie kannst du damit exakt 45 Minuten abmessen ?\n\nSchicke deine L\u00f6sung an Ines!'
        ],
        en: [
            'The Magical Sparklers',
            'You have two magical sparklers and a lighter.\n\nEach sparkler burns for exactly 60 minutes when lit at one end. However, they burn unevenly. For example, the first half might take 50 minutes to burn and the second half only 10 minutes.\n\nThe sparklers can be lit at either end.\n\nHow can you measure exactly 45 minutes using these sparklers?\n\nSend your answer to Ines!'
        ]
    },
};
RIDDLE_TEXT[20] = {
    de: ['Die geheimnisvollen Schneem\u00e4nner', 'Entschl\u00fcssle den dreistelligen Code der Schneem\u00e4nner und gib ihn in das Schloss ein.'],
    en: ['The Mysterious Snowmen', 'Decipher the snowmen\'s three-digit code and enter it into the lock.']
};
RIDDLE_TEXT[23] = {
    de: [
        'Wer hat den Stern gesehen?',
        'Zwölf Bäume, doch nur einer hat den Stern gesehen. Klicke auf die Bäume und höre ihnen aufmerksam zu.\n\nAber Vorsicht: Jeder Baum sagt entweder immer die Wahrheit oder lügt immer! Gesang zählt dabei nicht als Aussage.\n\nEin kleiner Hinweis: Weder der größte noch der kleinste Baum hat den Stern gesehen.\n\nAktiviere unbedingt die Untertitel, da manche Wörter in den Audioaufnahmen nicht deutlich zu hören sind.\n\nSchicke deine Lösung an Ines!'
    ],
    en: [
        'Who Saw the Star?',
        'Twelve trees, but only one has seen the star. Click on the trees and listen carefully.\n\nBut beware: Each tree either always tells the truth or always lies! Singing does not count as a statement.\n\nA little hint: Neither the tallest nor the smallest tree has seen the star.\n\nMake sure to activate the subtitles, as some words in the audio recordings are difficult to hear.\n\nSend your answer to Ines!'
    ]
};
function riddleCopy(day) { return RIDDLE_TEXT[day]?.[lang] || (lang === 'de' ? ['Dein Rätsel', 'Sieh dir das Rätsel genau an und finde die Lösung.'] : ['Your Riddle', 'Study the puzzle carefully and find the answer.']); }
const backgroundMusic = new Audio(`${base}audio/intro-clarinet.mp3`);
backgroundMusic.loop = true;
backgroundMusic.volume = .10;
function syncBackgroundMusic() {
    if (cinematic || riddleOpen || dialogue || !musicEnabled) {
        backgroundMusic.pause();
        return;
    }
    // A browser permits playback after the visitor's first interaction.
    if (!backgroundMusic.paused)
        return;
}
function startBackgroundMusic() {
    if (!cinematic && !riddleOpen && !dialogue && musicEnabled && backgroundMusic.paused)
        void backgroundMusic.play().catch(() => { });
}
function modal() {
    if (active === 24 && riddleOpen) return window.LUMI_FINALE.html(lang);
    if (active === 16 && riddleOpen) {
        const de = lang === 'de';

        return `
            <div class="modal-backdrop riddle-view music-view"
                 id="modal-backdrop">

                <section class="modal-card"
                         role="dialog"
                         aria-modal="true">

                    <button class="close" id="close-modal">
                        &times;
                    </button>

                    <div class="paper-tools">
                        <button id="back-to-story" type="button">
                            &larr; ${de
                ? 'Zu Lumis Geschichte'
                : 'Back to Lumi'}
                        </button>

                        <span>
                            &#10022; ${de ? 'Tag' : 'Day'} 16 &#10022;
                        </span>
                    </div>

                    <div class="music-heading">
                        <h2>${esc(riddleCopy(16)[0])}</h2>
                        <p>${esc(riddleCopy(16)[1])}</p>
                    </div>

                    ${window.LUMI_PHONE.html(lang)}

                </section>
            </div>
        `;
    }
    if (active === 8 && riddleOpen) {
        const de = lang === 'de';

        return `
            <div class="modal-backdrop riddle-view music-view"
                 id="modal-backdrop">

                <section class="modal-card"
                         role="dialog"
                         aria-modal="true">

                    <button class="close" id="close-modal">
                        &times;
                    </button>

                    <div class="paper-tools">
                        <button id="back-to-story" type="button">
                            &larr; ${de
                ? 'Zu Lumis Geschichte'
                : 'Back to Lumi'}
                        </button>
                        <span>&#10022; ${de ? 'Tag' : 'Day'} 08 &#10022;</span>
                    </div>

                    <div class="music-heading">
                        <h2>${esc(riddleCopy(8)[0])}</h2>
                        <p>${esc(riddleCopy(8)[1])}</p>
                    </div>

                    ${window.LUMI_MUSIC.html(lang)}

                </section>
            </div>
        `;
    }
    if (!active)
        return ''; const t = tr[lang]; const pad = String(active).padStart(2, '0'); return `<div class="modal-backdrop ${riddleOpen ? 'riddle-view' + (puzzleOnly ? ' puzzle-only' : '') : 'story-view'}" id="modal-backdrop"><section class="modal-card" role="dialog" aria-modal="true" aria-label="${t.door} ${active}"><button class="close" id="close-modal" aria-label="${t.close}">×</button>${riddleOpen ? `<div class="paper-tools"><button id="back-to-story" type="button">← ${lang === 'de' ? 'Zu Lumis Geschichte' : 'Back to Lumi'}</button><span>✦ ${t.day} ${pad} ✦</span><button class="mobile-instructions-button" id="show-instructions">${lang === 'de' ? 'Anleitung' : 'Instructions'}</button><button id="print">🖨 ${t.print}</button></div><p class="rotate-hint">↻ ${lang === 'de' ? 'Drehe dein Handy ins Querformat, um das Rätsel größer zu sehen.' : 'Turn your phone sideways for a larger puzzle.'}</p><div class="riddle-sheet" id="a4-paper"><div class="riddle-sheet-header"><span class="riddle-day">✦ ${t.day} ${pad} ✦</span><h2>${esc(riddleCopy(active)[0])}</h2><p>${esc(riddleCopy(active)[1])}</p></div><button class="mobile-puzzle-button" id="show-puzzle">${lang === 'de' ? 'Rätsel groß öffnen' : 'Open full-size puzzle'} ↗</button>${active === 23 ? window.LUMI_TREES.html(lang, base) : `<div class="riddle-sheet-art"><img id="riddle-image" alt="${t.day} ${active}" src="${base}riddles/day-${pad}-${lang}.png" /><div class="a4-placeholder" id="a4-placeholder"><span>${t.riddle}</span></div></div>`}</div>${active === 20 ? window.LUMI_SNOWMAN.html(lang) : ''}<p class="modal-hint">${t.hint}</p>` : `<div class="door-modal-heading"><span class="eyebrow">✦ ${t.door} ${pad} ✦</span>${storyContent()}</div><button class="gold-button open-riddle" id="open-riddle">${window.LUMI_STORIES?.[active] && storyStep < window.LUMI_STORIES[active][lang].steps.length - 1 ? (lang === 'de' ? 'Geschichte überspringen · Zum Rätsel' : 'Skip story · Open puzzle') : t.open} ✧</button><button class="story-back" id="back-to-calendar">← ${t.back}</button><label class="send-row"><input id="send" type="checkbox" ${sent.has(active) ? 'checked' : ''}/><span>${lang === 'de' ? 'Rätsel gelöst und Lösung abgeschickt' : 'Puzzle solved and answer sent'}</span></label><div class="send-celebration ${sent.has(active) ? 'show' : ''}" id="send-celebration"><span class="sparkles">✧ ✦ ✧</span><strong>${t.sent}</strong><small>${t.sentNote}</small></div>`}</section></div>`;
}
function render() {
    window.LUMI_TREES?.stop();
    window.LUMI_SNOWMAN?.stop();
    window.LUMI_PHONE?.stop();
    window.LUMI_MUSIC.stop();
    stopDialogue();
    document.documentElement.lang = lang; document.body.classList.toggle('modal-open', !!active); root.innerHTML = (cinematic ? film() : !welcomed ? welcome() : calendar()) + modal(); syncBackgroundMusic(); bind(); runStory();
}
function bind() {
    if (active === 24 && riddleOpen) window.LUMI_FINALE.bind(lang, base, musicEnabled);
    window.LUMI_TREES?.bind(lang, soundEnabled(), base);
    window.LUMI_SNOWMAN?.bind(lang, soundEnabled());
    window.LUMI_PHONE?.bind(lang);
    window.LUMI_MUSIC.bind(lang);
    document.querySelector('#peek-calendar')?.addEventListener('click', () => {
        name = (document.querySelector('#name-input')?.value || name).trim();
        if (name) localStorage.setItem('winter-player-name', name);
        unlockForEditorName();
        peeking = true;
        welcomed = true;
        cinematic = false;
        render();
        startBackgroundMusic();
    });
    document.querySelector('#back-to-countdown')?.addEventListener('click', () => { peeking = false; welcomed = false; cinematic = false; render(); });
    document.querySelector('#toggle-leaderboard')?.addEventListener('click', () => { leaderboardOpen = !leaderboardOpen; render(); });
    document.querySelector('#share-countdown')?.addEventListener('click', async () => {
        const de = lang === 'de'; const message = de ? '✨ Lumi lädt dich zu einem magischen Adventsabenteuer ein! Schick mir deinen Namen, damit du bei Lumis Sternen-Champions mitmachen kannst. 🎄' : '✨ Lumi invites you to a magical Advent adventure! Send me your name to join Lumi’s Star Champions. 🎄'; const text = message + ' ' + location.href; try {
            if (navigator.share) {
                await navigator.share({ title: tr[lang].title, text: message, url: location.href });
                return;
            }
            if (navigator.clipboard) {
                await navigator.clipboard.writeText(text);
                const b = document.querySelector('#share-countdown');
                if (b)
                    b.textContent = de ? '✓ Einladung kopiert' : '✓ Invitation copied';
                return;
            }
        }
        catch { /* user cancelled or clipboard unavailable */ } window.prompt(de ? 'Einladung kopieren:' : 'Copy invitation:', text);
    });
    document.querySelector('#audio-settings-toggle')?.addEventListener('click', () => {
        audioSettingsOpen = !audioSettingsOpen;
        document.querySelector('#audio-settings-toggle').setAttribute('aria-expanded', String(audioSettingsOpen));
        document.querySelector('#audio-settings-panel').hidden = !audioSettingsOpen;
    });
    document.querySelector('#music-toggle')?.addEventListener('change', e => {
        musicEnabled = e.target.checked;
        localStorage.setItem('winter-music', musicEnabled ? 'on' : 'off');
        if (musicEnabled) startBackgroundMusic();
        else backgroundMusic.pause();
    });
    document.querySelector('#effects-toggle')?.addEventListener('change', () => toggleSound());
    document.querySelector('#language')?.addEventListener('click', () => { lang = lang === 'en' ? 'de' : 'en'; localStorage.setItem('winter-lang', lang); render(); });
    document.querySelector('#name-input')?.addEventListener('input', e => {
        name = e.target.value.slice(0, 28);
        localStorage.setItem('winter-player-name', name.trim());
    });
    const finish = () => { backgroundMusic.pause(); name = name.trim(); localStorage.setItem('winter-player-name', name); welcomed = true; peeking = false; localStorage.setItem('winter-new-welcome', 'yes'); cinematic = true; playSound('magic'); unlockForEditorName(); render(); };
    document.querySelector('#begin')?.addEventListener('click', finish);
    document.querySelector('#name-input')?.addEventListener('focus', startBackgroundMusic);
    document.querySelector('#skip')?.addEventListener('click', finish);
    document.querySelector('#replay')?.addEventListener('click', () => { cinematic = false; welcomed = false; render(); startBackgroundMusic(); });
    document.querySelector('#replay-film')?.addEventListener('click', () => { cinematic = true; backgroundMusic.pause(); render(); });
    const doneFilm = () => { cinematic = false; render(); startBackgroundMusic(); };
    document.querySelector('#finish-film')?.addEventListener('click', doneFilm);
    document.querySelector('#lumi-film')?.addEventListener('ended', doneFilm);
    document.querySelector('#change-name')?.addEventListener('click', () => { welcomed = false; render(); });
    document.querySelector('#preview')?.addEventListener('change', e => {
        if (!EDITOR_MODE) return;
        preview = e.target.checked;
        localStorage.setItem('winter-preview', preview ? 'yes' : 'no');
        render();
    });
    document.querySelectorAll('[data-day]').forEach(b => b.addEventListener('click', () => {
        if (b.classList.contains('opening'))
            return;
        startBackgroundMusic();
        const d = Number(b.dataset.day);
        b.classList.add('opening');
        b.disabled = true;
        playSound('door');
        // Shorter reveal: creak, a brief beat, then the choir.
        window.setTimeout(() => playSound('choir'), 1050);
        // Show Lumi's task page first. Never open the A4 riddle automatically.
        window.setTimeout(() => { active = d; storyStep = 0; puzzleOnly = false; riddleOpen = false; render(); }, 1550);
    }));
    const close = () => {
        if (riddleOpen) {
            riddleOpen = false; puzzleOnly = false;
        }
        else {
            active = 0;
        } render(); startBackgroundMusic();
    };
    document.querySelector('#close-modal')?.addEventListener('click', close);
    document.querySelector('#modal-backdrop')?.addEventListener('click', e => {
        if (e.target === e.currentTarget) {
            active = 0;
            riddleOpen = false;
            render();
        }
    });
    document.querySelector('#open-riddle')?.addEventListener('click', () => { puzzleOnly = false; riddleOpen = true; render(); });
    document.querySelector('#show-puzzle')?.addEventListener('click', () => { puzzleOnly = true; render(); });
    document.querySelector('#show-instructions')?.addEventListener('click', () => { puzzleOnly = false; render(); });
    document.querySelector('#story-restart')?.addEventListener('click', () => { storyStep = 0; render(); startBackgroundMusic(); });
    document.querySelector('#back-to-story')?.addEventListener('click', () => { riddleOpen = false; puzzleOnly = false; render(); startBackgroundMusic(); });
    document.querySelector('#back-to-calendar')?.addEventListener('click', () => { active = 0; riddleOpen = false; puzzleOnly = false; render(); startBackgroundMusic(); });
    document.querySelector('#send')?.addEventListener('change', e => {
        if (e.target.checked)
            sent.add(active);
        else
            sent.delete(active); localStorage.setItem('winter-sent-days', JSON.stringify([...sent])); if (sent.has(active))
            playSound('success'); render();
    });
    const img = document.querySelector('#riddle-image');
    if (img) {
        const fail = () => { img.style.display = 'none'; document.querySelector('#a4-placeholder').style.display = 'flex'; };
        img.addEventListener('error', fail);
        img.addEventListener('load', () => { img.style.display = 'block'; document.querySelector('#a4-placeholder').style.display = 'none'; });
        if (img.complete) {
            if (img.naturalWidth)
                document.querySelector('#a4-placeholder').style.display = 'none';
            else
                fail();
        }
    }
    if (img) bindPuzzleDrawing(img);
    document.querySelector('#print')?.addEventListener('click', () => window.print());

}
// Drawing tools: independent saved strokes for each puzzle and language.
function bindPuzzleDrawing(img) {
    const art = img.parentElement;
    const de = lang === 'de';
    const key = 'lumi-drawing-v1-' + active + '-' + lang;
    let strokes = [], current = null, pointer = null, mode = 'scroll', color = '#f5d329';
    try { strokes = JSON.parse(localStorage.getItem(key) || '[]'); if (!Array.isArray(strokes)) strokes = []; } catch { strokes = []; }
    const toolbar = document.createElement('div');
    toolbar.className = 'lumi-draw-tools';
    toolbar.hidden = true;
    toolbar.innerHTML = `<div class="lumi-draw-buttons">${[['scroll', de ? 'Scrollen' : 'Scroll'], ['highlight', de ? 'Markieren' : 'Highlight'], ['pen', de ? 'Zeichnen' : 'Draw'], ['erase', de ? 'Radieren' : 'Erase']].map(([m, t]) => `<button type="button" data-tool="${m}" aria-pressed="${m === 'scroll'}">${t}</button>`).join('')}<button type="button" data-action="undo">${de ? 'R\u00fcckg\u00e4ngig' : 'Undo'}</button><button type="button" data-action="clear">${de ? 'Alles l\u00f6schen' : 'Clear all'}</button></div><div class="lumi-draw-buttons">${[['#f5d329', de ? 'Gelb' : 'Yellow'], ['#53b96b', de ? 'Gr\u00fcn' : 'Green'], ['#3689df', de ? 'Blau' : 'Blue'], ['#e34c55', de ? 'Rot' : 'Red'], ['#202020', de ? 'Schwarz' : 'Black']].map(([c, t]) => `<button type="button" class="lumi-swatch" data-color="${c}" style="--ink:${c}" aria-label="${t}" title="${t}" aria-pressed="${c === color}"></button>`).join('')}</div><small>${de ? 'W\u00e4hle Markieren oder Zeichnen und ziehe mit der Maus oder dem Finger.' : 'Choose Highlight or Draw and drag with your mouse or finger.'}</small><small role="status" class="lumi-save-status"></small>`;
    art.before(toolbar);
    const canvas = document.createElement('canvas');
    canvas.className = 'lumi-draw-canvas';
    canvas.hidden = true;
    art.append(canvas);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    function save() {
        try { localStorage.setItem(key, JSON.stringify(strokes)); toolbar.querySelector('.lumi-save-status').textContent = de ? 'Auf diesem Ger\u00e4t gespeichert.' : 'Saved on this device.'; }
        catch { toolbar.querySelector('.lumi-save-status').textContent = de ? 'Speichern nicht m\u00f6glich.' : 'Unable to save.'; }
    }
    function paint() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        for (const s of [...strokes, ...(current ? [current] : [])]) {
            if (!s.points.length) continue;
            ctx.globalCompositeOperation = s.mode === 'erase' ? 'destination-out' : 'source-over';
            ctx.globalAlpha = s.mode === 'highlight' ? .36 : 1;
            ctx.strokeStyle = ctx.fillStyle = s.color;
            ctx.lineWidth = canvas.width * (s.mode === 'highlight' ? .025 : s.mode === 'erase' ? .035 : .004);
            ctx.lineCap = ctx.lineJoin = 'round';
            const [x, y] = s.points[0];
            ctx.beginPath(); ctx.moveTo(x * canvas.width, y * canvas.height);
            if (s.points.length === 1) ctx.lineTo(x * canvas.width + .01, y * canvas.height);
            else for (const p of s.points.slice(1)) ctx.lineTo(p[0] * canvas.width, p[1] * canvas.height);
            ctx.stroke();
        }
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
        toolbar.querySelector('[data-action="undo"]').disabled = !strokes.length;
    }
    function layout() {
        if (!img.naturalWidth || !img.clientWidth || !img.clientHeight) { canvas.hidden = true; return; }
        const r = img.getBoundingClientRect(), a = art.getBoundingClientRect();
        const scale = Math.min(r.width / img.naturalWidth, r.height / img.naturalHeight);
        const w = img.naturalWidth * scale, h = img.naturalHeight * scale;
        Object.assign(canvas.style, { left: (r.left - a.left - art.clientLeft + art.scrollLeft + (r.width - w) / 2) + 'px', top: (r.top - a.top - art.clientTop + art.scrollTop + (r.height - h) / 2) + 'px', width: w + 'px', height: h + 'px' });
        canvas.width = 1600; canvas.height = Math.max(1, Math.round(1600 * h / w)); canvas.hidden = false; paint();
    }
    function ready() { toolbar.hidden = !img.naturalWidth; layout(); }
    img.addEventListener('load', ready); img.addEventListener('error', () => { toolbar.hidden = true; canvas.hidden = true; });
    const observer = new ResizeObserver(() => { if (!img.isConnected) { observer.disconnect(); return; } layout(); });
    observer.observe(img); observer.observe(art);
    if (img.complete) ready();
    toolbar.addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.tool) { mode = b.dataset.tool; canvas.classList.toggle('drawing', mode !== 'scroll'); toolbar.querySelectorAll('[data-tool]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); }
        if (b.dataset.color) { color = b.dataset.color; toolbar.querySelectorAll('[data-color]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); if (mode === 'scroll' || mode === 'erase') toolbar.querySelector('[data-tool="highlight"]').click(); }
        if (b.dataset.action === 'undo') { strokes.pop(); paint(); save(); }
        if (b.dataset.action === 'clear' && confirm(de ? 'Alle Markierungen wirklich l\u00f6schen?' : 'Clear all markings?')) { strokes = []; paint(); save(); }
    });
    function point(e) { const r = canvas.getBoundingClientRect(); return [Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (e.clientY - r.top) / r.height))].map(x => Math.round(x * 10000) / 10000); }
    canvas.addEventListener('pointerdown', e => { if (mode === 'scroll' || pointer !== null || e.button !== 0) return; e.preventDefault(); pointer = e.pointerId; canvas.setPointerCapture(pointer); current = { mode, color, points: [point(e)] }; paint(); });
    canvas.addEventListener('pointermove', e => { if (e.pointerId !== pointer || !current) return; current.points.push(point(e)); paint(); });
    function finish(e) { if (e.pointerId !== pointer || !current) return; strokes.push(current); current = null; pointer = null; paint(); save(); }
    canvas.addEventListener('pointerup', finish); canvas.addEventListener('pointercancel', finish); canvas.addEventListener('lostpointercapture', finish);
}

function onEscape(e) {
    if (e.key === 'Escape' && active && !document.querySelector('#finale-screen')) {
        active = 0;
        riddleOpen = false; puzzleOnly = false;
        render(); startBackgroundMusic();
    }
}
document.addEventListener('keydown', onEscape);
document.addEventListener('click', startBackgroundMusic);
// Reloads keep the name from localStorage, so the editor mode is re-applied here too.
unlockForEditorName();
loadToday().then(render);
void loadLeaderboard();