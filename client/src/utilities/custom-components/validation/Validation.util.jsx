/**
 * @file Validation.util.jsx
 * @module utilities/custom-components/validation/Validation
 * @description Field rules for the auth forms (the same rules as the server), the `useForm` hook
 * that applies them and the live password checklist.
 *
 * A rule is `(value, values) => message`, where '' means the value is fine.
 */

import React, {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Animated,
  StyleSheet,
  Text,
  View,
  useAnimatedValue,
} from 'react-native';
import { theme } from '../../../styles/Themes';

const { colors, typography, tones } = theme;
const tone = tones.auth;

const SPARKLE = require('../../../assets/icons/sparkle.png');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const OTP_REGEX = /^[0-9A-Za-z]{6}$/;

export const PASSWORD_RULES = [
  { label: '8+ characters', test: v => v.length >= 8 && v.length <= 64 },
  { label: 'Uppercase letter', test: v => /[A-Z]/.test(v) },
  { label: 'Lowercase letter', test: v => /[a-z]/.test(v) },
  { label: 'Number', test: v => /\d/.test(v) },
  { label: 'Symbol', test: v => /[\W_]/.test(v) },
];

export const validateFullName = value => {
  const name = value.trim().replace(/\s+/g, ' ');
  if (!name) return 'Please enter your full name.';
  return name.length < 3 || name.length > 80
    ? 'Full name must be 3-80 characters.'
    : '';
};

export const validateEmail = value => {
  const email = value.trim();
  if (!email) return 'Please enter your email.';
  return email.length <= 254 && EMAIL_REGEX.test(email)
    ? ''
    : 'Please enter a valid email address.';
};

/** For signing in: only the server knows whether an existing password is right. */
export const validateLoginPassword = value =>
  value ? '' : 'Please enter your password.';

export const validateNewPassword = value => {
  if (!value) return 'Please enter a password.';
  return PASSWORD_RULES.every(rule => rule.test(value))
    ? ''
    : 'Password does not meet all the rules.';
};

export const validateConfirmPassword = (value, values) => {
  if (!value) return 'Please confirm your password.';
  return value === values.password ? '' : 'Passwords do not match.';
};

export const validateTerms = accepted =>
  accepted ? '' : 'Please accept the terms to continue.';

export const validateOtp = code =>
  OTP_REGEX.test(code) ? '' : 'Enter the 6-character code from your email.';

// Fields without a rule (say, hidden by the current form mode) always pass.
const check = (rules, names, values) =>
  Object.fromEntries(
    names.map(name => [name, rules[name]?.(values[name], values) ?? '']),
  );

/**
 * Form state for `initialValues`, checked against `rules` (both defined outside the component;
 * `rules` may switch between such objects, as a form changes mode). Errors appear when a field is
 * left or the form is submitted, and then update while typing. `change.x`, `blur.x`, `validate`,
 * `getValues`, `reset` and `clearErrors` keep their identity, so memoized fields only re-render
 * when their own value or error changes.
 */
export const useForm = (initialValues, rules) => {
  const [form, setForm] = useState(() => ({
    values: initialValues,
    errors: {},
    attempt: 0,
  }));
  const latest = useRef(initialValues);
  const ruleSet = useRef(rules);

  useEffect(() => {
    latest.current = form.values;
  }, [form.values]);

  useEffect(() => {
    ruleSet.current = rules;
  }, [rules]);

  const handlers = useMemo(() => {
    const names = Object.keys(initialValues);

    const change = name => value =>
      setForm(prev => {
        if (prev.values[name] === value) return prev;
        const values = { ...prev.values, [name]: value };
        const shown = Object.keys(prev.errors).filter(key => prev.errors[key]);
        const errors = {
          ...prev.errors,
          ...check(ruleSet.current, shown, values),
        };
        return { ...prev, values, errors };
      });

    const blur = name => () =>
      setForm(prev =>
        prev.values[name]
          ? {
              ...prev,
              errors: {
                ...prev.errors,
                ...check(ruleSet.current, [name], prev.values),
              },
            }
          : prev,
      );

    return {
      change: Object.fromEntries(names.map(name => [name, change(name)])),
      blur: Object.fromEntries(names.map(name => [name, blur(name)])),
    };
  }, [initialValues]);

  const getValues = useCallback(() => latest.current, []);

  /** Checks every field: returns the values when all pass, otherwise null. */
  const validate = useCallback(() => {
    const values = latest.current;
    const errors = check(ruleSet.current, Object.keys(ruleSet.current), values);
    setForm(prev => ({ ...prev, errors, attempt: prev.attempt + 1 }));
    return Object.values(errors).some(Boolean) ? null : values;
  }, []);

  /** Back to the initial values, with `values` (say, an email to keep) laid over them. */
  const reset = useCallback(
    values =>
      setForm({
        values: { ...initialValues, ...values },
        errors: {},
        attempt: 0,
      }),
    [initialValues],
  );

  const clearErrors = useCallback(
    () =>
      setForm(prev =>
        prev.attempt || Object.values(prev.errors).some(Boolean)
          ? { ...prev, errors: {}, attempt: 0 }
          : prev,
      ),
    [],
  );

  return { ...form, ...handlers, getValues, validate, reset, clearErrors };
};

