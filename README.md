# Sähköauton kulutus

Suomenkielinen GitHub Pages -yhteensopiva PWA. Paikallinen IndexedDB-tila toimii, kun pilviyhteyttä ei ole määritetty. Pilvitilassa autot ja lataukset tallennetaan käyttäjäkohtaisesti Supabase PostgreSQL -tietokantaan. Samalla tilillä näkee samat tiedot kaikilla laitteilla.

## Julkaisu
Settings > Pages > Deploy from a branch > main > / (root) > Save. Avaa Pagesin näyttämä HTTPS-osoite. Android: asenna sovellus selaimen valikosta. iOS: Safari > Jaa > Lisää Koti-valikkoon.

## Pilvitietokannan käyttöönotto (ylläpitäjä)
1. Luo oma Supabase-projekti. Valitse lähialue, esimerkiksi EU, ja sopiva palvelutaso. Älä julkaise tietokannan salasanaa.
2. Avaa SQL Editor, suorita kokonaan tiedosto `supabase/schema.sql`. Se luo käyttäjäkohtaisen ev_accounts-taulun sekä RLS-oikeudet. Anonyymeille ei anneta luku- tai kirjoitusoikeuksia.
3. Authentication > URL Configuration: aseta Site URL osoitteeseen https://jarimettomaki-hash.github.io/sahkoauton-kulutus/ . Salli sähköpostikirjautuminen ja sähköpostin vahvistus. Supabasen oletussähköpostipalvelulla voi olla lähetysrajoituksia; tarvittaessa käytä omaa SMTP-palvelua tai luo vahvistettu käyttäjä hallintapaneelista.
4. Kopioi Project URL ja **Publishable key** (sb_publishable_...) projektin Connect/API Keys -näkymästä. Älä käytä service_role-, sb_secret-, tietokanta- tai henkilökohtaista access token -avainta.
5. Täydennä `cloud-config.js` tiedoston url ja publishableKey ja tee commit main-haaraan. Vain julkinen avain kuuluu GitHubiin.
6. GitHub Pages -julkaisun jälkeen avaa sovellus, luo tunnus tai kirjaudu sisään. Tarkista kahdella laitteella, että auto ja kaksi latausta näkyvät samassa historiassa.

## Tietojen siirto ja synkronointi
- Kirjaudu samalla sähköpostiosoitteella ja salasanalla kaikilla laitteilla.
- Jos laitteella on aiempia paikallisia tietoja, valitse "Siirrä tämän laitteen aiemmat tiedot pilveen" vasta kirjautumisen jälkeen. Vanhoja paikallisia tietoja ei poisteta. Sama lataustunniste tuodaan vain kerran, ristiriitaista versiota ei korvata. Älä tuo vanhaa paikalliskopiota uudestaan, jos olet tarkoituksella poistanut pilvestä tietoja.
- Pilvitilassa tallennus edellyttää verkkoyhteyttä. Sovelluksen käyttöliittymä avautuu offline-tilassa, mutta pilvidataa ei haeta eikä uusia kirjauksia tallenneta offline-tilassa.
- Näkymä päivittyy avauksessa, sovellukseen palattaessa, 30 sekunnin välein ja Synkronoi nyt -painikkeella. Muokkauksen aikana automaattinen päivitys ei muuta tietoja.
- Jokainen tallennus tarkistaa tietokantarivin revision. Jos toinen laite on muuttanut tietoja, tallennus hylätään. Varmista muokkaamasi tiedot, peruuta muokkaus tarvittaessa, synkronoi ja tee muutos uudelleen. Tietoja ei yhdistetä automaattisesti ristiriitatilanteessa.
- Pilvitallennus käyttää yhtä PostgreSQL-riviä per käyttäjä, jossa autot ja lataukset ovat JSONB-taulukoita. Soveltuu pienen henkilökohtaisen seurannan käyttöön; suuren tietomäärän kasvaessa normalisoitu rakenne olisi parempi.
- Varmuuskopioi säännöllisesti JSON-viennillä. Älä julkaise omia varmuuskopioita julkisessa repositoriossa. Paikallisessa tilassa selaimen tietojen tyhjennys poistaa paikalliset kirjaukset.

Kulutus on arvio latausenergiasta. Ensimmäinen mittarilukema on lähtötaso. Ajovälit kohdistetaan seuraavan latauksen päivälle. Prosentista arvioitu energia ei sisällä lataushäviöitä. Molemmat hintaperusteet lasketaan yhteen.
