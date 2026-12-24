# Vault sur ton propre serveur

Un seul programme sert le site et garde les données, sans Google Sheet. Il n'a aucune dépendance : Docker, ou Node 20 et plus.

## Ce qu'il fait
- **Accès :** mot de passe unique, session de 90 jours par appareil. Sans connexion, rien n'est servi, pas même le site.
- **Données :** des fichiers dans un volume Docker (`serveur/donnees/` sans Docker), jamais envoyés sur GitHub.
- **Sauvegardes :** 20 dernières versions de chaque compte, une copie complète par jour pendant 30 jours. Elles sont sur la même machine : télécharge aussi une copie de temps en temps (Importer, « Télécharger une copie »).
- **Cours et signaux :** calculés chaque matin par GitHub comme aujourd'hui, relus toutes les 15 minutes au plus.
- **Parqet :** lecture seule par son API officielle, à la demande. Tu coches les opérations du PEA.

## Installer
```
git clone https://github.com/jcousquersuper10count/Crypto.git vault
cd vault/serveur
docker compose up -d --build
docker compose logs vault        # affiche le code d'installation
```
Ouvre l'adresse, saisis le code et choisis un mot de passe. Puis Importer, « Reprendre ma Google Sheet », avec ta clé Vault actuelle : tout est copié, relu et comparé. La Google Sheet n'est pas modifiée.

Sans Docker : `node serveur/serveur.js` à la racine du dépôt.

## Y accéder depuis le Mac et l'iPhone, en https
- **Tailscale (conseillé) :** accès privé, sans ouvrir de port sur la box. Installe Tailscale sur le serveur, le Mac et l'iPhone, puis sur le serveur : `tailscale serve --bg 8080`. L'adresse ressemble à `https://nom.reseau.ts.net`.
- **Nom de domaine :** un proxy comme Caddy (`vault.exemple.fr { reverse_proxy 127.0.0.1:8080 }`). Le site est alors visible d'Internet, protégé par ton mot de passe.

Sur l'iPhone : Safari, Partager, « Sur l'écran d'accueil ». Sur le Mac : Safari, Fichier, « Ajouter au Dock ».

## Brancher Parqet
1. Dans la console développeur de Parqet (developer.parqet.com), crée une intégration avec le seul droit de lecture. Elle reste privée.
2. Adresse de retour : `https://TON-ADRESSE/parqet/retour`.
3. Dans `serveur/.env` : `ADRESSE=https://TON-ADRESSE` et `PARQET_CLIENT_ID=…`, puis `docker compose up -d`.
4. Dans Vault, onglet PEA : « Lire Parqet ».

## Mettre à jour
`git pull && docker compose up -d --build`. Les données ne bougent pas. Ne lance jamais `docker compose down -v`, qui efface le volume.

## Mot de passe oublié
`docker compose exec vault rm -f /donnees/compte.json /donnees/sessions.json`, puis `docker compose restart` et reprends le nouveau code dans le journal. Les données restent.

## Alertes Telegram
Le résumé du matin part de GitHub, qui ne voit pas un serveur privé : les tendances et le radar continuent, mais les règles de risque et le comité IA restent sur le dernier instantané envoyé au script Google.
