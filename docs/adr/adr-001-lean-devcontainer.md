# ADR-001: Lekki devcontainer bez lokalnych serwisow

**Data**: 2026-04-11
**Status**: Accepted

## Kontekst

Projekt wymaga srodowiska developerskiego do budowy community node n8n dla
paperless-ngx. Developer posiada juz dzialajace instancje paperless-ngx i n8n
produkcyjnego. Pytanie: czy devcontainer powinien zawierac pelny stack (n8n +
paperless-ngx + PostgreSQL + Redis), czy byc minimalny i laczyc sie z istniejaca
infrastruktura.

## Rozwazone opcje

### Opcja A: Docker Compose z pelnym stackiem
- **Zalety**: Pelna izolacja, brak zaleznosci od zewnetrznych serwisow, mozliwosc
  testow destrukcyjnych na lokalnych danych
- **Wady**: 5 kontenerow (dev + n8n + paperless + postgres + redis), wolniejszy
  start, duplikacja istniejacej infrastruktury, wieksze zuzycie zasobow

### Opcja B: Pojedynczy kontener z `npm run dev` (wybrana)
- **Zalety**: Jeden kontener, start <1 min, `npm run dev` z `@n8n/node-cli`
  obsluguje build + n8n dev instance + hot reload, brak duplikacji serwisow
- **Wady**: Wymaga dostepu sieciowego do zewnetrznego paperless-ngx, testy
  integracyjne operuja na danych produkcyjnych/stagingowych

## Decyzja

Opcja B — pojedynczy kontener devcontainer z wbudowana instancja n8n dev/test
(`npm run dev`). Polaczenie z istniejacym paperless-ngx przez HTTP. Credentiale
paperless-ngx zarzadzane w UI n8n (formularz credentiali), nie przez zmienne
srodowiskowe.

## Konsekwencje

- **Pozytywne**: Prostota, szybki start, brak utrzymywania dodatkowych kontenerow,
  zgodnosc z oficjalnym workflow n8n-nodes-starter
- **Negatywne**: Brak mozliwosci testow destrukcyjnych (np. usuwanie dokumentow)
  na izolowanych danych. Mitygacja: w przyszlosci mozna dodac Docker Compose z
  dedykowana instancja test paperless-ngx (Opcja A jako fallback).
- **Neutralne**: Docker Desktop nadal wymagany na hoscie
