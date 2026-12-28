# 014 — The companion as a guide

**Branch**: `015-companion-guide` · **Asked by Adham**: 2026-12-28

The small companion gets a job. A visitor asks; he answers as Adham, shows the
place on the site, and carries what he cannot answer to Adham.

## Decisions (Adham, 2026-12-28)

1. No sound at all (specs/008-audio is retired).
2. He answers in the first person, as Adham. Under an answer written by the
   model, one small line says it is an automatic reply.
3. Price: never a number. He gives the usual duration from Services, then
   WhatsApp or the contact form with the question already written.
4. The dashboard keeps only questions that had no answer: no name, no number,
   no address; deleted after 90 days.
5. Extra jobs: he shows, not only tells; suggested questions for each page
   (edited in the dashboard); a walk through the studio on Home; he prepares
   the contact message with three short questions.
6. His motion must be smooth, and he uses the painted things around him.

## User stories

- **US1 Ask (P1)**: a question typed in the panel is answered in the panel.
- **US2 Show (P1)**: an answer about a project, a skill or a section offers to
  go there; on Home the project opens on the computer or the book opens, and
  he stands beside it.
- **US3 Hand over (P1)**: no answer means two ways to reach Adham with the
  question filled in, and the question waits in the dashboard.
- **US4 Message (P2)**: three short questions make a ready message.
- **US5 Walk (P2)**: five stops on Home, at the visitor's pace, stopped at will.
- **US6 Dashboard (P2)**: suggested questions, walk lines, the model's switch.

## Requirements

- **FR-001** Order of answers: price and duration rule, Adham's own FAQ, facts
  the site holds (projects, skills, places), the model, hand-over.
- **FR-002** The model sees only facts already public on the site, and the
  question. Its reply is shown as plain text, at most 420 characters, never
  with a link of its own or an amount of money.
- **FR-003** Without the model (switched off, out of quota, slow, not bound)
  every other answer works and the question is handed over.
- **FR-004** At most 20 questions an hour per visitor reach the model or the
  store. Ready answers are not counted.
- **FR-005** Before a question is stored, e-mail addresses, links and long
  numbers are taken out. Off-topic questions are not stored.
- **FR-006** The panel says that unanswered questions are kept without a name.
- **FR-007** Everything works with the keyboard, in both languages, on a
  phone, and with reduced motion (he shows the place without walking).

## Success

- Every suggested question that ships is answered without the model.
- A question about a project or skill brings the visitor to it in one press.
