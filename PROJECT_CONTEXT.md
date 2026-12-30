# OpenWoIst Entwicklung

## Designer

Die beiden Ausgaben verwenden die gemeinsame Formularstruktur aus
`VisualizationThemeConfigurationHelper`. Die Legende bestimmt die Auswahl
der sichtbaren Farbrollen. Der Durchmesser bleibt in Pixeln gespeichert.
`IPSViewUseTileMap` verknüpft ausschließlich das OpenFreeMap-Profil.
Ab `VisuToolkitHelper` 1.1.0 aktiviert `VISU_TOOLKIT_BINDINGS` die gemeinsame
Farbauswahl je Ausgabe. Die bisherigen Instanzfelder bleiben für die
Warnfarbe erhalten. `VisuToolkitColorSource` und `IPSViewVisuToolkitColorSource`
verwenden standardmäßig -1 für die bisherige Auswahl, 0 für Aus und eine
konkrete Core-ID für die automatische Übernahme. Die Rollen `event` und
`task` haben in der Karte keine Entsprechung. Der öffentliche IPSView-Rahmen
enthält keine übernommenen Farben. Sie gelangen über den geschützten
Kartenzustand zur Seite. `tests/visu-toolkit.php` prüft beide Betriebsarten,
die getrennten Ausgaben, Farbwechsel, Teilausfälle und das Abschalten.
`node tests/map-browser.js --toolkit` prüft zusätzlich die angezeigten
Markerfarben, individuelle Ausnahmen und die geschützte dunkle IPSView-Vorlage.

## Standortquellen und Visualisierung

Das eigenständige Modul verwendet das HTML SDK für die native Symcon-Kachel.
Es liest den öffentlichen lokalen Cachevertrag von SymconiCloud über
`ICAC_GetDevices`. Das Konto bleibt für den Zugriff auf Apple zuständig.
Fahrzeuge stammen aus Symcon-Variablen. Der Demomodus benutzt denselben
JSON-Lesepfad wie ein zugewiesener String-Wert.

Die Quellen liefern einen gemeinsamen Momentzustand mit opaken Kennungen.
Die letzte übernommene Position wird pro Objekt im Instanzattribut gehalten.
Die native Kachel erhält Positionen über das HTML SDK. Der IPSView-WebHook
liefert eine leere Kartenseite und stellt Standortdaten nach erfolgreicher
Token-Prüfung über einen eigenen Endpunkt bereit.

[ADR zur Quellenanbindung](docs/adr/0001-location-sources.md) ·
[ADR zu Kachel und IPSView](docs/adr/0002-visualization.md)

## Plan für weitere Standortquellen

OpenWoIst verarbeitet den iCloud-Cache, generische Symcon-Variablen sowie
BMW-CarData-, OwnTracks- und Traccar-JSON. Smartcar und Hyundai/Kia sind
als Fahrzeug-Voreinstellungen mit simulierten Positionswechseln in Kachel
und IPSView Desktop auf `dev` (`e79ccfd`) abgenommen.

1. [x] **Volvo, Renault Z.E. und Tronity.** Die Voreinstellungen sind auf
   `dev` (`03c49ae`) in der nativen Kachel und in IPSView Desktop abgenommen.
   Alle drei Marker wechselten mit simulierten Daten bei geöffneten Ansichten
   die Position. iCloud-Marker und Testfahrzeug blieben sichtbar. Der
   Vorher-nachher-Abgleich bestätigte die unveränderten Zuordnungen und das
   unveränderte Haussteuerungsprofil.
