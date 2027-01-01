# Super Zoo

Dwie gry przeglądarkowe dla 1 do 4 osób przy jednym komputerze, z bohaterami z kart Super Zoo.

| Gra | Plik | O co chodzi |
|---|---|---|
| Arena Żywiołów | `index.html` | labirynt z góry, podkładanie żywiołów, kto zostanie ostatni |
| Wyspa Klocków | `wyspa.html` | świat 3D z klocków: budowanie własnej wyspy albo wyścig na szczyt |

Wystarczy dwuklik w plik. Nic nie trzeba instalować ani budować.

## Arena Żywiołów

Gra przeglądarkowa dla 1 do 4 osób przy jednym komputerze. Bohaterowie pochodzą z kart Super Zoo: każdy podkłada ładunek swojego żywiołu, ma atak specjalny i supermoc. Kto zostanie ostatni na arenie, wygrywa rundę. Trzy wygrane rundy dają tytuł mistrza.

### Sterowanie w Arenie

| Gracz | Ruch | Ładunek | Atak specjalny |
|---|---|---|---|
| 1 | W A S D | F | G |
| 2 | strzałki | kropka | ukośnik `/` |
| 3 | klawiatura numeryczna 8 4 5 6 | 0 | Enter |
| 3 (laptop bez klawiatury numerycznej) | I J K L | O | P |
| pad | krzyżak albo gałka | A | B |

Esc to pauza, M wyłącza dźwięk. Na ekranie wyboru klawisze od 1 do 4 zmieniają planszę, liczbę komputerowych przeciwników, ich poziom i tryb gry.

Atak specjalny kosztuje trzy pioruny energii. Energia zbiera się sama i wypada ze skrzyń. Po dwóch minutach burza zalewa planszę od brzegów.

**Tryb kartowy** bierze siłę i obrażenia prosto z kart, więc Ślizgacz startuje z 5 000 000.

## Wyspa Klocków

**Buduj wyspę** to spokojne budowanie z 21 rodzajów klocków. Sprężyny wybijają w górę, lód ślizga, żar parzy, a rozbita grzmotka wybucha. Są trzy osobne wyspy i zapisują się same. Można dołączyć i zmienić bohatera w każdej chwili.

**Na szczyt!** to wyścig po puchar na wysokości 64 klocków. Woda rośnie, więc trzeba skakać i dobudowywać sobie drogę. Skrzynka daje 5 klocków, kopanie po jednym, a piorun odpala supermoc bohatera. Trzy kąpiele i koniec.

### Sterowanie na Wyspie

| Gracz | Ruch | Skok | Buduj | Kop | Zmiana klocka |
|---|---|---|---|---|---|
| 1 | W A S D | spacja | F | G | Q i E |
| 2 | strzałki | `/` | kropka | przecinek | `;` i `'` |
| 3 | numeryczna 8 4 5 6 | 0 | + | Enter | 7 i 9 |
| 3 na laptopie | I J K L | O | P | `[` | U i `]` |
| pad | krzyżak albo gałka | A | X | B | LB i RB |

Klocek stawiany w skoku trafia pod nogi. Przytrzymany klawisz budowania robi kładkę. W trybie budowania C obraca kamerę, N włącza noc, Backspace cofa.

## Gdzie co jest

| Plik | Zawartość |
|---|---|
| `js/heroes.js` | bohaterowie, opisy mocy, liczby z kart, bonusy (wspólne dla obu gier) |
| `js/input.js`, `js/sound.js` | klawisze, pady i dźwięki (wspólne) |
| `js/engine.js`, `js/maps.js`, `js/bots.js`, `js/render.js`, `js/game.js` | Arena: zasady, plansze, przeciwnicy, obraz, ekrany |
| `wyspa/blocks.js` | lista klocków i ich rysunki, nowy klocek dopisuje się na końcu listy |
| `wyspa/world.js`, `wyspa/sim.js` | Wyspa: świat i zasady |
| `wyspa/view.js`, `wyspa/game.js`, `wyspa/store.js`, `wyspa/controls.js` | Wyspa: obraz 3D, ekrany, zapis, przyciski |
| `assets/` | bohaterowie bez tła, ilustracje z kart, czcionki Bungee i Rubik (licencja OFL) |
| `lib/three.min.js` | biblioteka 3D three.js r160 (licencja MIT) |

Po zmianie grafik w `assets/heroes/` uruchom `node tools/pack-heroes.mjs`, żeby zobaczyła je też Wyspa.

## Testy

```
node --test tests/engine.test.js   # Arena: zasady i moce
node tests/balance.js 200          # Arena: boty grają 200 rund, widać kto za mocny
node --test tests/wyspa.test.js    # Wyspa: zasady, zapis, bot wchodzi na 40 wież
node tests/browser.js              # Arena w przeglądarce, wymaga Playwrighta
node tests/browser-wyspa.js        # Wyspa w przeglądarce, wymaga Playwrighta
```
