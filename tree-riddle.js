(() => {
    'use strict';
    const lines = {
        "de": [
            "Heute schneit es!",
            "Meine beiden Nachbarn sagen die Wahrheit.",
            "Der Baum, der den Stern gesehen hat, trägt die Nummer acht oder höher.",
            "Nummer elf lügt! Wenn auch nur ein Baum mit ungerader Nummer lügt, dann lügen alle Bäume mit ungeraden Nummern, die eine Aussage machen.",
            "Mindestens einer meiner beiden Nachbarn hat den Stern gesehen.",
            "Genau zwei Bäume mit geraden Nummern lügen.",
            "Oh Tannenbaum, oh Tannenbaum …",
            "Der Baum, der den Stern gesehen hat, steht neben keinem lügenden Baum mit gerader Nummer.",
            "Nummer sechs lügt!",
            "Nummer fünf ist eine Kiefer.",
            "Nummer sieben ist eine Kiefer.",
            "Nummer sechs hat den Stern nicht gesehen."
        ],
        "en": [
            "It's snowing today!",
            "Both of my neighbours are telling the truth.",
            "The tree that saw the star has the number eight or higher.",
            "Number eleven is lying! If even one odd-numbered tree is lying, then all odd-numbered trees that make a statement are lying.",
            "At least one of my two neighbours has seen the star.",
            "Exactly two even-numbered trees are lying.",
            "O Christmas tree, O Christmas tree …",
            "The tree that saw the star is not standing next to any lying even-numbered tree.",
            "Number six is lying!",
            "Number five is a pine tree.",
            "Number seven is a pine tree.",
            "Number six has not seen the star."
        ]
    }, boxes = [
        [284, 7, 115, 167],
        [391, 42, 90, 130],
        [497, 71, 80, 115],
        [569, 144, 90, 123],
        [499, 224, 90, 120],
        [402, 249, 96, 135],
        [283, 273, 95, 127],
        [185, 272, 90, 125],
        [95, 240, 90, 128],
        [21, 155, 95, 139],
        [100, 75, 90, 119],
        [177, 13, 97, 134]
    ];

    let audio = null, current = null, generation = 0; function stop() { generation++; if (audio) { audio.pause(); audio = null; } if (current) { current.classList.remove('speaking'); current = null; } }
    function html(lang, base) { const de = lang === 'de'; return `<div class="tree-puzzle"><div class="tree-stage"><img src="${base}riddles/day-23-trees.webp" alt="${de ? 'Zwölf nummerierte Bäume' : 'Twelve numbered trees'}">${boxes.map(([x, y, w, h], i) => `<button type="button" class="tree-hit" data-tree="${i + 1}" aria-label="${de ? 'Baum' : 'Tree'} ${i + 1}" style="left:${x / 705 * 100}%;top:${y / 400 * 100}%;width:${w / 705 * 100}%;height:${h / 400 * 100}%"></button>`).join('')}</div><label class="tree-text-toggle"><input type="checkbox" id="tree-text"> ${de ? 'Aussagen als Text anzeigen' : 'Show statements as text'}</label><p id="tree-caption" aria-live="polite"></p></div>`; }
    function bind(lang, enabled, base) { const root = document.querySelector('.tree-puzzle'); if (!root) return; const caption = root.querySelector('#tree-caption'), toggle = root.querySelector('#tree-text'); let last = -1; function show() { caption.textContent = last < 0 ? '' : lines[lang][last]; } toggle.addEventListener('change', () => { if (toggle.checked) show(); else caption.textContent = ''; }); root.querySelectorAll('.tree-hit').forEach(btn => btn.addEventListener('click', () => { stop(); last = Number(btn.dataset.tree) - 1; caption.textContent = ''; if (toggle.checked || !enabled) show(); if (!enabled) return; const token = generation; current = btn; btn.classList.add('speaking'); audio = new Audio(base + 'audio/trees/tree-' + String(last + 1).padStart(2, '0') + '-' + lang + '.m4a'); const finish = (failed) => { if (token !== generation) return; if (failed) show(); stop(); }; audio.addEventListener('ended', () => finish(false), { once: true }); audio.addEventListener('error', () => finish(true), { once: true }); audio.play().catch(() => finish(true)); })); }
    window.LUMI_TREES = { html, bind, stop };
})();