# Developer job market review, December 2026

What companies ask of developers, read on 24 December 2026 to decide the order and the dates of Study Track's plan ([ADR-0059](../adr/0059-study-track-job-first.md)). It starts from Angular experience and looks for the shortest way to a full-stack job in Tunisia, remotely, in the Gulf or in Germany.

Everything here is public. It says how sure each point is, and what could not be checked.

## In short

| Question                                     | What the evidence says                                                                                                                            | How sure |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| Which backend goes with Angular?             | Java with Spring Boot. It is the pair Tunisia's Angular ads ask for most (5 of 9), and the German ads name Java far more than .NET (13 against 2) | Medium   |
| Is Java the most wanted language in Tunisia? | No. Python is named more often, mostly in AI, data and first-job ads                                                                              | High     |
| Is .NET only worth it for the Gulf?          | No. It is rarer in the Gulf ads than in Tunisia's Angular ads                                                                                     | Medium   |
| What else do most ads ask for?               | SQL, tests, CI/CD, containers, and French in Tunisia                                                                                              | High     |
| Do SAP, Kubernetes or certificates help now? | No. SAP is required in none of the 85 ads. Kubernetes is in 2 of Tunisia's 38 ads, against 8 of 19 in Germany and 7 of 19 in the Gulf             | High     |
| Is a cold application worth sending?         | About 3 in 100 bring an interview. A referral is worth about ten of them                                                                          | Medium   |
| Will interviews allow AI?                    | It is split: about a third ban it, almost half allow it                                                                                           | High     |
| Is Germany or a remote job a quick way in?   | No. Most German ads want German and four or more years, and most remote ads are closed to someone in Tunisia                                      | High     |

## How it was done

**85 developer ads, read in full:**

