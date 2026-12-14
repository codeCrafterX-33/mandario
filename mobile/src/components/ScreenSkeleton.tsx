import React from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { HEADER_TARGET, PAPER_THEME, RADII, SPACING } from "@/theme/tokens";

type Variant = "lesson" | "shelf" | "dashboard" | "list" | "cards" | "note" | "noteCover" | "review" | "reader" | "exam" | "profile" | "practice"
  | "activity" | "grid" | "flashcard" | "line" | "summary" | "listening" | "characters";

type Props = {
  label: string;
  variant: Variant;
  count?: number;
  style?: StyleProp<ViewStyle>;
  tone?: "paper" | "dark";
  /** A page-level skeleton already announces the same wait. */
  decorative?: boolean;
};

const ink = "#ded3c2", paper = "#ede6da", jade = "#c8dad4", seal = "#ead2c8";
const light = "rgba(255,247,230,0.22)";

function Bar({ w = "100%", h = 12, color = ink }: { w?: ViewStyle["width"]; h?: number; color?: string }) {
  return <View style={{ width: w, height: h, borderRadius: Math.min(12, h / 2), backgroundColor: color }} />;
}

export { Bar as SkeletonBar };

function Summary({ dark = false }: { dark?: boolean }) {
  return <View style={s.stack}>
    <Bar w="74%" h={20} color={dark ? light : ink} />
    <Bar w="92%" color={dark ? light : paper} />
    <Bar w="45%" color={dark ? light : paper} />
  </View>;
}

function Rows({ count, dark }: { count: number; dark: boolean }) {
  return <>{Array.from({ length: count }, (_, index) => (
    <View key={index} style={[s.row, s.panel, s.compact, dark && s.dark]}>
      <Bar w={36} h={36} color={dark ? light : index % 2 ? seal : jade} />
      <View style={[s.stack, s.fill]}>
        <Bar w={index % 2 ? "46%" : "62%"} h={14} color={dark ? light : ink} />
        <Bar w="84%" h={10} color={dark ? light : paper} />
      </View>
    </View>
  ))}</>;
}

function Card() {
  return <View style={s.panel}>
    <Bar w="33%" h={9} color={seal} />
    <Summary />
    <Bar w="46%" h={34} color={jade} />
  </View>;
}

function Lesson() {
  return <>
    <View style={s.row}>
      <Bar w="40%" h={46} color={jade} /><Bar w="46%" h={46} color={paper} />
    </View>
    <View style={[s.row, s.spread]}>
      <View style={[s.pill, { width: "40%" }]} /><View style={[s.pill, { width: "31%", backgroundColor: jade }]} />
    </View>
    <View style={[s.row, s.hero]}>
      <View style={[s.stack, s.fill]}>
        <Bar w="72%" h={10} /><Bar w="94%" h={29} /><Bar w="52%" h={26} color={seal} />
        <Bar /><Bar w="78%" />
      </View>
      <View style={s.stamp} />
    </View>
    <Activity />
  </>;
}

function Activity() {
  return <>
    <Bar w="48%" h={10} />
    <View style={[s.row, s.selector]}>
      <Bar w="28%" color={seal} /><Bar w="55%" h={16} color={paper} />
    </View>
    <View style={[s.panel, s.notebook]}>
      <Bar w="42%" h={10} color={seal} />
      <Bar w="74%" h={26} />
      <Bar /><Bar w="58%" />
      <Bar h={88} color={paper} />
    </View>
  </>;
}

function Book({ shelf }: { shelf: boolean }) {
  return <>
    {shelf ? <View style={s.center}><Bar w="36%" h={10} color={seal} /><Bar w="60%" h={24} /></View>
      : <><Bar w="76%" h={26} /><Bar w="57%" /></>}
    <View style={s.row}>
      <Bar w="32%" h={40} color={jade} /><Bar w="44%" h={40} />
    </View>
    <View style={[s.row, s.books]}>
      {shelf && <><Bar w={22} h={170} /><Bar w={22} h={188} color={seal} /></>}
      <View style={[s.cover, shelf && s.smallBook]}>
        <Bar w="44%" h={9} color={light} />
        <Bar w="84%" h={30} color={light} />
        <Bar w="68%" color={light} />
      </View>
      {shelf && <><Bar w={22} h={188} color={seal} /><Bar w={22} h={170} /></>}
    </View>
    {shelf && <View style={s.center}><Bar w="66%" h={21} /><Bar w="44%" /><Bar w="85%" h={44} color={jade} /></View>}
  </>;
}

