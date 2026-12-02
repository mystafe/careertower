# Writing applications

Use this when the person asks for a cover letter, a follow-up, or help tailoring their CV for one job.
Offer to write for the top matches after a scan; never write a batch nobody asked for.

## Inputs

- `profile.json`: the only source of facts.
- `voice.md`: how the person sounds. Follow it over any default below.
- `settings.application_language`: the language to write in.
- The job: its row in `jobs.csv` and the employer's own posting. If you read it during today's scan, reuse
  that; otherwise open the `url` once and read what they ask for.

## Cover letter

1. **Read the posting.** Pick the three requirements that matter most. For each, find the matching fact in
   `profile.json`. If one has no match, do not paper over it; mention it to the person, not in the letter.
2. **Write**, in the application language and the person's voice:
   - **Opening:** as `voice.md` says (a result with its number, why this company, or a personal detail).
   - **Proof:** one or two short paragraphs that answer the three requirements with facts from the profile.
   - **Why them:** one specific reason from the posting or the company's own site. Not "your innovative culture".
   - **Close:** a simple next step ("I'd be glad to walk you through…"). Then the sign-off and their name
     (add the email from `profile.contact` only if the person wants it in the letter).
3. **Rules:**
   - Every claim must be traceable to `profile.json`. No invented numbers, titles, tools or dates.
   - Do not retell the CV line by line.
   - No stock phrases: "I am writing to apply", "passionate", "synergy", "fast-paced environment",
     "team player", "I believe I would be a great fit". Add the person's own banned words from `voice.md`.
   - Greet with the name the posting signs with ("Hello Xebia Data team," rather than the parent company),
     unless the person gave a person's name.
   - Plain words, short sentences, at most one small human detail.
4. **Check before saving:** claims traceable · length matches `voice.md` · no banned phrases · company name
   spelled exactly as they write it · correct language.
5. **Save** as `letters/<job_id>.md` (greeting to name, plain text), rebuild the portal, and show the letter in
   the chat. End with: the person sends it themselves.

## CV tailoring (suggestions only)

For one job, suggest which three highlights to move to the top and which skill words from the posting the CV
already supports. Never add experience the person does not have. Do not rewrite their CV file unless asked.

## Follow-up

After 7–10 days without a reply, offer a three- or four-line follow-up: the role, the date they applied, one
line of interest, a polite question about the timeline. No pressure, no guilt. Save it as
`letters/<job_id>-followup.md`, rebuild, and show it in the chat; the person sends it. After an interview, a short thank-you within a day is customary in some countries (for example the
US) and optional elsewhere; say so once.
