# New-Brows – PDF Viewer

Eine moderne, browserbasierte PDF-Viewer-Webanwendung.  
Läuft **ohne Installation** direkt im Browser auf jedem Laptop.

---

## ✨ Features

| Feature | Details |
|---|---|
| **Datei öffnen** | Datei-Auswahl-Dialog oder Drag & Drop |
| **Einzelseitenansicht** | Immer genau eine Seite sichtbar |
| **Navigation** | Vor/Zurück-Tasten, Seitennummer-Eingabe, Tastaturpfeile, `Pos1`/`Ende` |
| **Zoom** | + / − Buttons, Zoom zurücksetzen, *Breite anpassen*, *Seite einpassen* |
| **Drucken** | Öffnet den Browser-Druckdialog; Ausgabe als Drucker oder PDF |
| **Textsuche** | Durchsucht den gesamten PDF-Textinhalt, zeigt Treffer mit Kontext |
| **Suchergebnis-Panel** | Treffer auswählen → sofort zur Seite springen |
| **Responsive** | Optimiert für verschiedene Laptop- und Desktop-Bildschirmgrößen |

---

## 🚀 Starten

### Option 1 – Direkt im Browser öffnen (einfachste Methode)

1. Das Repository herunterladen oder klonen:
   ```bash
   git clone https://github.com/rallyfly1960-star/New-Brows.git
   cd New-Brows
   ```
2. Die Datei `index.html` im Browser öffnen  
   (Doppelklick auf die Datei oder mit *Datei → Öffnen* im Browser).

> **Hinweis:** Für das Laden der PDF.js-Bibliothek ist eine Internetverbindung nötig (einmalige CDN-Anfrage). Die eigentliche PDF-Datei bleibt lokal auf Ihrem Rechner.

### Option 2 – Lokaler Webserver (optional, für strengere Browser-Sicherheitsrichtlinien)

```bash
# Python 3
python -m http.server 8080
# dann: http://localhost:8080
```

oder

```bash
# Node.js (npx)
npx serve .
```

---

## 🖱️ Bedienung

### Datei öffnen
- Klick auf **Datei öffnen** oder PDF in das Startfenster ziehen.
- Im Viewer jederzeit neues PDF laden: Klick auf das 📂-Symbol oben links.

### Navigation
| Aktion | Methode |
|---|---|
| Nächste Seite | Button `›` / `→` / `↓` / `Bild ↓` |
| Vorherige Seite | Button `‹` / `←` / `↑` / `Bild ↑` |
| Zur Seite springen | Seitennummer-Feld oben eingeben + `Enter` |
| Erste/Letzte Seite | `Pos1` / `Ende` |

### Zoom
| Aktion | Methode |
|---|---|
| Vergrößern / Verkleinern | Buttons `+` / `−` |
| Zoom zurücksetzen (100 %) | Klick auf die Prozentanzeige |
| An Fensterbreite anpassen | Button **Breite** |
| Ganze Seite einpassen | Button **Seite** |

### Suche
1. Klick auf das 🔍-Symbol (oder `Strg+F`) – das Suchpanel öffnet sich.
2. Suchbegriff eingeben und **Enter** oder **Suchen** klicken.
3. Alle Treffer werden mit Seitennummer und Textkontext angezeigt.
4. Klick auf einen Treffer → springt zur entsprechenden Seite.

### Drucken
- Klick auf das 🖨️-Symbol (oder `Strg+P`).
- Es öffnet sich der Browser-Druckdialog.  
  Dort können Sie einen Drucker wählen oder **Als PDF speichern**.

---

## 🗂️ Dateistruktur

```
New-Brows/
├── index.html        # Einstiegspunkt der Anwendung
├── css/
│   └── style.css     # Modernes Dark-Theme-Styling
├── js/
│   └── viewer.js     # Gesamte Anwendungslogik (PDF.js, Navigation, Suche, Druck)
└── README.md
```

---

## 🔧 Technische Details

- **PDF.js 3.11** – Mozilla's bewährte PDF-Rendering-Bibliothek (via CDN)
- Kein Backend, kein Build-Schritt, keine Abhängigkeiten zu installieren
- Läuft in allen modernen Browsern (Chrome, Firefox, Edge, Safari)
