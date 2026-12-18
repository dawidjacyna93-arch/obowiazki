# Obowiązki domowe: jak to uruchomić

Całość robisz w przeglądarce na komputerze, zajmie Ci to około 30 minut. Wszystko jest darmowe i nie wymaga karty.

- **Firebase (Google)** przechowuje wspólne zadania i wysyła powiadomienia.
- **GitHub** udostępnia apkę pod adresem www i dwa razy dziennie (8:00 i 18:00) uruchamia robota, który wysyła przypominajki.

---

## Część A: Firebase

**1. Utwórz projekt**
Wejdź na https://console.firebase.google.com, zaloguj się kontem Google i kliknij **Utwórz projekt**. Nazwij go np. `obowiazki`. Google Analytics możesz wyłączyć.

**2. Baza danych**
W menu po lewej wybierz **Kompilacja → Firestore Database → Utwórz bazę danych**.
- Lokalizacja: `eur3 (Europe)`.
- Tryb: **produkcyjny**.
- Gdy baza powstanie, wejdź w zakładkę **Reguły**, skasuj to, co tam jest, wklej całą zawartość pliku `firestore.rules` i kliknij **Opublikuj**.

**3. Logowanie anonimowe**
W menu wybierz **Kompilacja → Authentication → Rozpocznij**. W zakładce **Metoda logowania** wybierz **Anonimowe**, włącz je i zapisz.
(Domownicy nic nie wpisują. Dzięki temu do bazy ma dostęp tylko apka.)

**4. Dane apki**
Kliknij zębatkę obok „Przegląd projektu” i wybierz **Ustawienia projektu**. Na dole strony, w sekcji **Twoje aplikacje**, kliknij ikonę **`</>`** (Web) i podaj nazwę `obowiazki`. Firebase Hosting **nie** zaznaczaj. Kliknij **Zarejestruj**.
Pokaże się blok `firebaseConfig = { apiKey: "...", ... }`. Otwórz w Notatniku plik `docs/firebase-config.js` i przepisz te wartości w miejsca `WKLEJ_...`.

**5. Klucz do powiadomień**
W tych samych ustawieniach wejdź w zakładkę **Cloud Messaging** i przewiń do sekcji **Konfiguracja internetowa → Certyfikaty Web Push**. Kliknij **Wygeneruj parę kluczy**. Skopiuj długi klucz i wklej go w `docs/firebase-config.js` zamiast `WKLEJ_klucz_VAPID`. Zapisz plik.
(Jeśli nad tą sekcją widać, że „Firebase Cloud Messaging API (V1)” jest wyłączone, włącz je.)

**6. Klucz dla robota od przypominajek**
W ustawieniach wejdź w zakładkę **Konta usługi** i kliknij **Wygeneruj nowy klucz prywatny**. Pobierze się plik `.json`.
⚠️ To jest hasło do Twojej bazy. Nikomu go nie wysyłaj i nie wrzucaj go jako pliku na GitHub. Wkleisz go tylko w kroku 9.

---

## Część B: GitHub

**7. Wrzuć pliki**
- Załóż konto na https://github.com.
- Kliknij **+ → New repository**. Nazwa: `obowiazki`, widoczność: **Public** (darmowa strona www wymaga repozytorium publicznego; Twoje zadania i tak są w Firebase, nie tutaj). Kliknij **Create repository**.
- Na stronie nowego repozytorium kliknij link **uploading an existing file**.
- Z folderu `obowiazki` przeciągnij do okna przeglądarki: folder `docs`, folder `reminders`, folder `.github` i plik `firestore.rules`. Potem kliknij **Commit changes**.
- Sprawdź, czy na liście plików jest folder `.github`. Jeśli go nie ma, kliknij **Add file → Create new file**, w nazwie wpisz `.github/workflows/przypominajki.yml`, wklej zawartość tego pliku i zatwierdź.

**8. Włącz stronę www**
Wejdź w **Settings → Pages**. W polu **Source** wybierz *Deploy from a branch*, gałąź: `main`, folder: `/docs`. Kliknij **Save**.
Po 1–2 minutach apka będzie działać pod adresem **`https://TWÓJ-LOGIN.github.io/obowiazki/`**. Ten link wyślesz rodzinie.

**9. Sekret dla robota**
Wejdź w **Settings → Secrets and variables → Actions → New repository secret**.
- Name: `FIREBASE_SERVICE_ACCOUNT`
- Secret: otwórz w Notatniku plik `.json` z kroku 6, skopiuj **całą** zawartość i wklej tutaj.
- Kliknij **Add secret**. Plik `.json` możesz potem usunąć z komputera.

**10. Pozwolenie dla robota**
Wejdź w **Settings → Actions → General**. W sekcji **Workflow permissions** zaznacz **Read and write permissions** i kliknij **Save**.
(Bez tego GitHub po 60 dniach sam wyłączy przypominajki.)

---

## Część C: Telefony domowników

Każdy otwiera link `https://TWÓJ-LOGIN.github.io/obowiazki/` na swoim telefonie.

**iPhone (wymaga iOS 16.4 lub nowszego):**
1. Otwórz link w **Safari**.
2. Dotknij **Udostępnij** (kwadrat ze strzałką), potem **Do ekranu początkowego**, potem **Dodaj**.
3. Zamknij Safari i otwórz apkę **z nowej ikonki** na ekranie.
4. Wybierz swoje imię, dotknij **Włącz** przy przypominajkach i zgódź się na powiadomienia.

**Android:**
1. Otwórz link w **Chrome**.
2. Wybierz menu ⋮, potem **Dodaj do ekranu głównego** (albo **Zainstaluj aplikację**).
3. Otwórz apkę z ikonki, wybierz swoje imię, dotknij **Włącz** i zezwól na powiadomienia.

---

## Test powiadomień

Na GitHubie wejdź w **Actions → Przypominajki → Run workflow**, wybierz `rano` i kliknij **Run workflow**. Po chwili przyjdzie powiadomienie do każdego, kto ma coś zaplanowane na dziś i włączył przypominajki.
Jeśli nic nie przyszło, kliknij w przebieg (zielony albo czerwony) i przeczytaj, co robot napisał. Na przykład „Aga: ma zadania, ale nie włączył(a) powiadomień”.

## Jak to działa na co dzień

- **Moje** pokazuje Twoje zadania: zaległe, na dziś, „kiedy chcesz w tym tygodniu” i na później. Kółko odhacza zadanie, a ono trafia do sekcji **Zrobione**.
- **Cały dom** to cała lodówka: dzień po dniu, kto co ma, plus pasek postępu każdej osoby.
- Czerwony **+** dodaje zadanie. Dotknięcie napisu na karteczce pozwala je zmienić albo usunąć.
- Zadania powtarzają się co tydzień. W poniedziałek wszystkie odhaczenia same się zerują.
- **8:00**: każdy dostaje listę swoich zadań na dziś. W poniedziałek także zadania „INNE” na cały tydzień.
- **18:00**: przypominajka idzie tylko do tych, którzy czegoś z dzisiaj nie odhaczyli. W piątek przypomina też o niezrobionych zadaniach „INNE”.
- Imiona i kolory domowników zmienisz w **ustawieniach** (zębatka w prawym górnym rogu).

## Dobrze wiedzieć

- GitHub czasem uruchamia robota z kilku-, kilkunastominutowym opóźnieniem. Powiadomienie przyjdzie wtedy np. o 8:10 zamiast 8:00.
- Kto zna link, może zobaczyć i edytować zadania. Nie rozsyłaj go poza domem.
