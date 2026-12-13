/**
 * @file AuthNavigator.jsx
 * @module navigation/AuthNavigator
 * @description Log in / sign up (one screen), password reset and account recovery.
 */

import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import Auth from '../screens/auth-screen/Auth';
import ForgotPassword from '../screens/auth-screen/ForgotPassword';
import IdentityCheck from '../screens/auth-screen/IdentityCheck';
import RecoverAccount from '../screens/auth-screen/RecoverAccount';
import ResetPassword from '../screens/auth-screen/ResetPassword';
import VerifyOtp from '../screens/auth-screen/VerifyOtp';
import { theme } from '../styles/Themes';

const Stack = createNativeStackNavigator();
const options = {
  headerShown: false,
  animation: 'ios_from_right',
  contentStyle: { backgroundColor: theme.tones.auth.ground },
};

const AuthNavigator = () => (
  <Stack.Navigator screenOptions={options}>
    <Stack.Screen name="AuthHome" component={Auth} />
    <Stack.Screen name="ForgotPassword" component={ForgotPassword} />
    <Stack.Screen name="VerifyOtp" component={VerifyOtp} />
    <Stack.Screen name="ResetPassword" component={ResetPassword} />
    <Stack.Screen name="RecoverAccount" component={RecoverAccount} />
    <Stack.Screen name="IdentityCheck" component={IdentityCheck} />
  </Stack.Navigator>
);

export default AuthNavigator;
