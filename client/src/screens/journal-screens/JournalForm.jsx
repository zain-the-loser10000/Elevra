/**
 * @file JournalForm.jsx
 * @module screens/journal-screens/JournalForm
 * @description A new day or week, asking the server's prompts. Unsaved text is kept in
 * `drafts` while the user looks at other days. Remounted per entry (`key`).
 */

import React, { useCallback, useEffect, useState } from 'react';
import { Keyboard, ScrollView, StyleSheet, View } from 'react-native';
import { useDispatch } from 'react-redux';
import { saveJournal } from '../../redux/slices/Journal.slice';
import GradientButton from '../../utilities/custom-components/gradient-button/GradientButton.util';
import TextArea from '../../utilities/custom-components/text-area/TextArea.util';
import { useToast } from '../../utilities/custom-components/toast/Toast.util';
import { useForm } from '../../utilities/custom-components/validation/Validation.util';

const CHECK = require('../../assets/icons/check.png');

const required = value => (value.trim() ? '' : 'Write a few words here.');

const JournalForm = ({ id, type, day, fields, limit, drafts }) => {
  const dispatch = useDispatch();
  const toast = useToast();
  const [saving, setSaving] = useState(false);
  const [initial] = useState(
    () =>
      drafts.get(id) ?? Object.fromEntries(fields.map(([name]) => [name, ''])),
  );
  const [rules] = useState(() =>
    Object.fromEntries(fields.map(([name]) => [name, required])),
  );
  const { values, errors, change, validate } = useForm(initial, rules);

  useEffect(() => {
    if (values !== initial) drafts.set(id, values);
  }, [drafts, id, initial, values]);

  const save = useCallback(async () => {
    const form = validate();
    if (!form) return;
    Keyboard.dismiss();
    setSaving(true);
    try {
      const { message } = await dispatch(
        saveJournal({ journalType: type, targetDate: day, ...form }),
      ).unwrap();
      drafts.delete(id);
      toast.success(message);
    } catch (error) {
      toast.error(error.message);
    }
    setSaving(false);
  }, [day, dispatch, drafts, id, toast, type, validate]);

  return (
    <>
      <ScrollView
        contentContainerStyle={styles.fields}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {fields.map(([name, label]) => (
          <TextArea
            key={name}
            label={label}
            value={values[name]}
            error={errors[name]}
            maxLength={limit}
            onChangeText={change[name]}
          />
        ))}
      </ScrollView>
      <View style={styles.footer}>
        <GradientButton
          title={type === 'DAILY' ? 'Save journal' : 'Save review'}
          icon={CHECK}
          height={48}
          shine={false}
          loading={saving}
          onPress={save}
        />
      </View>
    </>
  );
};

export default JournalForm;

const createStyles = () =>
  StyleSheet.create({
    fields: {
      paddingHorizontal: 20,
      paddingBottom: 8,
      gap: 12,
    },

    footer: {
      paddingHorizontal: 20,
      paddingVertical: 8,
    },
  });

const styles = createStyles();
