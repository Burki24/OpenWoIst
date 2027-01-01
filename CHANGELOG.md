# Unveröffentlicht

**Erste Stable-Fassung 1.0.** OpenWoIst zeigt mehrere Standortquellen auf einer
gemeinsamen Karte in der Symcon-Kachel und in IPSView. Die Einrichtung erfolgt
in einer Karteninstanz. Quellen lassen sich einzeln auswählen und farblich
kennzeichnen. Adressauflösung und Zonen sind optional. Symcon 9.0 oder neuer
wird benötigt.

## Neu

- Bei vollständiger Designübernahme verwendet OpenWoIst für Auswahlrahmen
  und Tastaturfokus die Akzentfarbe der Kachelvisualisierung. Fehlt sie,
  bleibt Violett aktiv. Für Kachel und IPSView kannst du den Textkontrast
  der Auswahl getrennt automatisch korrigieren lassen. Die Option ist
  standardmäßig ausgeschaltet.
- Unter **Gestaltungsquelle** kannst du für Kachel und IPSView getrennt
  eigene Einstellungen, die Farben aus dem Visu Toolkit oder zusätzlich
  das Design der verknüpften Kachelvisualisierung wählen. Der Designer
  zeigt die übernommenen Werte an. Bestehende Farbverknüpfungen und
  individuelle Markerfarben bleiben erhalten.
- Kachel- und IPSView-Designer gruppieren Farben, Kartenmarker und OpenFreeMap
  in derselben Reihenfolge. Die Farbzuordnung steht am Ende. Der leere
  Bereich für erweiterte IPSView-Farben entfällt.
- Die **Zonenfarbe** lässt sich je Kreis wählen. **Auf Karte ausblenden**
  verbirgt eine Zone und erhält die laufende Standortauswertung.
- Beim Verschieben von Objekten scrollt die Liste am Rand automatisch mit.
  Die aufgefächerten Marker berücksichtigen auch die Zoomtasten.
- Jedes Gerät und Fahrzeug kann im zugehörigen Formular einen eigenen **Namen auf der Karte** erhalten.
- Kachel- und IPSView-Designer bieten drei Optionen für den gestrichelten Rand letzter bekannter Positionen, einschließlich **Aus**.
- Kartenmarker können je Gerät ein Kürzel oder ein Symbol anzeigen.
- Kachel- und IPSView-Designer bieten jeweils eine eigene Markergröße bis 96 Pixel und einen gestrichelten Rand für alle letzten bekannten Positionen.
- Überlappende Marker fächern sich in Kachel und IPSView automatisch auf. Bei zu wenig Platz sind die Objekte über einen Zähler auswählbar.
- Zonen aus iCloud Anwesenheit lassen sich mit Vorschau und Duplikatprüfung übernehmen.
- In großen Kacheln und breiten IPSView-Ansichten lässt sich der Trenner zwischen Karte und Objektliste verschieben.
- Die Objektliste lässt sich in Kachel und IPSView manuell sortieren und nach
  aktuellem oder veraltetem beziehungsweise fehlendem Standort filtern.
- Unter **Spenden / Schenkung** öffnet das PayPal-Logo in jeder Instanzkonfiguration die PayPal.Me-Seite des Autors.
- Unter **Tracker und Standortgeräte → Geofency** lassen sich mehrere Geräte
  auswählen. Die Karte übernimmt die gemeldete Geräteposition bei Ein- und
  Austritt mit der zugehörigen Ereigniszeit.
- Unter **Fahrzeuge → Fiat Uconnect** lassen sich vorhandene Fahrzeuginstanzen
  direkt auswählen. OpenWoIst übernimmt die Position mit der GPS-Messzeit,
  wenn das Quellmodul alle drei Werte innerhalb einer Sekunde aktualisiert.
- Unter **Fahrzeuge → Tessie** genügt die Auswahl einer vorhandenen
  Tessie-Fahrzeuginstanz. Die Karte zeigt den Standort mit seiner Empfangszeit.
- **IPS-Tesla** bietet eine Liste für vorhandene Tesla-Vehicle-Drive-Instanzen.
  OpenWoIst übernimmt Koordinaten und GPS-Messzeit automatisch, sobald der
  Fahrzeugstandort im zugehörigen Tesla Vehicle Connector aktiviert ist.
- **Tessie** übernimmt die Fahrzeugposition aus einer Symcon-JSON-Variable
  mit der GPS-Messzeit `gps_as_of`.
- **PAJ GPS** lädt Geräte aus dem FINDER Portal unter **Tracker und
  Standortgeräte**. Jedes ausgewählte Gerät hat eine eigene Markerfarbe und
  zeigt seine PAJ-Messzeit.
- **Garmin inReach / MapShare** übernimmt je Geräte-IMEI den jüngsten
  Standort mit Garmin-Messzeit aus einem freigegebenen KML-Feed.
- Unter **Tracker und Standortgeräte → Garmin LiveTrack** lassen sich
  Garmin-Connect-Freigaben mit eigener Markerfarbe hinzufügen. Kachel und
  IPSView zeigen den jüngsten gemeldeten Punkt je Sitzung.
- Symcon zeigt für neue Entwicklungsstände aus `dev` eine fortlaufende
  Versionsnummer an.
