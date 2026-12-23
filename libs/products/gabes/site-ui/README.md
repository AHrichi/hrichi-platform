# @ah/products/gabes/site-ui

The public website's form controls, shared by its pages and shown in the
design system's Storybook (under "Gabes Adventure/Site forms"):

- `gs-step-card`: a numbered step of a form (a fieldset with its legend);
- `gs-number-stepper`: a number with − and + buttons, kept between a minimum and a maximum;
- `gs-choice-group`: one choice among a few, as segments that wrap evenly on a phone;
- `gs-toggle-chips`: any number of choices, as chips.

They take the site's colours (`--accent`, `--ink`, `--gs-radius`…) and fall
back to the design system's tokens where those aren't set.
