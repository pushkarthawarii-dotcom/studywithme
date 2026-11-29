# StudyWithMe

A mobile-first JEE Main and NEET practice workspace. Practice, timed tests, bookmarks and revision work without accounts, AI APIs or paid translation. Progress stays in the current browser. Every published exam-wise lesson includes a separate 500-question Original Practice bank with English and Roman Hinglish steps. Official PYQs, Original Practice and the small opt-in demo set remain visibly distinct.

## Run locally

Use Node.js 22+ and run `npm run build`. Serve `dist/` with a static server that supports extensionless HTML URLs. Vercel uses the settings in `vercel.json`.

## Source and editorial workflow

- The [NTA paper archive](https://jeemain.nta.nic.in/question-papers-2025/) and its final key identify the 3 April 2025 Shift 1 domestic JEE Main paper. [NTA's policy](https://jeemain.nta.nic.in/copyright-policy/) requires proper permission before republication. Before permission is recorded, the importer can check question and option IDs against the final key without publishing question content.
- The **Check NTA sources** GitHub Actions workflow runs daily and can also run manually. It scans configured archives, imports configured paper/key pairs, and preserves retry logs as workflow artifacts. A changed catalog is committed to the repository. The public editor page shows counts and exception reasons, and authorized repository editors can update the source manifest and rerun the workflow.
- Install `PyMuPDF==1.26.6` and run `python scripts/import_nta.py` to reproduce the import. The importer handles selected JEE Main option-ID papers and NEET 2020 numbered booklets. For a numbered booklet, each reviewed transcription declares the expected option. It must agree with the final key for that exact booklet and date. Additional layouts require adapters and reviewed fixtures.
- For an approved release, add permission evidence and the SHA-256 of the exact approved paper and key to `permission` as `republish: true`, `evidence`, `paperSha256` and `keySha256`. Keep private correspondence outside the public repository and use a reference safe to publish.
- Add a reviewed selection with `id`, `reviewed: true`, `subject`, `chapter`, `prompt` and four `options` in printed order. For visual material supply `promptCrop`, `promptAlt`, and/or `optionCrops` and `optionAlts`. Crop coordinates are `[pageIndex, x0, y0, x1, y1]` in PDF points with a zero-based page index. Set `figureDependent` if an option or prompt figure matters. Check the actual PDF crops before approving a selection. Unmapped, dropped and conflicting questions are queued.
- Configure a self-hosted SearXNG JSON endpoint with the optional `SEARXNG_URL` Actions variable. The importer searches for the distinctive prompt, exam, year, shift and question ID. Candidates remain in the review queue. A reviewed `solution` record requires `url`, `reviewer`, `questionVerified`, `optionsVerified`, `officialOptionId` and, where needed, `figureVerified`. Link-only sources require no content copy. To reproduce a solution use `reuse: "allowed"`, `permissionEvidence`, `english` and `attribution`. A separate source diagram uses `diagram`, `diagramAlt` and `diagramReuseAllowed: true`. For approved translations set `translationAllowed: true` and optionally provide `approvedHinglish`. The template matcher queues unsupported sentences and keeps the English solution available.
- Vercel can infer the canonical URL from the production project URL. Set `SITE_URL` to override it for a custom domain. Set `CONTACT_URL` for a dedicated contact channel, or use GitHub issues. Set both `AD_SPONSOR_LABEL` and an HTTPS `AD_SPONSOR_URL` to enable sponsor links on eligible public chapter and solution pages. Timed tests have no ad slots.

## Practice sets and diagram review

Practice and timed tests share the imported catalog and filter by exam, year, booklet or shift, subject and chapter. Demo questions are opt-in. Historical paper URL manifests are retained for research. Student navigation leads directly to practice.

Use `reviewedVector` in an approved question to prefer a reviewed SVG under `public/diagrams/`. Compare its structures, labels and scale against the official source crop before publishing. The viewer enlarges the rendered asset up to 400%. For an independently written solution, store English and Roman Hinglish in `originalSolution.english` and `originalSolution.hinglish`. Original explanations take precedence over third-party solution links.

For approved JEE formats with typeset mathematics embedded as images, a reviewed `sourcePrompt` entry can use the original prompt and four separate option crops. Record the ordered option IDs in `expectedOptionIds`. The importer checks that order against the official paper and grades using the final key. Use `deferredQuestions` for items that need a figure redraw or further extraction review.

Worked solutions can declare `originalSolution.expectedOptionId` and parallel ordered lists in `originalSolution.steps.en` and `originalSolution.steps.hi`. Each list needs at least two substantive steps. The importer checks the expected option against the final key before publishing either language. Lesson pages report how many questions have explanations. Practice and timed tests can be filtered to questions with worked solutions.

## Original Practice

Chapter banks in `data/original.mjs` and `data/original-complete.mjs` use deterministic, checked problem templates. A bank generates 500 questions with bilingual worked steps, per exam/subject/chapter, at build time. Original questions have stable IDs and a separate practice and test entry point. They carry no exam year or official-key label. The build rejects duplicate prompts, ambiguous choices and incomplete language pairs.

Historical PCMB lesson coverage is declared in `data/syllabus.mjs`, so chapters tested during the 2010–2026 window remain browsable even when a later syllabus removes them. Timed sets prioritize unseen questions until the selected pool is exhausted; the smart mixed test interleaves subjects and chapters. Wrong answers are ordered oldest-first in the local revision set.
