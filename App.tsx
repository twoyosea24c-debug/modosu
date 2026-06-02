import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Alert, Animated, Easing, Image, Pressable, StyleSheet, Text, Vibration, View } from "react-native";
import { Audio } from "expo-av";
import { StatusBar } from "expo-status-bar";
import { NavigationContainer, NavigationProp, useFocusEffect } from "@react-navigation/native";
import { createNativeStackNavigator, NativeStackScreenProps } from "@react-navigation/native-stack";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AppButton, AppCard, AppTextInput, BodyText, CaptionText, EmotionChip, MeterSelector, ScreenContainer, SectionTitle } from "./src/components";
import { COLORS, crisisSafetyText, dailyPhrases, emotions, nonMedicalNotice, quietSteps } from "./src/constants";
import { buildAdvice } from "./src/advice";
import { Entry, DraftEntry } from "./src/types";
import { getEntries, getEntry, saveEntry } from "./src/storage";
import { canDisplayEntryBody, isEntrySealed, sanitizeEntryForStorage } from "./src/privacyGuards";

type RootStackParamList = {
  Home: undefined;
  StartReset: undefined;
  HonestInput: undefined;
  EmotionSelect: undefined;
  BeforeMeter: undefined;
  CommonQuestion1: undefined;
  CommonQuestion2: undefined;
  CommonQuestion3: undefined;
  Insight: undefined;
  QuietReset: undefined;
  AfterMeter: undefined;
  Advice: undefined;
  ActionSelect: undefined;
  SavedComplete: undefined;
  SealedComplete: undefined;
  ReleasedComplete: undefined;
  VaultList: undefined;
  VaultDetail: { id: string };
  Settings: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();
const modosuIcon = require("./assets/icon.png");
const modosuHomeVisual = require("./assets/modosu-home-visual.png");

type TimerStatus = "idle" | "running" | "paused" | "done";

const quietTimerOptions = [
  { label: "30秒", seconds: 30 },
  { label: "60秒", seconds: 60 },
  { label: "90秒", seconds: 90 }
];

let timerToneUri: string | undefined;

type DraftContextValue = {
  draftEntry: DraftEntry;
  updateDraft: (patch: Partial<DraftEntry>) => void;
  resetDraft: () => void;
};

const DraftContext = createContext<DraftContextValue | null>(null);

function useDraft() {
  const value = useContext(DraftContext);
  if (!value) throw new Error("DraftContext is missing");
  return value;
}

function createId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function nowIso() {
  return new Date().toISOString();
}

function writeAscii(view: DataView, offset: number, value: string) {
  for (let i = 0; i < value.length; i += 1) {
    view.setUint8(offset + i, value.charCodeAt(i));
  }
}

function bytesToBase64(bytes: Uint8Array) {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  let output = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i];
    const b = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const c = i + 2 < bytes.length ? bytes[i + 2] : 0;
    const triplet = (a << 16) | (b << 8) | c;
    output += chars[(triplet >> 18) & 63];
    output += chars[(triplet >> 12) & 63];
    output += i + 1 < bytes.length ? chars[(triplet >> 6) & 63] : "=";
    output += i + 2 < bytes.length ? chars[triplet & 63] : "=";
  }
  return output;
}

function buildTimerToneUri() {
  const sampleRate = 44100;
  const durationSeconds = 0.28;
  const frequency = 660;
  const sampleCount = Math.floor(sampleRate * durationSeconds);
  const buffer = new ArrayBuffer(44 + sampleCount * 2);
  const view = new DataView(buffer);

  writeAscii(view, 0, "RIFF");
  view.setUint32(4, 36 + sampleCount * 2, true);
  writeAscii(view, 8, "WAVE");
  writeAscii(view, 12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeAscii(view, 36, "data");
  view.setUint32(40, sampleCount * 2, true);

  for (let i = 0; i < sampleCount; i += 1) {
    const fade = Math.min(1, i / 700, (sampleCount - i) / 1400);
    const sample = Math.sin((2 * Math.PI * frequency * i) / sampleRate) * 0.28 * fade;
    view.setInt16(44 + i * 2, sample * 32767, true);
  }

  return `data:audio/wav;base64,${bytesToBase64(new Uint8Array(buffer))}`;
}

async function playTimerCompleteSound() {
  Vibration.vibrate(160);
  try {
    timerToneUri = timerToneUri ?? buildTimerToneUri();
    const { sound } = await Audio.Sound.createAsync(
      { uri: timerToneUri },
      { shouldPlay: true, volume: 0.45 }
    );
    sound.setOnPlaybackStatusUpdate((status) => {
      if (status.isLoaded && status.didJustFinish) {
        void sound.unloadAsync();
      }
    });
  } catch {
    Vibration.vibrate(220);
  }
}

function formatTimer(seconds: number) {
  if (seconds < 60) return `${seconds}秒`;
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return rest === 0 ? `${minutes}分` : `${minutes}分${rest}秒`;
}

function createDraftEntry(): DraftEntry {
  const createdAt = nowIso();
  return {
    id: createId(),
    createdAt,
    updatedAt: createdAt,
    inputType: "text"
  };
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleString("ja-JP", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  });
}

function entryStatusLabel(entry: Entry) {
  if (entry.status === "sealed") return isEntrySealed(entry) ? "封印中" : "封印解除";
  if (entry.status === "released") return "本文なし";
  return "保存";
}

function entryStatusDescription(entry: Entry) {
  if (entry.status === "sealed") {
    return isEntrySealed(entry) ? "本文は封印中のため表示しません。" : "封印が解けています。見返すかどうかを選べます。";
  }
  if (entry.status === "released") return "本文は保存されていません。";
  return "詳細で本文を見返せます。";
}

function HeaderShortcut({
  label,
  onPress
}: {
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={styles.headerShortcut}>
      <Text style={styles.headerShortcutText}>{label}</Text>
    </Pressable>
  );
}

function todayPhrase() {
  const day = Math.floor(Date.now() / 86400000);
  return dailyPhrases[day % dailyPhrases.length];
}

