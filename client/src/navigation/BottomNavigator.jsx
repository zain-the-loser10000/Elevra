/**
 * @file BottomNavigator.jsx
 * @module navigation/BottomNavigator
 * @description The signed-in tabs, drawn with the custom BottomTabBar.
 */

import React, { useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSelector } from 'react-redux';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import BottomTabBar from './BottomTabBar';
import Tour from '../screens/guide-screen/Tour';
import { useTabData } from './tabBadges';
import Goals from '../screens/goal-screens/Goals';
import Habits from '../screens/habit-screens/Habits';
import Home from '../screens/home-screen/Home';
import Journals from '../screens/journal-screens/Journals';
import Profile from '../screens/profile-screens/Profile';
import Tasks from '../screens/task-screens/Tasks';
import { useReminderTaps } from '../utilities/custom-hooks/custom-notifications/useNotifications.hook';
import { theme } from '../styles/Themes';

// Bar order: two tabs, Home (the logo) in the middle, two tabs. Profile opens from Home's avatar.
const TABS = ['Goals', 'Habits', 'Home', 'Tasks', 'Journal', 'Profile'];
const ICONS = {
  Goals: require('../assets/navigator-icons/goals.png'),
  Habits: require('../assets/navigator-icons/habits.png'),
  Tasks: require('../assets/navigator-icons/tasks.png'),
  Journal: require('../assets/navigator-icons/journal.png'),
};

const { tones } = theme;
const SCREENS = {
  Goals,
  Habits,
  Home,
  Tasks,
  Journal: Journals,
  Profile,
};
const BACKGROUNDS = {
  Home: tones.auth.ground,
  Goals: tones.goals.background,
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

const BottomNavigator = ({ navigation }) => {
  const area = useRef(null);
  useReminderTaps(navigation);
  useTabData();

  // A brand new account is shown around once; Profile can ask for it again.
  const touring = useSelector(
    state =>
      Boolean(state.app.guideFor) &&
      state.app.guideFor === state.auth.user?.email?.toLowerCase(),
  );

  return (
    <View ref={area} style={styles.fill} collapsable={false}>
      <Tab.Navigator
        initialRouteName="Home"
        backBehavior="initialRoute"
        tabBar={renderTabBar}
        screenOptions={options}
      >
        {TABS.map(name => (
          <Tab.Screen
            key={name}
            name={name}
            component={SCREENS[name]}
            options={{ sceneStyle: { backgroundColor: BACKGROUNDS[name] } }}
          />
        ))}
      </Tab.Navigator>
      {touring && <Tour navigation={navigation} area={area} />}
    </View>
  );
};

export default BottomNavigator;

const createStyles = () =>
  StyleSheet.create({
    fill: {
      flex: 1,
    },
  });

const styles = createStyles();
