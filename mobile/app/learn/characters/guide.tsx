import React, { useState } from "react";
import { Image } from "expo-image";
import { StatusBar } from "expo-status-bar";
import { useRouter } from "expo-router";
import { ArrowRight, ChevronDown, ExternalLink } from "lucide-react-native";
import { Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { assetUrl } from "@/api/client";
import { withLearningAccess } from "@/auth/withLearningAccess";
import { StudioHeader } from "@/components/StudioHeader";
import { FONTS, HEADER_TARGET, PAPER_THEME as paper, RADII, SPACING as gap } from "@/theme/tokens";
import { CHARACTER_LAB_GUIDE_TIP, CHARACTER_LAB_GUIDE_TITLE, characterLabGuideTopics } from "../../../../lib/character-lab-guide";

export default withLearningAccess(CharacterLabGuide);

function CharacterLabGuide() {
  const router = useRouter();
  const { bottom, left, right } = useSafeAreaInsets();
  const [open, setOpen] = useState<string | null>(null);
  const [worksheetError, setWorksheetError] = useState(false);
  const browserWorksheet = Platform.OS !== "ios";
  async function worksheet() {
    setWorksheetError(false);
    try {
      if (browserWorksheet) await Linking.openURL(assetUrl("/learn/characters/worksheet"));
      else router.push("/learn/characters/worksheet");
    } catch {
      setWorksheetError(true);
    }
  }

  return (
    <View style={s.screen}>
      <StatusBar style="dark" />
      <Image accessible={false} style={s.painting} contentFit="cover" contentPosition={{ left: "84%", top: "60%" }}
        source={{ uri: assetUrl("/character-lab/quiet-strokes.webp") }} />
      <StudioHeader title="Character Lab" transparent backTarget={{
        label: "Character Lab", routeName: "learn/characters", goBack: () => router.replace("/learn/characters"),
      }} />
      <ScrollView contentContainerStyle={[s.gutters, {
        paddingLeft: (left ?? 0) + gap.lg, paddingRight: (right ?? 0) + gap.lg, paddingBottom: bottom + gap.xxl,
      }]}>
        <View style={s.content}>
          <Text accessibilityRole="header" style={s.title}>{CHARACTER_LAB_GUIDE_TITLE}</Text>
          <View style={s.coach}>
            <Image accessible={false} source={require("../../../assets/mascot/laoshi-tip.webp")} contentFit="contain" style={s.mascot} />
            <View style={s.growing}>
              <Text style={s.bold}>Logan Laoshi</Text>
              <Text style={s.body}>{CHARACTER_LAB_GUIDE_TIP}</Text>
            </View>
          </View>
          <View style={s.index}>
            {characterLabGuideTopics.map(({id, title, summary, example, tips, action}, index) => {
              const expanded = open === id;
              const browser = action.target === "worksheet" && browserWorksheet;
              return <View key={id} style={index > 0 && s.rule}>
                <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityHint={summary}
                  accessibilityState={{ expanded }}
                  style={({ pressed }) => [s.topic, pressed && s.pressed]}
                  onPress={() => setOpen(expanded ? null : id)}>
                  <View style={s.growing}>
                    <Text style={s.heading}>{title}</Text>
                    <Text style={s.body}>{summary}</Text>
                  </View>
                  <ChevronDown aria-hidden size={19} color={paper.jade[700]} style={expanded && s.openIcon} />
                </Pressable>
                {expanded && (
                  <View style={s.entry}>
                    {example && <View style={s.example}>
                      <Text accessibilityLanguage="zh-CN" style={s.glyph}>{example.hanzi}</Text>
                      <View style={s.growing}>
                        <Text style={s.body}><Text accessibilityLanguage="zh-CN" style={s.bold}>{example.pinyin}</Text> · {example.meaning}</Text>
                        <Text style={s.body}>{example.note}</Text>
                      </View>
                    </View>}
                    {tips.map(tip => <Text key={tip.title} style={s.body}><Text style={s.bold}>{tip.title}</Text> {tip.text}</Text>)}
                    <Pressable accessibilityRole="link" accessibilityLabel={action.label} accessibilityHint={browser ? "Opens in a browser" : undefined}
                      style={({ pressed }) => [s.action, pressed && s.pressed]}
                      onPress={() => {
                        if (action.target === "level") router.push({pathname: "/learn/characters", params: {level: action.level}});
                        else if (action.target === "tones") router.push("/learn/characters/tones");
                        else if (action.target === "lessons") router.push("/(tabs)/learn");
                        else void worksheet();
                      }}>
                      <View style={s.growing}>
                        <Text style={s.link}>{action.label}</Text>
                        {browser && <Text style={s.body}>Opens in browser</Text>}
                      </View>
                      {browser ? <ExternalLink aria-hidden size={16} color={paper.jade[700]} />
                        : <ArrowRight aria-hidden size={16} color={paper.jade[700]} />}
                    </Pressable>
                    {action.target === "worksheet" && worksheetError && <Text accessibilityRole="alert" style={s.error}>
                      Couldn’t open the worksheet. Try again.
                    </Text>}
                  </View>
                )}
              </View>;
            })}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: paper.bg },
  painting: { ...StyleSheet.absoluteFillObject, opacity: .3 },
  gutters: { paddingTop: gap.lg },
  content: { width: "100%", maxWidth: 650, alignSelf: "center", gap: gap.lg },
  title: { fontFamily: FONTS.serif, fontSize: 40, color: paper.ink },
  coach: { flexDirection: "row", gap: gap.md, alignItems: "center" },
  mascot: { width: 56, height: 56 },
  index: { backgroundColor: paper.cardSolid, borderRadius: RADII.md, borderColor: paper.borderStrong, borderWidth: 1 },
  rule: { borderTopWidth: 1, borderColor: paper.borderStrong },
  topic: { flexDirection: "row", alignItems: "center", gap: gap.sm, minHeight: HEADER_TARGET, padding: gap.md },
  pressed: { opacity: .7 },
  growing: { flex: 1, minWidth: 0 },
  heading: { fontFamily: FONTS.serif, fontSize: 28, color: paper.ink },
  body: { fontFamily: FONTS.outfit, fontSize: 16, lineHeight: 23, color: paper.muted },
  bold: { fontFamily: FONTS.outfitSemiBold, color: paper.ink, fontSize: 16 },
  openIcon: { transform: [{rotate: "180deg"}] },
  entry: { padding: gap.md, paddingTop: gap.xs, gap: gap.md },
  example: { flexDirection: "row", alignItems: "center", gap: gap.md, borderTopWidth: 1, borderBottomWidth: 1, borderColor: paper.border, paddingVertical: gap.sm },
  glyph: { fontSize: 34, color: paper.vermilion[700] },
  action: { flexDirection: "row", alignItems: "center", gap: gap.sm, minHeight: HEADER_TARGET },
  link: { fontFamily: FONTS.outfitSemiBold, fontSize: 16, color: paper.jade[700], textDecorationLine: "underline" },
  error: { fontFamily: FONTS.outfit, fontSize: 16, color: paper.vermilion[700] },
});
