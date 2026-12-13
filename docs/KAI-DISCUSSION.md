# Kai: final plan

## What students need
- Less typing to set up timetable and deadlines. This is our guess.
- To know what is due first. A plain date sort does that without AI.
- Low data use.
- No confident wrong answers, no policing.

Kenya evidence is thin. Ask 5-10 students first.

## The team's disagreements and how they were settled
- Chat questions or buttons: buttons, already decided.
- "What can slip" on Today: no. The app may lack marks and effort.
- Essay checking and group teaching: cut.
- Sleep: a normal planner can protect it.
- Timetable or outline dates first: timetable. A wrong class time shows within a week; a wrong CAT date can mean a missed exam.

## Build first
**Timetable import from one photo or PDF.** It saves setup typing and is easy to check.

Cost per use: not verified. Record token counts from real tests. Prices per 1M tokens, input/output, from search results on 2026-12-13:
- [Gemini 3.5 Flash-Lite](https://ai.google.dev/gemini-api/docs/pricing): $0.30/$2.50 paid. A free tier exists, but Google uses that data to improve its products.
- [Claude Haiku 5.5](https://platform.claude.com/docs/en/about-claude/pricing): $0.10/$0.50 up to 100K tokens. Data-use terms not verified.

How it is checked:
- First test 5-10 real timetables, including master timetables. Students pick their units.
- Cards show day, time, unit and room beside the original. Unsure fields stay blank; clashes are flagged.
- Nothing saves until "Add". Nothing is overwritten.

## Later
- Course outline dates: never fill a date that is not printed; show the source line.
- Break a task into 3-7 steps: never write the assignment.
- Note key points: notes are private, so decide this last.

## Cut
Chat box, essay help, references, Kai on Today and Focus.

## Risks and guardrails
- **Bill:** you pay. Sign-up is free, so add a global daily limit and off switch besides the per-user cap.
- **Abuse:** App Check is not enforced. The Worker must verify the sign-in token, count usage on the server, and limit file type and size.
- **Privacy:** before first use, say what is sent and to whom. Send only that file. Do not log or keep it.
- **Wrong reading:** the student confirms every card against the original.
- **Hostile files:** treat output as plain data, never instructions.
- **Bad network:** shrink images, never auto-retry (it may bill twice), keep manual entry.

## Questions only the owner can answer
1. Paid or free tier? **Answered 2026-12-13: paid, no training on students' data.** Check the chosen provider's data terms before launch.
2. What is the most you can lose per month?
3. Can you collect 5-10 real timetables, with permission and names removed?
