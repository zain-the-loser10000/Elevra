/**
 * @file DeleteAccount.jsx
 * @module screens/profile-screens/profile-subscreens/DeleteAccount
 * @description Delete the account, after an explicit tick and a confirmation. It can be recovered
 * within 30 days by an identity check; the recovery screen opens right away.
 */

import React, { useCallback, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { useDispatch } from 'react-redux';
import { RECOVERY_RESET } from '../../../navigation/recovery';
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
      navigation.reset(RECOVERY_RESET);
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
        Your account is deleted and any subscription stops renewing. You have 30
        days to recover it with a video selfie and a government ID, and it comes
        back 24 hours after that check. After 30 days your goals, habits,
        to-dos, journals and insights are erased for good.
      </Text>
      <Checkbox
        checked={agreed}
        onChange={setAgreed}
        label="I understand what gets deleted"
      />
      <CustomModal
        visible={asking}
        onClose={keep}
        icon={TRASH}
        iconColor={colors.error}
        iconBackground={colors.errorTint}
        title="Delete account?"
        message="You can appeal to recover it for 30 days."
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
