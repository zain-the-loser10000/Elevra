import {
  changesFrom,
  fromGoal,
  toBody,
} from '../src/screens/goal-screens/goal.utils';

const WEEKDAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'];
const goal = {
  category: 'FITNESS',
  title: 'Run 5k',
  description: '',
  isAiAssistedDescription: false,
  timelineType: '1_month',
  endDate: '2027-01-13T00:00:00.000Z',
  selectedDays: ['monday', 'friday'],
  dailyCommitment: '30m',
  reminderTimes: ['09:00'],
};

test('an untouched goal has nothing to save', () => {
  const body = toBody(fromGoal(goal), WEEKDAYS);
  expect(changesFrom(body, body)).toEqual({});
});

test('only the edited fields are sent, in a fixed order', () => {
  const answers = fromGoal(goal);
  const edited = toBody(
    {
      ...answers,
      title: ' Run 10k ',
      days: ['friday', 'monday', 'wednesday'],
      times: ['18:00', '09:00'],
    },
    WEEKDAYS,
  );
  expect(changesFrom(edited, toBody(answers, WEEKDAYS))).toEqual({
    title: 'Run 10k',
    selectedDays: ['monday', 'wednesday', 'friday'],
    reminderTimes: ['09:00', '18:00'],
  });
});
