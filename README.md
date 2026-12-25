# J12 study guide

Study site for the CII J12 Securities advice and dealing exam (2026/27 syllabus): eight study sections, two 75-question mock papers with a 2 hour timer, practice by topic, and flashcards.

- The site is the static `docs/` folder, served by GitHub Pages. No build step is needed to host it.
- Progress (sections studied, exam attempts, known flashcards) is stored in each visitor's own browser.
- To change content, edit `src/guide.md` (notes, questions, answers) or `src/cards_manual.json` (flashcards), then run `pip install markdown && python3 build.py`.
- The mock questions are written for this guide in the style of the CII specimen papers. They are not CII questions.
- If you replace the mock questions, raise `PAPERS_EDITION` in `build.py`. Attempts saved in a browser on the old papers are then kept in the history, marked as an earlier edition, and are not resumed or counted as a best score.

Independent study notes. Not CII material.