| Where   | Ads | From                                                                                            |
| ------- | --- | ----------------------------------------------------------------------------------------------- |
| Tunisia | 38  | [Tanitjobs](https://www.tanitjobs.com), developer ads from its public list that day             |
| Germany | 19  | [Arbeitnow](https://www.arbeitnow.com), ads titled Java, .NET, Angular, frontend or full stack  |
| Gulf    | 19  | [Himalayas](https://himalayas.app), developer ads open to the Emirates, Saudi Arabia or Qatar   |
| Remote  | 9   | Himalayas, Jobicy, Remote OK, Remotive and We Work Remotely, open to Europe, Africa or anywhere |

Each ad was read for what it names, then the counts were checked by script. A word counts once per ad, whether it is required or a plus.

**What the numbers can't show:**

- They are one day's ads. Tunisia's 9 Angular ads are a small sample.
- The German and remote ads were chosen by title (Java, .NET, Angular, full stack), so they can't settle Java against Python there.
- The Gulf ads come from one site for remote work. Bayt and Naukrigulf don't allow automated reading.
- "Tests" is a generous count: any mention of testing.

Where a bigger count exists, it is given beside ours.

## What the ads ask for

| Where                 | Ads | Java | .NET | Node | Python | PHP | Angular | React | SQL | Containers | Tests | CI/CD | Cloud | AI  | French |
| --------------------- | --- | ---- | ---- | ---- | ------ | --- | ------- | ----- | --- | ---------- | ----- | ----- | ----- | --- | ------ |
| Tunisia               | 38  | 7    | 5    | 4    | 16     | 6   | 9       | 7     | 21  | 11         | 21    | 13    | 7     | 15  | 27     |
| Tunisia, Angular only | 9   | 5    | 3    | 1    | 0      | 1   | 9       | 2     | 6   | 5          | 4     | 4     | 2     | 3   | 6      |
| Germany               | 19  | 13   | 2    | 2    | 1      | 1   | 13      | 9     | 13  | 13         | 15    | 15    | 11    | 11  | 0      |
| Remote                | 9   | 5    | 1    | 3    | 2      | 1   | 6       | 6     | 4   | 5          | 5     | 4     | 7     | 5   | 2      |
| Gulf                  | 19  | 4    | 2    | 8    | 4      | 2   | 2       | 9     | 9   | 10         | 15    | 11    | 16    | 11  | 0      |

Also named, over the 85 ads (Tunisia in brackets): agents 20 (8), code review 19 (1), RAG 10 (5), mobile 6 (3), certificates 4 (2), n8n 3 (2), MCP 3 (1). Kubernetes: 2 in Tunisia, 8 in Germany, 7 in the Gulf, 3 remote.

**Tanitjobs' own count is larger and agrees.** It went through more than a thousand ads of its IT category, from January to mid-November 2026 ([skills](https://www.tanitjobs.com/blog/734/emploi-informatique-it-tunisie-2026/)): SQL in about 300, Git in over 200, Python in about 200, JavaScript or TypeScript in nearly 200, and Docker, Linux and agile methods in over 100 each. French is named in several hundred, and so is English. In the titles alone ([developers](https://www.tanitjobs.com/blog/992/emploi-developpeur-web-fullstack-mobile-tunisie-2026/)), over 100 say "full stack", about 60 name React, Angular or Vue, and about 40 name Java or Spring. That category holds data and infrastructure jobs too, which is part of why Python is high.

**What 44 Angular or Java ads name besides the language:** CI/CD tools 26, REST 22, TypeScript 20, agile 17, clean code and design patterns 17, Git 16, microservices 16, PostgreSQL 15, code review 15, AI tools 15, performance 14, Kubernetes or OpenShift 13 (8 of them German), MongoDB or another NoSQL database 12, Kafka or RabbitMQ 11, Azure 11, AWS 11 (none in Tunisia), JPA or Hibernate 6, MySQL 6, Oracle 5, JUnit 4, Spring Security or JWT 3.

**Years asked in Tunisia:** up to one year 10, one to three 8, three to five 8, five to ten 7, more than ten 1, not said 4. Eight ads are for a first-job contract (SIVP or CIVP), and five of those are among the 16 that name Python.

**Around the world,** [SharpSkill's tracker](https://sharpskill.dev/en/jobs) listed 1,296 AI engineering ads, 879 for .NET, 741 for Spring Boot, 512 for React or Next.js, 250 for Node or NestJS and 168 for Angular that day.

## The titles ads use

The names on the Roadmap's ladder of job titles come from real ads, with the years they asked for:

| Title in the ad                              | Years | Ad                                                        |
| -------------------------------------------- | ----- | --------------------------------------------------------- |
| Ingénieur(e) Angular / Spring Boot           | 1–3   | [2083823](https://www.tanitjobs.com/offres-md/2083823.md) |
| Développeur(se) Java Full Stack              | 1–3   | [2082694](https://www.tanitjobs.com/offres-md/2082694.md) |
| Développeur(se) Full Stack Angular / Node.js | 4–5   | [2087696](https://www.tanitjobs.com/offres-md/2087696.md) |
| Ingénieur(e) IA – Agentic AI                 | 1–3   | [2061851](https://www.tanitjobs.com/offres-md/2061851.md) |
| AI Software Engineer                         | 3–5   | [2078715](https://www.tanitjobs.com/offres-md/2078715.md) |
| Leader technique Angular / Spring            | 5–10  | [2061863](https://www.tanitjobs.com/offres-md/2061863.md) |

"Full-Stack AI Engineer" and "AI Product Engineer" are from the remote job feeds. An ad's page goes away when it expires. The later titles also need years of work that no plan can give: the app says so beside the ladder.

## Where the jobs are

- **Tunisia first.** French is named in 27 of the 38 ads. About half ask for three years or less.
- **Germany is not a quick way in.** About 15 of the 19 ads want German, at B2 to C1, and most want four to five years or more. Open IT jobs fell to 79,000 in 2026 from 149,000 in 2023, and the employment agency no longer lists software development as a shortage ([heise](https://www.heise.de/en/news/Economy-still-sees-IT-skills-shortage-employment-agency-hardly-any-11440016.html)). The EU Blue Card minimum for 2027 is €53,100 a year, or €48,108.60 for shortage occupations and for IT specialists without a degree ([Visaguard](https://www.visaguard.berlin/en/post/blue-card-salary-for-2027-published)).
- **Remote is mostly closed.** 2 of the 9 ads looked open to someone in Tunisia; the others name countries or want a work permit.
- **The Gulf** mostly wants three to eight years or more, and names Node, React and the cloud more than Java.

## Interviews

- **AI in interviews is split.** [CoderPad](https://coderpad.io/survey-reports/coderpad-state-of-tech-hiring-2026/) asked recruiters and hiring leaders (over 650 people took part in its survey): 34% ban AI, 46% allow it, most of them with limits, and 20% decide case by case. Karat reports a higher share of bans, 62%, but its page couldn't be opened.
- So practising without AI is the safe default, and practising with it, explaining every line, is worth a session in five.

## Applications

- **A cold application brings an interview about 3 times in 100.** The figure is Ashby's, from 38 million applications to 93,000 jobs between 2021 and 2024, as reported by [RezScore](https://blog.rezscore.com/job-search-strategies-that-work-2027/). It isn't about Tunisia.
- **A referral brings one 40 times in 100,** and 16 in 100 of those interviews lead to an offer ([Ashby](https://www.ashbyhq.com/talent-trends-report/reports/referrals?read=full)). That is about one offer in sixteen referrals.
- **Quality counts beside number.** A meta-analysis of 378 samples and 165,933 people found that searching harder goes with more interviews (r = .23) and more offers (r = .14), but not with a better job. A search that is planned and done with care goes with both ([University of Amsterdam](https://dare.uva.nl/id/5756b864-bdbd-403d-bef0-caa2dee3a6e4)). These are weak links: they shift the odds, they don't decide them.
- **40 applications with no interview proves little.** At 3%, that happens 30 times in 100 to someone with an ordinary CV (0.97⁴⁰). So the plan looks at the CV after 15, and after 40 changes how companies are reached too.
- **What the plan's numbers give:** about 91 applications by mid-May at 3%, with one interview process in five ending in an offer (our assumption), is a 42% chance of at least one offer. With a referral a month it is higher. Neither is a promise.

## What it changed in the plan

| Question                                     | Before                                      | Now                                                                                                                                                                 |
| -------------------------------------------- | ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| First backend                                | Python, then Java after about 370 hours     | Java with Spring Boot, right after Angular. Python comes in phase 3, with the AI agents                                                                             |
| .NET                                         | not in the plan                             | Still not studied. Angular ads with a .NET or Node backend are worth an application                                                                                 |
| SQL and tests                                | separate skills, before the backend in Java | Inside the Java work, since most ads ask for them together                                                                                                          |
| French, English and interview practice       | not in the plan                             | Short sessions every week, from the first one                                                                                                                       |
| SAP, Kubernetes, certificates, more projects | SAP took 300 of 900 hours                   | Parked: outside the totals and the end date, with nothing deleted                                                                                                   |
| Weekly hours                                 | the same every week                         | They grow step by step. No good evidence was found for very long study weeks, so the rule is to go up only after a week that reached 80%                            |
| Applications                                 | 1.5 a week at first, 40 by mid-May          | 3 to 5 a week from the start, about 40 by early March, and at least two a week through a person                                                                     |
| Ramadan                                      | lighter weeks                               | The same, on the dates [astronomers expect](https://fr.allafrica.com/stories/202612150236.html): 8 February to 9 March 2027, with Eid on the 10th, not official yet |

## What couldn't be checked

- Karat's survey page and an IZA paper on long working hours refuse automated reading (403). Only search summaries were seen, so nothing here rests on them alone.
- Make it in Germany's page came back empty. The Blue Card figures are from a law firm's page.
- Whether SIVP and CIVP contracts are open to someone who has already worked.
- Whether Stripe opens an account from Tunisia. The plan says to write a small fake payment service if it doesn't.
- The 1-in-5 share of interview processes that end in an offer is an assumption, kept from the first version of the app. The app shows its formula beside the result.

## Doing it again

1. Take Tanitjobs' [public list](https://www.tanitjobs.com/llms-full.txt), filter the developer jobs, and read each one at `offres-md/<id>.md`. Its robots.txt keeps bots out of the keyword search, so don't use that.
2. For other countries, use the open APIs of Arbeitnow, Himalayas, Jobicy, Remote OK and Remotive.
3. Count each word once per ad, then read the odd ones by eye.
4. Compare with the table above, and change the plan only if the order of the first three phases would change.
