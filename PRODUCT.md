# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

**Confirmed:** public visitors. People who find the Woody Space Agency (WSA) site and want to see what the agency has built and flown.

**Inferred from the site, not yet confirmed:** space-flight and Kerbal Space Program (KSP) enthusiasts, plus people curious about hobby engineering, who can read English or Traditional Chinese (Taiwan). The site is a public-facing front for a personal project run by one person, not a product with customers.

## Product Purpose

WSA presents itself as a small, independent aerospace organization pursuing ambitious spaceflight through incremental engineering and reusable systems, all carried out in KSP. The site exists to let visitors explore that work: missions, vehicles, flight records, engineering write-ups, and hands-on simulators, with an AI guide to help them find their way.

Success (inferred): a visitor leaves understanding what WSA has actually built and flown, and has tried something rather than only read about it.

## Positioning

WSA builds its own guidance and control instead of leaning on third-party automation. Its flagship, AutoLand, is a custom kOS landing system, and the agency documents failures as honestly as successes. The site lets visitors fly and inspect the engineering themselves instead of only reading a brochure. (Drawn from the site's About page; confirm wording with the owner.)

## Operating Context

- A static multi-page site served on Cloudflare Pages from the public GitHub repo `LiBlocks/WSA_WEB` (branch `main`).
- Content is a personal KSP engineering project. It is not a real aerospace company, and the site should never imply it is.
- A local AI assistant (the "WSA Assistant", described in `~/Documents/wsa-ai-preparation`, outside the repo) is being added. It is a read-only guide that answers from WSA's public pages and always says it is an AI.
- Existing pages: home, About, Missions archive, Mission map, Vehicles and programs, KGOSS (orbital station), News, Flight Gallery, Goals and Achievements, Contact, Support; interactive pages for the Aegis Landing Simulator, AutoLand Engineering, Docking Simulator, Engineering Sandbox, Flight Dynamics Center, Orbital Rendezvous, SSTO Landing, and a Games section.
- A language selector exists. English and Traditional Chinese (Taiwan) are confirmed by the assistant's design notes; the full language list is not verified.

## Capabilities and Constraints

- Plain static HTML, CSS and JavaScript, with no build framework (observed from the repo).
- Interactive simulators and a game run in the visitor's browser.
- Names such as Aegis, AutoLand, KGOSS-1 and Kerbin are written exactly as they appear on the site, in every language.
- Open decision: how the AI assistant is presented in the interface. Its UI spec lives in `wsa-ai-preparation/architecture/`.

## Brand Commitments

- The name is "Woody Space Agency" (WSA).
- The About page states two mottos, written on the flags WSA crews plant on other worlds. Preserve them as written.
- Voice on the site: step-by-step and engineering-first. Honest about failure, and the assistant's own voice is friendly, curious and lightly humorous.
- Always transparent that WSA is a personal KSP engineering project and that the assistant is an AI.

## Evidence on Hand

- Real flight records, mission and vehicle pages, simulators and a gallery already exist in the repo.
- Video and media: `media/`, `videos/`, and a `brag-output` folder of clips.
- Not on hand, so future work must not invent them: visitor numbers, testimonials, press coverage, partnerships, or a count of landings beyond what the site itself states.

## Product Principles

1. **Show the engineering, not a pitch.** Visitors should be able to fly, test and inspect things, not only read about them.
2. **Failure is documented, not hidden.** Records and write-ups carry the honest result.
3. **Homemade over off-the-shelf.** The agency's identity is building its own systems; keep that front and centre.
4. **Say what this is.** A personal KSP project, and an AI assistant that identifies itself; never imply a real organization.
5. **Bilingual by default.** Content and features work in English and Traditional Chinese.

## Accessibility & Inclusion

No product-specific requirement has been established. Open question: whether the simulators and game need keyboard and screen-reader alternatives.
