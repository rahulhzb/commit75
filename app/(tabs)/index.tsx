import { useCallback, useMemo, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { toLocalDateKey } from '@/lib/date';
import {
  getActiveChallenge,
  getCheckIn,
  getRules,
  type Challenge,
  type Rule,
  upsertCheckIn,
} from '@/lib/repository';

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 24,
    gap: 12,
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
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [rules, setRules] = useState<Rule[]>([]);
  const [completedRuleIds, setCompletedRuleIds] = useState<number[]>([]);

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

  useFocusEffect(
    useCallback(() => {
      void loadTodayData();
    }, [loadTodayData])
  );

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
    return (
      <ThemedView style={styles.container}>
        <ThemedText type="title">Today</ThemedText>
        <ThemedText>Create your first challenge to start checking in daily.</ThemedText>
        <Pressable
          onPress={() => {
            router.push('../create-challenge');
          }}
          style={styles.button}>
          <ThemedText style={styles.buttonText}>Create Challenge</ThemedText>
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
