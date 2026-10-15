# Learning studio regression checks

Run from `frontend/`:

```sh
npm ci
npm test
npm run lint
npm run build
```

The checked-in `.npmrc` preserves the existing legacy peer-resolution mode of
the Neon Auth dependency tree. It avoids introducing unrelated optional UI
packages when installing the existing lockfile. DOMPurify is an explicit
dependency for notebook HTML sanitization.

## Automated coverage

`studio.test.mjs` runs twelve Node tests against the actual TypeScript helpers:

- Dirty notebook edits survive a reload of older server data.
- New local drafts survive reload without duplicating confirmed notes.
- Clean notes accept newer server data.
- Confirmed saves clear the dirty flag.
- Edits made during a save survive with the confirmed server ID.
- Saving one note does not overwrite another.
- Dropdowns open above triggers near the bottom of a phone.
- Dropdowns stay inside a narrow viewport.
- Dropdowns use the trigger width and open below when space permits.
- Hero autoplay stops when paused, out of view, in a hidden tab, focused, or
  reduced-motion is requested.
- Hero chapter arrow keys wrap between the first and last chapter.
- Home/End navigate chapters; unrelated keys are not intercepted.

These are frontend regression tests, not backend authorization or audit tests.

## Explicit local visual fixture

When the backend is unavailable, start `node tests/preview-api.mjs` in a separate
terminal, then run Vite with `VITE_API_BASE_URL=http://127.0.0.1:8091` and open
`http://localhost:5173`. Use the normal configured Neon Auth URL and an authorized
test account; the fixture does not replace authentication.

The fixture binds only to loopback. It contains a three-task synthetic progress
snapshot and explicitly labelled synthetic notifications. It rejects mutations,
executes no code, and grants no real progress. It is never imported by application
code or included in the production bundle. Do not deploy it or configure it as a
production backend. Stop it and remove the temporary environment override when
finished testing.

## Browser checks performed — 2026-10-14

Checked mobile (390px), intermediate (700px), and desktop (1280/1440px) layouts
where applicable, using the real sign-in flow and the read-only local fixture:

- Landing navigation, working section links, and keyboard-controlled learning
  loop tabs; the intermediate-width navigation menu remains accessible.
- Dashboard shows the fixture's current task and true zero progress, without a
  placeholder task flashing first; desktop layout has no horizontal overflow.
- Mobile navigation exposes the profile, supports Escape, restores focus, and
  prevents background scrolling.
- Curriculum track selection, desktop map, mobile stage list, and disabled
  future-task controls.
- Playground language menu layers above surrounding cards. Expanded editor
  covers the header/sidebar. Python source and language survive refresh.
- Failed execution displays an error, not invented output or passing tests.
- Notebook draft survives failed save and refresh. Delete confirmation can be
  cancelled. Pasted unsafe HTML is stripped while safe formatting remains.
- Profile edits remain present after failed save; failure does not claim Saved.
- Assignment notifications filter correctly. Failed mark-all-read preserves the
  unread count and reports that no read state changed.
- Task workspace desktop/mobile layout, source-file dialog, mobile task drawer,
  focus restoration, and absence of the removed Run button.

## Results and limits

- All twelve tests passed.
- TypeScript and production build passed.
- Lint completed with no errors and 21 warnings; warnings remain to be addressed.
- Vite still warns about a large main chunk (approximately 1.19 MB minified,
  271 KB gzip). This pass does not claim to resolve bundle-size optimization.
- The production backend health endpoint returned HTTP 503 with
  `x-render-routing: suspend` during this review. Consequently, successful live
  code execution, submission, hidden tests, AI responses, audits, and progression
  were **not** verified by this pass. Fixture checks do not prove those workflows.
- No backend schema, authentication protocol, execution contract, or progression
  rules were changed for this UI pass.

## Hero and loader refinement

The follow-up hero pass replaces overlapping decorations, the language ribbon,
and competing highlights with one headline and a three-chapter illustration.
The preview is explicitly illustrative; it does not execute code, call AI, or
grant progress. Its links still open the real application routes.

Browser checks included desktop (1366px) and phone (390px and 320px) widths,
automatic chapter advancement, a stable paused frame, manual selection,
Home/End keyboard navigation, an expandable example hint, and viewport overflow.
The assembling-logo loader was inspected using a temporary local preview,
removed after review. The loader appears only for real pending work.

Reduced-motion gating is covered by the helper test and the CSS/React branches;
OS-level reduced-motion emulation was not available in this browser session.

## Full landing experience — October 15 follow-up

The landing route now uses LandingExperience and landing-scoped experience.css.
The earlier hero components remain unused; dashboard, task routes, authentication,
and the shared loader were not changed in this follow-up.

Verified in the in-app browser: desktop layout, 390px and 320px phone viewports,
anchor navigation, Build/Understand/Prove selection, End-key navigation, live name
editing and uppercase output. The motion control sets data-motion=off and the
ticker's computed animation becomes none. Neither phone viewport had document
horizontal overflow. The curriculum preview reads the existing curriculum data.
The experiment is explicitly labelled as a text demo, not code execution.

Automated experiment tests cover trimming, empty input, uppercase and literal
markup. OS-level reduced-motion remains code-reviewed, not browser-emulated.
