# Implementation sequence

[Build plan](../art-experience.md) · [Test matrix](evidence.md) · [Experience](experience.md)

Suggested implementation boundaries below are planning defaults. Reuse existing components where possible. Record actual paths and revision in the evidence log.

## B0 · Establish the baseline

- [x] Check the current branches, repo guides, package scripts, tests, launch flags, App.tsx, data/mockData.ts, types.ts and functions/api/atlas.js. Trace one work from the real catalogue into inquiry. In adroart/mandalacodes inspect components/AtlasPage.tsx, utils/kinship.ts and the public Atlas proxy. Record which public identifiers survive across both domains.
- [x] Produce a route matrix for the surfaces in production.md section 13 with existing route, owner, target, indexability, share preview and rollback. Check the canonical QR redirects. Capture baseline mobile behavior and existing test failures before redesign.
- [x] Create the two independent fixtures in evidence.md, plus the fallback cases. Use synthetic test data and public IDs only. Record what is missing. No production writes.

Exit · T00 passes. If cross-domain behavior cannot be verified, isolate it behind a test adapter and keep the production link unchanged.

**Done 2026-12-15.** Results in [baseline](baseline.md). Live-site and dashboard checks were out of reach from the container and are listed there.

## Before B1 · version 2 setup

- [ ] Create the `v2` branch, the preview D1 database and `[env.preview]` bindings, and turn on Access for previews, per [v2](v2.md). All B1 to B5 work merges into `v2`, not `main`.
- [ ] B1a: a runtime record of physical originals (review item RV01 in [decisions](decisions.md#independent-review-15-december-2026)). Build it against the B0 fixtures first.

## B1 · A trustworthy work page

- [ ] Trace design → variant → physical original. Propose one public selector shared by Creations.tsx, PiecePage.tsx, Inquire.tsx, film links and Atlas results. Keep the registry authoritative for identity. Recheck availability on submission. A design-level status cannot override a selected size.
- [ ] Render one photograph, descriptive text, materials, dimensions, finish, price policy and next action at the existing creation URL. Keep the permanent WorksPage identity distinct. Record only intentional selections. Preserve saved references even if the object sells.
- [ ] Add unit cases for mixed sizes, reserved, uncertain, sold before registration and sold with another available example. Prove the no-film page with keyboard and phone.

Exit · T01 and T02. Roll back to the existing inquiry path if status reconciliation fails. Never fall back to an unsupported availability claim.

## B2 · Bring Adrian into the first minute

- [ ] Build the opening in experience.md with one work, a genuine poster, Available originals and Commission a piece and an Atlas link. Add a reusable film record linked to a work or series, with rights, captions, transcript, duration, poster and time anchors.
- [ ] Integrate the existing stories, Book entries and poetry playback. One active player. Restore time on return. Test a direct essay link and a dated studio update. Have the studio publish a draft using one imperfect recording.
- [ ] Show the actual film in context. If it fails, retain the image, transcript and relevant work. Hide absent actions.

Exit · T03 and T04. Keep the single-photo page and direct studio links usable with video disabled.

## B3 · Reveal the making

- [ ] Validate one signature stack using production.md section 7. Render non-editable frames privately. Match the edge, viewpoint, orientation and light to a photograph. Ask Adrian to verify the assembled overlay before approving the transition.
- [ ] Provide Drawing, Layers and Finished plus Show photograph. Load after intent. Keep the normal scroll area and step controls. Use one modest clip as a separate lighting example per section 14. Give projection its own label.
- [ ] Test a low-bandwidth phone. Record weight, frame loss and preparation time. Keep the still if motion or geometry is inaccurate.

Exit · T05. Further complex geometries are later experiments.

## B4 · One collection through three views

- [ ] Reuse the existing wall, globe, all-code index and mandala. Define a public URL contract for design, valid variant, view and filters. Keep scroll and camera state in local history. Validate public return destinations. Never pass private entry data.
- [ ] Expose Available in every view. The list represents verified stock. The map represents public placements. In Available mode, show public context for matching designs without marking a keeper’s object as available. Keep unplaced stock reachable through results.
- [ ] Link consented dreams only on their record. If consent changes or the public feed fails, remove stale placement context. Preserve artwork browsing, approved inquiry and the existing Atlas route. Test direct entry, refresh and back on both domains.

Exit · T06 and T07. The accessible grid and existing public routes remain usable if enhanced views fail.

## B5 · Turn a saved idea into a conversation

Depends on B1 + B3 (changed from B2 + B4 on 2026-12-15, review RV05).

- [ ] Reuse the existing inquiry flow and private viewing. Preserve the selected original, finish, work ID and explicitly saved clip time. Show a review step, cost drivers, expected reply and destination. Make an inquiry distinct from a hold.
- [ ] Implement the two commission modes with a credited case each when cleared. Test one labeled room study using a known dimension and local sample image. Defer personal uploads until storage, deletion and privacy behavior are verified.
- [ ] Connect recent work, selected stories, testimonials and light examples to relevant actions. Never present a proposed space as built.

Exit · T08. Plain email or inquiry with the selected title and variant remains available without room tools.

## B6 · Prove the release

- [ ] Run the current package scripts for typecheck, unit tests, build and relevant mobile and end-to-end suites. Check critical routes in raw HTML and rendered output. Test printed codes, keyboard, reduced motion, screen reader labels, sharing and unavailable media.
- [ ] Rehearse with a buyer, earlier keeper, prospective patron and designer. Send only the URL. Record the first confusion and what changed. Test a sale and placement withdrawal independently. Compare to B0 before expanding.
- [ ] Stage with a reversible route or feature boundary. Record who can revert and how. If any private data appears, stock is wrong or existing links fail, revert the affected surface. Verify before expanding. Leave existing shop and legacy gates unchanged.

Exit · T09 and all prior required tests pass. Record any unrun tests explicitly. Review performance and publishing effort before further rollout.
