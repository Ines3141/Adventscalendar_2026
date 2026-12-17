window.LUMI_STARS = (() => {

    const milestones = [8, 20, 24];
    const storageKey = 'lumi-discovered-stars-v1';

    let found = [];

    try {
        found = JSON.parse(
            localStorage.getItem(storageKey) || '[]'
        );
    } catch (e) {
        found = [];
    }

    if (!Array.isArray(found)) found = [];

    function collection(lang) {
        const count = milestones.filter(
            day => found.includes(day)
        ).length;

        return `
            <div class="lumi-star-collection">
                <div class="lumi-star-label">
                    ${lang === 'de'
                ? 'Lumis verlorene Sterne'
                : "Lumi's lost stars"}
                </div>

                <div class="lumi-star-icons">
                    ${milestones.map(day => `
                        <span class="${found.includes(day)
                        ? 'star-found'
                        : 'star-missing'}">
                            ${found.includes(day)
                        ? '&#9733;'
                        : '&#9734;'}
                        </span>
                    `).join('')}
                </div>

                <small>${count} / 3</small>
            </div>
        `;
    }

    function discover(day, lang) {

        if (!milestones.includes(day)) return;
        if (document.querySelector('#lumi-star-overlay')) return;

        const alreadyFound = found.includes(day);

        if (!alreadyFound) {
            found.push(day);

            try {
                localStorage.setItem(
                    storageKey,
                    JSON.stringify(found)
                );
            } catch (e) { }
        }

        const number = milestones.indexOf(day);

        const messages = {
            de: [
                'Der erste Stern ist gefunden!',
                'Der zweite Stern ist gefunden!',
                'Alle drei Sterne sind gefunden!'
            ],
            en: [
                'The first star has been found!',
                'The second star has been found!',
                'All three stars have been found!'
            ]
        };

        const overlay = document.createElement('div');

        overlay.id = 'lumi-star-overlay';
        overlay.setAttribute('role', 'dialog');
        overlay.setAttribute('aria-modal', 'true');
        overlay.setAttribute(
            'aria-label',
            messages[lang][number]
        );

        overlay.innerHTML = `
            <div class="lumi-star-glow"></div>

            <div class="lumi-star-particles">
                ${Array.from({ length: 45 }, (_, i) => `
                    <span style="
                        left:${Math.random() * 100}%;
                        top:${Math.random() * 100}%;
                        animation-delay:${Math.random() * 2}s;
                        font-size:${8 + Math.random() * 22}px;
                    ">
                        ${i % 3 === 0 ? '&#10022;' : '&#183;'}
                    </span>
                `).join('')}
            </div>

            <div class="lumi-discovery-content">

                <div class="lumi-discovery-star">
                    <svg viewBox="0 0 200 200">
                        <defs>
                            <linearGradient id="lumi-gold"
                                x1="0%" y1="0%"
                                x2="100%" y2="100%">
                                <stop offset="0%"
                                    stop-color="#fffbd2"/>
                                <stop offset="50%"
                                    stop-color="#ffd15c"/>
                                <stop offset="100%"
                                    stop-color="#c48224"/>
                            </linearGradient>
                        </defs>

                        <path
                            d="M100 7 L128 65 L192 74
                               L146 120 L157 185 L100 154
                               L43 185 L54 120 L8 74
                               L72 65 Z"
                            fill="url(#lumi-gold)"
                            stroke="#fff2a6"
                            stroke-width="3"
                        />
                    </svg>
                </div>

                <div class="lumi-discovery-message">
                    <h2>${messages[lang][number]}</h2>

                    ${collection(lang)}

                    <button id="lumi-star-continue">
                        ${lang === 'de'
                ? 'Weiter'
                : 'Continue'}
                    </button>
                </div>

            </div>
        `;

        document.body.appendChild(overlay);

        const previousFocus = document.activeElement;

        function close() {
            overlay.remove();

            document.removeEventListener(
                'keydown', handleEscape, true
            );

            document.querySelectorAll(
                '.lumi-star-collection'
            ).forEach(element => {
                element.outerHTML = collection(lang);
            });

            if (previousFocus?.isConnected) {
                previousFocus.focus();
            }
        }

        function handleEscape(event) {
            if (event.key === 'Escape') {
                event.stopImmediatePropagation();
                close();
            }
        }

        document.addEventListener(
            'keydown', handleEscape, true
        );

        // Remove the listener using the same capture setting.
        overlay.querySelector('#lumi-star-continue')
            .addEventListener('click', () => {
                document.removeEventListener(
                    'keydown', handleEscape, true
                );
                close();
            });

        overlay.querySelector('#lumi-star-continue').focus();

        if (!alreadyFound &&
            typeof playSound === 'function') {
            playSound('choir');
        }
    }

    return {
        collection,
        discover,
        hasFound: day => found.includes(day)
    };

})();