function Layout({ variant, count, tone }: Props) {
  switch (variant) {
    case "review": return <>
      <Bar h={HEADER_TARGET} color={seal} />
      {[0, 1, 2].map(i => <View key={i} style={s.panel}>
        <View style={[s.row, s.spread]}><Bar w="52%" /><Bar w="18%" color={seal} /></View>
        <Bar color={paper} /><Bar w="68%" color={paper} />
        <Bar w="56%" h={SPACING.xxl} />
        <View style={[s.row, s.spread, s.compact]}><Bar w="32%" color={jade} /><Bar w="28%" /></View>
      </View>)}
    </>;
    case "note":
    case "noteCover": return <View style={s.note}>
      {variant === "note" && <View style={s.noteTabs}>
        <Bar w={HEADER_TARGET} color={jade} /><Bar w={HEADER_TARGET} color={paper} />
      </View>}
      <View style={s.fill}>
        <View style={s.noteCover}>
          <Bar w="48%" h={SPACING.sm} color={light} />
          <Bar w="16%" h={2} color={light} />
          <Bar w="34%" h={SPACING.xl} color={light} />
          <Bar w="26%" h={SPACING.sm} color={light} />
        </View>
      </View>
    </View>;
    case "line": return <View style={s.line}><Bar w="48%" color={tone === "dark" ? light : ink} /></View>;
    case "summary": return <Summary dark={tone === "dark"} />;
    case "list": return <Rows count={count ?? 4} dark={tone === "dark"} />;
    case "lesson": return <Lesson />;
    case "activity": return <Activity />;
    case "grid": return <View style={s.grid}>
      <View style={s.horizontal} /><View style={s.vertical} />
    </View>;
    case "shelf":
    case "reader": return <Book shelf={variant === "shelf"} />;
    case "dashboard": return <>
      <Card />
      <View style={s.row}>
        {[0, 1].map(i => <View key={i} style={[s.panel, s.fill]}>
          <Bar w="40%" h={24} color={i ? jade : seal} /><Bar w="80%" />
        </View>)}
      </View>
      <Card />
    </>;
    case "characters": return <>
      <Bar h={66} color={jade} /><Card /><Card />
    </>;
    case "listening": return <>
      <View style={s.row}>{[0, 1, 2, 3].map(i => <Bar key={i} w="21%" h={40} />)}</View>
      <Bar h={212} color={jade} /><Bar w="42%" h={34} /><Card />
    </>;
    case "flashcard": return <>
      <View style={s.flashcard}>
        <Bar w="26%" h={9} color={light} /><Bar w="56%" h={54} color={light} /><Bar w="38%" color={light} />
      </View>
      <View style={[s.row, s.books]}><Bar w="20%" h={40} /><Bar w="40%" h={40} color={jade} /><Bar w="20%" h={40} /></View>
    </>;
    case "profile": return <>
      <View style={[s.row, s.panel]}>
        <View style={s.stamp} />
        <View style={s.fill}><Summary /></View>
      </View>
      <Rows count={count ?? 3} dark={tone === "dark"} />
    </>;
    case "exam":
    case "practice": return <>
      {variant === "exam" && <Bar h={8} color={jade} />}
      <View style={s.panel}>
        <Bar w="36%" h={10} color={seal} />
        <Bar w="83%" h={22} /><Bar w="58%" h={20} />
        {Array.from({ length: count ?? (variant === "exam" ? 4 : 3) }, (_, i) => (
          <View key={i} style={s.option}><Bar w={i % 2 ? "51%" : "67%"} /></View>
        ))}
      </View>
      <Bar h={46} color={jade} />
    </>;
    case "cards": return <>{Array.from({ length: count ?? 3 }, (_, i) => <Card key={i} />)}</>;
  }
}