const Rule = memo(({ label, met }) => {
  const pop = useAnimatedValue(met ? 1 : 0);

  useEffect(() => {
    Animated.spring(pop, {
      toValue: met ? 1 : 0,
      friction: 4,
      tension: 120,
      useNativeDriver: true,
    }).start();
  }, [pop, met]);

  const motion = useMemo(
    () => ({
      star: {
        opacity: pop.interpolate({
          inputRange: [0, 0.3],
          outputRange: [0, 1],
          extrapolate: 'clamp',
        }),
        transform: [
          { scale: pop },
          {
            rotate: pop.interpolate({
              inputRange: [0, 1],
              outputRange: ['-90deg', '0deg'],
            }),
          },
        ],
      },
    }),
    [pop],
  );

  return (
    <View style={styles.rule}>
      <View style={styles.bullet}>
        <View style={styles.dot} />
        <Animated.Image source={SPARKLE} style={[styles.star, motion.star]} />
      </View>
      <Text style={[styles.label, met && styles.labelMet]}>{label}</Text>
    </View>
  );
});

const LEVELS = [
  { label: 'Weak', color: tone.error },
  { label: 'Fair', color: colors.goldDeep },
  { label: 'Good', color: colors.tealLight },
  { label: 'Strong', color: tone.success },
];

const Segment = memo(({ on, color }) => {
  const grow = useAnimatedValue(on ? 1 : 0);

  useEffect(() => {
    Animated.spring(grow, {
      toValue: on ? 1 : 0,
      friction: 7,
      tension: 90,
      useNativeDriver: true,
    }).start();
  }, [grow, on]);

  return (
    <View style={styles.segment}>
      <Animated.View
        style={[
          styles.segmentFill,
          { backgroundColor: color, transform: [{ scaleX: grow }] },
        ]}
      />
    </View>
  );
});

/** Strength meter (one segment per rule met) plus the rules, each starring as it is met. */
export const PasswordChecklist = memo(({ value }) => {
  const met = PASSWORD_RULES.filter(rule => rule.test(value)).length;
  const level = LEVELS[Math.max(0, met - 2)];

  return (
    <View style={styles.card}>
      <View style={styles.meter}>
        <View style={styles.segments}>
          {PASSWORD_RULES.map((rule, i) => (
            <Segment key={rule.label} on={i < met} color={level.color} />
          ))}
        </View>
        <Text style={[styles.level, { color: level.color }]}>
          {level.label}
        </Text>
      </View>
      <View style={styles.list}>
        {PASSWORD_RULES.map(rule => (
          <Rule key={rule.label} label={rule.label} met={rule.test(value)} />
        ))}
      </View>
    </View>
  );
});

const createStyles = () =>
  StyleSheet.create({
    card: {
      marginTop: -4,
      marginBottom: 18,
      padding: 14,
      paddingBottom: 8,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: tone.fieldBorder,
      backgroundColor: tone.glass,
    },

    meter: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      marginBottom: 12,
    },

    segments: {
      flex: 1,
      flexDirection: 'row',
      gap: 5,
    },

    segment: {
      flex: 1,
      height: 5,
      borderRadius: 3,
      overflow: 'hidden',
      backgroundColor: 'rgba(255, 255, 255, 0.08)',
    },

    segmentFill: {
      flex: 1,
      borderRadius: 3,
      transformOrigin: 'left',
    },

    level: {
      minWidth: 48,
      textAlign: 'right',
      fontFamily: typography.bold,
      fontSize: typography.fontSize.caption,
    },

    list: {
      flexDirection: 'row',
      flexWrap: 'wrap',
    },

    rule: {
      width: '50%',
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 6,
    },

    bullet: {
      width: 16,
      height: 16,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 8,
    },

    dot: {
      width: 5,
      height: 5,
      borderRadius: 3,
      backgroundColor: tone.faint,
    },

    star: {
      position: 'absolute',
      width: 14,
      height: 14,
      tintColor: tone.accent,
    },

    label: {
      fontFamily: typography.medium,
      fontSize: typography.fontSize.caption,
      color: tone.muted,
    },

    labelMet: {
      color: tone.ink,
    },
  });

const styles = createStyles();
