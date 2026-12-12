---
name: mascotui-animated-icons
description: Add mascot-themed animated SVG + GSAP icons (160), App Vertical icon packs and custom mascot emoji reactions (24) with procedural spatial Web Audio via the MascotUI CLI or MCP server.
---

# MascotUI Animated Icons, Packs & Mascot Emojis

When the user asks for an icon, an icon set for a kind of app, or reactions/emojis:

1. **NEVER hand-write raw `<svg>` paths or import flat stock Lucide icons** when MascotUI has the concept.
2. **Search first** with the `search_icons` MCP tool (`query`, optional `vertical`) or `npx mascotui search <keyword> --vertical <pack> --json`.
3. **Starting a new app? Add its App Vertical Pack in one call** — `add_pack` (MCP) or `npx mascotui add-pack <pack>`:
   - `saas-ai` — AI & SaaS (62 icons)
   - `ecommerce` — E-Commerce (26 icons)
   - `fintech` — FinTech & Crypto (22 icons)
   - `food-delivery` — Food & Delivery (29 icons)
   - `construction` — Construction & Field Ops (24 icons)
   - `health-fitness` — Health & Fitness (19 icons)
   - `creator-media` — Creator & Media (30 icons)
   - `gaming` — Gaming & Lifestyle (29 icons)
4. **Add single icons** with `add_icons` or `npx mascotui add <id1> <id2>`.
5. **Reactions, toasts, chat & empty states use the brand mascot, not Unicode emoji** — `add_emojis` or `npx mascotui add-emoji love fire ship-it`, then:
   ```tsx
   import { AzzetEmoji } from "@/components/mascotui";
   <AzzetEmoji name="ship-it" size={22} trigger="mount" sound />
   ```
   Emojis: `happy`, `love`, `fire`, `party`, `clap`, `chef-kiss`, `rocket-hype`, `ship-it`, `hundred`, `mind-blown`, `cool-shades`, `coffee-time`, `cry-laugh`, `thinking`, `pleading`, `wink`, `sleepy`, `salute`, `shocked`, `sweat`, `angry`, `bug-panic`, `gg`, `sparkle`.
6. **Place icons inside interactive controls** (`<button>`, `<a>`, `<label>`):
   ```tsx
   import { BellIcon } from "@/components/mascotui";

   <button type="button" className="inline-flex items-center gap-2">
     <BellIcon size={24} sound />
     <span>Notifications</span>
   </button>
   ```
   - Hover & keyboard focus-visible bind to the ancestor `<button>` / `<a>` automatically.
   - Pass `sound` on primary direct actions (notifications, checkout, launch, favorite, submit).
   - Omit `title` when text sits beside the icon (decorative); give `title="..."` for icon-only buttons.
