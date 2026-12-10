# LINA Coffee Shop: project guide

## Start the site (every day)
1. In VS Code: File > Open Folder > choose `coffee-shop`.
2. In the terminal: `npm run dev`
3. Open http://localhost:5173 (stop with Ctrl + C).

## Where is what
| I want to change...                          | Open this file                    |
|----------------------------------------------|-----------------------------------|
| Colors and fonts                             | `src/index.css`                   |
| Logo                                         | `src/brand.js` (+ image in `public/`) |
| Home page (hero, menu, boxes, hours, map)    | `src/pages/Storefront.jsx`        |
| Login / create account                       | `src/pages/Auth.jsx`              |
| "Build your own box"                         | `src/pages/BoxBuilder.jsx`        |
| Cart and delivery details                    | `src/pages/Checkout.jsx`          |
| Customer's order history                     | `src/pages/MyOrders.jsx`          |
| Owner dashboard: orders / statistics         | `src/pages/admin/Orders.jsx`, `src/pages/admin/Analytics.jsx` |
| Top menu bar                                 | `src/components/Navbar.jsx`       |
| French / English texts                       | `src/i18n.jsx`                    |
| Page addresses (/admin, /checkout...)        | `src/App.jsx`                     |

## Files you can ignore (they come with the tools)
`eslint.config.js`, `vite.config.js`, `package.json`, `package-lock.json`,
`node_modules/`, `index.html`, `.gitignore`, `.env.example`.

## Never share
`.env` holds your Supabase keys. Never post it, and never put the
`service_role` key anywhere in this project.

## Where the data and the security live
Supabase (online): tables, prices, orders, and the security rules.
The scripts are in `coffee_shop_schema.sql` (already run) and
`hardening.sql` (run once).
