/**
 * @file AppNavigator.jsx
 * @module navigation/AppNavigator
 * @description Root native stack. Add new screens here.
 */

import React, { useEffect } from 'react';
import { useNavigation } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { onUpgradeRequired } from '../redux/util/Request.util';
import AuthNavigator from './AuthNavigator';
import BottomNavigator from './BottomNavigator';
import EditProfile from '../screens/profile-screens/profile-subscreens/EditProfile';
import ChangePassword from '../screens/profile-screens/profile-subscreens/ChangePassword';
import VerifyEmail from '../screens/profile-screens/profile-subscreens/VerifyEmail';
import Subscription from '../screens/profile-screens/profile-subscreens/Subscription';
import DeleteAccount from '../screens/profile-screens/profile-subscreens/DeleteAccount';
import CreateGoal from '../screens/goal-screens/CreateGoal';
import EditGoal from '../screens/goal-screens/EditGoal';
import GoalDetail from '../screens/goal-screens/GoalDetail';
import HabitDetail from '../screens/habit-screens/HabitDetail';
import HabitForm from '../screens/habit-screens/HabitForm';
import Onboarding from '../screens/onboarding-screen/Onboarding';
import Splash from '../screens/splash-screen/Splash';

const Stack = createNativeStackNavigator();
const fade = { animation: 'fade', gestureEnabled: false };
const push = { animation: 'ios_from_right' };

const AppNavigator = () => {
  const navigation = useNavigation();

  useEffect(
    () => onUpgradeRequired(() => navigation.navigate('Subscription')),
    [navigation],
  );

  return (
    <Stack.Navigator
      initialRouteName="Splash"
      screenOptions={{ headerShown: false }}
    >
      <Stack.Screen name="Splash" component={Splash} />
      <Stack.Screen name="Onboarding" component={Onboarding} options={fade} />
      <Stack.Screen name="Auth" component={AuthNavigator} options={fade} />
      <Stack.Screen name="Main" component={BottomNavigator} options={fade} />
      <Stack.Screen name="EditProfile" component={EditProfile} options={push} />
      <Stack.Screen
        name="ChangePassword"
        component={ChangePassword}
        options={push}
      />
      <Stack.Screen name="VerifyEmail" component={VerifyEmail} options={push} />
      <Stack.Screen
        name="Subscription"
        component={Subscription}
        options={push}
      />
      <Stack.Screen
        name="DeleteAccount"
        component={DeleteAccount}
        options={push}
      />
      <Stack.Screen name="GoalDetail" component={GoalDetail} options={push} />
      <Stack.Screen name="CreateGoal" component={CreateGoal} options={push} />
      <Stack.Screen name="EditGoal" component={EditGoal} options={push} />
      <Stack.Screen name="HabitDetail" component={HabitDetail} options={push} />
      <Stack.Screen name="HabitForm" component={HabitForm} options={push} />
    </Stack.Navigator>
  );
};

export default AppNavigator;
