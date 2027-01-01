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

Im [Kachel- und IPSView-Designer](OpenWoIst/README.md#kachel-und-ipsview-gestalten)
wählst du die Gestaltung für jede Ausgabe getrennt. Du kannst deine eigenen
Einstellungen nutzen, die Farben aus dem Visu Toolkit übernehmen oder zusätzlich
das Design einer verknüpften Kachelvisualisierung verwenden. Deine bisherigen
Einstellungen bleiben gespeichert. Die Option zur automatischen
Kontrastkorrektur erscheint zusammen mit der jeweiligen Gestaltungsquelle.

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