function buildInsight(draft: DraftEntry) {
  const emotion = draft.initialEmotion ?? "分からない";
  const lines = [
    "少し見えてきた気持ち",
    "",
    `最初は「${emotion}」に近い気持ちでした。`,
    "",
    "でも、書いてくれた内容を見ると、",
    "「分かってほしかった」",
    "「大切に扱われたかった」",
    "「自分を守りたかった」",
    "という気持ちもありそうです。"
  ];

  if (draft.question2Answer?.trim()) {
    lines.push("", `本当は、${draft.question2Answer.trim()}という気持ちもあったのかもしれません。`);
  }

  if (draft.question3Answer?.trim()) {
    lines.push("", `今すぐ、${draft.question3Answer.trim()}をしなくても大丈夫です。`);
  }

  lines.push("", "今すぐ答えを出さず、少し置いても大丈夫です。");
  return lines.join("\n");
}

function sealedUntilFor(period: string) {
  if (period === "無期限") return undefined;
  const date = new Date();
  if (period === "24時間") date.setHours(date.getHours() + 24);
  if (period === "7日間") date.setDate(date.getDate() + 7);
  if (period === "30日間") date.setDate(date.getDate() + 30);
  return date.toISOString();
}

function toEntry(draft: DraftEntry, patch: Partial<Entry>): Entry {
  const createdAt = draft.createdAt ?? nowIso();
  const updatedAt = nowIso();
  return {
    id: draft.id ?? createId(),
    createdAt,
    updatedAt,
    inputType: draft.inputType ?? "text",
    title: draft.title,
    body: draft.body,
    initialEmotion: draft.initialEmotion ?? "分からない",
    beforeScore: draft.beforeScore ?? 0,
    afterScore: draft.afterScore,
    scoreChange: draft.scoreChange,
    question1Answer: draft.question1Answer,
    question2Answer: draft.question2Answer,
    question3Answer: draft.question3Answer,
    insightText: draft.insightText,
    adviceText: draft.adviceText,
    recommendedAction: draft.recommendedAction,
    status: "draft",
    isBodySaved: true,
    isDeleted: false,
    ...patch
  };
}

function HomeScreen({ navigation }: NativeStackScreenProps<RootStackParamList, "Home">) {
  const { resetDraft } = useDraft();
  return (
    <ScreenContainer>
      <View style={styles.homeHeader}>
        <Pressable style={styles.homeHeaderIcon} onPress={() => navigation.navigate("Settings")}>
          <Text style={styles.homeHeaderIconText}>☰</Text>
        </Pressable>
        <Text style={styles.homeHeaderTitle}>MODOSU</Text>
        <Pressable style={styles.homeHeaderIcon} onPress={() => navigation.navigate("VaultList")}>
          <Text style={styles.homeHeaderIconText}>⌂</Text>
        </Pressable>
      </View>

      <View style={styles.homeHero}>
        <View style={styles.homeBrandRow}>
          <Image source={modosuIcon} style={styles.homeBrandIcon} resizeMode="cover" />
          <View style={styles.homeBrandCopy}>
            <Text style={styles.homeBrandCaptionLine} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>
              優しく戻れる場所
            </Text>
            <Text style={styles.homeBrandNameLine} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>
              modosu
            </Text>
          </View>
        </View>
        <View style={styles.homeIllustration}>
          <Image source={modosuHomeVisual} style={styles.homeMasterVisual} resizeMode="cover" />
        </View>
        <View style={styles.homeHeroCopy}>
          <Text style={styles.homeTitle}>感情を元に戻し{"\n"}心を落ち着かせる</Text>
          <Text style={styles.homeLead}>送る前に、決める前に。{"\n"}本音をそっと置いて、ひと呼吸。</Text>
        </View>
      </View>
      <AppCard tone="privacy">
        <Text style={styles.label}>今日のひと息</Text>
        <BodyText>{todayPhrase()}</BodyText>
      </AppCard>
      <View style={styles.homeActions}>
        <AppButton label="今すぐ戻る" onPress={() => { resetDraft(); navigation.navigate("StartReset"); }} />
        <View style={styles.homeActionGrid}>
          <AppButton label="本音を書く" variant="secondary" onPress={() => { resetDraft(); navigation.navigate("HonestInput"); }} />
          <AppButton label="心を落ち着かせる" variant="secondary" onPress={() => { resetDraft(); navigation.navigate("QuietReset"); }} />
        </View>
        <View style={styles.homeActionGrid}>
          <AppButton label="本音金庫" variant="secondary" onPress={() => navigation.navigate("VaultList")} />
          <AppButton label="設定" variant="secondary" onPress={() => navigation.navigate("Settings")} />
        </View>
      </View>
    </ScreenContainer>
  );
}

function StartResetScreen({ navigation }: NativeStackScreenProps<RootStackParamList, "StartReset">) {
  return (
    <ScreenContainer>
      <SectionTitle>送る前に、決める前に、まず30秒だけ止まりましょう。</SectionTitle>
      <BodyText>ここに書いた本音は、外部には送信されません。</BodyText>
      <AppButton label="本音を置く" onPress={() => navigation.navigate("HonestInput")} />
      <AppButton label="ホームに戻る" variant="secondary" onPress={() => navigation.navigate("Home")} />
    </ScreenContainer>
  );
}