2. [x] **Traccar-Importweg festgelegt.** Traccar-JSON mit `fixTime` aus
   einer Symcon-String-Variable bleibt der unterstützte Weg. Der Traccar
   Server kann Positionsmeldungen direkt über MQTT weiterleiten. Die
   Kopplung an das Symcon-Store-Modul ist aus dem Plan genommen. Sein
   öffentlich verlinktes GitHub-Repository lieferte am 23.11.2026 HTTP 404.
   Auf `dev` (`aba702d`) bestätigten simulierte Traccar-Meldungen über einen
   MQTT-5-Broker und den Symcon-MQTT-Client den Positionswechsel in Kachel
   und IPSView Desktop. Bei fehlendem `fixTime` blieb der letzte Punkt sichtbar.
   [Symcon Store](https://www.symcon.de/de/module-store/mwlf01-traccar/) ·
   [Einrichtung](OpenWoIst/README.md#traccar-direkt-über-mqtt-einbinden)
3. [x] **Smartphones und GPS-Tracker.** OwnTracks ist nach dem regulären
   `dev`-Update auf `963c45e` in der nativen Kachel und in IPSView Desktop
   abgenommen. Zwei simulierte Positionen und eine Nicht-Positionsmeldung
   bestätigten Positionswechsel, letzte bekannte Position und eigene
   Markerfarbe. iCloud-Marker, Testfahrzeug, Zuordnungen und das
   Haussteuerungsprofil blieben erhalten.

   Nach dem regulären `dev`-Update auf `69bad22` bestätigten simulierte
   Tractive-I/O-Antworten für 1.14 und 1.19 Beta den Positionswechsel mit
   ursprünglicher Messzeit in der nativen Kachel und in IPSView Desktop.
   iCloud-Marker und Testfahrzeug blieben sichtbar. Die Prüfsummen der
   Testkonfiguration und des Haussteuerungsprofils stimmten nach dem Test
   mit dem Ausgangsstand überein. Demel42 stimmte der Nutzung der
   Schnittstelle zu. Die Karteninstanz hat einen eigenen Formularbereich
   **Tractive GPS** für mehrere Geräte aus dem Quellmodul. Auf der
   Entwicklungsinstanz liefert ein deaktivierter Pseudo-Tracker
   simulierte Berichte auf Abruf. Die direkte Auswahl mit Haustiernamen
   wurde auf `dev` (`8d4d442`) in der Symcon-Konsole mit dem Pseudo-Tracker
   geprüft. Die Testzeile wurde verworfen.
   [Tractive im Store](https://www.symcon.de/de/module-store/demel41-tractivegps/)
4. [x] **Weitere Quellen über Symcon-MQTT.** Auf `dev` (`aba702d`) zeigten
   Kachel und IPSView Desktop Positionswechsel mit simuliertem OpenWoIst-JSON
   über den Symcon-MQTT-Server. Bei fehlender Messzeit blieb die letzte bekannte
   Position sichtbar. Zuordnungen und Haussteuerungsprofil blieben erhalten.
   [Einrichtung](OpenWoIst/README.md#mqtt-gps-anschließen)

**Garmin LiveTrack.** Nach dem regulären `dev`-Update auf `8d4d442` ließ
sich ein Garmin-Eintrag hinzufügen. Zwei simulierte Messpunkte bewegten den
Marker in der nativen Kachel und in IPSView Desktop neben iCloud-Gerät und
Testfahrzeug. Prüfsummen bestätigten unveränderte Zuordnungen, die unveränderte
IPSView-Testansicht und das unveränderte Haussteuerungsprofil. Sitzungsende
und Linkwechsel sind lokal simuliert geprüft. Die Prüfung mit einer echten
Garmin-Freigabe steht aus.

**Garmin inReach / MapShare.** Auf `dev` (`efd4fe8`) ließ sich ein Gerät in
der Symcon-Konsole hinzufügen. Zwei simulierte KML-Meldungen bewegten den
Marker neben iCloud-Gerät und Testfahrzeug in der nativen Kachel und in
IPSView Desktop. Beim Abruffehler blieb der letzte Punkt sichtbar. Prüfsummen
bestätigten unveränderte Zuordnungen, IPSView-Testansicht und Haussteuerungsprofil.
Ein Test mit echtem Feed steht aus.

**Formularüberarbeitung.** Die Anbieterlisten stehen in thematischen
Gruppen. Die Links zu den Quellmodulen stehen in ihren jeweiligen Bereichen.
Smartcar, Hyundai/Kia, Volvo, Renault Z.E., Tronity und OwnTracks verwenden
die direkte Instanzauswahl. Die Hinweise zur Instanzauswahl, zur Eingabe
eines Freigabelinks und zur Zuordnung einer Positionsvariable wurden auf `dev`
(`efd4fe8`) in der Symcon-Konsole geprüft. Die Übernahme bisheriger Zuordnungen
ist lokal geprüft.

**Fressnapf Tracker.** Direkte Instanzauswahl unter **Haustiere** neben
Tractive. Lokale Tests prüfen Messzeit, unvollständige Berichte und beide
Kartenausgaben. Auf der Entwicklungsinstanz fehlt das Quellmodul. Die Abnahme
mit einem echten Tracker steht aus. Der Hersteller beendet den Dienst am
31.12.2027. [Serviceende bei Fressnapf](https://www.tracker.fressnapf.de/help-center/own/activation/servicedauer/)

**PAJ GPS.** Auf `dev` (`590e5f6`, Version 0.18) wurde die Geräteauswahl
unter **Tracker und Standortgeräte** mit simulierten FINDER-Portal-Antworten
geprüft. In der nativen Kachel wechselte die Position live. Bei einem
Abruffehler blieb der letzte Standort sichtbar. Der PAJ-Marker neben
iCloud-Gerät und Testfahrzeug wurde in IPSView Desktop bestätigt. Nach dem
Test blieben die Quellzuordnungen und das Haussteuerungsprofil erhalten.
Ein echter API-Abruf steht aus.
[PAJ-API-Dokumentation](https://connect.paj-gps.de/api/documentation)

**Adressauflösung und Zonen.** Nach dem regulären `dev`-Update auf
`395aec1` zeigten die native Kachel und IPSView Desktop mit simulierten
Nominatim-Antworten den Adresswechsel beim Verlassen einer Kreiszone.
Der Zonenkreis blieb sichtbar, beide Karten blieben geöffnet.
Der Prüfsummenvergleich bestätigte die unveränderten Zuordnungen und
das unveränderte Haussteuerungsprofil.

**Zonenimport.** Auf dem Produktivsystem mit OpenWoIst `0.44` (`7b9df6a`)
erkannte die Vorschau alle zwölf bereits übernommenen iCloud-Zonen. Im
separaten Formularentwurf ließen sich zwei gleichnamige, unterschiedliche
Kreise nacheinander importieren. Eine wiederholte Auswahl erzeugte kein
Duplikat. Die Prüfsummen der gespeicherten Zonen beider Module und des
Haussteuerungsprofils blieben identisch.

**Tessie.** Der JSON-Import nutzt `drive_state.gps_as_of` als GPS-Messzeit.
Auf `dev` (`e287475`, Version 0.20) wanderte der Marker mit Testdaten in
der nativen Kachel und in IPSView Desktop. Ohne GPS-Messzeit blieb der
letzte Standort erhalten. Zuordnungen und Haussteuerungsprofil blieben
erhalten.
Unter **Fahrzeuge → Tessie** gibt es die direkte Auswahl mehrerer
NRG-Stack-Tessie-Instanzen. Lokale Tests bestätigen Positionswechsel und
Empfangszeit in Kachel und IPSView sowie die bestehende JSON-Zuordnung.
Die Abnahme in den nativen Hosts steht aus.
[NRG-Stack Tessie](https://github.com/DG65/NRGTessie) ·
[Tessie-API](https://developer.tessie.com/reference/get-vehicle)

**Tesla Fleet Telemetry.** Der bisherige JSON-Import wurde auf `dev`
(`fe462f0`, Version 0.23) mit Testdaten in Kachel und IPSView Desktop
abgenommen. Gespeicherte Testzuordnungen werden weiter ausgewertet. Neue
Livetelemetrie-Quellen werden über Tessie eingerichtet. Ein eigener
Telemetrieserver bleibt bis zur Klärung seiner Datenschnittstelle offen.

**IPS-Tesla.** Die direkte Auswahl mehrerer `TeslaVehicleDrive`-Instanzen
ist mit simulierten GPS-Berichten für Kachel und IPSView geprüft. Der
vorbereitete IPS-Tesla-PR ergänzt den optionalen `location_data`-Abruf
und veröffentlicht `gps_as_of` nach den beiden Koordinaten. Der Test mit
einem Fahrzeug und die Freigabe des PR stehen aus.
[Tesla Fleet API](https://developer.tesla.com/docs/fleet-api/endpoints/vehicle-endpoints#vehicle-data)

**Fiat Uconnect 1.10.** Direkte Instanzauswahl mit einem Plausibilitätsfenster
von einer Sekunde zwischen den drei Variablenupdates. Lokale Tests bestätigen
den Positionswechsel mit GPS-Messzeit und das Beibehalten der letzten Position
bei unvollständigen Meldungen. Überlappende Teilmeldungen in erwarteter
Reihenfolge können innerhalb des Fensters zusammenfallen. Die Abnahme in
Kachel und IPSView Desktop steht aus.
[Fiat-Uconnect-Quellcode](https://github.com/demel42/IPSymconFiatUconnect/blob/8ebc7e8a237952d1452a8f864051bf1ef3761724/FiatUconnect/module.php#L1221-L1243)

**Geofency.** Die Geräteauswahl findet Instanzen unter Geofency-Empfängern.
Lokale Tests mit zwei simulierten Geräten prüfen den Positionswechsel mit
Ereigniszeit und den Erhalt der Position bei fehlenden Koordinaten in beiden
Ausgaben. Die Abnahme mit Geofency-App und nativem Host steht aus.

**Später bei geklärter Datenquelle.** Bei MyŠkoda liefert die Public API
Parkkoordinaten ohne zugehörige Messzeit. Für kompatible Škoda mit OEM-Zeit
ist der [Smartcar-Import](OpenWoIst/README.md#škoda-über-smartcar-einbinden)
bereits verfügbar. Für Google Find Hub ist eine
unterstützte Schnittstelle für Gerätestandorte Voraussetzung.
[Google Find Hub](https://developers.google.com/nearby/fast-pair/landing-page-find-hub)

**Ablauf pro Paket.** Bei „weiter“ gilt der erste offene, ausführbare Schritt.
Auf `dev` mit zwei simulierten Positionen je Quelle prüfen, dass der Marker
wechselt und bei einer ungültigen Meldung die letzte gültige Position
sichtbar bleibt.
Commit-Betreff und -Beschreibung auf Englisch liefern. Nach dem Push und
dem Auftrag zur Abnahme regulär auf der Entwicklungsinstanz aktualisieren.
Den Positionswechsel zusammen mit dem iCloud-Cache in Kachel und IPSView
Desktop prüfen. Bestehende Zuordnungen und das Haussteuerungsprofil vor
und nach der Abnahme abgleichen. Anschließend den Schritt abhaken und den
geprüften Commit festhalten.

## Lokale Prüfungen

Die PHP-Integrationstests laden die offiziellen SymconStubs. Der Standardpfad
ist `tests/stubs`. Alternativ verweist `SYMCON_STUBS_PATH` auf einen vorhandenen
Checkout derselben Stub-Version.

```text
php tests/run.php
php tests/validate_structure.php
node --check OpenWoIst/visualization/app.js
node --check OpenWoIst/visualization/frame.js
```

Die PHP-Integration prüft getrennte Gestaltungsprofile, die Übernahme der
Grundkarte, sichere IPSView-Antworten, den Tokenwechsel und die unveränderte
WebContent-Variable bei Positionsupdates. Beide Farbdiagramme werden aus
den tatsächlichen Formularbeschriftungen erzeugt. Der Bundle-Nachweis
deckt die eingebundenen Helper und Assets ab.

Lokale Chromium-Prüfungen mit synthetischen Daten, gebündeltem Renderer
und lokalem Kartenstil waren für Kachel und eingebetteten IPSView-Frame
erfolgreich. Geprüft wurden Quellenfilter, Positionswechsel bei gleicher
Kamera und Auswahl, schmales Layout und Mausradbedienung über Karte und
Liste in beiden Richtungen. Im IPSView-Frame wurden außerdem die
eigenen Markerfarben, Wiederanlauf nach einer Unterbrechung, Widerruf
des Zugriffs und die SVG-Textgrenzen beider Farbdiagramme geprüft.

`node tests/compact-visualization.mjs` prüft mit `OPENWOIST_CHROME` und den
PHP-Testdaten die kompakte Ausgabe bei 288 × 189 px und die normale
Hochkantansicht. Lokal bleiben 85 px Kartenhöhe in der Kachel mit Titel und
143 px in IPSView. Mausradzoom und unabhängiges Listenscrollen funktionieren
in den Browser-Testframes. Die Abnahme der kompakten Ausgabe in den nativen
Hosts steht aus.

Die Markeroptionen wurden mit synthetischen OwnTracks- und Fahrzeugpositionen
in beiden Browser-Testframes geprüft. Kürzel, Symbole, getrennte Größen und
gestrichelte Ränder funktionieren auch bei 288 × 189 px im hellen und dunklen
Farbschema. Die Browserprüfung deckt Positionsupdates, Mausradzoom und
Listenscrollen ab. Auf dem Produktivsystem mit 0.47 (`59d8f0e`) hat der
Benutzer Kürzel, Autosymbol und gestrichelte Ränder in IPSView Desktop
bestätigt. 42 px waren ihm dort zu klein. Die native Kachelabnahme blieb
offen. Temporäre Markerwerte wurden vollständig zurückgesetzt.

Das Auffächern wurde mit nahen und identischen Testpositionen in den
Browser-Einbettungen für Kachel und IPSView geprüft. Die Fälle decken
Zoom, Quellenfilter, Positionswechsel und die Gruppenauswahl bei
288 × 189 px ab.

**Auffächern auf dem Produktivsystem.** In OpenWoIst 0.49 (`9acc3fe`)
fächerten sich drei synthetische Marker in der nativen Kachel und in IPSView
Desktop auf. Nach einem Positionswechsel löste sich ein Marker aus der
Gruppe. Die Testobjekte wurden entfernt, die IPSView-Ansicht wurde bytegenau
wiederhergestellt. Zuordnungen und Haussteuerungsprofil blieben unverändert.

Im Browsertest der 4 × 3-Kachel (384 × 288 px) mit 36-px-Markern blieb
der Kartennachweis beim Auffächern auch bei Zeilenumbruch in beiden Skins
frei. Die IPSView-Browsereinbettung bestand denselben Test. Alle drei
Randoptionen wurden in beiden Ausgaben geprüft.

Die Quellenformulare verwenden **Name auf der Karte** pro Eintrag.
Synthetische Umbenennungen wurden im Kachel- und IPSView-Zustand geprüft.
Gerätekennungen, Positionsvariablen und IPSView-Zugriff blieben dabei erhalten.

Der Browsertest deckt eine synthetische Zone mit sieben dichten Markern in
Kachel und IPSView ab. Die Beschriftung weicht dem Fächer beim Vergrößern der
Ansicht und beim Mausradzoom aus. Bei Zoomstufe 19 stehen getrennte Geräte
auf ihren gemeldeten Positionen.

**Produktivabnahme und Store-Beta 0.52 (`ef979977`).** In der nativen Kachel
und in IPSView Desktop fächerten sich sieben Marker beim Rein- und Rauszoomen
neu auf. Die Zonenbeschriftung blieb außerhalb des Fächers. Zuordnungen und
Haussteuerungsprofil blieben unverändert. Im Module Store wurde Beta 0.52
für Symcon 9.0 und 9.1 als veröffentlicht bestätigt (Release-ID `24652`).

## Beta-Abnahme von 0.32 am 04.12.2026

- `bcaa035` ließ sich über die Modulverwaltung auf einem frischen Symcon 9.0
  installieren. Das Instanzformular und beide Designer öffneten sich.
- Auf Symcon 9.1 wechselte der Testmarker live in der nativen Kachel und in
  der separaten IPSView-Desktop-Ansicht. In IPSView Desktop 6.5.21 bestätigte
  der Anwender Mausradzoom und unabhängiges Listenscrollen. Der Browsertest
  bei 288 × 189 px bestand für beide Ausgaben.
- Die Prüfsumme der OpenWoIst-Zuordnungen blieb identisch. Die Haussteuerung
  blieb geöffnet. Der Profilzugriff war rein lesend. Die Prüfsumme der
  gemeinsamen IPSView-Einstellungsdatei änderte sich während der Prüfung.
  Welche Einstellung betroffen war, bleibt offen.

Der Beta-Umfang ist auf den Funktionsstand von `bcaa035` eingefroren. Google
Find Hub, MyŠkoda und der direkte Zugang zu einem eigenen Tesla-Telemetrieserver
bleiben offen. Die Versionsautomatik erzeugt nach einem einzelnen vorbereitenden
Commit voraussichtlich `0.33`. Für den Store sind die Bundle-ID
`de.burki24.openwoist`, der Kanal **Beta** und die Kategorie **Visualisierung**
vorgesehen. Die deutsche Store-Fassung nutzt die [Modulanleitung](OpenWoIst/README.md)
und die [Beta-Änderungsliste](CHANGELOG.md). Release-Commit und Veröffentlichungsdatum
werden bei Freigabe festgelegt.

### Neuinstallation von 0.34 am 13.12.2026

OpenWoIst `0.34` (`2d1ce0b`) wurde über die Modulverwaltung aus `dev` auf
einem frischen, isolierten Symcon 9.0 (Build 806) installiert. Das deutsche
Instanzformular und beide Designer öffneten sich. Ein Klick auf das Logo
unter **Spenden / Schenkung** öffnete die richtige PayPal.Me-Seite in einem
neuen Tab. Store-Entwurf und Haussteuerungsprofil blieben unverändert.

## Abnahme auf der Entwicklungsinstanz

Symcon 9.1 hat den Modulstand `dev` mit Commit `6dad97a` geladen. Nach
der Korrektur des Referenzzugriffs war die Testinstanz aktiv. Das Modul
hat die Variablen für das Testfahrzeug und IPSView-WebContent angelegt
und das zugewiesene iCloud-Konto referenziert.

- Die direkte Kachelvorschau aus Symcon zeigte das Testfahrzeug und die
  gespeicherten Apple-Positionen. Die abgelaufene iCloud-Sitzung führte zur
  Kennzeichnung der Apple-Positionen als zuletzt bekannt. Der Quellenfilter
  und die Objektauswahl reagierten wie vorgesehen.
- Die erzeugte IPSView-WebContent-Einbindung lud im Browser ihren geschützten
  Frame. Der autorisierte Zustandsabruf lieferte beide Quellen. Abrufe ohne
  Zugriffsschlüssel wurden mit HTTP 403 beantwortet. Nach dem Bewegen des
  Testfahrzeugs aktualisierte sich der Marker bei gleichem Ausschnitt und
  gleicher Auswahl.
- Kachel- und IPSView-Designer waren in der echten Symcon-Konsole bedienbar.
  Ihre Farbkarten wurden geladen. Getrennte Kartenprofile und Markerfarben
  wurden in den Ausgaben wirksam. Die Testfarben und Profile wurden nach
  der Prüfung zurückgesetzt.
- Echte Mausradaktionen in Chromium prüften Kartenzoom und unabhängiges
  Listenscrollen in beide Richtungen mit den Ausgaben des Entwicklungsservers.

- Auf der Entwicklungsinstanz gibt es getrennte Testansichten für die
  native Kachel und IPSView Desktop. Die Kachel-Testansicht öffnet ohne
  Passwort und verweist auf die OpenWoIst-Testinstanz. Die IPSView-Ansicht
  bindet deren WebContent-Variable in einer HTML-Box ein.
- Der native Live-Push wurde im regulären Symcon-Visualisierungshost
  nachgewiesen. Nach Auswahl und Zoom auf das Testfahrzeug wurde ein
  Positionswechsel serverseitig ausgelöst. Der Fahrzeugmarker wanderte im
  bereits geöffneten Frame. Kartenausschnitt, Auswahl und die zehn als
  zuletzt bekannt gekennzeichneten Apple-Marker blieben erhalten.
- Beim Verbindungsaufbau scheiterte IPSViewConnect zunächst am PHP-Limit
  von 64 MiB. SymconECharts lagert die Renderer seiner IPSView-Ausgaben
  inzwischen über den EChartsGateway aus. Der Live-Snapshot sank dadurch
  von 95,5 auf 27,1 MiB und benötigte beim Einlesen rund 42 statt 110 MiB
  PHP-Speicher. Nach der Umstellung wurde die originale Store-Datei von
  IPSViewConnect wieder eingespielt.
- Für die IPSView-Testansicht wurden die Objekttypen der Gruppen- und
  Kopiereinstellungen korrigiert. IPSView Desktop 6.5.21 lud die HTML-Box
  per ViewConnect mit dem originalen IPSViewConnect. Sie zeigte das
  Testfahrzeug und zehn als zuletzt bekannt markierte Apple-Positionen.
  Beim Fahrzeugwechsel blieben der Kartenframe, der Ausschnitt, die
  Auswahl und die Apple-Marker erhalten.

### ViewConnect-Abnahme nach dem regulären dev-Update am 22.11.2026

Die Modulverwaltung von Symcon 9.1 aktualisierte OpenWoIst aus `dev`.
SymconECharts stand bereits auf dem aktuellen `dev`-Commit mit der
Auslagerung der IPSView-Renderer. Geprüft wurden diese Commits.

- OpenWoIst `4156c0b3d2d3358e7f34d66ab388e16cb188d7d5`
- SymconECharts `67f6becd0fbfb468d94c8978c0c9692e09622820`

Die Prüfsumme von IPSViewConnect bestätigte die originale Store-Datei.
Alle 137 ECharts-WebContent-Ausgaben verwiesen auf den EChartsGateway.
Beim Einlesen des vollständigen Snapshots lag der PHP-Spitzenverbrauch
bei 42 MiB bei einem konfigurierten Limit von 64 MiB.

IPSView Desktop 6.5.21 öffnete die OpenWoIst-Testansicht per ViewConnect.
Die Karte zeigte das Testfahrzeug und zehn zuletzt bekannte
Apple-Positionen aus dem iCloud-Cache. Nach einem Wechsel der Testposition
wanderte der Fahrzeugmarker im geöffneten Kartenframe. Kartenausschnitt,
Auswahl und Apple-Marker blieben erhalten.

### Abnahme der simulierten BMW-CarData-Quelle am 22.11.2026

Auf der Symcon-9.1-Entwicklungsinstanz nutzt OpenWoIst die
**BMW CarData – Testposition (JSON)** als Fahrzeugquelle. Das Skript
**BMW CarData – Testposition wechseln** simuliert zwei BMW-CarData-Meldungen.
Es schreibt Breiten- und Längengrad zusammen mit der gemeinsamen Messzeit
als Unix-Sekunde in eine String-Variable. Als zweite Quelle war der
bestehende iCloud-Cache eingebunden.

In der nativen Kachelvisualisierung und im IPSView-Webclient über
ViewConnect wanderte der Fahrzeugmarker im geöffneten Kartenframe auf
den zweiten Testpunkt. Die Fahrzeugauswahl und alle zehn Apple-Marker
aus dem iCloud-Cache blieben erhalten. Die HTML-Box verwendete dieselbe
WebContent-Variable. Die Prüfsumme von IPSViewConnect bestätigte die
originale Store-Datei. Der IPSView-Nachweis für diesen Positionswechsel
erfolgte im Webclient mit einem separaten Browserprofil.

Nach dem regulären Update über die Modulverwaltung auf `dev` (`9b51c00`)
war der BMW-Positionswechsel in der nativen Kachel und im IPSView-Webclient
über ViewConnect erneut erfolgreich. Alle zehn Apple-Marker aus dem
iCloud-Cache blieben sichtbar. Die SHA-256-Prüfsumme der Desktop-Profildatei
der Haussteuerung war vor und nach dem Test identisch.

## Schutz des IPSView-Profils der Haussteuerung

IPSView-Tests dürfen das produktive Desktop-Verbindungsprofil der
Haussteuerung und die Auswahl der aktiven Verbindung nicht verändern.
Für Webclient-Tests ist ein separates Browserprofil zu verwenden.
Desktop-Tests erfordern eine eigene, vom produktiven Benutzerprofil
getrennte Ablage der IPSView-Verbindungseinstellungen. Die Tests verwenden
ausschließlich die dafür eingerichteten Ansichten der Entwicklungsinstanz.

Ein früherer Desktop-Test stellte die aktive Verbindung auf die
Testansicht um. Der lokale Zugang zur produktiven Ansicht wurde
rekonstruiert und durch Öffnen der Ansicht in IPSView Desktop überprüft.

## Gemeinsame Kartenebene in Kachel und IPSView

Die Subscription für `MapVisualizationHelper` ergänzt `OpenFreeMapHelper`.
Die Modulskripte erzeugen die fachlichen Zeilen und versenden die bisherigen
Sortieraktionen. Die gemeinsame Ebene übernimmt Darstellung, Listenbedienung
und Kollisionserkennung. Das Ausblenden eines Kreises wirkt nur auf dessen
Darstellung. Kamera, Auswahl und ursprüngliche Messpunkte bleiben erhalten.

Die Offlineprüfung `node tests/map-browser.js` setzt Playwright mit Chromium,
die Test-Stubs und ein benachbartes `Symcon_ModuleHelper` voraus. Bei anderer
Ablage verweist `SYMCON_MODULE_HELPER` auf dessen Wurzelverzeichnis.
Chromium 153 bestand die 24 Kombinationen aus Kachel, IPSView, Hell/Dunkel
und 360 × 640, 600 × 400, 800 × 480, 1024 × 600, 1280 × 800 und 1920 × 1080.
Die Tests prüfen die erzeugten HTML-Dokumente mit lokalem Kartenstil, echte
Mausradereignisse über Karte und Liste in beide Richtungen, Kollisionsflächen,
Touch, Filter, Gruppenauswahl, Reihenfolge und dynamische Daten.
Der Anwender hat die Abnahme von Beta 0.54 (`d2504188`) auf Symcon 9 und 10
bestätigt. Der vorherige Produktivnachweis für 0.52 bleibt separat dokumentiert.

## Vorbereitung der ersten Stable-Fassung 1.0

Nach dem regulären `dev`-Update mit Helper-Bundle 3.30.14 bestanden
OpenWoIst 0.55 (`935d5206`) und SymconiCloud 0.69 (`88e2374c`) die Abnahme
in der Symcon-9.1-Testkonsole. Geprüft wurden **Kopieren**, **Verwerfen** und
**Übernehmen** mit der Stilvorgabe „Wasser“, einem Stilprofil und einer
`.ipsView`-Mediendatei. Kopieren füllte die Formularfelder vor, Verwerfen
stellte den gespeicherten Stand wieder her und erst Übernehmen speicherte.
Das Haussteuerungsprofil blieb unverändert.

Der Stable-Entwurf enthält die deutschen und englischen Versionshinweise.
Der geprüfte 1.0-Commit auf `main` und das Veröffentlichungsdatum stehen aus.
