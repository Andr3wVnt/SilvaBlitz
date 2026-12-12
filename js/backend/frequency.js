function textValid(valoare) {
    return typeof valoare === 'string' && valoare.trim() !== '';
}

// Verificam formatul datei si existenta fusului orar
function timpInMilisecunde(timestamp) {
    const format = /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/;

    if (typeof timestamp !== 'string' || !format.test(timestamp)) {
        return NaN;
    }

    const timp = Date.parse(timestamp);

    if (!Number.isFinite(timp)) {
        return NaN;
    }

    // Verificam daca data calendaristica exista
    const data = timestamp.slice(0, 10);

    if (new Date(data).toISOString().slice(0, 10) !== data) {
        return NaN;
    }

    return timp;
}

export function detecteazaFrecventa(avize, configuratie = {}) {

    const { minimAvize = 3, intervalMinute = 10 } = configuratie;

    if (!Number.isInteger(minimAvize) || minimAvize < 1) {
        throw new RangeError('Numar minim de avize invalid.');
    }

    if (!Number.isFinite(intervalMinute) || intervalMinute <= 0) {
        throw new RangeError('Interval de timp invalid.');
    }

    const intervalMaxim = intervalMinute * 60000;
    const avizePeVehicul = new Map();
    const anomalii = [];

    // 1. Grupam avizele dupa vehicul
    for (const aviz of avize) {

        if (!aviz || !textValid(aviz.recordId) ||
            !textValid(aviz.permitId) || !textValid(aviz.vehicleId)) {
            continue;
        }

        const timp = timpInMilisecunde(aviz.timestamp);

        if (!Number.isFinite(timp)) {
            continue;
        }

        if (!avizePeVehicul.has(aviz.vehicleId)) {
            avizePeVehicul.set(aviz.vehicleId, []);
        }

        avizePeVehicul.get(aviz.vehicleId).push({ aviz, timp });
    }

    for (const [codVehicul, grupa] of avizePeVehicul) {

        // 2. Sortam avizele cronologic
        grupa.sort((a, b) => a.timp - b.timp);

        const aparitiiPeCod = new Map();
        let stanga = 0;
        let nesemnalat = 0;

        // 3. Parcurgem avizele cu o fereastra glisanta
        for (let dreapta = 0; dreapta < grupa.length; dreapta++) {

            const cod = grupa[dreapta].aviz.permitId;

            // Adaugam avizul curent in fereastra
            if (!aparitiiPeCod.has(cod)) {
                aparitiiPeCod.set(cod, 0);
            }

            aparitiiPeCod.set(cod, aparitiiPeCod.get(cod) + 1);

            // Includem toate avizele emise simultan
            if (dreapta + 1 < grupa.length &&
                grupa[dreapta + 1].timp === grupa[dreapta].timp) {
                continue;
            }

            // Eliminam avizele mai vechi decat intervalul maxim
            while (grupa[dreapta].timp - grupa[stanga].timp > intervalMaxim) {

                const codVechi = grupa[stanga].aviz.permitId;
                const numar = aparitiiPeCod.get(codVechi) - 1;

                if (numar === 0) {
                    aparitiiPeCod.delete(codVechi);
                } else {
                    aparitiiPeCod.set(codVechi, numar);
                }

                stanga++;
            }

            // Verificam numarul de coduri distincte
            const numarAvize = aparitiiPeCod.size;

            if (numarAvize < minimAvize) {
                continue;
            }

            // 4. Semnalam avizele suspecte o singura data
            if (nesemnalat < stanga) {
                nesemnalat = stanga;
            }

            const durata = (grupa[dreapta].timp - grupa[stanga].timp) / 60000;

            const explicatie = `Pentru vehiculul ${codVehicul}, numărul de coduri distincte de aviz în cel mult ${intervalMinute} minute este ${numarAvize}.`;

            for (; nesemnalat <= dreapta; nesemnalat++) {

                const aviz = grupa[nesemnalat].aviz;

                anomalii.push({
                    recordId: aviz.recordId,
                    permitId: aviz.permitId,
                    type: 'FREQUENCY',
                    explanation: explicatie,
                    evidence: {
                        vehicleId: codVehicul,
                        permitCount: numarAvize,
                        intervalMinutes: durata,
                        windowStart: grupa[stanga].aviz.timestamp,
                        windowEnd: grupa[dreapta].aviz.timestamp
                    }
                });
            }
        }
    }

    return anomalii;
}
