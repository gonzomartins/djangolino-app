# Djangolino – Datenschutzerklärung / Privacy Policy

*Stand / Last updated: 7. Dezember 2026*

## Deutsch

Djangolino ist eine App zur Überwachung deines Hundes mit zwei eigenen Geräten (Hundestation und Menschenstation).

**Bild, Ton und Ereignisse** werden direkt zwischen deinen Geräten übertragen (im WLAN, über dein eigenes Tailscale-Netz oder über iroh). Sie werden nicht an uns gesendet und nur auf deinen Geräten gespeichert.

**Verbindung über iroh.** Finden sich deine Geräte nicht direkt (z. B. unterwegs im Mobilnetz), läuft die Verbindung über einen Relay-Server des iroh-Projekts (n0). Die Daten sind dabei mit TLS 1.3 zwischen deinen Geräten verschlüsselt; der Relay-Server kann Bild und Ton nicht lesen, sieht aber, dass zwei Geräte miteinander verbunden sind (IP-Adressen und Datenmenge).

**Ansehen im Browser (optional).** Ein Browser-Link öffnet eine Seite auf GitHub Pages; Bild und Ton kommen auch hier verschlüsselt über iroh vom Hunde-Handy. Ein solcher Link erlaubt nur Zuschauen und gilt 7 Tage.

**Anmeldung mit Google (optional).** Wenn du dich mit Google anmeldest, erhält die App:
- deine E-Mail-Adresse (`email`, `openid`) – nur, um in der App anzuzeigen, mit welchem Konto du angemeldet bist;
- Zugriff auf ihren eigenen, versteckten App-Ordner in deinem Google Drive (`drive.appdata`). Dort legt die Hundestation einen kleinen Eintrag mit ihrem Namen, dem Namen des Hundes, ihren Netzwerkadressen und einem zufälligen Schlüssel ab, damit sich deine Geräte ohne Koppeln finden. Auf deine übrigen Drive-Dateien hat die App keinen Zugriff.

Diese Daten bleiben in deinem Google-Konto. Es gibt keinen Djangolino-Server; wir erhalten, speichern, verkaufen oder teilen keine Daten. Beim Abmelden in der App wird der Eintrag gelöscht und der Zugriff bei Google widerrufen. Du kannst den Zugriff auch jederzeit unter https://myaccount.google.com/permissions entfernen.

Die Nutzung von Daten aus Google-APIs entspricht der [Google API Services User Data Policy](https://developers.google.com/terms/api-services-user-data-policy), einschließlich der Anforderungen zur eingeschränkten Nutzung (Limited Use).

**Bluetooth (optional).** Hältst du zum Koppeln beide Handys nebeneinander, sendet das Hunde-Handy kurz per Bluetooth seinen Namen und seine Netzwerkadressen; beide Handys zeigen eine Zahl, die du vergleichst. Für „Automatisch aufpassen“ sendet jedes Besitzer-Handy per Bluetooth ein Kennzeichen, das sich alle 10 Minuten ändert und nur das eigene Hunde-Handy erkennt. Die App nutzt Bluetooth nicht für den Standort; alles bleibt auf deinen Geräten.

**Benachrichtigungen, Kamera, Mikrofon** werden nur auf dem Gerät verwendet, auf dem du sie erlaubst.

Fragen: über die Issues dieses Repositorys.

## English

Djangolino is an app for watching your dog with two of your own devices (dog station and human station).

**Video, sound and events** go directly between your devices (on your Wi-Fi, your own Tailscale network or via iroh). They are not sent to us and are stored only on your devices.

**Connection via iroh.** If your devices cannot reach each other directly (e.g. on mobile data), the connection runs through a relay server of the iroh project (n0). The data is encrypted between your devices with TLS 1.3; the relay server cannot read video or sound, but it sees that two devices are connected (IP addresses and amount of data).

**Watching in a browser (optional).** A browser link opens a page on GitHub Pages; video and sound also come encrypted via iroh from the dog phone. Such a link only allows watching and is valid for 7 days.

**Sign in with Google (optional).** If you sign in with Google, the app receives:
- your email address (`email`, `openid`) – only to show in the app which account you are signed in with;
- access to its own hidden app folder in your Google Drive (`drive.appdata`). The dog station stores a small entry there with its name, the dog's name, its network addresses and a random key, so your devices can find each other without pairing. The app cannot access your other Drive files.

This data stays in your Google account. There is no Djangolino server; we do not receive, store, sell or share any data. Signing out in the app deletes the entry and revokes access at Google. You can also remove access at any time at https://myaccount.google.com/permissions.

Djangolino's use of information received from Google APIs adheres to the [Google API Services User Data Policy](https://developers.google.com/terms/api-services-user-data-policy), including the Limited Use requirements.

**Bluetooth (optional).** When you hold both phones together to pair, the dog phone briefly sends its name and network addresses via Bluetooth; both phones show a number for you to compare. For "watch automatically", each owner phone sends a Bluetooth tag that changes every 10 minutes and only your own dog phone can recognise. The app does not use Bluetooth for location; everything stays on your devices.

**Notifications, camera and microphone** are only used on the device where you allow them.

Questions: via this repository's issues.
