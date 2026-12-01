# Pavadokšnės orai

PWA programa su Pavadokšnės (Suginčių sen., Molėtų r.) orais kas valandą: temperatūra, jutiminė temperatūra, krituliai, debesuotumas ir vėjas.

Adresas: **https://zydrunasmukauskas.github.io/pavadoksne-orai/**

## Kaip tai veikia

- `.github/workflows/update.yml` – GitHub Actions kas valandą paleidžia `scripts/fetch-data.mjs`.
- Skriptas paima duomenis iš [api.meteo.lt](https://api.meteo.lt) ir įrašo juos į `data/`:
  - Molėtų AMS – oro temperatūra ir krituliai;
  - Utenos AMS – jutiminė temperatūra, debesuotumas ir vėjas;
  - LHMT prognozė Sidabrinėms – valandoms, kurioms matavimų dar nėra.
- Po to svetainė iš naujo publikuojama GitHub Pages.
- Programa (`index.html`, `app.js`) skaito `data/latest.json`. Service worker (`sw.js`) leidžia ją įdiegti ir naudoti be interneto.

Duomenų šaltinis: LHMT, api.meteo.lt (CC BY-SA 4.0).

## Įdiegimas (vieną kartą, ~5 min.)

1. **Sukurkite repozitoriją:** https://github.com/new
   - Repository name: `pavadoksne-orai`
   - **Public** (nemokamam GitHub Pages)
   - README nežymėkite → **Create repository**.
2. **Įkelkite failus:** naujos repozitorijos puslapyje spauskite **uploading an existing file**, nutempkite visus šio aplanko failus ir aplankus → **Commit changes**.
   - Svarbu: aplankas `.github` yra paslėptas (prasideda tašku), todėl Mac ar Windows jo gali nenutempti. Jei po įkėlimo repozitorijoje nematote `.github/workflows/update.yml`, spauskite **Add file → Create new file**, pavadinime įrašykite `.github/workflows/update.yml`, įklijuokite to failo turinį ir spauskite **Commit changes**.
3. **Įjunkite Pages:** **Settings → Pages → Build and deployment → Source: GitHub Actions**.
4. **Leiskite Actions rašyti:** **Settings → Actions → General → Workflow permissions → Read and write permissions → Save**.
5. **Paleiskite pirmą kartą:** **Actions** skirtukas → kairėje „Atnaujinti orų duomenis ir svetainę“ → **Run workflow**. Po 1–2 min. svetainė veiks adresu viršuje.

Toliau duomenys atsinaujins patys kas valandą.

## Įdiegimas kaip programėlė

- **Android / Chrome / Edge:** atsidarius adresą spauskite „Įdiegti programą“ (arba naršyklės meniu → „Įdiegti programą“ / „Pridėti prie pradžios ekrano“).
- **iPhone / iPad (Safari):** Bendrinti → „Į pradžios ekraną“.

## Pastabos

- GitHub suplanuotas užduotis kartais vėluoja 5–30 min.
- Jei repozitorijoje 60 dienų nebūna jokios veiklos, GitHub gali sustabdyti suplanuotą užduotį. Tada **Actions** skirtuke spauskite **Enable workflow**. Programa pati įspėja, jei duomenys neatnaujinti ilgiau nei 2,5 val.
- Rankinis atnaujinimas bet kada: **Actions → Run workflow**.
- Kitai vietai: pakeiskite `CFG` reikšmes `scripts/fetch-data.mjs` faile (stotys: https://api.meteo.lt/v1/stations, vietovės: https://api.meteo.lt/v1/places).
- Saugoma iki 90 dienų istorija – dieną galima pasirinkti viršuje.
