// Everything the videos say, show and type, in English. Another language is
// another file like this one.
export const WORDS = {
  voice: 'Microsoft Zira',
  voiceLang: 'en-US',
  rate: '-4%',
  /** Written like this, read like that. */
  sayAs: { Gabès: 'Gah-bess', '12 DT': '12 dinars' },
  series: 'Gabès Adventure · how-to videos',
  over: (n, all) => `Video ${n} of ${all}`,
  note: 'Filmed in the demo park: every name, price and booking is made up.',
  next: 'Next video',
  last: 'That was the last video',
  thanks: 'Now it’s your turn',
  /** The apps' own words for what is clicked, in this language. */
  ui: {
    team: 'Team app',
    teamPhone: 'Team app, on a phone',
    visitor: 'Visitors’ website',
    visitorPhone: 'A visitor’s phone',
    closeSearch: 'Close the search',
    closeHelp: 'Close the help',
    allThree: 'All three',
    toFix: /^What to fix/,
    saveDraft: 'Save draft',
    publish: 'Publish',
    chairTickets: 'Print chair tickets',
    saveNight: 'Save this night',
    confirm: 'Confirm',
    placeAll: 'Place everyone',
    readyPlan: 'Start from a ready-made plan',
    giveDate: 'Give them a date',
  },
  videos: {
    'find-your-way': {
      title: 'Find your way around',
      lead: 'One website for your visitors, one app for your team.',
      typed: { search: 'Gharbi' },
      lines: {
        site: 'This is your public website. People read about the park here, and they book.',
        team: 'And this is the team app. Everything on the website is run from here.',
        needs:
          'Today shows what needs you first: a booking to confirm, or a question to answer.',
        visitors:
          'Everything about visitors is in one place. Open Visitors in the menu.',
        tiles:
          'There is one page for each job: calendar, bookings, movie nights, the gate, camping and courses.',
        website: 'And Public website is where you change what people read.',
        search:
          'Looking for someone? Search by name, phone number or ticket code.',
        help: 'Not sure how a page works? Help explains the page you are on.',
        language:
          'You can use the app in English, French or Arabic. Choose here.',
      },
      end: 'Next, we change the words on the website.',
    },

    'change-the-words': {
      title: 'Change the words on your website',
      lead: 'In three languages, without breaking anything.',
      typed: {
        title: {
          fr: 'Une journée d’aventure dans l’oasis',
          ar: 'يوم مغامرة في الواحة',
          en: 'A day of adventure in the oasis',
        },
      },
      lines: {
        parts:
          'The Public website page has four parts: the look, the content, the cinema, and practical details.',
        texts:
          'Choose Content, then Texts. These are the sentences on your home page.',
        type: 'This is the big title at the top. Click it, and write your own.',
        three:
          'Your website speaks three languages. Choose All three to write them side by side.',
        second: 'So here is the French.',
        missing:
          'If one is missing, the app tells you, and takes you straight to it.',
        third: 'Write it, and the warning goes away.',
        draft: 'Not finished? Save a draft. Visitors can’t see a draft.',
        publish: 'Happy with it? Publish. Visitors see it at once.',
        site: 'And here is your new title on the website…',
        thirdSite: '…and in Arabic too.',
      },
      end: 'Next, we change the colours and the layout.',
    },

    'change-the-look': {
      title: 'Give the website a new look',
      lead: 'Seasons, sections and announcements.',
      typed: {
        heading: 'Open late all summer',
        body: 'Every Friday and Saturday until 11 pm. Bring the whole family.',
      },
      lines: {
        seasons:
          'Under Look, Seasons changes the colours and the drawings of the whole website.',
        auto: 'By the calendar, it changes by itself: Ramadan, Eid, Christmas, summer.',
        fixed: 'Or choose one theme and keep it. Let’s take summer.',
        more: 'You can also have no decoration, a little, or more.',
        layout:
          'Now Layout and photos. First, choose how the top of the page looks.',
        builder:
          'The page builder lists every part of your home page. Switch one off to hide it, or use the arrows to move it.',
        add: 'You can add parts of your own. Here is an announcement.',
        write: 'Write what you want to say.',
        publish: 'Then publish.',
        site: 'Here is the summer website…',
        announcement: '…and your announcement, for everyone to see.',
      },
      end: 'Next, we invite everyone to an open day.',
    },

    'open-day': {
      title: 'Announce an open day',
      lead: 'With a countdown, and a list of who is coming.',
      typed: { name: 'Famille Trabelsi', phone: '20 000 005' },
      lines: {
        tab: 'In Content, open the tab called Open day and coming soon.',
        on: 'Switch the open day on, then choose the day and the hours.',
        places:
          'Say if it is free, how many people can come, and how many in one sign-up.',
        banner: 'Leave this on for a countdown at the top of every page.',
        publish: 'Then publish.',
        home: 'Now visitors see the countdown as soon as they open the website.',
        sign: 'They tap it, and write a name, a phone number, and how many people are coming.',
        done: 'They are on the list, and they get a reference to keep.',
        list: 'In the team app, everyone is under Requests and tickets, Open day.',
        count:
          'You see how many places are taken, and you can write to people on WhatsApp.',
        came: 'On the day, tap Came when they arrive.',
      },
      end: 'Next, we plan a movie night.',
    },

    'movie-night': {
      title: 'Plan a movie night',
      lead: 'From the idea to a page where people pick their seats.',
      typed: {
        film: 'The Oasis by Night',
        licence: 'LICENCE-2027-014',
        story: {
          fr: 'Une nuit de contes sous les palmiers, pour toute la famille.',
          ar: 'ليلة حكايات تحت النخيل لكل العائلة.',
          en: 'A night of stories under the palms, for the whole family.',
        },
      },
      lines: {
        open: 'Open Movie nights, and click Plan a movie night.',
        film: 'Write the film’s name, then the day, the time, and how many people can come.',
        licence:
          'You need the right to show a film in public. Write its licence number here. Without it, the doors stay shut.',
        onSite: 'Leave this on, and the film goes on the website.',
        save: 'Save. The film now has its own page, and it shows what is still missing.',
        story:
          'Open What visitors see, and say in a few words what the film is about.',
        saveStory: 'You can add a poster and a trailer here too. Then save.',
        site: 'And here is the film on the website, ready to book.',
        seats: 'Visitors only have to pick their seats.',
      },
      end: 'Next, a visitor books, on a phone.',
    },

    'book-seats': {
      title: 'How a visitor books a film',
      lead: 'Three steps on a phone, and the ticket is there.',
      typed: {
        film: 'Demo film: The Oasis',
        name: 'Famille Gharbi',
        phone: '20 000 007',
      },
      lines: {
        home: 'Your visitor opens the website, and finds tonight’s film.',
        plan: 'They see your chairs, just as they stand in the park.',
        pick: 'They tap the seats they want. The grey ones are already taken.',
        form: 'Then a name and a phone number. There is no account to make.',
        ticket: 'And here is the ticket, with the seats and a code.',
        open: 'The ticket has its own page. They can keep it on the phone, print it, or send it on WhatsApp.',
        lost: 'Lost it? They tap Track my booking and type the code.',
        found: 'And the ticket is back.',
      },
      end: 'Next, the evening itself: we let them in.',
    },

    'film-evening': {
      title: 'The evening of the film',
      lead: 'Tickets, payments, and the gate.',
      lines: {
        tickets:
          'Before the film, open Requests and tickets, then Cinema tickets.',
        paid: 'Everyone who booked is here. You see who has paid, and who pays at the park.',
        chairs:
          'Selling at the park too? Print tickets for the chairs that are still free.',
        row: 'Pick a row, or single chairs. Printing holds them, so the website can’t sell them again.',
        gate: 'At the gate, use a phone. Open the ticket gate for tonight’s film.',
        scan: 'Tap Scan a ticket, and point the camera at the code.',
        valid:
          'Green means they can go in. You also see the name and the seats.',
        cancelled:
          'Can’t scan it? Type the code. Red means no: this ticket was cancelled.',
        collect:
          'Yellow means they still have to pay. Collect the 12 DT, then let them in.',
        offline:
          'And with no signal, the gate keeps working. It sends everything later.',
      },
      end: 'Next, groups who want to visit the park.',
    },

    'visit-requests': {
      title: 'Answer a visit request',
      lead: 'A company, a school or a birthday asks to come.',
      typed: { name: 'Société exemple', phone: '20 000 003' },
      lines: {
        who: 'On the website, people tap Book, and say who is coming.',
        what: 'They choose what they want to do, the day, and how many they are.',
        send: 'They leave a name and a phone number, and send it.',
        ref: 'They get a reference. Nothing is confirmed until you answer.',
        list: 'In the team app, the request is waiting in Requests and tickets.',
        confirm: 'Read it, then confirm or decline.',
        whatsapp:
          'Now tell them. The WhatsApp message is already written, you only send it.',
        calendar:
          'A confirmed visit goes in the calendar, next to the films, the camps and the courses.',
        track:
          'And your visitor can see the answer on the website, with the reference.',
      },
      end: 'Next, a night at the park: camping.',
    },

    camping: {
      title: 'Run a camp',
      lead: 'Bookings, tents, and everything to bring.',
      typed: {
        camp: 'A night under the palms',
        name: 'Famille Trabelsi',
        phone: '20 000 000',
      },
      lines: {
        site: 'Start with the camping site. You set it up once: your tents, your prices, your rules.',
        plan: 'Then plan a camp: a name, the first night, how many people, and the price.',
        ready:
          'Its page starts with what is left to do. A ready-made plan fills in the programme, the packing list and the checks.',
        visitor: 'Visitors find the camps on the Camping page of the website.',
        book: 'They say how many adults and children are coming, and see the price before they send.',
        sent: 'They get a reference, and the booking comes to you.',
        answer: 'Open the camp. Everyone who booked is here. Confirm them.',
        tents: 'Under Tents, one click gives every group a tent that fits.',
        sheet:
          'Print the camp sheet for your team. And at night, use the roll call to count everyone.',
      },
      end: 'Last one: the courses you teach.',
    },

    courses: {
      title: 'Teach a course',
      lead: 'Dates, requests, and certificates.',
      typed: { name: 'Rim', phone: '20 000 000' },
      lines: {
        courses:
          'On the Courses page, The courses lists what you teach. Each course has its own text and price.',
        edit: 'Open one to change it, in the three languages.',
        dates: 'Under Dates and requests, plan the days you teach it.',
        visitor:
          'On the website, people read about the course, and see the dates that still have places.',
        ask: 'They choose a date, say who they are, and send their request.',
        sent: 'They pay nothing yet: you answer first.',
        answer: 'Open the date. The request is there. Confirm it.',
        waiting:
          'Someone who asked without a date waits here. Give them one of your dates.',
        after: 'After the course, say who came, and print their certificates.',
      },
      end: 'You have seen the whole visitors’ side. If you get stuck, press Help on any page.',
    },
  },
};
