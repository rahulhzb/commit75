import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput } from 'react-native';
import { useRouter } from 'expo-router';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { toLocalDateKey } from '@/lib/date';
import { createChallengeWithRules, type ChallengeMode } from '@/lib/repository';

const MIN_RULES = 3;
const MAX_RULES = 7;
const DEFAULT_RULE_FIELDS = 5;

const styles = StyleSheet.create({
  content: {
    padding: 24,
    gap: 12,
  },
  input: {
    borderWidth: 1,
    borderColor: '#808080',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
  },
  sectionTitle: {
    marginTop: 8,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  button: {
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0a7ea4',
  },
  secondaryButton: {
    backgroundColor: '#6b7280',
    flex: 1,
  },
  buttonDisabled: {
    opacity: 0.55,
  },
  buttonText: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  modeRow: {
    flexDirection: 'row',
    gap: 10,
  },
  modeButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#808080',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  modeButtonSelected: {
    backgroundColor: '#0a7ea4',
    borderColor: '#0a7ea4',
  },
  modeTextSelected: {
    color: '#FFFFFF',
  },
});

export default function CreateChallengeScreen() {
  const router = useRouter();
  const [title, setTitle] = useState('');
  const [mode, setMode] = useState<ChallengeMode>('flexible');
  const [ruleTitles, setRuleTitles] = useState<string[]>(
    Array.from({ length: DEFAULT_RULE_FIELDS }, () => '')
  );
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const canAddRule = useMemo(() => ruleTitles.length < MAX_RULES, [ruleTitles.length]);
  const canRemoveRule = useMemo(() => ruleTitles.length > MIN_RULES, [ruleTitles.length]);

  const handleRuleChange = (index: number, value: string) => {
    setRuleTitles((previousRules) =>
      previousRules.map((ruleTitle, i) => {
        if (i !== index) {
          return ruleTitle;
        }
        return value;
      })
    );
  };

  const handleAddRule = () => {
    if (!canAddRule || submitting) {
      return;
    }
    setRuleTitles((previousRules) => [...previousRules, '']);
  };

  const handleRemoveRule = () => {
    if (!canRemoveRule || submitting) {
      return;
    }
    setRuleTitles((previousRules) => previousRules.slice(0, previousRules.length - 1));
  };

  const handleCreate = async () => {
    if (submitting) {
      return;
    }

    const normalizedTitle = title.trim();
    const normalizedRuleTitles = ruleTitles.map((ruleTitle) => ruleTitle.trim());

    if (!normalizedTitle) {
      setErrorMessage('Title is required.');
      return;
    }

    if (normalizedRuleTitles.some((ruleTitle) => !ruleTitle)) {
      setErrorMessage('All rules must be non-empty.');
      return;
    }

    setSubmitting(true);
    setErrorMessage(null);

    try {
      const todayDateKey = toLocalDateKey();
      await createChallengeWithRules(normalizedTitle, todayDateKey, mode, normalizedRuleTitles);
      router.back();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Unable to create challenge.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ThemedView style={{ flex: 1 }}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
        <ThemedText type="title">Create Challenge</ThemedText>
        <ThemedText>Set your title, 3-7 rules, and mode.</ThemedText>

        <ThemedText type="defaultSemiBold" style={styles.sectionTitle}>
          Title
        </ThemedText>
        <TextInput
          value={title}
          onChangeText={setTitle}
          placeholder="Challenge title"
          style={styles.input}
          editable={!submitting}
        />

        <ThemedText type="defaultSemiBold" style={styles.sectionTitle}>
          Rules ({ruleTitles.length}/{MAX_RULES})
        </ThemedText>
        {ruleTitles.map((ruleTitle, index) => (
          <TextInput
            key={`rule-${index}`}
            value={ruleTitle}
            onChangeText={(value) => {
              handleRuleChange(index, value);
            }}
            placeholder={`Rule ${index + 1}`}
            style={styles.input}
            editable={!submitting}
          />
        ))}

        <ThemedView style={styles.actionsRow}>
          <Pressable
            onPress={handleAddRule}
            disabled={!canAddRule || submitting}
            style={[styles.button, styles.secondaryButton, (!canAddRule || submitting) && styles.buttonDisabled]}>
            <ThemedText style={styles.buttonText}>Add Rule</ThemedText>
          </Pressable>
          <Pressable
            onPress={handleRemoveRule}
            disabled={!canRemoveRule || submitting}
            style={[
              styles.button,
              styles.secondaryButton,
              (!canRemoveRule || submitting) && styles.buttonDisabled,
            ]}>
            <ThemedText style={styles.buttonText}>Remove Rule</ThemedText>
          </Pressable>
        </ThemedView>

        <ThemedText type="defaultSemiBold" style={styles.sectionTitle}>
          Mode
        </ThemedText>
        <ThemedView style={styles.modeRow}>
          <Pressable
            onPress={() => {
              setMode('flexible');
            }}
            disabled={submitting}
            style={[styles.modeButton, mode === 'flexible' && styles.modeButtonSelected]}>
            <ThemedText style={mode === 'flexible' ? styles.modeTextSelected : undefined}>
              Flexible
            </ThemedText>
          </Pressable>
          <Pressable
            onPress={() => {
              setMode('strict');
            }}
            disabled={submitting}
            style={[styles.modeButton, mode === 'strict' && styles.modeButtonSelected]}>
            <ThemedText style={mode === 'strict' ? styles.modeTextSelected : undefined}>Strict</ThemedText>
          </Pressable>
        </ThemedView>

        <Pressable
          onPress={() => {
            void handleCreate();
          }}
          disabled={submitting}
          style={[styles.button, submitting && styles.buttonDisabled]}>
          <ThemedText style={styles.buttonText}>Create Challenge</ThemedText>
        </Pressable>

        {errorMessage ? <ThemedText>{errorMessage}</ThemedText> : null}
      </ScrollView>
    </ThemedView>
  );
}
