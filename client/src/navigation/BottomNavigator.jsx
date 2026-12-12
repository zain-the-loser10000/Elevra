/**
 * @file BottomNavigator.jsx
 * @module navigation/BottomNavigator
 * @description The signed-in tabs, drawn with the custom BottomTabBar.
 */

import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import BottomTabBar from './BottomTabBar';
import Journals from '../screens/journal-screens/Journals';
import Main from '../screens/main-screen/Main';
import Profile from '../screens/profile-screens/Profile';
import { theme } from '../styles/Themes';

const ICONS = {
  Home: require('../assets/navigator-icons/home.png'),
  Habits: require('../assets/navigator-icons/habits.png'),
  Tasks: require('../assets/navigator-icons/tasks.png'),
  Journal: require('../assets/navigator-icons/journal.png'),
  Profile: require('../assets/navigator-icons/profile.png'),
};

const { tones } = theme;
const SCREENS = { Journal: Journals, Profile };
const BACKGROUNDS = {
  Home: tones.auth.ground,
  Habits: tones.habits.background,
  Tasks: tones.todos.background,
  Journal: tones.journals.background,
  Profile: tones.analytics.background,
};

const Tab = createBottomTabNavigator();
const options = {
  headerShown: false,
  animation: 'shift',
};
const renderTabBar = props => <BottomTabBar {...props} icons={ICONS} />;

const BottomNavigator = () => (
  <Tab.Navigator tabBar={renderTabBar} screenOptions={options}>
    {Object.keys(ICONS).map(name => (
      <Tab.Screen
        key={name}
        name={name}
        component={SCREENS[name] ?? Main}
        options={{ sceneStyle: { backgroundColor: BACKGROUNDS[name] } }}
      />
    ))}
  </Tab.Navigator>
);

export default BottomNavigator;