function HonestInputScreen({ navigation }: NativeStackScreenProps<RootStackParamList, "HonestInput">) {
  const { draftEntry, updateDraft } = useDraft();
  const [title, setTitle] = useState(draftEntry.title ?? "");
  const [body, setBody] = useState(draftEntry.body ?? "");
  const canContinue = body.trim().length > 0;

  return (
    <ScreenContainer>
      <SectionTitle>相手には送らず、ここにそのまま置いてください。</SectionTitle>
      <AppCard>
        <BodyText>この文章は外部には送信されません。{"\n"}あなたの本音金庫にだけ届きます。</BodyText>
      </AppCard>
      <AppCard>
        <Text style={styles.label}>安全のために</Text>
        <BodyText>{crisisSafetyText}</BodyText>
      </AppCard>
      <AppTextInput value={title} onChangeText={setTitle} placeholder="宛先、任意" />
      <AppTextInput value={body} onChangeText={setBody} placeholder="本文" multiline />
      <AppButton
        label="次へ"
        disabled={!canContinue}
        onPress={() => {
          updateDraft({ title: title.trim() || undefined, body: body.trim() });
          navigation.navigate("EmotionSelect");
        }}
      />
      <AppButton
        label="書かずに進む"
        variant="secondary"
        onPress={() => {
          updateDraft({ title: undefined, body: undefined });
          navigation.navigate("EmotionSelect");
        }}
      />
      <AppButton label="戻る" variant="secondary" onPress={() => navigation.goBack()} />
    </ScreenContainer>
  );
}

function EmotionSelectScreen({ navigation }: NativeStackScreenProps<RootStackParamList, "EmotionSelect">) {
  const { draftEntry, updateDraft } = useDraft();
  return (
    <ScreenContainer>
      <SectionTitle>今の気持ちに近いものを選んでください。</SectionTitle>
      <BodyText>ここで選ぶ感情は、正解ではなく入口です。</BodyText>
      <View style={styles.chipGrid}>
        {emotions.map((emotion) => (
          <EmotionChip
            key={emotion}
            label={emotion}
            selected={draftEntry.initialEmotion === emotion}
            onPress={() => {
              updateDraft({ initialEmotion: emotion });
              navigation.navigate("BeforeMeter");
            }}
          />
        ))}
      </View>
    </ScreenContainer>
  );
}

function BeforeMeterScreen({ navigation }: NativeStackScreenProps<RootStackParamList, "BeforeMeter">) {
  const { draftEntry, updateDraft } = useDraft();
  const [score, setScore] = useState(draftEntry.beforeScore ?? 5);
  return (
    <ScreenContainer>
      <SectionTitle>今の気持ちの強さはどれくらいですか？</SectionTitle>
      <MeterSelector value={score} onChange={setScore} />
      <BodyText>0　落ち着いている{"\n"}1〜3　少し気になる{"\n"}4〜6　かなり引っかかっている{"\n"}7〜8　感情が強い{"\n"}9〜10　今すぐ何かしそう</BodyText>
      <AppButton label="次へ" onPress={() => { updateDraft({ beforeScore: score }); navigation.navigate("CommonQuestion1"); }} />
    </ScreenContainer>
  );
}

function QuestionScreen({
  question,
  placeholder,
  field,
  next,
  navigation
}: {
  question: string;
  placeholder: string;
  field: "question1Answer" | "question2Answer" | "question3Answer";
  next: keyof RootStackParamList;
  navigation: NavigationProp<RootStackParamList>;
}) {
  const { draftEntry, updateDraft } = useDraft();
  const [answer, setAnswer] = useState((draftEntry[field] as string | undefined) ?? "");
  const goNext = (value?: string) => {
    updateDraft({ [field]: value } as Partial<DraftEntry>);
    navigation.navigate(next as never);
  };
  return (
    <ScreenContainer>
      <SectionTitle>{question}</SectionTitle>
      <AppTextInput value={answer} onChangeText={setAnswer} placeholder={placeholder} multiline />
      <AppButton label="次へ" onPress={() => goNext(answer.trim() || undefined)} />
      <AppButton label="今はスキップ" variant="secondary" onPress={() => goNext(undefined)} />
    </ScreenContainer>
  );
}

function CommonQuestion1Screen({ navigation }: NativeStackScreenProps<RootStackParamList, "CommonQuestion1">) {
  return <QuestionScreen navigation={navigation} question="一番引っかかっているのは、どの部分ですか？" placeholder="言葉、場面、態度、出来事など、そのまま書いてください。" field="question1Answer" next="CommonQuestion2" />;
}

function CommonQuestion2Screen({ navigation }: NativeStackScreenProps<RootStackParamList, "CommonQuestion2">) {
  return <QuestionScreen navigation={navigation} question="本当は、どうしてほしかったですか？" placeholder="分かってほしかった、聞いてほしかった、大切に扱ってほしかった、など。" field="question2Answer" next="CommonQuestion3" />;
}

function CommonQuestion3Screen({ navigation }: NativeStackScreenProps<RootStackParamList, "CommonQuestion3">) {
  return <QuestionScreen navigation={navigation} question="今すぐしなくてもよさそうなことは何ですか？" placeholder="返信する、言い返す、投稿する、決める、自分を責める、など。" field="question3Answer" next="Insight" />;
}

function InsightScreen({ navigation }: NativeStackScreenProps<RootStackParamList, "Insight">) {
  const { draftEntry, updateDraft } = useDraft();
  const fallbackInsightText = useMemo(() => buildInsight(draftEntry), [draftEntry]);
  const insightText = draftEntry.insightText ?? fallbackInsightText;

  return (
    <ScreenContainer>
      <AppCard>
        <Text style={styles.longText}>{insightText}</Text>
      </AppCard>
      <AppButton label="心を落ち着かせる" onPress={() => { updateDraft({ insightText }); navigation.navigate("QuietReset"); }} />
    </ScreenContainer>
  );
}

