# Warm-up Coach – Coach André Mook

Productieversie 6.0 (9 december 2026), gebaseerd op de door André geaccepteerde 6.0 Beta 1.10.

42 warming-upprotocollen. Bestaande PWA-identiteit behouden. Profielopslag v6 met automatische migratie vanuit v5 en oudere productiesleutels; bètaopslag blijft gescheiden. De oude profieldata blijven beschikbaar voor terugval. De bestaande productie-iconen blijven behouden. De adviesengine en trainingsdata zijn ongewijzigd ten opzichte van de geteste bèta. Nieuwe doseringen moeten in de praktijk worden geëvalueerd.

Tests: `node --test source/alpha3/classifier.test.mjs source/alpha3/engine.test.mjs source/alpha3/alpha3.test.mjs source/alpha3/alpha41.test.mjs pwa-cache.test.mjs` en `node release-tests/browser60.test.mjs`.
