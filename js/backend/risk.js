const ponderiImplicite = { DUPLICATE: 40, FREQUENCY: 35, VOLUME: 30, NIGHT: 15, ML: 20 };

export function calculeazaRisc(avizeSuspecte, configuratie = {}) {
  const ponderi = { ...ponderiImplicite, ...configuratie };
  for (const tip of Object.keys(ponderiImplicite)) {
    if (!Number.isFinite(ponderi[tip]) || ponderi[tip] < 0) {
      throw new RangeError(`Pondere invalida pentru ${tip}`);
    }
  }

  const rezultate = [];
  for (const { aviz, anomalii } of avizeSuspecte) {
    // Pastram toate dovezile, dar punctam fiecare tip o singura data.
    const tipuri = new Set();
    const punctePeTip = {};
    let scor = 0;
    for (const { type: tip } of anomalii) {
      if (!Object.hasOwn(ponderiImplicite, tip) || tipuri.has(tip)) continue;
      tipuri.add(tip);
      punctePeTip[tip] = ponderi[tip];
      scor += ponderi[tip];
    }

    scor = Math.min(scor, 100);
    let nivelRisc = 'NONE';
    if (scor >= 70) nivelRisc = 'HIGH';
    else if (scor >= 40) nivelRisc = 'MEDIUM';
    else if (scor > 0) nivelRisc = 'LOW';

    rezultate.push({ aviz, anomalii, scor, nivelRisc, punctePeTip });
  }
  return rezultate.sort((a, b) => b.scor - a.scor);
}
