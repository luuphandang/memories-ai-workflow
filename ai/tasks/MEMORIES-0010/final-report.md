# Báo cáo MEMORIES-0010 — Implement Design Card By Prototype

## Kết quả kỹ thuật

- Trạng thái workflow: `completed`
- Implementation cycle: `1`
- Change cycle hiện hành: `0`
- Claude implementation: `implemented`
- Codex verdict: `pass`
- User acceptance: `accepted`

Người dùng đã xác nhận vòng hiện hành.

## Yêu cầu hiệu lực

- `ai/tasks/MEMORIES-0010/task.md`

## Nội dung triển khai

implemented MEMORIES-0010 full-screen card editor: all 13 execution-plan slices implemented; fix-request-review-029 (2 major + 3 minor) resolved. #1 page-action/add-page menus open upward with viewport-clamped fixed positioning and no page-strip scroll (real-browser containment at 375x812, 768x1024, 1440x727). #2 keyboard-operable labelled width/height/rotation spinbuttons share pointer transform lock/bounds/history semantics. #3 one shared 60-char card-name limit enforced in top bar, finish dialog and state command. #4 share feedback resets per open session/link. #5 tool-mode preference storage failures no longer crash the editor.

## Repository đã thay đổi

### frontend

- `.ai/validation/browser-navigation-smoke.json`
- `.ai/validation/browser-navigation-smoke.mjs`
- `.ai/validation/capture-fidelity.mjs`
- `.ai/validation/check-acceptance-evidence-freshness.mjs`
- `.ai/validation/export-browser-smoke.json`
- `.ai/validation/export-browser-smoke.mjs`
- `.ai/validation/export-geometry-parity-smoke.json`
- `.ai/validation/export-geometry-parity-smoke.mjs`
- `.ai/validation/fidelity-checker-negatives.mjs`
- `.ai/validation/fidelity-matrix.json`
- `.ai/validation/fidelity-measurements.json`
- `.ai/validation/fidelity/actual-dialog-375x812.png`
- `.ai/validation/fidelity/actual-editor-1440x900.png`
- `.ai/validation/fidelity/actual-editor-375x812.png`
- `.ai/validation/fidelity/actual-editor-768x1024.png`
- `.ai/validation/fidelity/actual-finish-1440x900.png`
- `.ai/validation/fidelity/actual-finish-375x812.png`
- `.ai/validation/fidelity/actual-finish-768x1024.png`
- `.ai/validation/fidelity/actual-populated-1440x900.png`
- `.ai/validation/fidelity/actual-populated-375x812.png`
- `.ai/validation/fidelity/actual-populated-768x1024.png`
- `.ai/validation/fidelity/actual-preview-1440x900.png`
- `.ai/validation/fidelity/actual-preview-dialog-desktop-1440x900.png`
- `.ai/validation/fidelity/actual-preview-dialog-tablet-1440x900.png`
- `.ai/validation/fidelity/actual-tablet-drawer-768x1024.png`
- `.ai/validation/fidelity/actual-upload-error-768x1024.png`
- `.ai/validation/fidelity/invalid-upload-fixture.txt`
- `.ai/validation/fidelity/reference-dialog-375x812.png`
- `.ai/validation/fidelity/reference-editor-1440x900.png`
- `.ai/validation/fidelity/reference-editor-375x812.png`
- `.ai/validation/fidelity/reference-editor-768x1024.png`
- `.ai/validation/fidelity/reference-finish-1440x900.png`
- `.ai/validation/fidelity/reference-finish-375x812.png`
- `.ai/validation/fidelity/reference-finish-768x1024.png`
- `.ai/validation/fidelity/reference-populated-1440x900.png`
- `.ai/validation/fidelity/reference-populated-375x812.png`
- `.ai/validation/fidelity/reference-populated-768x1024.png`
- `.ai/validation/fidelity/reference-preview-1440x900.png`
- `.ai/validation/fidelity/reference-preview-dialog-desktop-1440x900.png`
- `.ai/validation/fidelity/reference-preview-dialog-tablet-1440x900.png`
- `.ai/validation/fidelity/reference-tablet-drawer-768x1024.png`
- `.ai/validation/fidelity/reference-upload-error-768x1024.png`
- `.ai/validation/font-export-delay-smoke.json`
- `.ai/validation/font-export-delay-smoke.mjs`
- `.ai/validation/high-zoom-smoke.json`
- `.ai/validation/high-zoom-smoke.mjs`
- `.ai/validation/layout-reachability-smoke.json`
- `.ai/validation/layout-reachability-smoke.mjs`
- `.ai/validation/lib/canvas-composition.mjs`
- `.ai/validation/lib/cdp.mjs`
- `.ai/validation/lib/image-diff.mjs`
- `.ai/validation/lib/png.mjs`
- `.ai/validation/page-menu-transform-smoke.json`
- `.ai/validation/page-menu-transform-smoke.mjs`
- `.ai/validation/preview-viewport-smoke.json`
- `.ai/validation/preview-viewport-smoke.mjs`
- `.ai/validation/publish-fidelity-evidence.mjs`
- `apps/public-web/app/globals.css`
- `apps/public-web/app/providers.tsx`
- `apps/public-web/components/editor/editor-background-panel.tsx`
- `apps/public-web/components/editor/editor-color-field.tsx`
- `apps/public-web/components/editor/editor-color-panel.tsx`
- `apps/public-web/components/editor/editor-deco-panel.tsx`
- `apps/public-web/components/editor/editor-download-dialog.tsx`
- `apps/public-web/components/editor/editor-element.tsx`
- `apps/public-web/components/editor/editor-event-panel.tsx`
- `apps/public-web/components/editor/editor-finish-dialog.tsx`
- `apps/public-web/components/editor/editor-floating-text-toolbar.tsx`
- `apps/public-web/components/editor/editor-frame-panel.tsx`
- `apps/public-web/components/editor/editor-gift-dialog.tsx`
- `apps/public-web/components/editor/editor-help-dialog.tsx`
- `apps/public-web/components/editor/editor-image-panel.tsx`
- `apps/public-web/components/editor/editor-layers-panel.tsx`
- `apps/public-web/components/editor/editor-leave-confirm-dialog.tsx`
- `apps/public-web/components/editor/editor-more-sheet.tsx`
- `apps/public-web/components/editor/editor-music-panel.tsx`
- `apps/public-web/components/editor/editor-onboarding-dialog.tsx`
- `apps/public-web/components/editor/editor-page-delete-dialog.tsx`
- `apps/public-web/components/editor/editor-page-manager.tsx`
- `apps/public-web/components/editor/editor-page-thumbnail.tsx`
- `apps/public-web/components/editor/editor-preview-dialog.tsx`
- `apps/public-web/components/editor/editor-properties-panel.tsx`
- `apps/public-web/components/editor/editor-qr-panel.tsx`
- `apps/public-web/components/editor/editor-resource-panel.tsx`
- `apps/public-web/components/editor/editor-schedule-dialog.tsx`
- `apps/public-web/components/editor/editor-share-dialog.tsx`
- `apps/public-web/components/editor/editor-template-confirm-dialog.tsx`
- `apps/public-web/components/editor/editor-template-gallery-dialog.tsx`
- `apps/public-web/components/editor/editor-template-panel.tsx`
- `apps/public-web/components/editor/editor-text-panel.tsx`
- `apps/public-web/components/editor/editor-tool-rail.tsx`
- `apps/public-web/components/editor/editor-tools.ts`
- `apps/public-web/components/editor/editor-top-bar.tsx`
- `apps/public-web/components/editor/editor-video-panel.tsx`
- `apps/public-web/components/editor/editor-view.tsx`
- `apps/public-web/components/editor/editor-zoom-control.tsx`
- `apps/public-web/components/editor/tool-coming-soon.tsx`
- `apps/public-web/components/editor/tool-mode-toggle.tsx`
- `apps/public-web/components/editor/use-card-editor.ts`
- `apps/public-web/components/editor/use-tool-mode.ts`
- `apps/public-web/components/editor/use-viewport-tier.ts`
- `apps/public-web/components/icons.tsx`
- `apps/public-web/lib/editor/apply-template.ts`
- `apps/public-web/lib/editor/background.ts`
- `apps/public-web/lib/editor/canvas-geometry.ts`
- `apps/public-web/lib/editor/card-name.ts`
- `apps/public-web/lib/editor/create-id.ts`
- `apps/public-web/lib/editor/decorations.ts`
- `apps/public-web/lib/editor/draft-storage.ts`
- `apps/public-web/lib/editor/element-defaults.ts`
- `apps/public-web/lib/editor/event-block.ts`
- `apps/public-web/lib/editor/export-image.ts`
- `apps/public-web/lib/editor/finish-checklist.ts`
- `apps/public-web/lib/editor/image-library.ts`
- `apps/public-web/lib/editor/music-tracks.ts`
- `apps/public-web/lib/editor/page-templates.ts`
- `apps/public-web/lib/editor/privacy.ts`
- `apps/public-web/lib/editor/qr.ts`
- `apps/public-web/lib/editor/share-link.ts`
- `apps/public-web/lib/editor/text-fonts.ts`
- `apps/public-web/lib/editor/text-presets.ts`
- `apps/public-web/lib/editor/traversal-guard.ts`
- `apps/public-web/lib/editor/video-link.ts`
- `apps/public-web/lib/mock/swatches.ts`
- `apps/public-web/lib/mock/wishes.ts`
- `apps/public-web/lib/types/editor.ts`
- `apps/public-web/package.json`
- `apps/public-web/test/canvas-geometry.spec.ts`
- `apps/public-web/test/draft-storage.spec.ts`
- `apps/public-web/test/editor-advanced-tools.spec.ts`
- `apps/public-web/test/editor-element.spec.tsx`
- `apps/public-web/test/editor-preview-dialog.spec.tsx`
- `apps/public-web/test/editor-share-download-dialogs.spec.tsx`
- `apps/public-web/test/editor-view.spec.tsx`
- `apps/public-web/test/element-and-page-operations.spec.ts`
- `apps/public-web/test/export-image.spec.ts`
- `apps/public-web/test/finish-checklist.spec.ts`
- `apps/public-web/test/privacy.spec.ts`
- `apps/public-web/test/setup.ts`
- `apps/public-web/test/share-link.spec.ts`
- `apps/public-web/test/traversal-guard.spec.ts`
- `apps/public-web/test/use-card-editor.spec.ts`
- `apps/public-web/test/use-tool-mode.spec.ts`
- `package-lock.json`
- `packages/editor-core/src/card-document.ts`
- `packages/editor-core/src/index.ts`
- `packages/editor-core/test/card-document.spec.ts`
- `packages/ui/src/components/dialog.tsx`
- `packages/ui/src/components/drawer.tsx`
- `packages/ui/src/components/popover.tsx`
- `packages/ui/src/hooks/use-dismissable-layer.ts`
- `packages/ui/test/popover.spec.tsx`


