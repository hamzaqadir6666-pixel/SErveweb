# ServeWeb Pakistan Migration Plan

## Baseline and checkpoint
- Original source supplied as `serveweb-final.zip` (27,635,469 bytes); archive retained at `.backup/serveweb-final-original.zip`.
- Repository baseline before import: `635129f6121337e09393ee260dc797cf92c116ac` on `arena/0c226f61-serveweb`; original working tree was clean apart from the downloaded archive. This commit is the rollback checkpoint.

## Inspection findings
- Static HTML/CSS/vanilla JavaScript; Apache-style `.htaccess`, XML sitemap and robots configuration. No package manifest, build system, backend server or database found in archive.
- Existing public pages include home, about, contact, pricing, demos/portfolio, FAQ, industries, services, legal, thank-you and 404 pages.
- Shared interactions are in `js/app.js` and `js/motion.js`; styling is split across `css/`. Contact form posts to FormSubmit (`ServeWeb.site.je@gmail.com`). WhatsApp contact already uses +92 304 8850593.
- Ten demo folders exist: five restaurant concepts (Bella Tavola, Coast & Crust, Morning Theory, Smash District, Tokyo Bowl) plus five non-food trade demos. Several restaurant demos contain client-side cart/order flows; inspect per-demo code before modifying.
- Existing SEO includes JSON-LD, social metadata, sitemap and robots. There is no server-side form handler or database in the supplied source.

## Migration plan
1. Preserve routes, branding, contact details, static architecture, working cart/form/animation code, demo assets and legal pages unless adaptation is necessary.
2. Redesign the ServeWeb home/pricing/inquiry journey using existing CSS architecture and assets; add focused responsive polish and reduced-motion-safe interaction.
3. Adapt the agency proposition and customer-facing examples to Pakistani restaurant businesses/cities, PKR, Pakistani phone formats, WhatsApp-first contact and honest hosting/domain explanations. Remove irrelevant trade/Tier 1 market content where it is customer-facing.
4. Update every starting-price reference and metadata to Rs. 19,999; implement the three exact package tiers without conflating them.
5. Adapt existing inquiry fields and package/demo prefill while retaining the configured FormSubmit destination; test validation and submission configuration without sending real customer data.
6. Add real Foodpanda links only when a restaurant-provided URL exists; never fabricate a store URL. Keep WhatsApp ordering distinct.
7. Audit existing demos; preserve functional food demos, adapt geography/menus/currency and add separate Pakistani restaurant concepts only when they can be implemented distinctly and tested.
8. Verify all local links, form field validation, cart totals, metadata, pricing strings, motion preferences, mobile layout and static-server route behavior. Record unverified external delivery requirements.

## Known limits at inspection
- No backend/database; the configured third-party form endpoint is the only submission transport. Its end-to-end delivery cannot be proven without a real test submission, which will not be sent without authorization.
- Foodpanda store URLs and WhatsApp numbers for demo restaurants are not supplied. Do not represent fabricated details as real clients or operational contacts.
- AI image-generation capability is not available through the local project tooling; existing supplied photography will be reused, not falsely described as newly generated.

## Restaurant-demo implementation update (2026-12-15)
- Added ten independent static microsite routes under `demos/`: traditional Pakistani, fine dining, fast food, burger, pizza, BBQ, cafe, bakery, family restaurant, and desi food.
- Each site now has its own fictional Pakistani restaurant name/location, custom vector emblem, theme palette/layout treatment, four distinct local photos (including one original generated hero), eight menu items with PKR prices, menu-category filtering, cart drawer, quantity/remove controls, subtotal, WhatsApp message preparation, Foodpanda platform CTA, location/hours, sample offer, and clearly non-live reservation request flow.
- The homepage demo portfolio and `/demos` gallery now link to all ten sites; routes are present in the sitemap. `tools/build_restaurant_demos.py` regenerates site files from the demo data. `demos/README.md` lists all routes.
- Ten original generated hero photographs (`images/demo-*.jpg`) and ten generated supporting dish photographs (`images/detail-*.jpg`) are included. Each demo's hero and supporting food image is unique; supplied project photography is used for additional gallery images. Ten custom SVG emblems are included in the microsites.
- Validation run: all ten routes returned HTTP 200 on the local preview; local linked assets were checked; each site's JavaScript passed Node syntax validation; all ten had eight complete menu cards; the shared cart quantity, subtotal, WhatsApp message (including unit and line prices), category filtering, and demo reservation interactions were exercised under jsdom; all HTML documents parsed; sitemap XML parsed.
- Limits: WhatsApp uses a compose-only `wa.me/?text=` link so no fictional live restaurant number is claimed. The visitor chooses a recipient; no real restaurant receives the request. Foodpanda links deliberately lead to Foodpanda's general site and explicitly state no store listing is configured. Reservation requests are local demo confirmations only, never sent or represented as confirmed bookings. The original supplied photos reused for gallery sections are not newly generated in this turn.