function QuietResetScreen({ navigation }: NativeStackScreenProps<RootStackParamList, "QuietReset">) {
  const { draftEntry } = useDraft();
  const [selectedSeconds, setSelectedSeconds] = useState(60);
  const [remainingSeconds, setRemainingSeconds] = useState(60);
  const [timerStatus, setTimerStatus] = useState<TimerStatus>("idle");
  const inFlow = draftEntry.beforeScore !== undefined;

  useEffect(() => {
    if (timerStatus !== "running") return undefined;
    if (remainingSeconds <= 0) {
      setTimerStatus("done");
      void playTimerCompleteSound();
      return undefined;
    }

    const intervalId = setInterval(() => {
      setRemainingSeconds((current) => Math.max(0, current - 1));
    }, 1000);

    return () => clearInterval(intervalId);
  }, [remainingSeconds, timerStatus]);

  function selectTimer(seconds: number) {
    setSelectedSeconds(seconds);
    setRemainingSeconds(seconds);
    setTimerStatus("idle");
  }

  function finishQuietReset() {
    setTimerStatus("idle");
    navigation.navigate(inFlow ? "AfterMeter" : "Home");
  }

  return (
    <ScreenContainer>
      <SectionTitle>心を落ち着かせる</SectionTitle>
      <BodyText>少しだけ、体を先に落ち着かせます。</BodyText>
      <AppCard>
        <BodyText>歩行中、運転中、作業中など、目を閉じると危険な場面では使用しないでください。{"\n"}安全な場所で行ってください。</BodyText>
      </AppCard>
      <View style={styles.chipGrid}>
        {quietTimerOptions.map((item) => (
          <EmotionChip key={item.label} label={item.label} selected={selectedSeconds === item.seconds} onPress={() => selectTimer(item.seconds)} />
        ))}
      </View>
      <AppCard>
        <Text style={styles.timerLabel}>残り</Text>
        <Text style={styles.modeText}>{formatTimer(remainingSeconds)}</Text>
        {timerStatus === "done" ? <CaptionText>時間になりました。今の気持ちをもう一度見てみましょう。</CaptionText> : null}
      </AppCard>
      <AppCard>
        {quietSteps.map((step, index) => (
          <BodyText key={step}>{index + 1}. {step}</BodyText>
        ))}
      </AppCard>
      {timerStatus === "running" ? (
        <AppButton label="一時停止" variant="secondary" onPress={() => setTimerStatus("paused")} />
      ) : timerStatus === "paused" ? (
        <AppButton label="再開" onPress={() => setTimerStatus("running")} />
      ) : (
        <AppButton label={timerStatus === "done" ? "もう一度始める" : "開始"} onPress={() => { setRemainingSeconds(selectedSeconds); setTimerStatus("running"); }} />
      )}
      <AppButton label="スキップ" variant="secondary" onPress={finishQuietReset} />
      <AppButton label="完了" onPress={finishQuietReset} />
    </ScreenContainer>
  );
}

function AfterMeterScreen({ navigation }: NativeStackScreenProps<RootStackParamList, "AfterMeter">) {
  const { draftEntry, updateDraft } = useDraft();
  const beforeScore = draftEntry.beforeScore ?? 0;
  const [afterScore, setAfterScore] = useState(draftEntry.afterScore ?? beforeScore);

  if (draftEntry.beforeScore === undefined) {
    return (
      <ScreenContainer>
        <SectionTitle>感情メーターの前の画面から始めてください。</SectionTitle>
        <BodyText>本音を書いて、開始時の強さを選ぶと、この画面に進めます。</BodyText>
        <AppButton label="ホームへ" onPress={() => navigation.navigate("Home")} />
      </ScreenContainer>
    );
  }

  const change = beforeScore - afterScore;
  return (
    <ScreenContainer>
      <SectionTitle>今の気持ちは、少し変わりましたか？</SectionTitle>
      <MeterSelector value={afterScore} onChange={setAfterScore} />
      <AppCard>
        <Text style={styles.resultEmotion}>{draftEntry.initialEmotion}</Text>
        <Text style={styles.resultScore}>{beforeScore} → {afterScore}</Text>
        <BodyText>{change > 0 ? `${change}つ下がりました。\n完全に消えていなくても、少し戻れています。` : change === 0 ? "数字は変わっていません。\nでも、今すぐ行動しなかったこと自体が一つの成功です。" : `${Math.abs(change)}つ上がりました。\n今は少し距離を置く選択が、自分を守るかもしれません。`}</BodyText>
      </AppCard>
      <AppButton
        label="次へ"
        onPress={() => {
          const advice = buildAdvice(beforeScore, afterScore);
          updateDraft({
            afterScore,
            scoreChange: advice.scoreChange,
            adviceText: advice.adviceText,
            recommendedAction: advice.recommendedAction
          });
          navigation.navigate("Advice");
        }}
      />
    </ScreenContainer>
  );
}

function AdviceScreen({ navigation }: NativeStackScreenProps<RootStackParamList, "Advice">) {
  const { draftEntry, updateDraft } = useDraft();
  const advice = buildAdvice(draftEntry.beforeScore ?? 0, draftEntry.afterScore ?? 0);
  const adviceText = draftEntry.adviceText ?? advice.adviceText;

  if (draftEntry.beforeScore === undefined || draftEntry.afterScore === undefined) {
    return (
      <ScreenContainer>
        <SectionTitle>終了時のメーターを選んでください。</SectionTitle>
        <BodyText>戻るアドバイスは、開始時と終了時の数字をもとに表示します。</BodyText>
        <AppButton label="ホームへ" onPress={() => navigation.navigate("Home")} />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer>
      <SectionTitle>{advice.stateName}</SectionTitle>
      <AppCard>
        <Text style={styles.longText}>{adviceText}</Text>
      </AppCard>
      <Text style={styles.label}>推奨アクション</Text>
      <AppCard>
        {advice.recommendedActions.map((action) => <BodyText key={action}>・{action}</BodyText>)}
      </AppCard>
      <AppButton
        label="次へ"
        onPress={() => {
          updateDraft({ adviceText: `${advice.stateName}\n\n${adviceText}`, recommendedAction: advice.recommendedAction });
          navigation.navigate("ActionSelect");
        }}
      />
    </ScreenContainer>
  );
}

function ReleaseLetterAnimation({ onComplete }: { onComplete: () => void }) {
  const opacity = useRef(new Animated.Value(1)).current;
  const translateY = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(1)).current;
  const completedRef = useRef(false);
  const onCompleteRef = useRef(onComplete);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    const animation = Animated.parallel([
      Animated.timing(opacity, {
        toValue: 0,
        duration: 1500,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true
      }),
      Animated.timing(translateY, {
        toValue: -40,
        duration: 1500,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true
      }),
      Animated.timing(scale, {
        toValue: 0.96,
        duration: 1500,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true
      })
    ]);

    animation.start(({ finished }) => {
      if (finished && !completedRef.current) {
        completedRef.current = true;
        onCompleteRef.current();
      }
    });

    return () => animation.stop();
  }, [opacity, scale, translateY]);

  return (
    <ScreenContainer>
      <View style={styles.releaseAnimationWrap}>
        <Text style={styles.releaseAnimationTitle}>手放しています</Text>
        <Animated.Text
          style={[
            styles.releaseWord,
            {
              opacity,
              transform: [
                { translateY },
                { scale }
              ]
            }
          ]}
        >
          手放す
        </Animated.Text>
        <BodyText>この本文は保存されません。{"\n"}少し距離を置きます。</BodyText>
      </View>
    </ScreenContainer>
  );
}

