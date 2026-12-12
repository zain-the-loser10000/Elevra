/**
 * @file DeleteAccount.jsx
 * @module screens/profile-screens/profile-subscreens/DeleteAccount
 * @description Permanently delete the account, after an explicit tick and a confirmation.
 */

import React, { useCallback, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { useDispatch } from 'react-redux';
import { deleteAccount } from '../../../redux/slices/Auth.slice';
import { theme } from '../../../styles/Themes';
import Checkbox from '../../../utilities/custom-components/checkbox/Checkbox.util';
import GradientButton from '../../../utilities/custom-components/gradient-button/GradientButton.util';
import CustomModal from '../../../utilities/custom-components/modal/Modal.util';
import { useToast } from '../../../utilities/custom-components/toast/Toast.util';
import SubscreenLayout from './SubscreenLayout';

const { colors, typography } = theme;

const TRASH = require('../../../assets/icons/trash.png');
const DANGER = [colors.coralLight, colors.error];
const DANGER_BUTTON = {
  icon: TRASH,
  gradient: DANGER,
  textColor: colors.white,
  iconColor: colors.white,
  glowColor: colors.errorTint,
};

const DeleteAccount = ({ navigation }) => {
  const dispatch = useDispatch();
  const toast = useToast();
  const [agreed, setAgreed] = useState(false);

  const [asking, setAsking] = useState(false);
  const ask = useCallback(() => setAsking(true), []);
  const keep = useCallback(() => setAsking(false), []);

  const submit = useCallback(async () => {
    try {
      const { message } = await dispatch(deleteAccount()).unwrap();
      toast.success(message);
      navigation.reset({ index: 0, routes: [{ name: 'Auth' }] });
    } catch (error) {
      // The toast would be hidden behind an open modal.
      setAsking(false);
      toast.error(error.message);
    }
  }, [dispatch, navigation, toast]);

  return (
    <SubscreenLayout
      title="Delete account"
      onBack={navigation.goBack}
      footer={
        <GradientButton
          {...DANGER_BUTTON}
          title="Delete my account"
          height={48}
          disabled={!agreed}
          onPress={ask}
        />
      }
    >
      <Text style={styles.text}>
        Your goals, habits, to-dos, journals and insights will be erased, and
        any subscription cancelled. This cannot be undone.
      </Text>
      <Checkbox
        checked={agreed}
        onChange={setAgreed}
        label="I understand this is permanent"
      />
      <CustomModal
        visible={asking}
        onClose={keep}
        icon={TRASH}
        iconColor={colors.error}
        iconBackground={colors.errorTint}
        title="Delete account?"
        message="Everything will be erased for good."
        confirmText="Yes, delete it"
        onConfirm={submit}
        confirmProps={DANGER_BUTTON}
        cancelText="Keep my account"
      />
    </SubscreenLayout>
  );
};

export default DeleteAccount;

const createStyles = () =>
  StyleSheet.create({
    text: {
      marginBottom: 18,
      color: colors.ink,
      fontFamily: typography.regular,
      fontSize: 14,
      lineHeight: 22,
    },
  });

const styles = createStyles();
