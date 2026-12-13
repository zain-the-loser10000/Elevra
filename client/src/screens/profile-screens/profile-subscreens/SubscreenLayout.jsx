/**
 * @file SubscreenLayout.jsx
 * @module screens/profile-screens/profile-subscreens/SubscreenLayout
 * @description Frame of every profile subscreen: back button, title, scrolling body and a footer
 * that stays above the keyboard. `top` stays put under the title; a new `scrollKey` starts the
 * body from the top again.
 */

import React from 'react';
import {
  Image,
  KeyboardAvoidingView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { theme } from '../../../styles/Themes';

const { colors, typography, tones } = theme;

const BACK = require('../../../assets/icons/back.png');

const SubscreenLayout = ({
  title,
  onBack,
  footer,
  top,
  scrollKey,
  background = tones.analytics.background,
  children,
}) => {
  const insets = useSafeAreaInsets();

  return (
    <KeyboardAvoidingView
      behavior="padding"
      style={[
        styles.screen,
        { paddingTop: insets.top, backgroundColor: background },
      ]}
    >
      <StatusBar barStyle="dark-content" />
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.back}
          onPress={onBack}
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <Image source={BACK} style={styles.backIcon} />
        </TouchableOpacity>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
      </View>
      {top}
      <ScrollView
        key={scrollKey}
        contentContainerStyle={styles.body}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {children}
      </ScrollView>
      <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
        {footer}
      </View>
    </KeyboardAvoidingView>
  );
};

export default SubscreenLayout;

const createStyles = () =>
  StyleSheet.create({
    screen: {
      flex: 1,
    },

    header: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
      paddingHorizontal: 20,
      paddingVertical: 12,
    },

    back: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.white,
    },

    backIcon: {
      width: 18,
      height: 18,
      tintColor: colors.ink,
    },

    title: {
      flex: 1,
      color: colors.ink,
      fontFamily: typography.bold,
      fontSize: 20,
    },

    body: {
      paddingHorizontal: 20,
      paddingTop: 12,
    },

    footer: {
      paddingHorizontal: 20,
      paddingTop: 8,
      gap: 10,
    },
  });

const styles = createStyles();
