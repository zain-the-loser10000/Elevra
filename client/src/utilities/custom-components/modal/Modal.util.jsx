/**
 * @file Modal.util.jsx
 * @module utilities/custom-components/modal/Modal
 * @description Animated popup, centred or as a bottom sheet. Text, icon, colors, buttons, styles
 * and extra content are all props. An async `onConfirm` shows the loader and locks the modal
 * until it settles.
 */

import React, { memo, useEffect, useState } from 'react';
import {
  Animated,
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  useAnimatedValue,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { theme } from '../../../styles/Themes';
import Button from '../button/Button.util';
import GradientButton from '../gradient-button/GradientButton.util';

const { colors, typography } = theme;

const CustomModal = ({
  visible,
  onClose,
  position = 'center',
  dismissable = true,
  icon,
  iconColor = colors.goldInk,
  iconBackground = colors.surfaceAlt,
  title,
  message,
  children,
  confirmText,
  onConfirm,
  confirmProps,
  cancelText,
  cancelProps,
  backdropColor = 'rgba(10, 38, 25, 0.45)',
  style,
  titleStyle,
  messageStyle,
}) => {
  const insets = useSafeAreaInsets();
  const progress = useAnimatedValue(0);
  const [mounted, setMounted] = useState(visible);
  const [busy, setBusy] = useState(false);
  const sheet = position === 'bottom';

  if (visible && !mounted) setMounted(true);

  useEffect(() => {
    Animated.spring(progress, {
      toValue: visible ? 1 : 0,
      friction: 8,
      tension: 80,
      overshootClamping: !visible,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished && !visible) setMounted(false);
    });
  }, [visible, progress]);

  const close = () => {
    if (dismissable && !busy) onClose();
  };

  const confirm = async () => {
    setBusy(true);
    try {
      await onConfirm();
    } finally {
      setBusy(false);
    }
  };

  const cardMotion = {
    opacity: progress,
    transform: sheet
      ? [
          {
            translateY: progress.interpolate({
              inputRange: [0, 1],
              outputRange: [320, 0],
            }),
          },
        ]
      : [
          {
            scale: progress.interpolate({
              inputRange: [0, 1],
              outputRange: [0.85, 1],
            }),
          },
        ],
  };

  return (
    <Modal
      visible={mounted}
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={close}
    >
      <View style={[styles.root, sheet ? styles.bottom : styles.center]}>
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: progress }]}>
          <Pressable
            style={[styles.backdrop, { backgroundColor: backdropColor }]}
            onPress={close}
            accessibilityLabel="Close"
          />
        </Animated.View>
        <Animated.View
          accessibilityViewIsModal
          style={[
            styles.card,
            sheet && [styles.sheet, { paddingBottom: insets.bottom + 16 }],
            style,
            cardMotion,
          ]}
        >
          {!!icon && (
            <View style={[styles.iconBox, { backgroundColor: iconBackground }]}>
              <Image
                source={icon}
                style={[styles.icon, { tintColor: iconColor }]}
              />
            </View>
          )}
          {!!title && <Text style={[styles.title, titleStyle]}>{title}</Text>}
          {!!message && (
            <Text style={[styles.message, messageStyle]}>{message}</Text>
          )}
          {children}
          {!!confirmText && (
            <GradientButton
              height={48}
              shine={false}
              {...confirmProps}
              title={confirmText}
              loading={busy}
              onPress={confirm}
              style={[styles.confirm, confirmProps?.style]}
            />
          )}
          {!!cancelText && (
            <Button
              backgroundColor="transparent"
              textColor={colors.textMuted}
              {...cancelProps}
              title={cancelText}
              disabled={busy}
              onPress={onClose}
              style={[styles.cancel, cancelProps?.style]}
            />
          )}
        </Animated.View>
      </View>
    </Modal>
  );
};

export default memo(CustomModal);

const createStyles = () =>
  StyleSheet.create({
    root: {
      flex: 1,
    },

    center: {
      justifyContent: 'center',
      padding: 28,
    },

    bottom: {
      justifyContent: 'flex-end',
    },

    backdrop: {
      flex: 1,
    },

    card: {
      width: '100%',
      maxWidth: 420,
      alignSelf: 'center',
      padding: 22,
      borderRadius: 28,
      backgroundColor: colors.white,
    },

    sheet: {
      borderBottomLeftRadius: 0,
      borderBottomRightRadius: 0,
    },

    iconBox: {
      alignSelf: 'center',
      width: 64,
      height: 64,
      borderRadius: 32,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 14,
    },

    icon: {
      width: 28,
      height: 28,
    },

    title: {
      textAlign: 'center',
      color: colors.ink,
      fontFamily: typography.bold,
      fontSize: 19,
    },

    message: {
      marginTop: 6,
      textAlign: 'center',
      color: colors.textMuted,
      fontFamily: typography.regular,
      fontSize: 13,
      lineHeight: 20,
    },

    confirm: {
      marginTop: 20,
    },

    cancel: {
      marginTop: 6,
    },
  });

const styles = createStyles();
