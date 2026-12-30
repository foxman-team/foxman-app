# Foxman Frontend Style Guide

Aligned with Foxinal and Next.js 16 Static Export + Tauri 2.

## Key conventions

1. **App Router (Static Export)**
   - `src/app/layout.tsx` owns `<html>`, `<body>`, `<main id="root">`, fonts, theme-init, and `<Toaster />`.
   - `src/app/page.tsx` loads `FoxmanApp` with `dynamic(..., { ssr: false })`.
   - Never nest `<main>` inside components.

2. **Folder-per-component (`<name>/index.tsx`)**
   - Shared: `src/components/<kebab-name>/index.tsx`, named exports.
   - Private children: `<parent>/_components/<child>/index.tsx`.
   - App shell: `src/app/_components/<name>/index.tsx`.
   - shadcn primitives stay flat in `src/components/ui/*`.

3. **Reuse before redesign**
   - Check `src/components/ui/` and `src/components/` first.
   - Form fields use `Field` / `FieldGroup`; errors render under the control.
   - Project collections reuse the HTTP and Socket workspaces. The collection tree supports drag-and-drop plus explicit menus (including Move). Open projects show a collection breadcrumb ribbon under the title; folder and project crumbs are drop targets.

4. **Client-side Tauri safety**
   - Interactive components declare `"use client";`.
   - Guard `window` / `document` / `localStorage` when code can run during prerender.

5. **Named exports**
   - `export function ComponentName()` — default exports only on Next route files (`page.tsx`, `layout.tsx`).
   - Colocated tests: `<name>.test.tsx` next to `index.tsx`.
   - Soft cap ≈ 150 lines; split when a file mixes state + layout + modal.
