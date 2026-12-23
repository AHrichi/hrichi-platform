# ADR-0056: Gabès Adventure: courses, from the request to the certificate

- **Status:** Accepted
- **Date:** 2026-12-23
- **Milestone:** M2
- **Builds on:** [ADR-0041](0041-gabes-public-site.md), [ADR-0048](0048-gabes-form-protection.md), [ADR-0049](0049-gabes-notifications.md), [ADR-0050](0050-gabes-camping.md), [ADR-0051](0051-gabes-calendar.md)

## Context

The owner asked for "a feature for giving courses like safety and first aid and working at heights", managed from the team app, that people can request from the website, and that can grow.

The owner settled four questions on 2026-12-23:

| Question            | Answer                                                                                     |
| ------------------- | ------------------------------------------------------------------------------------------ |
| How dates work      | Both: planned dates with places, and asking with no date (the team agrees one)             |
| Who can ask         | People and groups, on one form: a company, a school or an association gives its name       |
| Prices              | Set per course, per person and/or for a group. Empty means "price on request"              |
| What people receive | A certificate of attendance in the park's name. It says they attended, and nothing further |

## Decision

### A kind of course is a row

`course` holds everything a course is: its words in three languages, what people learn, what to bring, who it is for, length, places, prices, whether it gives a certificate, its photo. The owner adds a new kind on a form; no code, no build, no deploy. No list of course types exists anywhere in the code.

**The app writes none of the content.** It comes with no course, price, length, instructor or approval. A course can't go on the website until its title and presentation are written, and the editor says which words are missing. What a safety or first-aid course teaches must come from the owner or a qualified instructor.

### Four tables

| Table            | Holds                                                                                                         |
| ---------------- | ------------------------------------------------------------------------------------------------------------- |
| `course`         | What is taught. Put away (`archived`), never deleted                                                          |
| `course_session` | A date: `open` ones may go on the website, `group` ones are one group's own. Cancelled, never deleted         |
| `course_request` | A person or a group asking for a date, or for a course with a day they would like. From the site or the phone |
| `course_person`  | Each one by name: whether they came, and the number of their certificate                                      |

All of it needs a new permission, `courses.manage`. Visitors reach no table.

### What visitors get

- `/fr/formations` lists what is on show; `?c=<slug>` is one course, with its dates, places left, prices and the form. One prerendered page reads the course from its address, so a course the owner adds shows at once.
- The menu link, the sitemap entry and search engines wait for the first course on show.
- The form asks which date (or another one), for whom, and how to reach them. The total shows only when the price is set. Nothing is paid online.
- `request_course()` is behind the same puzzle and connection limits as the other forms, counts places under a lock, and gives a reference that the check page answers.

### What the team gets: `/courses` (`courses.manage`)

| Part      | What it does                                                                                                         |
| --------- | -------------------------------------------------------------------------------------------------------------------- |
| Requests  | Confirm, decline, give a date (an existing one, or a new one made and confirmed in one go), answer on WhatsApp       |
| Dates     | Plan one, on one or several days in a row, with who gives it and where; a warning when either is busy at that time   |
| One date  | What is left to do, who comes, their names, a list to print and sign, who came, certificates                         |
| Courses   | The editor, the order visitors see, on the website or not, put away                                                  |
| Elsewhere | Dates on the calendar (moved from there too), Today, search, notifications ("Courses" can be turned off by a person) |

### The certificate says "attended", nothing more

It carries the park's name and logo, the person, the course, the dates, the hours and a number. In so many words, it says it is neither a diploma nor an official approval. Numbers are given once, only from the last day on, only to people marked as present, and a person who holds one stays on the list.

It is printed from the browser, one page a person, in the language the person asked in.

## Alternatives

| Option                                            | Why not                                                                                                     |
| ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Courses as activities in the site's content       | They would wait for Publish, and the database needs them to count places and price a request                |
| Courses as `park_event` or camps                  | An event has no places, prices or people; a camp is nights, tents and roll calls                            |
| A prerendered page per course                     | A course added in the team app would answer "not found" until the next build                                |
| One table of requests for everything              | `reservation_request` has no date with places, no names and no certificates                                 |
| Dates on days that don't follow one another       | A list of days each with its hours, on every screen, for a case the owner hasn't had. Two dates do it today |
| Linking instructors to their qualifications       | The qualifications pages are switched off in this version. Who gives a date is a name typed by the team     |
| A certificate naming an approval or a course body | The park would claim something nobody has shown                                                             |

## Limits

- **A certificate's number can't be checked online yet.** Someone who doubts one asks the park.
- Printing a certificate again uses the course's title as it is now.
- The title and the line at the top of the Courses page are in the site's code, like the other pages' frames. Nothing on the home page points to courses yet.
- Names and certificates are forgotten a year after the date, once the owner turns the nightly job on.
- A course's photo goes through the website's photos, so adding one needs `site.manage` too.