function ActionSelectScreen({ navigation }: NativeStackScreenProps<RootStackParamList, "ActionSelect">) {
  const { draftEntry, updateDraft } = useDraft();
  const [sealPeriod, setSealPeriod] = useState("24時間");
  const [saving, setSaving] = useState(false);
  const [releaseEntry, setReleaseEntry] = useState<Entry | null>(null);
  const [releaseButtonPressed, setReleaseButtonPressed] = useState(false);
  const hasBody = Boolean(draftEntry.body?.trim());
  const canPersist = hasBody && draftEntry.beforeScore !== undefined && draftEntry.afterScore !== undefined;
  const canRelease = true;

  async function runSave(action: () => Promise<void>, options: { requireScores?: boolean } = { requireScores: true }) {
    if (saving) return;
    const canRun = options.requireScores === false ? canRelease : canPersist;
    if (!canRun) {
      Alert.alert(
        options.requireScores === false ? "手放せません" : "保存できません",
        options.requireScores === false ? "少し時間を置いて、もう一度試してください。" : "本音、開始時メーター、終了時メーターがそろってから保存できます。"
      );
      return;
    }
    setSaving(true);
    try {
      await action();
    } catch {
      Alert.alert("保存できませんでした", "少し時間を置いて、もう一度試してください。");
      setSaving(false);
    }
  }

  async function persistReleasedEntry(entry: Entry) {
    if (saving) return;
    setSaving(true);
    try {
      await saveEntry(entry);
      navigation.navigate("ReleasedComplete");
    } catch {
      Alert.alert("保存できませんでした", "本文は保存されていません。少し時間を置いて、もう一度試してください。");
      setReleaseEntry(null);
      setSaving(false);
    }
  }

  async function persistSave() {
    updateDraft({ selectedAction: "save", status: "saved", isBodySaved: true });
    await saveEntry(toEntry(draftEntry, { selectedAction: "save", status: "saved", isBodySaved: true, isDeleted: false }));
    navigation.navigate("SavedComplete");
  }

  async function persistSeal() {
    updateDraft({ selectedAction: "seal", status: "sealed", sealedUntil: sealedUntilFor(sealPeriod), isBodySaved: true });
    await saveEntry(toEntry(draftEntry, { selectedAction: "seal", status: "sealed", sealedUntil: sealedUntilFor(sealPeriod), isBodySaved: true, isDeleted: false }));
    navigation.navigate("SealedComplete");
  }

  function confirmRelease() {
    if (saving || releaseEntry || releaseButtonPressed) return;
    setReleaseButtonPressed(true);
    Vibration.vibrate(80);
    let confirmed = false;
    Alert.alert(
      "手放しますか？",
      "手放すと、この本文は保存されません。\n復元できません。",
      [
        {
          text: "戻る",
          style: "cancel",
          onPress: () => setReleaseButtonPressed(false)
        },
        {
          text: "手放す",
          style: "destructive",
          onPress: () => {
            confirmed = true;
            const entry = sanitizeEntryForStorage(toEntry(draftEntry, {
              title: undefined,
              body: undefined,
              question1Answer: undefined,
              question2Answer: undefined,
              question3Answer: undefined,
              insightText: undefined,
              adviceText: undefined,
              recommendedAction: undefined,
              selectedAction: "release",
              status: "released",
              isBodySaved: false,
              isDeleted: true
            }));
            updateDraft({
              title: undefined,
              body: undefined,
              question1Answer: undefined,
              question2Answer: undefined,
              question3Answer: undefined,
              insightText: undefined,
              adviceText: undefined,
              recommendedAction: undefined,
              selectedAction: "release",
              status: "released",
              isBodySaved: false
            });
            setReleaseEntry(entry);
          }
        }
      ],
      {
        cancelable: true,
        onDismiss: () => {
          if (!confirmed) setReleaseButtonPressed(false);
        }
      }
    );
  }

  if (releaseEntry) {
    return <ReleaseLetterAnimation onComplete={() => void persistReleasedEntry(releaseEntry)} />;
  }

  return (
      <ScreenContainer>
      <SectionTitle>この本音を、どう扱いますか？</SectionTitle>
      <BodyText>今すぐ抱え続けなくても大丈夫です。</BodyText>
      <AppCard tone="privacy">
        <Text style={styles.actionTitle}>金庫にしまう</Text>
        <BodyText>あとで見返せるように、端末内に保存します。</BodyText>
        <AppButton label={saving ? "保存中" : "金庫にしまう"} disabled={saving || !canPersist} onPress={() => void runSave(persistSave)} />
      </AppCard>
      <AppCard tone="sealed">
        <Text style={styles.actionTitle}>封印する</Text>
        <BodyText>一定時間、本文を見返さずに距離を置きます。</BodyText>
        <Text style={styles.label}>封印期間</Text>
        <View style={styles.chipGrid}>
          {["24時間", "7日間", "30日間", "無期限"].map((item) => (
            <EmotionChip key={item} label={item} selected={sealPeriod === item} onPress={() => setSealPeriod(item)} />
          ))}
        </View>
        <AppButton label={saving ? "保存中" : "封印する"} variant="secondary" disabled={saving || !canPersist} onPress={() => void runSave(persistSeal)} />
      </AppCard>
      <AppCard tone="released">
        <Text style={styles.actionTitle}>手放す</Text>
        <BodyText>本文を保存せずに消します。復元できません。</BodyText>
        <AppButton label={releaseButtonPressed ? "手放しました" : "手放す"} variant="secondary" disabled={saving || !canRelease || releaseButtonPressed} onPress={confirmRelease} />
      </AppCard>
    </ScreenContainer>
  );
}

