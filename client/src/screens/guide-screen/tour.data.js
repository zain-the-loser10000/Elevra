/**
 * @file tour.data.js
 * @module screens/guide-screen/tour.data
 * @description The stops of the tour: the tab to open, the target to light up (none: a centred
 * card) and what to say about it.
 */

export const STOPS = [
  {
    tab: 'Home',
    title: 'Welcome to Elevra',
    text: 'A quick look at how to create goals, habits and journals.',
  },
  {
    tab: 'Home',
    target: 'Goals',
    title: 'Your goals',
    text: 'Big things you want to achieve live in this tab.',
  },
  {
    tab: 'Goals',
    target: 'goals.new',
    title: 'Create a goal',
    text: 'Tap here, pick a category, name it and choose your days. AI writes the plan.',
  },
  {
    tab: 'Goals',
    target: 'Habits',
    title: 'Your habits',
    text: 'Things you want to stop, start or keep doing.',
  },
  {
    tab: 'Habits',
    target: 'habits.new',
    title: 'Create a habit',
    text: 'Tap here, name it and add your actions. Then check in every day.',
  },
  {
    tab: 'Habits',
    target: 'Journal',
    title: 'Your journal',
    text: 'Daily and weekly reflections are written here.',
  },
  {
    tab: 'Journal',
    target: 'journal.days',
    title: 'Write a journal',
    text: 'Pick a day, answer the prompts below and tap "Save journal".',
  },
  {
    tab: 'Home',
    target: 'profile',
    title: 'You are all set',
    text: 'To see this tour again, open your profile and tap "How to use Elevra".',
  },
];
