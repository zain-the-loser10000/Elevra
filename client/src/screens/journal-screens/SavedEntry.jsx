/**
 * @file SavedEntry.jsx
 * @module screens/journal-screens/SavedEntry
 * @description A saved day or week. It is final, so its cards are read-only.
 */

import React from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import TextArea from '../../utilities/custom-components/text-area/TextArea.util';

const SavedEntry = ({ entry, fields }) => (
  <ScrollView
    contentContainerStyle={styles.content}
    showsVerticalScrollIndicator={false}
  >
    {fields.map(([name, label]) => (
      <TextArea key={name} label={label} value={entry[name]} editable={false} />
    ))}
  </ScrollView>
);

export default SavedEntry;

const createStyles = () =>
  StyleSheet.create({
    content: {
      paddingHorizontal: 20,
      paddingBottom: 8,
      gap: 12,
    },
  });

const styles = createStyles();
