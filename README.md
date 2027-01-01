# OpenWoIst

[![Symcon PHP-Modul](https://img.shields.io/badge/Symcon-PHP--Modul-blue)](https://www.symcon.de/)
[![Symcon 9.0+](https://img.shields.io/badge/Symcon-9.0%2B-blue)](library.json)
[![License](https://img.shields.io/badge/License-PolyForm%20Noncommercial%201.0.0-brightgreen.svg)](LICENSE)
[![Check Style](https://github.com/Burki24/OpenWoIst/actions/workflows/style.yml/badge.svg?branch=dev)](https://github.com/Burki24/OpenWoIst/actions/workflows/style.yml?query=branch%3Adev)
[![Tests](https://github.com/Burki24/OpenWoIst/actions/workflows/tests.yml/badge.svg?branch=dev)](https://github.com/Burki24/OpenWoIst/actions/workflows/tests.yml?query=branch%3Adev)

OpenWoIst zeigt ausgewählte Apple-Geräte, OwnTracks-Geräte und mehrere Fahrzeuge
auf einer Karte.
Die native Symcon-Kachel und die IPSView-Ausgabe haben eigene Designer.
In beiden findest du die Kartenmarker und das OpenFreeMap-Profil vor der
[Farbzuordnung](OpenWoIst/README.md#kachel-und-ipsview-gestalten).
Als Fahrzeugquelle stehen vorhandene Symcon-Variablen oder ein Testfahrzeug
mit vorbereiteten Positionen zur Verfügung.

## Voraussetzungen und Einrichtung

- IP-Symcon ab Version 9.0.
- Für Apple-Geräte ein eingerichtetes iCloud-Konto aus SymconiCloud.
- Für die Grundkarte benötigt der Visualisierungsclient Zugriff auf OpenFreeMap.

Die Bibliothek wird über **Module Control** aus einem bereitgestellten
Git-Repository eingebunden. Anschließend eine Instanz **OpenWoIst** anlegen
und die Quellen gemäß der [Modulanleitung](OpenWoIst/README.md) auswählen.

Alle Tracker werden in derselben OpenWoIst-Instanz eingerichtet.
Eingerichtete Tractive-Tracker lassen sich dort unter
[Tractive GPS](OpenWoIst/README.md#tractive-gps-geräte-hinzufügen)
direkt als Geräteinstanz auswählen.

## Visu Toolkit

Im [Kachel- und IPSView-Designer](OpenWoIst/README.md#kachel-und-ipsview-gestalten) wählst du die Farben für Karte, Filter und Hinweise.

Mit dem [Visu Toolkit von Heiko (pitti)](https://community.symcon.de/t/modul-visu-toolkit-html-kacheln-ohne-flackern/145216) kann eine **Visu Zentrale** die Farben mehrerer Ansichten steuern. Die Farben werden automatisch zugeordnet. Die eigene Gestaltung funktioniert auch ohne Toolkit.

1. Richte im Visu Toolkit eine **Visu Zentrale** ein. Für das vollständige Design brauchst du Visu Toolkit ab Version 1.5 und eine Kachelvisualisierung mit eigenem Design. Wähle diese Visualisierung in der Zentrale aus.
2. Öffne den Designer der gewünschten Ausgabe. Wähle unter **Gestaltungsquelle** die Zentrale und den gewünschten Umfang. Bei mehreren Zentralen helfen Name und Instanz-ID bei der Auswahl.
3. Speichere mit **Übernehmen**. Prüfe danach im Designer, welche Farben die Zentrale liefert.

| Gestaltungsquelle | Wirkung |
| --- | --- |
| **Eigene Gestaltung verwenden** | Das ist die Voreinstellung. Mit dieser Wahl gelten wieder die gespeicherten lokalen Einstellungen. |
| **Farben aus Visu Toolkit übernehmen** | Die Ansicht übernimmt die passenden Palettenfarben und Farbrollen. |
| **Vollständiges Design aus Visu Toolkit übernehmen** | Zusätzlich gelten die passenden Designwerte der Kachelvisualisierung, etwa für Hintergrund, Text und Akzent. |

**Farbrollen** beschreiben, wofür eine Farbe steht. Das Toolkit unterscheidet Information (`info`), Erfolg (`ok`), Warnung (`warning`), Fehler (`error`), Ereignis (`event`), Aufgabe (`task`), Neutral (`neutral`) und Alle (`all`). Jede Ansicht nutzt die für sie passenden Rollen.

Bei OpenWoIst kennzeichnet **Blau** Geräte und **Orange** Fahrzeuge. Individuelle Markerfarben behalten Vorrang. Die Grundkarte wird separat gewählt.

Beim vollständigen Design hat die **Design-Akzentfarbe** für Auswahl und Fokus Vorrang. Fehlt sie, gilt die bisherige Farbzuordnung.

**Textkontrast der Auswahl automatisch korrigieren (Design-Akzentfarbe)** ist standardmäßig aus. Schalte die Option ein, wenn der Auswahltext auf der übernommenen Akzentfarbe schwer lesbar ist. Bei einem Kontrast unter 4,5:1 wechselt die Schrift zu Schwarz oder Weiß. Die gespeicherten Farben bleiben erhalten.

**Wenn die Auswahl oder Farben fehlen**

- Ohne kompatible Zentrale und ohne gespeicherte Zuordnung bleibt die Auswahl ausgeblendet.
- Beim vollständigen Design bedeutet **16/16**, dass die Zentrale alle 16 Designparameter liefert. Welche davon die Ansicht verwendet, hängt vom Modul ab.
- Fehlt das eigene Design, bleiben die verfügbaren Toolkit-Farben aktiv. Für fehlende Werte und bei Ausfall der Zentrale gelten die bisherigen Einstellungen.

Kachel und IPSView haben jeweils eine eigene **Gestaltungsquelle**. In IPSView gilt die Übernahme nur für den eigenen Stil. Vorlagen und Medien behalten ihre Gestaltung. Die Kontrastoption erscheint zusammen mit der jeweiligen Gestaltungsquelle.

## Lizenz

Der OpenWoIst-Quellcode steht unter der [PolyForm Noncommercial License 1.0.0](LICENSE).

### Mitgelieferte Komponenten

- [Symcon ModuleHelper](libs/helper/LICENSE), MIT.
- [Leaflet](libs/vendor/leaflet/LICENSE), BSD-2-Clause.
- [MapLibre GL JS](libs/helper/maps/vendor/MAPLIBRE-LICENSE.txt), BSD-3-Clause,
  und [MapLibre GL Leaflet](libs/helper/maps/vendor/BRIDGE-LICENSE), ISC.
- [Urheber- und Lizenzhinweise zu den mitgelieferten IPSView-Schriften](libs/helper/fonts/NOTICE.md).

### Kartendaten und Quellmodule

Grundkarte von [OpenFreeMap](https://openfreemap.org/#attribution) mit dem
Schema von [OpenMapTiles](https://openmaptiles.org/docs/terminology/attribution/).
Die Kartendaten stehen unter der Open Database License (ODbL).
[© OpenStreetMap contributors](https://www.openstreetmap.org/copyright)

Separat installierte Symcon-Quellmodule behalten ihre eigenen Lizenzen.

[Änderungsverlauf](CHANGELOG.md)
