# Politique de sécurité

## Signaler une vulnérabilité

Merci de **ne pas ouvrir de ticket public** pour un problème de sécurité.

Utilisez le signalement privé de GitHub : onglet **Security** du dépôt, puis **Report a vulnerability**.
Indiquez, si possible :

- une description du problème et de son impact ;
- les étapes pour le reproduire ;
- la page ou la fonctionnalité concernée.

Le signalement est traité dans les meilleurs délais. Merci de laisser un délai raisonnable pour la correction avant toute divulgation.

## Versions concernées

Seule la dernière version de la branche `main` est maintenue.

## Bonnes pratiques pour ce projet

- Ne jamais publier le fichier `.env`.
- Ne jamais utiliser la clé `service_role` de Supabase dans le code du site.
- Ne jamais enregistrer de données personnelles réelles (téléphone, adresse, email) dans les scripts du dépôt.
