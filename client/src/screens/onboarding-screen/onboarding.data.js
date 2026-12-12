/**
 * @file onboarding.data.js
 * @module screens/onboarding-screen/onboarding.data
 * @description The slides of the first-run tour. Each one introduces a part of Elevra with its
 * own Lottie animation; `accent` tints the glow behind the animation and the slide's tag.
 */

import { theme } from '../../styles/Themes';

const { colors, tones } = theme;

export const SLIDES = [
  {
    key: 'welcome',
    tag: 'Welcome',
    title: 'Your AI wellness companion',
    description:
      'Goals, habits, to-dos and journals in one calm place, with AI that shows you what is really working.',
    accent: colors.goldInk,
    background: tones.auth.ground,
    animation: require('../../assets/lottie/welcome.json'),
  },
  {
    key: 'goals',
    tag: 'Goals',
    title: 'Turn goals into a roadmap',
    description:
      'Pick a category and a timeline, and AI drafts the step-by-step roadmap that makes big goals doable.',
    accent: colors.primaryLight,
    background: colors.surfaceAlt,
    animation: require('../../assets/lottie/goals.json'),
  },
  {
    key: 'habits',
    tag: 'Habits',
    title: 'Habits that actually stick',
    description:
      'Choose what to stop, start and continue, then keep your streak alive with daily check-ins and reminders.',
    accent: colors.teal,
    background: tones.habits.background,
    animation: require('../../assets/lottie/habits.json'),
  },
  {
    key: 'todos',
    tag: 'To-dos',
    title: 'Make every day count',
    description:
      'Plan daily and goal to-dos, focus with a countdown timer, and let unfinished tasks roll over to today.',
    accent: colors.goldInk,
    background: tones.todos.background,
    animation: require('../../assets/lottie/todos.json'),
  },
  {
    key: 'journals',
    tag: 'Journals',
    title: 'Write it out, feel lighter',
    description:
      'Capture your mood, tags and photos while AI reads the feelings behind your words.',
    accent: colors.plum,
    background: tones.journals.background,
    animation: require('../../assets/lottie/journals.json'),
  },
  {
    key: 'insights',
    tag: 'Insights',
    title: 'See your patterns',
    description:
      'AI connects your goals, habits, to-dos and journals into clear insights on what moves you forward.',
    accent: colors.coral,
    background: tones.analytics.background,
    animation: require('../../assets/lottie/analytics.json'),
  },
];