## Git diff stat

### frontend

```text
apps/public-web/app/globals.css                    |   25 +
 apps/public-web/app/providers.tsx                  |    2 +
 .../components/editor/editor-element.tsx           |  524 ++++-
 apps/public-web/components/editor/editor-view.tsx  | 1274 ++++++-----
 .../components/editor/use-card-editor.ts           |  692 +++++-
 apps/public-web/components/icons.tsx               |  346 +++
 apps/public-web/lib/mock/swatches.ts               |   16 +
 apps/public-web/lib/types/editor.ts                |   70 +-
 apps/public-web/package.json                       |    1 +
 apps/public-web/test/editor-view.spec.tsx          | 2250 +++++++++++++++++++-
 apps/public-web/test/setup.ts                      |   93 +
 package-lock.json                                  |    1 +
 packages/editor-core/src/index.ts                  |    2 +-
 packages/ui/src/components/dialog.tsx              |    2 +-
 packages/ui/src/components/drawer.tsx              |   10 +-
 packages/ui/src/components/popover.tsx             |   97 +-
 packages/ui/src/hooks/use-dismissable-layer.ts     |    6 +-
 packages/ui/test/popover.spec.tsx                  |   96 +-
 18 files changed, 4767 insertions(+), 740 deletions(-)
```


