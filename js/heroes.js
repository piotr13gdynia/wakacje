// Bohaterowie z kart. Nazwy ataków, siła i supermoce są przepisane z kart.
//
// w       szerokość rysunku na planszy, w polach
// motion  sposób poruszania: run (bieg), wave (pełzanie i pływanie), bounce (podskoki), fly (lot)
// speed   pola na sekundę
// hp, charges, fuse, shield  drobne różnice względem SZ.RULES, dobrane testem tests/balance.js
// card    liczby używane w trybie kartowym: obrażenia ładunku i ataku specjalnego
globalThis.SZ = globalThis.SZ || {};

SZ.PLAYER_COLORS = ['#F0384F', '#2F8BF0', '#FFB300', '#E055C8'];

SZ.HEROES = [
  {
    id: 'grzmot', name: 'Grzmot', species: 'Gepard burzowy', strength: 120,
    color: '#FFD23E', dark: '#2B2352', w: 1.8, motion: 'run', speed: 4.3, el: 'bolt', fuse: 1.9,
    card: { charge: 30, special: 100 },
    charge: { name: 'Błyskawiczny sprint', text: 'Piorun strzela daleko w cztery strony.' },
    special: { name: 'Grom z jasnego nieba', text: 'Trzy pioruny spadają na rywali. Uciekaj z pola!' },
    power: { name: 'Szybszy niż błysk', text: 'Biega najszybciej ze wszystkich.' },
  },
  {
    id: 'skunksik', name: 'Skunksik', species: 'Skunks bojowy', strength: 90,
    color: '#A6E160', dark: '#3D2652', w: 1.4, motion: 'run', speed: 3.4, el: 'gas', charges: 1, hp: 8,
    card: { charge: 20, special: 80 },
    charge: { name: 'Cichy, ale skuteczny', text: 'Chmura skręca za rogi i długo wisi.' },
    special: { name: 'Zielona chmura', text: 'Wielka chmura dookoła. Spowalnia rywali.' },
    power: { name: 'Nos ze stali', text: 'Żadne chmury mu nie szkodzą.' },
  },
  {
    id: 'kletron', name: 'Kletron', species: 'Kot iskrowy', strength: 13000,
    color: '#F5A623', dark: '#2B1C39', w: 1.5, motion: 'run', speed: 3.6, el: 'fire',
    card: { charge: 40, special: 120 },
    charge: { name: 'Elektryczne pazury', text: 'Po iskrach pola jeszcze chwilę płoną.' },
    special: { name: 'Ogniste oczy', text: 'Smuga ognia leci tam, gdzie patrzy.' },
    power: { name: 'Kocie lądowanie', text: 'Pierwszy cios w rundzie nic mu nie robi.' },
  },
  {
    id: 'trampolina', name: 'Twarda Trampolina', short: 'Trampolina', species: 'Goryl skoczek', strength: 3000,
    color: '#7DC8E3', dark: '#3A3B44', w: 1.45, motion: 'bounce', speed: 3.7, el: 'wind',
    card: { charge: 30, special: 90 },
    charge: { name: 'Wietrzna siła', text: 'Wichura odrzuca rywali na kilka pól.' },
    special: { name: 'Mocne odbijanie', text: 'Skok przez ściany i lądowanie z hukiem.' },
    power: { name: 'Sprężyny w nogach', text: 'Po trafieniu od razu wstaje.' },
  },
  {
    id: 'potykacz', name: 'Potykacz', species: 'Wąż skalny', strength: 130,
    color: '#C7B899', dark: '#5E5950', w: 1.7, motion: 'wave', speed: 3.5, el: 'stone',
    card: { charge: 50, special: 20 },
    charge: { name: 'Potykanie przeciwnika', text: 'Przy skrzyni wybucha, a na pustym polu czeka jako ukryta pułapka.' },
    special: { name: 'Kamieniste łuski', text: 'Przez chwilę nic go nie rani, a dotknięci rywale się przewracają.' },
    power: { name: 'Cichy jak kamień', text: 'Znika, gdy przez 5 sekund nie atakuje.' },
  },
  {
    id: 'zebacz', name: 'Zębacz', species: 'Aligator wulkaniczny', strength: 43,
    color: '#FF9E43', dark: '#3A1E29', w: 2.05, motion: 'run', speed: 3.4, el: 'lava',
    card: { charge: 30, special: 70 },
    charge: { name: 'Ogniste zęby', text: 'Lawa zalewa pola tuż obok. Bije najmocniej.' },
    special: { name: 'Wulkaniczne kłapnięcie', text: 'Chapie wszystko, co stoi przed paszczą.' },
    power: { name: 'Gorąca skóra', text: 'Kto go dotknie, ten się parzy.' },
  },
  {
    id: 'slizgacz', name: 'Ślizgacz', species: 'Wąż rzeczny', strength: 5000000,
    color: '#2EB6A6', dark: '#1E5E8B', w: 2.15, motion: 'wave', speed: 3.6, el: 'water',
    card: { charge: 30, special: 150 },
    charge: { name: 'Super poślizg', text: 'Zostawia kałuże. Rywal jedzie bez kontroli.' },
    special: { name: 'Ultra duszenie', text: 'Skok do przodu. Złapany rywal stoi jak wryty.' },
    power: { name: 'Nie do złapania', text: 'Nic go nie przewróci ani nie odepchnie.' },
  },
  {
    id: 'laser', name: 'Laser oceanowy', short: 'Laser', species: 'Rekin laserowy', strength: 3097,
    color: '#8DE3F5', dark: '#113059', w: 1.9, motion: 'wave', speed: 3.5, el: 'laser',
    card: { charge: 80, special: 60 },
    charge: { name: 'Laserowe oczy', text: 'Promień przechodzi przez ściany i skrzynie.' },
    special: { el: 'water', name: 'Wodny wir', text: 'Rywale w pobliżu mają odwrócone sterowanie.' },
    power: { name: 'Nocny wzrok', text: 'Widzi ukryte pułapki i nie wpada w nie.' },
  },
  {
    id: 'ultrakolec', name: 'Ultrakolec', species: 'Jeż leśny', strength: 984,
    color: '#8ED369', dark: '#3E7D3C', w: 1.3, motion: 'run', speed: 3.5, el: 'leaf',
    card: { charge: 40, special: 90 },
    charge: { name: 'Kolczasta piłka', text: 'Kolce lecą na skos, nawet nad ścianami.' },
    special: { name: 'Ostre torpedy', text: 'Dwa kolce same gonią rywali.' },
    power: { name: 'Kolce odrastają', text: 'Co 8 sekund odzyskuje pół serca.' },
  },
  {
    id: 'sauros', name: 'Sauros', species: 'Papuga skalna', strength: 111,
    color: '#A3AEBC', dark: '#494E54', w: 1.5, motion: 'fly', speed: 3.9, el: 'rock', shield: true,
    card: { charge: 30, special: 60 },
    charge: { name: 'Kamienisty dziób', text: 'Rozbija tarcze i stawia głazy na końcach.' },
    special: { name: 'Spadające skały', text: 'Głazy lecą z nieba i zostają jako ściany.' },
    power: { name: 'Papuga powtarza', text: 'Raz na rundę kopiuje ostatni atak rywala, nawet bez energii.' },
  },
  {
    id: 'slon', name: 'Większy niż Sauros', short: 'Większy', species: 'Słoń sztormowy', strength: 120,
    color: '#9FD8EB', dark: '#2E7EB6', w: 1.6, motion: 'run', speed: 3.3, el: 'wave', hp: 12,
    card: { charge: 60, special: 40 },
    charge: { name: 'Dwa razy tsunami', text: 'Dwie fale. Druga sięga dalej niż pierwsza.' },
    special: { el: 'wind', name: 'Wietrzne zachmurzenie', text: 'Nad rywalami wiszą chmury i nic nie widać.' },
    power: { name: 'Zawsze większy', text: 'Gdy gra Sauros, ma więcej serc i bije mocniej.' },
  },
];

SZ.heroById = Object.fromEntries(SZ.HEROES.map((h) => [h.id, h]));
SZ.shortName = (h) => h.short || h.name;

// Skrzynki z bonusami: waga to szansa względem pozostałych.
SZ.ITEMS = {
  energy: { weight: 30, name: 'Energia' },
  range: { weight: 18, name: 'Większy zasięg' },
  charge: { weight: 18, name: 'Dodatkowy ładunek' },
  speed: { weight: 12, name: 'Szybkie łapy' },
  heal: { weight: 13, name: 'Jabłko' },
  shield: { weight: 9, name: 'Tarcza' },
};
