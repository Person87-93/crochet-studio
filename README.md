# Crochet Studio

A dark, spacious, CAD-inspired crochet design workspace prototype.

## Live preview

https://person87-93.github.io/crochet-studio/

## Current workspaces

- **Projects:** organize designs into components, save stitch plans, assign 2D charts and 3D parts to project pieces, and track completion progress from each component's status.
- **Yarn Studio:** maintain a reusable color palette and yarn inventory with brand, weight, skein count, yardage, and suggested hook size.
- **Project material estimates:** enter an estimated yardage requirement for each component and compare it with saved yarn stock. These are user-entered estimates, not automatic geometry-based predictions.
- **2D Designer:** create, edit, save, and reopen visual stitch charts with yarn colors, row-by-row stitch mapping previews, and reusable personal stitch symbols.
- **3D Designer:** assemble crochet-inspired parts into parent-child assemblies, use egg, pear, and curved-bean body forms, adjust organic taper/belly/curve profiles, edit transforms and physical yarn settings, link stitch charts, and inspect generated yarn paths and round construction.
- **Stitch Library:** browse built-in references and save searchable personal stitch definitions with custom chart symbols and a supported base stitch behavior for the 3D preview.
- **Pattern Studio:** save chart-derived pattern summaries and create written drafts with materials, hook size, instructions, assembly notes, project assignment, and text export. A saved chart can insert a starting written summary into a draft.

- **Workspace backup:** export and restore projects, yarn inventory, the current chart, saved charts, 3D models, personal stitch definitions, and written pattern drafts in one JSON file. Restore validates the file before replacing saved browser data.

## Important prototype limitations

This is an active prototype, not a fully validated crochet pattern generator. Yarn consumption is estimated manually per component. Chart-derived instructions are drafting aids; stitch counts, gauge, shaping, fit, and construction should be checked before making an item. Custom stitch symbols are visual aliases for supported base stitch behaviors, not entirely new stitch-level yarn simulations.

## Development and testing

- The site is published through GitHub Pages.
- Playwright browser tests run through GitHub Actions on pull requests and pushes to the main branch.
- The regression suite covers navigation, project persistence and component-based progress tracking, 2D chart editing, custom stitch symbols, organic 3D profiles and their saved controls, 3D interactions, mobile layout, yarn inventory, personal stitch definitions, written patterns, project material estimates, and chart-to-pattern insertion.
