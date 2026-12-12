/**
 * @file Main.jsx
 * @module screens/main-screen/Main
 * @description Placeholder for every tab until its screen is built.
 */

import React from 'react';
import { StatusBar, StyleSheet, Text, View } from 'react-native';
import { theme } from '../../styles/Themes';

const { colors, typography } = theme;

const Main = ({ route }) => (
  <View style={styles.screen}>
    <StatusBar barStyle="dark-content" />
    <Text style={styles.text}>{route.name}</Text>
  </View>
);

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },

  text: {
    color: colors.ink,
    fontFamily: typography.bold,
    fontSize: 24,
  },
});

export default Main;
