/**
 * @format
 */

import React from 'react';
import { Dimensions } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import LottieView from 'lottie-react-native';
import { Provider } from 'react-redux';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import store from '../src/redux/store/Store.store';
import Onboarding from '../src/screens/onboarding-screen/Onboarding';
import { SLIDES } from '../src/screens/onboarding-screen/onboarding.data';

// The animations and the pill run on timers that must not outlive the test.
jest.useFakeTimers();

// The real player is a native view; this one just records what it is asked to play.
const mockPlay = jest.fn();
jest.mock('lottie-react-native', () => {
  const mockReact = require('react');

  return mockReact.forwardRef((props, ref) => {
    mockReact.useImperativeHandle(ref, () => ({ play: mockPlay }));
    return mockReact.createElement('LottiePlayer', props);
  });
});

beforeEach(() => mockPlay.mockClear());

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

const WIDTH = Dimensions.get('window').width;

const scrollEvent = (x, layoutWidth = WIDTH) => ({
  nativeEvent: {
    contentOffset: { x, y: 0 },
    layoutMeasurement: { width: layoutWidth, height: 800 },
  },
});

// The host scroll view, whose `onScroll` runs our listener.
const pagerOf = tree =>
  tree.root
    .findAll(
      node =>
        node.props.pagingEnabled && typeof node.props.onScroll === 'function',
    )
    .pop();

const mockReplace = jest.fn();

const render = async () => {
  let tree;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(
      <Provider store={store}>
        <SafeAreaProvider initialMetrics={metrics}>
          <Onboarding navigation={{ replace: mockReplace }} />
        </SafeAreaProvider>
      </Provider>,
    );
  });
  return tree;
};

const textsOf = tree =>
  tree.root
    .findAll(node => node.type === 'Text')
    .map(node => [].concat(node.props.children).join(''));

describe('Onboarding', () => {
  test('introduces every part of the app', async () => {
    const tree = await render();
    const texts = textsOf(tree);

    SLIDES.forEach(slide => {
      expect(texts).toContain(slide.title);
      expect(texts).toContain(slide.description);
    });
    expect(texts).toContain('Skip');
    expect(texts).toContain('Next');

    await ReactTestRenderer.act(() => tree.unmount());
  });

  test('every animation carries the idle loop the player relies on', () => {
    SLIDES.forEach(({ animation }) => {
      const idle = animation.markers.find(marker => marker.cm === 'idle');

      expect(idle).toBeDefined();
      expect(idle.tm).toBeGreaterThan(0);
      expect(idle.tm + idle.dr).toBeLessThanOrEqual(animation.op);
    });
  });

  test('plays the intro of the slide in view, then loops its idle part', async () => {
    const tree = await render();
    const [first] = SLIDES;
    const idle = first.animation.markers.find(marker => marker.cm === 'idle');

    expect(mockPlay).toHaveBeenCalledTimes(1);
    expect(mockPlay).toHaveBeenLastCalledWith(0, idle.tm);

    const players = tree.root.findAllByType(LottieView);
    expect(players).toHaveLength(SLIDES.length);

    await ReactTestRenderer.act(() =>
      players[0].props.onAnimationFinish(false),
    );
    expect(mockPlay).toHaveBeenLastCalledWith(idle.tm, idle.tm + idle.dr);

    await ReactTestRenderer.act(() => tree.unmount());
  });

  test('starts the intro of the slide the pager comes to', async () => {
    const tree = await render();
    const idle = SLIDES[2].animation.markers.find(
      marker => marker.cm === 'idle',
    );

    await ReactTestRenderer.act(() =>
      pagerOf(tree).props.onScroll(scrollEvent(WIDTH * 2)),
    );

    expect(mockPlay).toHaveBeenLastCalledWith(0, idle.tm);

    await ReactTestRenderer.act(() => tree.unmount());
  });

  test('ignores scroll events measured at another width, as happens mid-rotation', async () => {
    const tree = await render();
    mockPlay.mockClear();

    await ReactTestRenderer.act(() =>
      pagerOf(tree).props.onScroll(scrollEvent(WIDTH * 4, WIDTH * 2)),
    );

    expect(mockPlay).not.toHaveBeenCalled();

    await ReactTestRenderer.act(() => tree.unmount());
  });

  test('the buttons respond without errors', async () => {
    const tree = await render();
    const press = label =>
      tree.root
        .findAll(
          node =>
            node.props.accessibilityLabel === label &&
            typeof node.props.onPress === 'function',
        )[0]
        .props.onPress();

    await ReactTestRenderer.act(() => press('Next'));
    await ReactTestRenderer.act(() => press('Skip'));
    await ReactTestRenderer.act(() => tree.unmount());
  });

  test('finishing the tour remembers it and opens Auth', async () => {
    const tree = await render();

    await ReactTestRenderer.act(() =>
      pagerOf(tree).props.onScroll(scrollEvent(WIDTH * (SLIDES.length - 1))),
    );
    await ReactTestRenderer.act(() =>
      tree.root
        .findAll(
          node =>
            node.props.accessibilityLabel === 'Get started' &&
            typeof node.props.onPress === 'function',
        )[0]
        .props.onPress(),
    );

    expect(mockReplace).toHaveBeenCalledWith('Auth');
    expect(store.getState().app.onboardingSeen).toBe(true);

    await ReactTestRenderer.act(() => tree.unmount());
  });
});
