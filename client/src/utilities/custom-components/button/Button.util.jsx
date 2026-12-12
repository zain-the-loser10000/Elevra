/**
 * @file Button.util.jsx
 * @module utilities/custom-components/button/Button
 * @description Responsive button with customizable colors, border, radius, shadow, height,
 * icons and loading state. Every visual prop is optional; `style` and `textStyle` win over all.
 */

import React, { memo, useMemo } from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { theme } from '../../../styles/Themes';
import { useResponsive } from '../../custom-hooks/custom-responsive/useResponsive.hook';
import Loader from '../loader/Loader.util';

const c = theme.colors;

const Button = ({
  onPress,
  title,
  loading = false,
  disabled = false,
  width,
  backgroundColor,
  textColor,
  icon,
  iconColor,
  iconStyle,
  iconPosition = 'left',
  leftIcon,
  rightIcon,
  elevation = 'soft',
  shadowColor,
  borderRadius = theme.borderRadius.circle,
  borderColor,
  borderWidth,
  buttonHeight = 44,
  style,
  textStyle,
}) => {
  const { moderateScale: ms } = useResponsive();

  const inactive = disabled || loading;
  const bg = disabled ? c.gray : backgroundColor || c.primary;
  const color = disabled ? c.textMuted : textColor || c.white;

  const s = useMemo(
    () =>
      createStyles(ms, {
        width,
        bg,
        color,
        elevation,
        shadowColor,
        borderRadius,
        borderColor,
        borderWidth,
        disabled,
        buttonHeight,
      }),
    [
      ms,
      width,
      bg,
      color,
      elevation,
      shadowColor,
      borderRadius,
      borderColor,
      borderWidth,
      disabled,
      buttonHeight,
    ],
  );

  const renderIcon = source => {
    if (!source) return null;
    if (React.isValidElement(source)) return source;

    return (
      <Image
        source={source}
        resizeMode="contain"
        style={[s.icon, iconStyle, iconColor && { tintColor: iconColor }]}
      />
    );
  };

  const leading = leftIcon || (iconPosition === 'left' ? icon : null);
  const trailing = rightIcon || (iconPosition === 'right' ? icon : null);

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={inactive}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: inactive, busy: loading }}
      style={[s.button, style]}
    >
      {loading ? (
        <Loader
          color={color}
          size={Math.min(22, buttonHeight * 0.5)}
          scaleUtil={ms}
        />
      ) : (
        <View style={s.content}>
          {!!leading && (
            <View style={s.leadingIcon}>{renderIcon(leading)}</View>
          )}

          {!!title && (
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.8}
              style={[s.text, (leading || trailing) && s.iconText, textStyle]}
            >
              {title}
            </Text>
          )}

          {!!trailing && (
            <View style={s.trailingIcon}>{renderIcon(trailing)}</View>
          )}
        </View>
      )}
    </TouchableOpacity>
  );
};

// 'soft' is an iOS-style shadow tinted with the button's own color; any other value names a
// theme.elevation preset, and 'none' turns the shadow off.
const shadow = (elevation, color) =>
  elevation === 'soft'
    ? {
        shadowColor: color,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.35,
        shadowRadius: 10,
        elevation: 6,
      }
    : theme.elevation?.[elevation] || {};

export default memo(Button);

const createStyles = (
  ms,
  {
    width,
    bg,
    color,
    elevation,
    shadowColor,
    borderRadius,
    borderColor,
    borderWidth,
    disabled,
    buttonHeight,
  },
) =>
  StyleSheet.create({
    button: {
      width,
      height: ms(buttonHeight),
      paddingHorizontal: ms(16),
      borderRadius,
      backgroundColor: bg,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: borderWidth ?? (borderColor || bg === c.surface ? 1 : 0),
      borderColor: borderColor || c.border,
      ...(disabled || bg === 'transparent'
        ? {}
        : shadow(elevation, shadowColor || bg)),
    },

    content: {
      width: '100%',
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
    },

    text: {
      fontFamily: theme.typography.semiBold,
      fontSize: ms(theme.typography.fontSize.sm),
      lineHeight: ms(theme.typography.lineHeight.sm),
      color,
      textAlign: 'center',
      includeFontPadding: false,
      flexShrink: 1,
    },

    iconText: {
      paddingHorizontal: ms(20),
      marginLeft: ms(5),
    },

    icon: {
      width: ms(20),
      height: ms(20),
    },

    leadingIcon: {
      position: 'absolute',
      left: 0,
      alignItems: 'center',
      justifyContent: 'center',
    },

    trailingIcon: {
      position: 'absolute',
      right: 0,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