function CompleteActions({ navigation }: { navigation: NavigationProp<RootStackParamList> }) {
  const { resetDraft } = useDraft();
  return (
    <>
      <AppButton label="ホームへ" onPress={() => { resetDraft(); navigation.navigate("Home"); }} />
      <AppButton label="本音金庫を見る" variant="secondary" onPress={() => { resetDraft(); navigation.navigate("VaultList"); }} />
    </>
  );
}

function SavedCompleteScreen({ navigation }: NativeStackScreenProps<RootStackParamList, "SavedComplete">) {
  return (
    <ScreenContainer>
      <SectionTitle>本音金庫にしまいました。</SectionTitle>
      <BodyText>今すぐ抱え続けなくても大丈夫です。</BodyText>
      <CompleteActions navigation={navigation} />
    </ScreenContainer>
  );
}

function SealedCompleteScreen({ navigation }: NativeStackScreenProps<RootStackParamList, "SealedComplete">) {
  return (
    <ScreenContainer>
      <SectionTitle>封印しました。</SectionTitle>
      <BodyText>今は読み返さず、少し距離を置きます。</BodyText>
      <CompleteActions navigation={navigation} />
    </ScreenContainer>
  );
}

function ReleasedCompleteScreen({ navigation }: NativeStackScreenProps<RootStackParamList, "ReleasedComplete">) {
  const { resetDraft } = useDraft();
  return (
    <ScreenContainer>
      <SectionTitle>手放しました。</SectionTitle>
      <BodyText>この言葉は保存されていません。{"\n"}今日はここまでで大丈夫です。</BodyText>
      <AppButton label="ホームへ" onPress={() => { resetDraft(); navigation.navigate("Home"); }} />
    </ScreenContainer>
  );
}

function VaultListScreen({ navigation }: NativeStackScreenProps<RootStackParamList, "VaultList">) {
  const [entries, setEntries] = useState<Entry[]>([]);
  useFocusEffect(
    React.useCallback(() => {
      let active = true;
      getEntries().then((items) => { if (active) setEntries(items); });
      return () => { active = false; };
    }, [])
  );

  return (
    <ScreenContainer>
      <SectionTitle>本音金庫</SectionTitle>
      <AppCard tone="privacy">
        <BodyText>一覧には本文を表示しません。封印中と手放し済みの本文もここには出ません。</BodyText>
      </AppCard>
      {entries.length === 0 ? <BodyText>まだ本音は入っていません。</BodyText> : null}
      {entries.map((entry) => (
        <Pressable key={entry.id} onPress={() => navigation.navigate("VaultDetail", { id: entry.id })}>
          <AppCard>
            <Text style={styles.label}>{formatDate(entry.createdAt)}</Text>
            <Text style={styles.itemTitle}>{entry.initialEmotion}</Text>
            <BodyText>{entry.beforeScore} → {entry.afterScore ?? "-"} / {entryStatusLabel(entry)}</BodyText>
            <CaptionText>{entryStatusDescription(entry)}</CaptionText>
          </AppCard>
        </Pressable>
      ))}
    </ScreenContainer>
  );
}

function VaultDetailScreen({ route }: NativeStackScreenProps<RootStackParamList, "VaultDetail">) {
  const [entry, setEntry] = useState<Entry | undefined>();
  useFocusEffect(
    React.useCallback(() => {
      let active = true;
      getEntry(route.params.id).then((item) => { if (active) setEntry(item); });
      return () => { active = false; };
    }, [route.params.id])
  );

  if (!entry) {
    return (
      <ScreenContainer>
        <BodyText>読み込み中です。</BodyText>
      </ScreenContainer>
    );
  }

  const sealed = isEntrySealed(entry);
  const showBody = canDisplayEntryBody(entry);
  return (
    <ScreenContainer>
      <SectionTitle>{entry.initialEmotion}</SectionTitle>
      <BodyText>作成日時: {formatDate(entry.createdAt)}</BodyText>
      <AppCard>
        <Text style={styles.resultScore}>{entry.beforeScore} → {entry.afterScore ?? "-"}</Text>
      </AppCard>
      {entry.status === "released" ? (
        <AppCard tone="released"><BodyText>この本音は手放されています。{"\n"}本文は保存されていません。{"\n"}再起動しても、この本文は復元されません。</BodyText></AppCard>
      ) : sealed ? (
        <AppCard tone="sealed"><BodyText>この本音は封印中です。{"\n"}封印が解けるまで、本文は表示しません。{"\n"}少し距離を置きます。</BodyText></AppCard>
      ) : showBody ? (
        <>
          <Text style={styles.label}>本文</Text>
          <AppCard><BodyText>{entry.body}</BodyText></AppCard>
          <Text style={styles.label}>質問への回答</Text>
          <AppCard>
            <BodyText>1. {entry.question1Answer ?? ""}</BodyText>
            <BodyText>2. {entry.question2Answer ?? ""}</BodyText>
            <BodyText>3. {entry.question3Answer ?? ""}</BodyText>
          </AppCard>
          <Text style={styles.label}>気づき</Text>
          <AppCard><BodyText>{entry.insightText}</BodyText></AppCard>
          <Text style={styles.label}>戻るアドバイス</Text>
          <AppCard><BodyText>{entry.adviceText}</BodyText></AppCard>
        </>
      ) : (
        <AppCard tone="privacy"><BodyText>本文を表示できません。{"\n"}保存状態を確認してください。</BodyText></AppCard>
      )}
    </ScreenContainer>
  );
}