- Optional ermittelte Adressen und einrichtbare Kreiszonen erscheinen in
  der Kachel und in IPSView. Die Zonenauswertung nutzt die Standortqualität.
- In der OpenWoIst-Instanz gibt es den eigenen Bereich **Tractive GPS**.
  Dort lassen sich mehrere vorhandene Geräteinstanzen direkt auswählen.
  Die Liste zeigt den Haustiernamen und die Karte übernimmt die
  Positionsvariablen automatisch.
- **Haustiere** gruppiert **Tractive GPS** und **Fressnapf Tracker**.
  Fressnapf-Geräte werden direkt aus der vorhandenen Symcon-Instanz ausgewählt.

- Das Quellenformular gruppiert die Quellen unter **Fahrzeuge**,
  **Apple und Google**, **Haustiere** sowie **Tracker und Standortgeräte**.
  Der jeweilige Modulbereich verlinkt zum Modul-Store oder zu GitHub.
- Einzelne Geräte und Fahrzeuge erhalten eigene Markerfarben in Kachel und
  IPSView. Die Designer liefern die Standardfarben.
- Die iCloud-Geräteauswahl begrenzt Karte und Objektliste auf ausgewählte
  Geräte aus den zugewiesenen Kontocaches.
- Unter **Fahrzeuge aus Variablen** lassen sich mehrere Fahrzeuge mit eigenen
  Symcon-Variablen hinzufügen und verwalten.
- Smartcar, Hyundai Bluelink / Kia Connect, Volvo, Renault Z.E., Tronity
  und OwnTracks haben eigene Listen für mehrere Geräteinstanzen. OpenWoIst
  findet ihre Positionsvariablen automatisch. BMW CarData und Traccar
  haben eigene Listen für ihre JSON-Quellen. Gespeicherte Zuordnungen
  erscheinen nach dem Modulupdate in den jeweiligen Listen.
- Standortgeräte können generisches OpenWoIst-JSON lesen. Die Modulanleitung
  zeigt die direkte Kopplung eines MQTT-GPS-Senders mit Symcon.
- OpenWoIst zeigt Apple-Geräte aus ausgewählten iCloud-Konten und ein Fahrzeug
  aus Symcon-Variablen auf derselben Kachel.
- Ein Testfahrzeug mit vier synthetischen Positionen lässt sich über das
  Instanzformular bewegen.
- Die Kachel zeigt Messalter und letzte bekannte Positionen an. Der Quellenfilter
  begrenzt die angezeigten Marker und Listeneinträge.
- Dieselbe Standortkarte steht optional als WebContent für IPSView bereit.
- Kachel und IPSView haben eigene Designer für Schrift, Farben und Marker
  sowie jeweils eine Farbkarte mit Legende. IPSView kann das OpenFreeMap-Profil
  der Kachel übernehmen oder ein eigenes Profil verwenden.

## Fixes

- Kachel und IPSView zeigen die automatische Kontrastkorrektur nur zusammen
  mit der jeweiligen Gestaltungsquelle. Gespeicherte Einstellungen bleiben
  auch bei einer nicht erreichbaren Visu Zentrale erhalten.

- Der IPSView-Designer füllt beim Kopieren einer Stilvorgabe oder eines
  Medienprofils den benutzerdefinierten Stil vor. Erst **Übernehmen** speichert.
  **Verwerfen** stellt den gespeicherten Stil wieder her.
- Aufgefächerte Marker und Gruppenzähler halten den Kartennachweis frei.
- Tractive-Marker verwenden den in OpenWoIst eingetragenen Haustiernamen.
- Zonenbeschriftungen weichen Gerätemarkern und ihren Verbindungslinien aus. Beim Zoomen wird das Auffächern für den neuen Maßstab berechnet.
- Der Zonenimport liest die vollständige Formularliste und erlaubt gleichnamige Zonen mit unterschiedlichen Kreisen.
- Quellen- und Positionsfilter verwenden auch im geöffneten Menü die Farben des Kachel-Skins.
- In IPSView lassen sich **Alle**, **Online** und **Offline** direkt anklicken.
- Eine bereits ermittelte Adresse bleibt für die letzte bekannte Position sichtbar.
- Die Kachel nutzt den Platz über der Karte, wenn der Host den Titel ausblendet.
- Im Formular lassen sich Garmin-LiveTrack-Einträge über **Hinzufügen** anlegen.
- OpenWoIst bietet ein einziges Modul für die Karteninstanz an.
- OpenWoIst-Instanzen lassen sich unter Symcon 9.1 anlegen und konfigurieren.
- Bei geringer Höhe bleiben Karte und scrollbare Objektliste nebeneinander
  sichtbar. Die Bedienelemente passen in eine Zeile.
- Die Fahrzeugliste bietet **Eine JSON-Variable** oder **Drei Positionsvariablen**
  an. Unter **Weitere Standortgeräte** erklärt das Formular, welche Daten
  OpenWoIst-JSON benötigt.
- Die Anbieterbereiche erklären, wo eine Symcon-Instanz, ein Freigabelink
  oder eine Positionsvariable benötigt wird.
- Tesla-Livetelemetrie wird im Formular über **Tessie** eingerichtet. Der
  separate JSON-Eintrag für **Tesla Fleet Telemetry** entfällt. Bereits
  gespeicherte Zuordnungen werden weiterhin ausgewertet.
