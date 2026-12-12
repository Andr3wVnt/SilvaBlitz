import test from 'node:test';

for (const nume of ['volume', 'duplicates', 'frequency', 'night', 'engine', 'risk']) {
  test(`Modulul ${nume}.js se încarcă fără erori`, async () => {
    await import(`../../js/backend/${nume}.js`);
  });
}
