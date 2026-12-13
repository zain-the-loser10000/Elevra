import reducer, {
  goalDone,
  loadTodos,
  toggleTodo,
} from '../src/redux/slices/Todo.slice';
import { daysLate } from '../src/screens/task-screens/todo.utils';

test('a tick shows at once and is undone when the server refuses', () => {
  const arg = { id: 't', isCompleted: true };
  let state = reducer(undefined, {
    type: loadTodos.fulfilled.type,
    payload: { allTodos: [{ _id: 't', isCompleted: false }] },
  });
  state = reducer(state, toggleTodo.pending('1', arg));
  expect(state.list[0].isCompleted).toBe(true);
  state = reducer(state, toggleTodo.rejected(null, '1', arg));
  expect(state.list[0].isCompleted).toBe(false);
});

test('an open task from an earlier day is outstanding', () => {
  const todo = {
    originalTargetDate: '2026-12-11T00:00:00.000Z',
    isCompleted: false,
  };
  expect(daysLate(todo, '2026-12-13')).toBe(2);
  expect(daysLate(todo, '2026-12-11')).toBe(0);
  expect(daysLate({ ...todo, isCompleted: true }, '2026-12-13')).toBe(0);
});

test('a goal is done once none of its steps is open', () => {
  const list = [
    { goalId: 'a', isCompleted: true },
    { goalId: 'b', isCompleted: false },
    { goalId: null, isCompleted: false },
  ];
  expect(goalDone(list, 'a')).toBe(true);
  expect(goalDone(list, 'b')).toBe(false);
});
