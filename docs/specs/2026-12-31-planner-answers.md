# The AI planner answers what students ask

**Status:** built, a draft for Arpan to approve with the pull request · **Date:** 2026-12-31

## Goal

On 2026-12-31 Arpan reported that the planner says nothing is happening while two
events are listed, that tapping a follow-up chip fails, and that *Suggest some tech
clubs* gives two. After this ships it answers *all the events* with the events there
are, offers at least four clubs when four fit, knows the student's profile, and
answers questions about their own events.

Arpan asked for the questions first: 108 of them, with what a good answer contains,
in `backend/src/test/resources/planner-questions.json`. `PlannerQuestionsIT` asks
the 96 that do not depend on the model. The planner before this work had what it
needs for 31; it now has it for all 96.

## Behaviour

- **Every event.** *Happening*, *all the events*, *how many* and the like offer the soonest 15, whatever day an earlier message named, with the total for the model to state.
- **A year ahead**, not 30 days.
- **Only a follow-up inherits.** *What about tomorrow?* keeps the topic; a new question starts clean. An inherited day that fits nothing is dropped.
- **More days and times:** weekdays, dates, months, *next two weeks*, mornings and evenings, common typos and French.
- **Clubs:** the ones about the topic come first, 12 are offered instead of 6, and *more* or *like these* leaves out what was shown.
- **Upcoming events from these clubs** offers those clubs' events only.
- **The student:** interests, faculty, studies, followed clubs, and up to 30 upcoming and 10 past events, each marked going or saved.
- **Actions only when asked.** The model is given a tool only when the message asks for that action.
- **A refused request** renews the sign-in once and asks again. Signed out and unreachable each get their own message.

## Decisions taken

All by Claude, for Arpan to confirm.

- The server finds the facts and puts them in the prompt; the model gets no tools to look things up ([ADR-041](../decisions/ADR-041-the-planner-is-given-the-students-facts.md), Proposed).
- Faculty and field of study now go to OpenAI with each message, as interests already did. Name, email and pronouns do not.
- The cards per answer stay at six at most.

## Out of scope

- Wording, which only the real model shows. Twelve of the 108 questions are about that.
- Any change to the limits of 15 messages and 15 chats, and any migration.

## Done when

- `PlannerQuestionsIT` passes and lists each question in `backend/target/planner-questions.txt`.
- All 108 were asked of the real model with `scripts/planner-answers.mjs` and the answers read.
