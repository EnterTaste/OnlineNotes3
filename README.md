# OnlineNotes3

OnlineNotes ist eine WebApp, die das Erstellen und Verwalten von Notizen auf Notizenboards ermöglicht. Dem Nutzer wird es ermöglicht, andere Nutzer auf seine Boards einzuladen und gemeinsam Notizen zu teilen.

## Mitglieder
    Christian Bachmann "EnterTaste"
    Emre Ramadan "EMRE"

## Funktionen
    -Login/Logout, Signin
    -Boards Erstellen/Benennen/Löschen
    -Notizen innerhalb der Boards Erstellen/Benennen/Löschen
    -Andere User per Invite-Link auf bestimmte Boards einladen
    -Nur Ersteller eines Boards ist dazu befugt, das Board zu löschen

## Implementierungen
    -Next.js
    -AWS Cloud, OAuth

## Architektur
    -Backend-Ordner mit Handlers
    -Frontend-Ordner mit verschiedenen Pages und einer CSS Datei
    -Infra-Ordner mit Api-, Auth-, Data- und Infra-Stack

## UI
### Home
Ausgeloggt: <br />
    <img width="1150" height="207" alt="image" src="https://github.com/user-attachments/assets/1396e811-aa69-4dbe-9f72-143a65c9ff1b" />

Eingeloggen: <br />
    <img width="502" height="408" alt="image" src="https://github.com/user-attachments/assets/b33251bf-7fce-4679-9462-ecf342811536" />

Account anlegen: <br />
    <img width="461" height="615" alt="image" src="https://github.com/user-attachments/assets/aca13a96-a2de-4abc-a3cb-d2855ac7539a" />

Eingeloggt: <br />
    <img width="1125" height="486" alt="image" src="https://github.com/user-attachments/assets/cb51ec8f-e371-4d89-811e-645818bf6de9" />


### Boardansicht
Nach klicken auf Board:  <br />
    <img width="1116" height="768" alt="image" src="https://github.com/user-attachments/assets/cddb1c37-94ef-45bc-8e21-f650613781ec" />

Nach klicken auf "Invite-Link": <br />
    <img width="1106" height="323" alt="image" src="https://github.com/user-attachments/assets/359a3a69-f7aa-4eb6-aa7e-16556f4ef32b" />

# Deployment
Wenn Docker installiert und funktionsfähig ist: <br />
Im Terminal: <br /><br />
"docker pull cbachmannn/onlinenotes:v1.1" <br /><br />
..dann <br /><br />
"docker run --rm -p 3000:3000 cbachmannn/onlinenotes:v1.1" <br /><br />
Dann im Browser: http://localhost:3000 <br /><br />
Zum Beenden im Terminal "STRG + C"
