# LINA Coffee Shop

![React](https://img.shields.io/badge/React-20232a?logo=react&logoColor=61dafb)
![Vite](https://img.shields.io/badge/Vite-646cff?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-0f172a?logo=tailwindcss&logoColor=38bdf8)
![Supabase](https://img.shields.io/badge/Supabase-1c1c1c?logo=supabase&logoColor=3ecf8e)
![Netlify](https://img.shields.io/badge/Netlify-00c7b7?logo=netlify&logoColor=white)

Application web complète pour un coffee shop : un **site de commande en ligne** pour les clients
et un **espace de gestion** qui permet au propriétaire de tout piloter sans toucher au code.
L'interface est entièrement en français et les prix sont en dinars tunisiens (DT).

## Sommaire

- [Fonctionnalités](#fonctionnalités)
- [Technologies](#technologies)
- [Structure du projet](#structure-du-projet)
- [Installation](#installation)
- [Variables d'environnement](#variables-denvironnement)
- [Sécurité](#sécurité)
- [Déploiement](#déploiement)
- [Maintenance](#maintenance)
- [Feuille de route](#feuille-de-route)
- [Licence](#licence)

## Fonctionnalités

### Espace client
- Inscription et connexion avec vérification de l'adresse email
- Champs contrôlés : nom en lettres uniquement, téléphone de 8 chiffres
- Position de livraison choisie sur une carte (OpenStreetMap), avec lien Google Maps
- Menu par catégories, coffrets prédéfinis, photos et disponibilité à jour
- **Composer son coffret** : choix d'une taille, ajout d'articles, prix calculé en direct
- Panier avec compteur, adresses enregistrées, paiement à la livraison (espèces)
- Confirmation de commande, **notifications en direct** à chaque changement de statut
- Modification ou annulation d'une commande tant qu'elle n'est pas en préparation
- Navigation adaptée aux téléphones (menu latéral) et mise en évidence de la section active
- Horaires d'ouverture, adresse et contact

### Espace propriétaire (réservé aux comptes administrateurs)
- **Tableau de bord** : commandes à traiter, commandes et revenus du jour, clients, articles
- **Commandes** en temps réel : coordonnées du client, contenu exact (y compris les coffrets), changement de statut
- **Statistiques** par jour, semaine et mois
- **Catalogue** : catégories (avec réorganisation de l'ordre) et articles, photos, prix, disponibilité
- **Coffrets** : coffrets prédéfinis, contenu, tailles et règles du coffret personnalisé
- **Contenu du site** : noms du menu, titres et textes des sections, carte de la boutique
- **Boutique** : coordonnées, logo, horaires, frais de livraison, commande minimum, ouverture des commandes
- **Apparence** : couleurs, photo de bannière, image de fond, avec aperçu en direct
- **Maintenance** : archivage des anciennes commandes

## Technologies

| Domaine | Outils |
|---|---|
| Interface | React, Vite, Tailwind CSS, React Router |
| Carte | Leaflet et OpenStreetMap |
| Base de données, authentification, stockage | Supabase (PostgreSQL, Auth, Storage, Realtime) |
| Hébergement | Netlify, déploiement automatique depuis GitHub |
| Automatisation | GitHub Actions |

## Structure du projet

```text
.
├── .github/workflows/     Tâche planifiée qui évite la mise en pause de la base gratuite
├── database/              Scripts SQL, à exécuter dans l'ordre (voir Installation)
├── public/                Favicon et règle de redirection Netlify
├── src/
│   ├── components/        Barre de navigation, formulaires, carte, envoi de photos, notifications
│   ├── context/           Session et rôle, panier, notifications
│   ├── pages/             Pages du site client
│   │   └── admin/         Pages de l'espace propriétaire
│   ├── index.css          Feuille de style principale, organisée en sections commentées
│   ├── theme.js           Application des couleurs choisies par le propriétaire
│   ├── errors.js          Messages d'erreur en français
│   └── validators.js      Règles de validation des formulaires
├── .env.example           Modèle des variables d'environnement
└── vite.config.js
```

## Installation

**Prérequis :** Node.js (version LTS récente) et un projet [Supabase](https://supabase.com).

1. Installer les dépendances :
   ```bash
   npm install
   ```
2. Copier `.env.example` vers `.env` et renseigner les deux variables (voir ci-dessous).
3. Préparer la base : dans le **SQL Editor** de Supabase, exécuter **une seule fois, dans cet ordre**, les fichiers du dossier `database/` :

   | Ordre | Fichier | Rôle |
   |---|---|---|
   | 1 | `01_schema.sql` | Tables, règles d'accès, déclencheurs, fonctions, données d'exemple |
   | 2 | `02_hardening.sql` | Limites anti-abus et validations côté serveur |
   | 3 | `03_migration_v2.sql` | Position du client, coordonnées de la boutique, règles de saisie |
   | 4 | `04_migration_v3.sql` | Thème du site, stockage des photos |
   | 5 | `05_migration_v4.sql` | Audit de sécurité, modification d'une commande en attente |
   | 6 | `06_migration_v5.sql` | Textes modifiables, ordre des catégories, archivage |

4. Lancer le site :
   ```bash
   npm run dev
   ```
5. Créer un compte depuis le site, puis le promouvoir administrateur dans le SQL Editor :
   ```sql
   update public.profiles set role = 'admin' where email = 'votre-email';
   ```
   Après une reconnexion, l'espace de gestion apparaît dans le menu du compte.

Les coordonnées réelles de la boutique (adresse, téléphone, contact, lien de carte) ne sont pas dans le dépôt : elles se saisissent dans l'onglet **Boutique** du tableau de bord.

## Variables d'environnement

| Variable | Description |
|---|---|
| `VITE_SUPABASE_URL` | Adresse du projet Supabase |
| `VITE_SUPABASE_ANON_KEY` | Clé **publique** (anon / publishable) du projet |

Le fichier `.env` est ignoré par Git et ne doit jamais être publié. Aucune clé secrète n'est nécessaire à ce projet : la clé `service_role` ne doit être utilisée nulle part dans le code du site.

## Sécurité

- Les règles d'accès sont appliquées **dans la base de données** (Row Level Security) : un client ne lit que ses propres données, seul un administrateur modifie le catalogue, les réglages et les commandes.
- Les commandes sont créées et modifiées par des fonctions côté serveur qui relisent les prix dans la base : un prix modifié dans le navigateur n'a aucun effet.
- Un client ne peut pas changer son propre rôle ni lever la suspension de son compte.
- Les saisies sont validées côté interface **et** côté base de données.
- Des limites anti-abus encadrent les commandes, les brouillons de coffrets et les adresses enregistrées.
- Photos : lecture publique, envoi réservé aux administrateurs, formats et taille contrôlés.
- Aucune donnée personnelle ni secret n'est stocké dans ce dépôt.

Pour signaler une faille, consulter [SECURITY.md](SECURITY.md).

## Déploiement

1. Connecter le dépôt GitHub à Netlify.
2. Commande de build : `npm run build`, dossier publié : `dist`.
3. Ajouter les deux variables d'environnement dans les réglages du site Netlify.
4. Dans Supabase, **Authentication > URL Configuration** : définir l'adresse du site comme *Site URL*.

Chaque envoi sur la branche `main` redéploie le site. Le fichier `public/_redirects` permet de rafraîchir n'importe quelle page sans erreur 404.

## Maintenance

- **Archivage** : les commandes livrées ou annulées depuis plus de 2 mois peuvent être archivées depuis l'onglet **Maintenance**. Le catalogue, les clients et les réglages ne sont pas touchés, et les statistiques continuent de compter les commandes archivées.
- **Base gratuite** : la tâche `.github/workflows/keepalive.yml` interroge la base tous les 3 jours. Elle demande deux secrets de dépôt, `SUPABASE_URL` et `SUPABASE_ANON_KEY`, à créer dans les réglages GitHub (*Secrets and variables > Actions*).

## Feuille de route

- Vérification du compte par SMS (nécessite un fournisseur de SMS configuré dans Supabase)
- Onglet « Clients » dans l'espace propriétaire : liste, suspension et réactivation de comptes

## Licence

Tous droits réservés.
