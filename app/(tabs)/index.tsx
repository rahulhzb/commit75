import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, TextInput } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { toLocalDateKey } from '@/lib/date';
import {
  createChallengeWithRules,
  getActiveChallenge,
  getCheckIn,
  getRules,
  type Challenge,
  type Rule,
  upsertCheckIn,
} from '@/lib/repository';

const DEFAULT_RULE_TITLES = [
  'Drink 2L of water',
  'Workout or walk 30 minutes',
  'Read 10 pages',
  'No junk food',
  '10 minutes of reflection',
];

const styles = StyleSheet.create({
  container: {
    flex: 1,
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
  button: {
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    alignItems: 'center',
    backgroundColor: '#0a7ea4',
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  checklist: {
    marginTop: 4,
    gap: 8,
  },
  checklistItem: {
    borderWidth: 1,
    borderColor: '#808080',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: '#808080',
    alignItems: 'center',
    justifyContent: 'center',
  },
  completedText: {
    textDecorationLine: 'line-through',
  },
  muted: {
    opacity: 0.75,
  },
});

export default function TodayScreen() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [rules, setRules] = useState<Rule[]>([]);
  const [completedRuleIds, setCompletedRuleIds] = useState<number[]>([]);
  const [newChallengeTitle, setNewChallengeTitle] = useState('My Commit75 Challenge');

  const todayDateKey = useMemo(() => toLocalDateKey(), []);

  const loadTodayData = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);

    try {
      const activeChallenge = await getActiveChallenge();
      setChallenge(activeChallenge);

      if (!activeChallenge) {
        setRules([]);
        setCompletedRuleIds([]);
        return;
      }

      const [challengeRules, checkIn] = await Promise.all([
        getRules(activeChallenge.id),
        getCheckIn(activeChallenge.id, todayDateKey),
      ]);

      setRules(challengeRules);
      setCompletedRuleIds(checkIn?.completedRuleIds ?? []);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Failed to load today data.');
    } finally {
      setLoading(false);
    }
  }, [todayDateKey]);

  useEffect(() => {
    void loadTodayData();
  }, [loadTodayData]);

  const handleCreateChallenge = useCallback(async () => {
    const title = newChallengeTitle.trim();
    if (!title || saving) {
      return;
    }

    setSaving(true);
    setErrorMessage(null);
    try {
      await createChallengeWithRules(title, todayDateKey, 'flexible', DEFAULT_RULE_TITLES);
      await loadTodayData();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Failed to create challenge.');
    } finally {
      setSaving(false);
    }
  }, [loadTodayData, newChallengeTitle, saving, todayDateKey]);

  const handleToggleRule = useCallback(
    async (ruleId: number) => {
      if (!challenge || saving) {
        return;
      }

      const nextCompletedRuleIds = completedRuleIds.includes(ruleId)
        ? completedRuleIds.filter((id) => id !== ruleId)
        : [...completedRuleIds, ruleId];

      setCompletedRuleIds(nextCompletedRuleIds);
      setSaving(true);
      setErrorMessage(null);

      try {
        await upsertCheckIn(challenge.id, todayDateKey, nextCompletedRuleIds);
      } catch (error) {
        setErrorMessage(error instanceof Error ? error.message : 'Failed to save check-in.');
        await loadTodayData();
      } finally {
        setSaving(false);
      }
    },
    [challenge, completedRuleIds, loadTodayData, saving, todayDateKey]
  );

  if (loading) {
    return (
      <ThemedView style={styles.container}>
        <ThemedText type="title">Today</ThemedText>
        <ThemedText style={styles.muted}>Loading your check-in...</ThemedText>
      </ThemedView>
    );
  }

  if (!challenge) {
    const createDisabled = saving || newChallengeTitle.trim().length === 0;

    return (
      <ThemedView style={styles.container}>
        <ThemedText type="title">Today</ThemedText>
        <ThemedText type="subtitle">Create your first challenge</ThemedText>
        <ThemedText style={styles.muted}>
          Quick start for testing persistence: title + 5 default rules.
        </ThemedText>
        <TextInput
          value={newChallengeTitle}
          onChangeText={setNewChallengeTitle}
          placeholder="Challenge title"
          style={styles.input}
        />
        <ThemedText type="defaultSemiBold">Default rules</ThemedText>
        {DEFAULT_RULE_TITLES.map((ruleTitle) => (
          <ThemedText key={ruleTitle} style={styles.muted}>
            - {ruleTitle}
          </ThemedText>
        ))}
        <Pressable
          onPress={() => {
            void handleCreateChallenge();
          }}
          disabled={createDisabled}
          style={[styles.button, createDisabled && styles.buttonDisabled]}>
          <ThemedText style={styles.buttonText}>Create challenge</ThemedText>
        </Pressable>
        {errorMessage ? <ThemedText>{errorMessage}</ThemedText> : null}
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.container}>
      <ThemedText type="title">Today</ThemedText>
      <ThemedText type="subtitle">{challenge.title}</ThemedText>
      <ThemedText style={styles.muted}>
        {todayDateKey} | {challenge.mode === 'strict' ? 'Strict mode' : 'Flexible mode'}
      </ThemedText>
      <ThemedView style={styles.checklist}>
        {rules.map((rule) => {
          const isCompleted = completedRuleIds.includes(rule.id);
          return (
            <Pressable
              key={rule.id}
              onPress={() => {
                void handleToggleRule(rule.id);
              }}
              style={styles.checklistItem}>
              <ThemedView style={styles.checkbox}>
                {isCompleted ? <ThemedText>x</ThemedText> : null}
              </ThemedView>
              <ThemedText style={isCompleted ? styles.completedText : undefined}>{rule.title}</ThemedText>
            </Pressable>
          );
        })}
      </ThemedView>
      {errorMessage ? <ThemedText>{errorMessage}</ThemedText> : null}
    </ThemedView>
  );
}
