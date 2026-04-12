# Srodowisko developerskie dla projektu plugina do n8n
Srodowisko typu devcontainer
uruchomione lokalnie z praca z VSCode oraz ClaudeCode
ClaudeCode moze korzystac z calego zestawu pluginow, skilli itd. z globalnej konfiguracji ClaudeCode
# Plugin do komunikacji z API paperless-ngx
Plugin (node) do komunikacji z API paperless-ngx, ktory bedzie wykorzystywany w n8n
Plugin ma mozliwosc posiadania sekretow (np. token API) oraz konfiguracji (np. URL API)
Plugin bedzie umozliwial wykonywanie operacji takich jak:
- Pobieranie listy dokumentow
- Pobieranie szczegolow dokumentu
- Dodawanie nowego dokumentu
- Aktualizowanie istniejącego dokumentu
- Usuwanie dokumentu
- Pobieranie listy tagow
- Edycja tagow
- WebHook do powiadamiania o nowych dokumentach
- Autoryzacja do API paperless-ngx z wykorzystaniem tokena API
- Obsluga bledow i logowanie
- Dokumentacja pluginu z przykladami uzycia
- Testy jednostkowe i integracyjne dla pluginu