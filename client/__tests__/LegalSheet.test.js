import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import LegalSheet from '../src/screens/legal-screens/LegalSheet';
import { LEGAL, LEGAL_LINKS } from '../src/screens/legal-screens/legal.data';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const texts = root =>
  root.findAllByType('Text').map(node => [node.props.children].flat().join(''));

test('every link on the sign up row opens a policy', () => {
  expect(Object.values(LEGAL_LINKS).sort()).toEqual(Object.keys(LEGAL).sort());
});

test.each(Object.keys(LEGAL))(
  'the %s sheet shows its title and text',
  async kind => {
    let tree;
    await ReactTestRenderer.act(() => {
      tree = ReactTestRenderer.create(
        <LegalSheet kind={kind} onClose={() => {}} />,
      );
    });
    const all = texts(tree.root);
    expect(all).toContain(LEGAL[kind].title);
    expect(all).toContain(LEGAL[kind].sections[0].heading);
  },
);