// Static ink on paper: no timers, moving gradients or delayed handoff to real content.
// Expose the wait as one item, never as dozens of fake tappable controls.
export function ScreenSkeleton(props: Props) {
  const note = props.variant === "note" || props.variant === "noteCover";
  return (
    <View accessible={!props.decorative} accessibilityRole={props.decorative ? undefined : "progressbar"}
      accessibilityState={props.decorative ? undefined : { busy: true }}
      accessibilityLabel={props.decorative ? undefined : props.label}
      accessibilityLiveRegion={props.decorative ? "none" : "polite"} pointerEvents="none"
      style={[s.root, note && s.fill, props.style]}>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[s.layout, note && s.fill]}>
        <Layout {...props} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  root: { alignSelf: "stretch" },
  layout: { gap: 14 },
  note: { flex: 1, paddingHorizontal: SPACING.xl },
  noteTabs: { flexDirection: "row", alignItems: "center", justifyContent: "space-around", marginTop: SPACING.md,
    height: HEADER_TARGET + 1, borderBottomWidth: 1, borderColor: PAPER_THEME.border },
  noteCover: { width: "100%", height: "65%", maxWidth: 576, maxHeight: 576, marginTop: SPACING.xxxl,
    alignSelf: "center", alignItems: "center", justifyContent: "center", gap: SPACING.xl,
    borderRadius: RADII.sm, backgroundColor: jade },
  line: { height: 23, justifyContent: "center" },
  row: { flexDirection: "row", gap: 10, alignItems: "center" },
  spread: { justifyContent: "space-between" },
  stack: { gap: 10 },
  center: { gap: 12, alignItems: "center" },
  fill: { flex: 1, minWidth: 0 },
  panel: { borderRadius: RADII.md, borderColor: "#e1d6c5", borderWidth: 1, backgroundColor: "#fffcf5", padding: SPACING.lg, gap: 14 },
  compact: { padding: SPACING.md, minHeight: 48 },
  dark: { borderColor: "rgba(255,247,230,0.15)", backgroundColor: "rgba(255,247,230,0.07)" },
  option: { minHeight: 48, borderWidth: 1, borderColor: paper, backgroundColor: PAPER_THEME.bg, borderRadius: RADII.sm, padding: 14, justifyContent: "center" },
  pill: { height: 44, borderRadius: RADII.pill, backgroundColor: paper },
  selector: { backgroundColor: "#877d6e", minHeight: 52, paddingHorizontal: 16, borderRadius: 14 },
  grid: { width: "96%", aspectRatio: 1, alignSelf: "center", backgroundColor: "#fcf8ee", borderColor: ink, borderWidth: 1, borderRadius: 6 },
  horizontal: { position: "absolute", top: "50%", height: 1, width: "100%", backgroundColor: ink },
  vertical: { position: "absolute", left: "50%", width: 1, height: "100%", backgroundColor: ink },
  hero: { marginTop: 10, alignItems: "flex-start" },
  stamp: { width: 70, height: 70, borderRadius: 35, backgroundColor: seal, borderWidth: 1.5, borderStyle: "dashed", borderColor: "#d6ae9c" },
  notebook: { borderLeftWidth: 6, borderLeftColor: "#cfa596", borderTopLeftRadius: 7, borderBottomLeftRadius: 7, paddingVertical: 22, paddingLeft: 28 },
  flashcard: { minHeight: 284, gap: 24, alignItems: "center", justifyContent: "center", borderRadius: RADII.lg, backgroundColor: "#4b7777" },
  books: { justifyContent: "center", paddingVertical: 12 },
  cover: { width: "75%", maxWidth: 294, aspectRatio: 0.7, borderLeftWidth: 7, borderColor: "#96b4ae", borderRadius: 8,
    backgroundColor: "#b1c9c3", alignItems: "center", justifyContent: "center", gap: 18 },
  smallBook: { width: "46%", maxWidth: 175, flexShrink: 1 },
});