function SettingsScreen() {
  return (
    <ScreenContainer>
      <SectionTitle>設定</SectionTitle>
      <AppCard tone="privacy">
        <Text style={styles.actionTitle}>プライバシー</Text>
        <BodyText>本文は外部には送信されません。{"\n"}手放した本文は保存されません。{"\n"}封印中の本文は表示されません。</BodyText>
      </AppCard>
      <AppCard>
        <Text style={styles.actionTitle}>安全のために</Text>
        <BodyText>{crisisSafetyText}</BodyText>
      </AppCard>
      <AppCard><BodyText>{nonMedicalNotice}</BodyText></AppCard>
    </ScreenContainer>
  );
}

function DraftProvider({ children }: { children: React.ReactNode }) {
  const [draftEntry, setDraftEntry] = useState<DraftEntry>(() => createDraftEntry());
  const value = useMemo(
    () => ({
      draftEntry,
      updateDraft: (patch: Partial<DraftEntry>) => setDraftEntry((current) => ({ ...current, ...patch })),
      resetDraft: () => setDraftEntry(createDraftEntry())
    }),
    [draftEntry]
  );
  return <DraftContext.Provider value={value}>{children}</DraftContext.Provider>;
}

export default function App() {
  return (
    <SafeAreaProvider>
      <DraftProvider>
        <StatusBar style="dark" />
        <NavigationContainer>
          <Stack.Navigator
            screenOptions={({ navigation, route }) => ({
              headerStyle: { backgroundColor: COLORS.background },
              headerTintColor: COLORS.textPrimary,
              headerTitleStyle: { fontWeight: "800" },
              contentStyle: { backgroundColor: COLORS.background },
              headerRight: () => route.name === "Home" ? null : (
                <View style={styles.headerShortcuts}>
                  <HeaderShortcut label="ホーム" onPress={() => navigation.navigate("Home")} />
                  {route.name !== "VaultList" ? <HeaderShortcut label="金庫" onPress={() => navigation.navigate("VaultList")} /> : null}
                </View>
              )
            })}
          >
            <Stack.Screen name="Home" component={HomeScreen} options={{ headerShown: false }} />
            <Stack.Screen name="StartReset" component={StartResetScreen} options={{ title: "今すぐ戻る" }} />
            <Stack.Screen name="HonestInput" component={HonestInputScreen} options={{ title: "本音を書く" }} />
            <Stack.Screen name="EmotionSelect" component={EmotionSelectScreen} options={{ title: "感情" }} />
            <Stack.Screen name="BeforeMeter" component={BeforeMeterScreen} options={{ title: "感情メーター" }} />
            <Stack.Screen name="CommonQuestion1" component={CommonQuestion1Screen} options={{ title: "問い 1" }} />
            <Stack.Screen name="CommonQuestion2" component={CommonQuestion2Screen} options={{ title: "問い 2" }} />
            <Stack.Screen name="CommonQuestion3" component={CommonQuestion3Screen} options={{ title: "問い 3" }} />
            <Stack.Screen name="Insight" component={InsightScreen} options={{ title: "気づき" }} />
            <Stack.Screen name="QuietReset" component={QuietResetScreen} options={{ title: "心を落ち着かせる" }} />
            <Stack.Screen name="AfterMeter" component={AfterMeterScreen} options={{ title: "感情メーター" }} />
            <Stack.Screen name="Advice" component={AdviceScreen} options={{ title: "戻るアドバイス" }} />
            <Stack.Screen name="ActionSelect" component={ActionSelectScreen} options={{ title: "処理選択" }} />
            <Stack.Screen name="SavedComplete" component={SavedCompleteScreen} options={{ title: "保存完了" }} />
            <Stack.Screen name="SealedComplete" component={SealedCompleteScreen} options={{ title: "封印完了" }} />
            <Stack.Screen name="ReleasedComplete" component={ReleasedCompleteScreen} options={{ title: "手放し完了" }} />
            <Stack.Screen name="VaultList" component={VaultListScreen} options={{ title: "本音金庫" }} />
            <Stack.Screen name="VaultDetail" component={VaultDetailScreen} options={{ title: "詳細" }} />
            <Stack.Screen name="Settings" component={SettingsScreen} options={{ title: "設定" }} />
          </Stack.Navigator>
        </NavigationContainer>
      </DraftProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  appName: { color: COLORS.accentDark, fontSize: 15, fontWeight: "900", letterSpacing: 1.2 },
  homeHeader: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 4
  },
  homeHeaderIcon: {
    alignItems: "center",
    backgroundColor: COLORS.card,
    borderColor: COLORS.line,
    borderRadius: 999,
    borderWidth: 1,
    height: 42,
    justifyContent: "center",
    shadowColor: COLORS.mainBrown,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    width: 42
  },
  homeHeaderIconText: { color: COLORS.textPrimary, fontSize: 20, fontWeight: "500" },
  homeHeaderTitle: { color: COLORS.textPrimary, fontSize: 18, fontWeight: "500", letterSpacing: 3 },
  homeHero: {
    backgroundColor: COLORS.card,
    borderColor: "rgba(255, 209, 189, 0.76)",
    borderRadius: 28,
    borderWidth: 1,
    gap: 18,
    overflow: "hidden",
    padding: 18,
    shadowColor: COLORS.mainBrown,
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.12,
    shadowRadius: 28
  },
  homeBrandRow: { alignItems: "center", flexDirection: "row", gap: 16 },
  homeBrandIcon: {
    borderColor: "rgba(255, 255, 255, 0.82)",
    borderRadius: 24,
    borderWidth: 2,
    height: 78,
    shadowColor: COLORS.mainBrown,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.12,
    shadowRadius: 18,
    width: 78
  },
  homeBrandCopy: { flex: 1, gap: 2 },
  homeBrandCaptionLine: {
    borderBottomColor: COLORS.mainBrown,
    borderBottomWidth: 1,
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: "400",
    letterSpacing: 0.2,
    lineHeight: 21,
    paddingBottom: 5
  },
  homeBrandNameLine: {
    color: COLORS.textPrimary,
    fontSize: 24,
    fontWeight: "300",
    letterSpacing: 3,
    lineHeight: 31,
    textTransform: "uppercase"
  },
  homeHeroCopy: { alignItems: "center", gap: 8, paddingBottom: 4, zIndex: 2 },
  homeTitle: { color: COLORS.textPrimary, fontSize: 27, fontWeight: "400", lineHeight: 40, textAlign: "center" },
  homeLead: { color: COLORS.textSecondary, fontSize: 15, fontWeight: "400", lineHeight: 25, textAlign: "center" },
  homeIllustration: {
    alignSelf: "center",
    backgroundColor: COLORS.warmIvory,
    borderColor: "rgba(255, 255, 255, 0.82)",
    borderRadius: 24,
    borderWidth: 2,
    height: 210,
    overflow: "hidden",
    width: "100%"
  },
  homeMasterVisual: {
    height: "100%",
    width: "100%"
  },
  homeSunGlow: {
    backgroundColor: "#FFF0E4",
    borderRadius: 999,
    height: 132,
    opacity: 0.9,
    position: "absolute",
    right: 18,
    top: 18,
    width: 132
  },
  homeSun: {
    backgroundColor: COLORS.peachAccent,
    borderRadius: 999,
    height: 86,
    opacity: 0.82,
    position: "absolute",
    right: 40,
    top: 40,
    width: 86
  },
  homeWaveOne: {
    backgroundColor: COLORS.warmIvory,
    borderTopLeftRadius: 140,
    borderTopRightRadius: 120,
    bottom: 76,
    height: 78,
    left: -28,
    opacity: 0.8,
    position: "absolute",
    transform: [{ rotate: "-4deg" }],
    width: "112%"
  },
  homeWaveTwo: {
    backgroundColor: COLORS.softCream,
    borderTopLeftRadius: 140,
    borderTopRightRadius: 140,
    bottom: 46,
    height: 92,
    left: -36,
    opacity: 0.9,
    position: "absolute",
    transform: [{ rotate: "5deg" }],
    width: "118%"
  },
  homeHillBack: {
    backgroundColor: COLORS.softCream,
    borderTopLeftRadius: 120,
    borderTopRightRadius: 120,
    bottom: -16,
    height: 122,
    left: -30,
    position: "absolute",
    width: "78%"
  },
  homeHillFront: {
    backgroundColor: COLORS.milkBeige,
    borderTopLeftRadius: 130,
    borderTopRightRadius: 130,
    bottom: -40,
    height: 120,
    position: "absolute",
    right: -30,
    width: "82%"
  },
  homeCharacterShadow: {
    backgroundColor: "rgba(138, 111, 99, 0.12)",
    borderRadius: 999,
    bottom: 44,
    height: 18,
    left: 70,
    position: "absolute",
    width: 98
  },
  homePersonHead: {
    backgroundColor: COLORS.mainBrown,
    borderRadius: 999,
    bottom: 108,
    height: 42,
    left: 98,
    opacity: 0.85,
    position: "absolute",
    width: 42
  },
  homePersonBody: {
    backgroundColor: COLORS.peachAccent,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    bottom: 52,
    height: 70,
    left: 82,
    opacity: 0.92,
    position: "absolute",
    width: 76
  },
  homePersonArm: {
    backgroundColor: COLORS.mainBrown,
    borderRadius: 999,
    bottom: 76,
    height: 10,
    left: 118,
    opacity: 0.42,
    position: "absolute",
    transform: [{ rotate: "-24deg" }],
    width: 54
  },
  homeLeaf: {
    backgroundColor: COLORS.primary,
    borderBottomLeftRadius: 22,
    borderTopRightRadius: 22,
    height: 32,
    position: "absolute",
    width: 18
  },
  homeLeafA: { left: 38, top: 34, transform: [{ rotate: "-28deg" }] },
  homeLeafB: { right: 54, bottom: 58, transform: [{ rotate: "28deg" }] },
  homeLeafC: { right: 22, top: 110, transform: [{ rotate: "-10deg" }] },
  homeActions: { gap: 12 },
  homeActionGrid: { gap: 12 },
  label: { color: COLORS.subText, fontSize: 14, fontWeight: "800" },
  chipGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  longText: { color: COLORS.textPrimary, fontSize: 16, lineHeight: 26 },
  timerLabel: { color: COLORS.subText, fontSize: 14, fontWeight: "800", textAlign: "center" },
  modeText: { color: COLORS.textPrimary, fontSize: 44, fontWeight: "900", textAlign: "center" },
  resultEmotion: { color: COLORS.subText, fontSize: 15, fontWeight: "800" },
  resultScore: { color: COLORS.textPrimary, fontSize: 32, fontWeight: "900" },
  itemTitle: { color: COLORS.textPrimary, fontSize: 20, fontWeight: "900" },
  actionTitle: { color: COLORS.textPrimary, fontSize: 18, fontWeight: "900" },
  releaseAnimationWrap: { alignItems: "center", gap: 20, justifyContent: "center", minHeight: 520 },
  releaseAnimationTitle: { color: COLORS.textPrimary, fontSize: 24, fontWeight: "900", textAlign: "center" },
  releaseWord: { color: COLORS.mainBrown, fontSize: 46, fontWeight: "500", letterSpacing: 0, paddingVertical: 28 },
  headerShortcuts: { flexDirection: "row", gap: 8 },
  headerShortcut: { backgroundColor: COLORS.card, borderColor: COLORS.line, borderRadius: 999, borderWidth: 1, paddingHorizontal: 10, paddingVertical: 6 },
  headerShortcutText: { color: COLORS.accentDark, fontSize: 12, fontWeight: "900" }
});
