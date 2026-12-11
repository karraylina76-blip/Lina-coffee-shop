# LINA Coffee Shop

![React](https://img.shields.io/badge/React-19-20232a?logo=react&logoColor=61dafb)
![Vite](https://img.shields.io/badge/Vite-646cff?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-0f172a?logo=tailwindcss&logoColor=38bdf8)
![Supabase](https://img.shields.io/badge/Supabase-1c1c1c?logo=supabase&logoColor=3ecf8e)
![Netlify](https://img.shields.io/badge/Netlify-00c7b7?logo=netlify&logoColor=white)

Application web complète pour un coffee shop : un **site de commande en ligne** pour les clients
et un **tableau de bord** qui permet au propriétaire de tout gérer sans toucher au code.
L'interface est entièrement en français et les prix sont en dinars tunisiens (DT).

## Fonctionnalités

### Espace client
- Inscription et connexion avec vérification de l'adresse email
- Validation stricte des champs : nom en lettres uniquement, téléphone de 8 chiffres
- Position de livraison choisie sur une carte (OpenStreetMap), avec lien Google Maps
- Menu par catégories, coffrets prédéfinis, photos et disponibilité en temps réel
- **Composer son coffret** : choix d'une taille, ajout d'articles, prix calculé en direct
- Panier, adresses enregistrées, paiement à la livraison (espèces)
- Historique des commandes avec suivi du statut en direct, annulation tant que la commande est en attente
- Horaires d'ouverture, adresse et contact

### Espace propriétaire (`/admin`)
- **Commandes** en temps réel : coordonnées du client, contenu exact (y compris les coffrets), changement de statut
- **Statistiques** : nombre de commandes et revenus par jour, semaine et mois
- **Catalogue** : catégories et articles (ajout, modification, suppression, photos, prix)
- **Coffrets** : coffrets prédéfinis, contenu, tailles et règles du coffret personnalisé
- **Boutique** : coordonnées, logo, horaires, frais de livraison, commande minimum, ouverture des commandes
- **Apparence** : couleurs du site, photo de bannière, image de fond, avec aperçu en direct

## Technologies

| Domaine | Outils |
|---|---|
| Interface | React, Vite, Tailwind CSS, React Router |
| Carte | Leaflet et OpenStreetMap |
| Base de données et authentification | Supabase (PostgreSQL, Auth, Storage, Realtime) |
| Hébergement | Netlify (déploiement automatique depuis GitHub) |

## Structure du projet

```text
.
├── database/              Scripts SQL à exécuter dans l'ordre (voir plus bas)
├── public/                Favicon et règle de redirection Netlify (_redirects)
├── src/
│   ├── components/        Navbar, Field, LocationPicker, ImageUpload
│   ├── context/           AuthContext (session, rôle), CartContext (panier)
│   ├── pages/
│   │   ├── Storefront.jsx, Auth.jsx, BoxBuilder.jsx, Checkout.jsx, MyOrders.jsx
│   │   └── admin/         Orders, Analytics, Catalog, Boxes, Shop, Appearance
│   ├── App.jsx            Routes et garde d'accès administrateur
│   ├── theme.js           Application des couleurs choisies par le propriétaire
│   ├── errors.js          Messages d'erreur en français
│   ├── validators.js      Règles de validation (nom, téléphone)
│   └── useMoney.js        Format des prix en DT
├── .env.example           Modèle des variables d'environnement
└── vite.config.js
```

## Installation

**Prérequis :** Node.js 20.19 ou plus récent, et un projet [Supabase](https://supabase.com).

1. Cloner le dépôt, puis installer les dépendances :
   ```bash
   npm install
   ```
2. Copier `.env.example` vers `.env` et renseigner l'adresse du projet Supabase et sa clé **publique** (anon / publishable) :
   ```env
   VITE_SUPABASE_URL=https://votre-projet.supabase.co
   VITE_SUPABASE_ANON_KEY=votre-cle-publique
   ```
3. Préparer la base : dans le **SQL Editor** de Supabase, exécuter **une seule fois, dans cet ordre**, les fichiers du dossier `database/` :

   | Ordre | Fichier | Rôle |
   |---|---|---|
   | 1 | `01_schema.sql` | Tables, règles de sécurité (RLS), déclencheurs, fonctions, données d'exemple |
   | 2 | `02_hardening.sql` | Limites anti-abus et validations côté serveur |
   | 3 | `03_migration_v2.sql` | Position du client, coordonnées de la boutique, règles téléphone et nom |
   | 4 | `04_migration_v3.sql` | Thème du site, stockage des photos |
| 5 | `05_migration_v4.sql` | Audit de sécurité, modification d'une commande en attente |

4. Lancer le site en local :
   ```bash
   npm run dev
   ```
   Il est disponible sur http://localhost:5173.

### Créer le premier administrateur

Créer un compte depuis le site, puis exécuter dans le SQL Editor :

```sql
update public.profiles set role = 'admin' where email = 'votre-email';
```

Après une reconnexion, le bouton **Gestion** apparaît dans la barre de navigation.

## Sécurité

- **Row Level Security** sur toutes les tables : un client ne lit que ses propres données, seul un administrateur peut modifier le catalogue et les réglages.
- Les commandes sont créées par une fonction côté serveur qui relit les prix dans la base : un prix modifié dans le navigateur n'a aucun effet.
- Un client ne peut pas changer son propre rôle ni lever la suspension de son compte.
- Validations côté interface **et** côté base de données (longueurs, format du téléphone, liens d'images).
- Limites anti-abus : nombre de commandes en attente, de commandes par heure, de brouillons de coffrets et d'adresses.
- Photos : lecture publique, envoi réservé aux administrateurs, formats JPG, PNG et WebP, 5 Mo maximum.
- La clé publique Supabase est faite pour être visible dans le navigateur. Le fichier `.env` n'est jamais envoyé sur GitHub, et la clé `service_role` n'est utilisée nulle part dans ce projet.

## Déploiement (Netlify)

1. Connecter le dépôt GitHub à Netlify.
2. Commande de build : `npm run build`, dossier publié : `dist`.
3. Ajouter les variables `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY` dans les réglages du site.
4. Dans Supabase, **Authentication > URL Configuration** : définir l'adresse Netlify comme *Site URL*.

Chaque envoi sur la branche `main` redéploie le site automatiquement. Le fichier `public/_redirects` permet de rafraîchir n'importe quelle page sans erreur 404.

## Limites connues et évolutions prévues

- La vérification de compte se fait par **email**. La vérification par SMS demande un fournisseur de SMS (par exemple Twilio) configuré dans Supabase.
- Le paiement se fait uniquement à la livraison, en espèces.
- Un onglet « Clients » dans le tableau de bord (liste, suspension et réactivation de comptes) est prévu.

## Licence

Tous droits réservés. Projet privé.