## Validation

| Repository | Passed | Commands |
|---|---:|---|
| frontend | Yes | lint=passed, typecheck=passed, test=passed, build=passed |

## Codex review

Full review passed. All seven passes, all 152 inventory paths, applicable frontend risk areas, current deterministic validation, the 15-cell fidelity gate, and every supplied prior finding were independently reviewed. Fresh Playwright verification covered desktop, tablet, and mobile editor behavior in one tab. No unresolved blocker, major, minor, or note finding remains. The implementation is technically ready for the workflow’s user-acceptance gate; it is not marked completed.

- blocker: 0
- major: 0
- minor: 0
- note: 0

## Knowledge updates

- ai/repos/frontend/testing.md — approved — Records that Vitest can't run next/font/google's real loader and that a naive catch-all Proxy mock hangs the whole run by looking like a thenable. Durable for any future test importing a module that uses next/font/google.
- ai/repos/frontend/architecture.md — approved — Records the card editor's undo/redo timeline pattern: one state value updated via functional updates, selection excluded from history, strict no-op commands, and lineage-token gesture coalescing (index-keyed coalescing replayed stale redo branches).
- ai/repos/frontend/architecture.md — approved — Records a multi-step-wizard footgun this task hit while building the card editor's 4-step 'Hoàn tất' dialog: a reset-to-step-1 effect that depends on a prop the wizard's own step-confirm flow feeds back into creates an infinite-reset loop, silently trapping the user on step 1. Durable because this repo already has other multi-step forms (e.g. apps/public-web/components/custom-order/custom-order-form.tsx) that could hit the same pattern.
- ai/repos/frontend/testing.md — approved — jsdom defines window.matchMedia as callable but it returns undefined, not a MediaQueryList — a typeof-only guard misses this. Durable for any future component calling matchMedia in this repo.
- ai/repos/frontend/ui-rules.md — approved — Documents a sitewide focus-visible/reduced-motion CSS baseline and a useViewportTier JS pattern for breakpoint decisions that must reach a portaled Dialog/Drawer. Durable since the existing a11y-baseline bullet is now stale.
- ai/repos/frontend/testing.md — approved — Records that a CDP/headless-Chrome capture script must clear localStorage both before AND after each capture (not just before) and close the underlying target, not just its own socket, or a still-running tab's pending timers (e.g. autosave) can write to shared per-origin storage after a 'clean' capture already ran, corrupting a later capture's state. Durable for any future visual/fidelity capture script in this repo.
- ai/repos/frontend/testing.md — approved — Records that `next dev` and `next build` must never run concurrently against the same app — they share one `.next` output directory by default and racing writes to it corrupts the build (missing CSS, random 500s, 'Cannot find module' errors) in a way that looks exactly like a real app regression. Durable for any future task in this monorepo that runs a dev server (e.g. for a live-Chrome smoke/fidelity capture) and later needs a production build in the same session.
- ai/repos/frontend/testing.md — approved — Records that a live-vs-export (or live-vs-reference) pixel-parity CDP capture must deselect the element being sampled first (selection ring/resize/rotate handles are DOM-only chrome an export/reference render never draws) and must avoid sampling inside another, differently-rendered element's overlapping bounding box (e.g. two same-position elements where one paints via canvas text and the other via DOM/CSS text — their anti-aliasing footprints genuinely differ even when both are otherwise correct). Durable for any future pixel-comparison capture script in this repo.
- ai/repos/frontend/ui-rules.md — approved — Records that a clipped (overflow-hidden + border-radius) container holding a next/image `fill` child must itself be `position: relative`, or the image silently escapes the visual clip while still looking correct for any content that never reaches the clip boundary (e.g. small centered placeholder text) — a defect this task's own frame component shipped with for several cycles before a populated-content test caught it.
- ai/repos/frontend/testing.md — approved — Records that a CDP-scripted React form commit needs a real `focusout` event, not `blur` — native `blur` never bubbles and React's synthetic onBlur is implemented via a delegated `focusout` listener, so a manually dispatched `blur` event (even with `bubbles:true` set on the synthetic Event object) silently never reaches it. Durable for any future CDP/headless-Chrome script that needs to commit an on-blur-validated field (e.g. a hex color field).
- ai/repos/frontend/testing.md — approved — Records that a CDP-scripted pointer drag needs several intermediate mouseMoved events, not a single press-then-jump-to-target move — the latter was found to under-report the delta on some layouts after a tab already ran an earlier zoom-level pass. Durable for any future CDP/headless-Chrome script performing pointer drag/resize gestures.
- ai/repos/frontend/architecture.md — approved — Records that packages/editor-core's isCanonicalCardDocument (the single validator for untrusted persisted card documents) enforces renderer-safe numeric ranges and per-element-type shape/URL/color catalogs, and that those catalogs are deliberately hardcoded rather than imported from apps/public-web to keep the package dependency-free — a durable dual-maintenance point for anyone adding a new decoration/frame/event id in the app.
- ai/repos/frontend/ui-rules.md — approved — Records that a fixed-position toast/notification stack anchored near the bottom of a mobile viewport must measure the real height of dynamic-height sibling bottom chrome (nav + dismissible note) via ResizeObserver, not a static guessed offset, or it silently overlaps that chrome once enough toasts stack up.
- ai/repos/frontend/architecture.md — approved — Records that a local draft must only be written when its JSON round trip passes the same validator restore uses, and that numeric inputs keep transient text separate from document state. Durable for any client-side persistence in this repo.
- ai/repos/frontend/testing.md — approved — Records how capture scripts must emit the locked fidelity-matrix schema (hashes, versioned lower-is-better comparison) with detail in a separate measurements file, and how an approved waiver maps onto it. Durable for any fidelity evidence in this repo.
- ai/repos/frontend/architecture.md — approved — Records that canvas export must await self-hosted fonts with the exact characters drawn (next/font unicode-range subsets) and must read the same rendering specs as the live renderer.
- ai/repos/frontend/testing.md — approved — Records that a coarse color-grid screenshot comparison cannot detect canvas size/position shifts on pale backgrounds; fidelity captures should also gate the painted page rectangle.

## Git

- Script/agent không ghi Git remote; thao tác Git local được phép.
- Branch/worktree local được quản lý theo scope; evidence gắn HEAD và source snapshot hiện hành.
- Task reopened tiếp tục dùng worktree đã đăng ký; script không tạo worktree mới.
- Developer chịu trách nhiệm kiểm tra diff và thực hiện Git flow của dự án.
