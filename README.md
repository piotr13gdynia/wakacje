# Super Zoo: Arena Żywiołów

Gra przeglądarkowa dla 1 do 4 osób przy jednym komputerze. Bohaterowie pochodzą z kart Super Zoo: każdy podkłada ładunek swojego żywiołu, ma atak specjalny i supermoc. Kto zostanie ostatni na arenie, wygrywa rundę. Trzy wygrane rundy dają tytuł mistrza.

## Jak uruchomić

Otwórz `index.html` w przeglądarce, wystarczy dwuklik. Nic nie trzeba instalować ani budować.

## Sterowanie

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

## Gdzie co jest

| Plik | Zawartość |
|---|---|
| `js/heroes.js` | bohaterowie, opisy mocy, liczby z kart, bonusy |
| `js/maps.js` | plansze zapisane jako rysunek ze znaków |
| `js/engine.js` | zasady gry, na górze `RULES` z liczbami do strojenia |
| `js/bots.js` | komputerowi przeciwnicy |
| `js/render.js` | rysowanie areny i żywiołów |
| `js/input.js`, `js/sound.js` | klawisze i pady, dźwięki |
| `js/game.js` | ekrany, wybór bohaterów, przebieg meczu |
| `assets/` | bohaterowie bez tła, ilustracje z kart, czcionki Bungee i Rubik (licencja OFL) |

## Testy

```
node --test tests/engine.test.js   # zasady i moce
node tests/balance.js 200          # boty grają 200 rund, widać kto za mocny
node tests/browser.js              # cała strona w przeglądarce, wymaga Playwrighta
```
