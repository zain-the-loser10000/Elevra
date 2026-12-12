/**
 * @file EditProfile.jsx
 * @module screens/profile-screens/profile-subscreens/EditProfile
 * @description Change the name shown on the profile.
 */

import React, { useCallback, useState } from 'react';
import { Keyboard } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { selectUser, updateProfile } from '../../../redux/slices/Auth.slice';
import InputField from '../../../utilities/custom-components/input-field/InputField.util';
import { useToast } from '../../../utilities/custom-components/toast/Toast.util';
import {
  useForm,
  validateFullName,
} from '../../../utilities/custom-components/validation/Validation.util';
import SubmitButton from '../../auth-screen/SubmitButton';
import SubscreenLayout from './SubscreenLayout';

const USER = require('../../../assets/icons/user.png');
const CHECK = require('../../../assets/icons/check.png');
const RULES = { fullName: validateFullName };

const EditProfile = ({ navigation }) => {
  const dispatch = useDispatch();
  const toast = useToast();
  const user = useSelector(selectUser);
  const [initial] = useState(() => ({ fullName: user?.fullName ?? '' }));
  const { values, errors, attempt, change, blur, validate } = useForm(
    initial,
    RULES,
  );

  const submit = useCallback(async () => {
    const form = validate();
    if (!form) return;
    Keyboard.dismiss();
    try {
      const { message } = await dispatch(
        updateProfile({ fullName: form.fullName.trim() }),
      ).unwrap();
      toast.success(message);
      navigation.goBack();
    } catch (error) {
      toast.error(error.message);
    }
  }, [dispatch, navigation, toast, validate]);

  return (
    <SubscreenLayout
      title="Edit profile"
      onBack={navigation.goBack}
      footer={
        <SubmitButton title="Save changes" icon={CHECK} onPress={submit} />
      }
    >
      <InputField
        label="Full name"
        leftIcon={USER}
        value={values.fullName}
        valid={!validateFullName(values.fullName)}
        error={errors.fullName}
        attempt={attempt}
        onChangeText={change.fullName}
        onBlur={blur.fullName}
        autoCapitalize="words"
        autoComplete="name"
        returnKeyType="done"
        onSubmitEditing={submit}
      />
    </SubscreenLayout>
  );
};

export default EditProfile;
