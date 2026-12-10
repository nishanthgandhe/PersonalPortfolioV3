# Updating the site's content

Everything on the site and everything NishanthLM knows comes from the Markdown files in `content/`, plus `public/resume.pdf`. To update it:

1. Edit a file.
2. Merge the change into `main`.
3. Vercel redeploys on its own, and the production build loads the same files into the chat's database. There's no separate step.

You can edit on your laptop, or straight on github.com: open the file, click the pencil, then **Commit changes**. That works from a phone too.

## Resume

1. Replace `public/resume.pdf` with the new PDF, keeping that exact file name. This is what the sidebar's Resume button downloads.
2. Update the facts in `content/resume.md` (GPA, skills, certifications, education). **NishanthLM answers from this file, not from the PDF.** If you change only the PDF, the chat keeps quoting the old facts.
3. If a job's dates or bullets changed, edit that job's file (below).

## A new experience

1. Copy `content/_templates/job.md` to `content/jobs/<short-name>.md`, for example `content/jobs/google.md`. The file name becomes its link: `/experience#google`.
2. Fill in the top section:
   - `company`, `role`
   - `start` and `end`, written like `May 2027`, or `end: Present`
   - `summary`: one line, starting with a verb
   - `order`: lower numbers show first, so give the newest job the lowest number
   - `section: leadership` for a club or research role; leave it out for a job
3. Under the second `---`, add one bullet per thing you did, with real numbers where you have them.

The chart, timeline, side panel and chat pick it up automatically.

## Everything else

| To change | Edit |
|---|---|
| A project | `content/projects/<slug>.md` (start from `content/_templates/project.md`; a main project also needs `public/diagrams/<slug>.svg`) |
| Facts about you (honors, languages, anything personal) | `content/facts.md` |
| Classes | `content/classes.md` |
| Interests | `content/interests.md` |
| About intro and quick facts | `content/about.md` |
| Suggested questions on the home page | `content/suggested-questions.md` |

For a quick fact the chat doesn't know, answering its Discord DM is fastest. It's live immediately, with no file or deploy.

## Easy to miss

- **Saved answers don't update themselves.** The suggested questions have saved answers in `content/generated/suggested-answers.json`. If you change something they mention, or change the questions:
  - Run `npm run answers` (needs `.env.local`).
  - Read the four answers before committing. They're AI-written, and regenerating replaces any hand edits.
- **A typo can stop a deploy.** A missing required field or a broken top section fails the build, and the current site stays up. Vercel's build log names the file.
- **Some tests check your real content,** such as the featured projects and their order, and the roles.
  - After adding or removing a role or project, run `npx vitest run` and update the test that names the old list.
  - `npx playwright test` checks the pages themselves.
- **Check the chat after big changes:** `npm run eval:chat` asks the live chat about 37 questions and checks the answers. It uses its own daily counter, so it never eats into visitors' limit.
- **Never commit `.env.local`.**
