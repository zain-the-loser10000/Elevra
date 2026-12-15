/**
 * @file LegalSheet.jsx
 * @module screens/legal-screens/LegalSheet
 * @description The Terms & Conditions or the Privacy Policy in a bottom sheet. `kind` is
 * 'terms', 'privacy', or null while closed.
 */

import React, { memo, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { theme } from '../../styles/Themes';
import CustomModal from '../../utilities/custom-components/modal/Modal.util';
import { LEGAL } from './legal.data';

const { colors, typography } = theme;

const LegalSheet = ({ kind, onClose }) => {
  const { height } = useWindowDimensions();
  // Keeps the text while the sheet slides away.
  const [shown, setShown] = useState(kind);
  if (kind && kind !== shown) setShown(kind);
  const page = LEGAL[shown];

  return (
    <CustomModal
      visible={!!kind}
      onClose={onClose}
      position="bottom"
      title={page?.title}
      message={page?.updated}
      confirmText="Close"
      onConfirm={onClose}
    >
      {page && (
        <ScrollView
          style={[styles.scroll, { maxHeight: height * 0.5 }]}
          showsVerticalScrollIndicator={false}
        >
          {page.sections.map(({ heading, body }) => (
            <View key={heading} style={styles.section}>
              <Text style={styles.heading}>{heading}</Text>
              {body.map(text => (
                <Text key={text} style={styles.text}>
                  {text}
                </Text>
              ))}
            </View>
          ))}
        </ScrollView>
      )}
    </CustomModal>
  );
};

export default memo(LegalSheet);

const createStyles = () =>
  StyleSheet.create({
    scroll: {
      marginTop: 14,
    },

    section: {
      marginBottom: 14,
      gap: 6,
    },

    heading: {
      color: colors.ink,
      fontFamily: typography.semiBold,
      fontSize: 14,
    },

    text: {
      color: colors.textMuted,
      fontFamily: typography.regular,
      fontSize: 13,
      lineHeight: 20,
    },
  });

const styles = createStyles();
