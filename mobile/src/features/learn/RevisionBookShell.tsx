import React, { useEffect, useState } from "react";
import { Modal, PanResponder, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, { FlipInYLeft, FlipInYRight, FlipOutYLeft, FlipOutYRight, useReducedMotion } from "react-native-reanimated";
import { Bookmark, ChevronDown, ChevronLeft, ChevronRight, ChevronsDown, ChevronsUp, Hand, X } from "lucide-react-native";
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import { FONTS, PAPER_THEME as paper } from "@/theme/tokens";

type Props = {
  title: string;
  label: string;
  bookmarkKey: string;
  variant?: "revision";
  pages: readonly { id: string; title: string; section?: string }[];
  renderPage: (index: number) => React.ReactNode;
};

export function RevisionBookShell(props: Props) {
  return props.pages.length ? <Book key={props.bookmarkKey} {...props} /> : null;
}

function Book({ title, label, pages, bookmarkKey, renderPage, variant }: Props) {
  const { height } = useWindowDimensions();
  const revision = variant === "revision";
  const reduced = useReducedMotion();
  const insets = useSafeAreaInsets();
  const [leaf, setLeaf] = useState<number | null>(null);
  const [reverse, setReverse] = useState(false);
  const [contents, setContents] = useState(false);
  const [full, setFull] = useState(false);
  const [toolbarVisible, setToolbarVisible] = useState(true);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [hints, setHints] = useState(true);
  const [hasTurned, setHasTurned] = useState(false);
  const [marked, setMarked] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const page = Math.min(leaf ?? 0, pages.length - 1);
  const bookmark = marked === "intro" && revision && pages[0].id === "goals"
    ? 0
    : pages.findIndex(entry => entry.id === marked);
  const isMarked = page === bookmark;

  useEffect(() => {
    let active = true;
    void AsyncStorage.getItem(bookmarkKey).then(value => {
      if (active) setMarked(value);
    }).catch(() => {}).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [bookmarkKey]);

  async function toggleBookmark() {
    if (loading) return;
    setLoading(true);
    const id = pages[page].id;
    try {
      if (isMarked) await AsyncStorage.removeItem(bookmarkKey);
      else await AsyncStorage.setItem(bookmarkKey, id);
      setMarked(isMarked ? null : id);
      setError(false);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }

  function turn(index: number) {
    if (index < 0 || index >= pages.length) return;
    if (leaf !== null && index !== page) setHasTurned(true);
    setReverse(leaf !== null && index < page);
    setContents(false);
    setLeaf(index);
  }

  const swipe = PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_, { dx, dy }) => Math.abs(dx) > 14 && Math.abs(dx) > Math.abs(dy) * 1.6,
    onPanResponderRelease: (_, { dx, dy }) => {
      if (Math.abs(dx) >= 44 && Math.abs(dx) > Math.abs(dy) * 1.6) turn(page + (dx < 0 ? 1 : -1));
    },
  });
  const resume = bookmark >= 0 && (leaf === null || !isMarked) && (
    <Pressable accessibilityRole="button" style={styles.action} onPress={() => turn(bookmark)}>
      <Text style={styles.link}>Resume bookmark · Page {bookmark + 1}</Text>
    </Pressable>
  );
  const sections = new Map<string, number>();
  pages.forEach((entry, index) => {
    const name = entry.section ?? entry.title;
    if (!sections.has(name)) sections.set(name, index);
  });
  const enter = reduced ? undefined : (reverse ? FlipInYLeft : FlipInYRight).duration(320);
  const exit = reduced ? undefined : (reverse ? FlipOutYRight : FlipOutYLeft).duration(230);
  if (revision) {
    const visibleSection = pages[page].section ?? pages[page].title;
    const cap = Math.min(576, Math.max(300, height * 0.65));
    function closeBook() {
      setFull(false);
      setContents(false);
      setToolbarVisible(true);
      setControlsVisible(true);
      setLeaf(null);
    }

    function sectionPicker() {
      return (
        <View style={edition.contentsField}>
          <Text style={edition.caption}>Contents</Text>
          <Pressable accessibilityRole="combobox" accessibilityLabel="Contents" accessibilityValue={{ text: visibleSection }}
            accessibilityState={{ expanded: contents }} style={edition.select} onPress={() => setContents(value => !value)}>
            <Text style={edition.buttonText}>{visibleSection}</Text>
            <ChevronDown size={16} color="#175a67" />
          </Pressable>
          {contents && (
            <ScrollView nestedScrollEnabled style={edition.contentsMenu} keyboardShouldPersistTaps="handled">
              {[...sections].map(([name, index]) => (
                <Pressable key={name} accessibilityRole="button" accessibilityState={{ selected: visibleSection === name }}
                  onPress={() => turn(index)} style={[edition.section, visibleSection === name && edition.activeSection]}>
                  <Text style={edition.buttonText}>{name}</Text>
                </Pressable>
              ))}
            </ScrollView>
          )}
        </View>
      );
    }

    function control(label: string, onPress: () => void, { primary, disabled, accessibilityLabel }: {
      primary?: boolean; disabled?: boolean; accessibilityLabel?: string;
    } = {}) {
      return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? label}
        accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
        style={[edition.button, primary && edition.redButton, disabled && edition.disabled]}>
        <Text style={[edition.buttonText, primary && edition.buttonLight]}>{label}</Text>
      </Pressable>;
    }

    if (leaf === null) return (
      <View style={edition.volume}>
        <Animated.View key="revision-cover" entering={reduced ? undefined : FlipInYLeft.duration(330)}
          exiting={reduced ? undefined : FlipOutYLeft.duration(400)} style={edition.coverShadow}>
          <Pressable accessibilityRole="button" accessibilityLabel={`Open book: ${title}`} accessibilityHint={bookmark >= 0 ? `Opens bookmarked page ${bookmark + 1}` : "Opens the revision book"}
            disabled={loading} accessibilityState={{ disabled: loading, expanded: false }}
            onPress={() => turn(bookmark >= 0 ? bookmark : 0)} style={[edition.cover, { minHeight: cap }]}>
            <View pointerEvents="none" style={StyleSheet.absoluteFill}>
              <Svg width="100%" height="100%" accessible={false}>
                <Defs>
                  <LinearGradient id="binding" x1="0%" y1="0%" x2="100%" y2="0%">
                    <Stop offset="0" stopColor="#103e49" />
                    <Stop offset="0.035" stopColor="#327582" />
                    <Stop offset="0.061" stopColor="#154b58" />
                    <Stop offset="0.12" stopColor="#236775" />
                    <Stop offset="0.94" stopColor="#236775" />
                    <Stop offset="1" stopColor="#18505d" />
                  </LinearGradient>
                </Defs>
                <Rect width="100%" height="100%" fill="url(#binding)" />
              </Svg>
            </View>
            <View pointerEvents="none" style={edition.outerRule} />
            <View pointerEvents="none" style={edition.innerRule} />
            <Text style={edition.coverLabel}>Mandario · {label}</Text>
            <View style={edition.coverRule} />
            <Text style={edition.coverTitle}>{title}</Text>
            <Text style={edition.coverLabel}>Open book →</Text>
          </Pressable>
        </Animated.View>
        {resume}
      </View>
    );

    const openBook = (
      <View style={edition.openBook}>
        {!full && (
          <View style={edition.openTools}>
            <View style={edition.tools}>
              <Pressable accessibilityRole="button" accessibilityLabel={toolbarVisible ? "Hide book toolbar" : "Show book toolbar"}
                accessibilityState={{ expanded: toolbarVisible }} style={[edition.button, edition.iconButton]}
                onPress={() => { setToolbarVisible(value => !value); setContents(false); }}>
                {toolbarVisible ? <ChevronsUp size={18} color="#175a67" /> : <ChevronsDown size={18} color="#175a67" />}
              </Pressable>
              {toolbarVisible && <>
                {control(controlsVisible ? "Hide controls" : "Show controls", () => setControlsVisible(value => !value))}
                {control("Reading mode", () => { setContents(false); setFull(true); }, { primary: true })}
              </>}
            </View>
            {toolbarVisible && sectionPicker()}
          </View>
        )}
        {full && sectionPicker()}
        <View style={edition.spread}>
          <View pointerEvents="none" style={[edition.pageStack, edition.stackLower]} />
          <View pointerEvents="none" style={edition.pageStack} />
          <View pointerEvents="none" style={edition.stitch} />
          {!full && <Pressable accessibilityRole="button" accessibilityLabel="Bookmark page" accessibilityHint="Save or remove this page as your bookmark"
            accessibilityState={{ selected: isMarked, disabled: loading }} disabled={loading} style={edition.ribbon}
            onPress={() => void toggleBookmark()}>
            <Svg width={23} height={35} viewBox="0 0 23 35" accessible={false}>
              <Path d="M0 0H23V35L11.5 27L0 35Z" fill={isMarked ? "#a7372a" : "#a86b60"} />
            </Svg>
          </Pressable>}
          {error && <Text accessibilityRole="alert" style={styles.error}>Couldn’t save this bookmark on your device.</Text>}
          <Animated.View key={pages[page].id} entering={enter} exiting={exit}
            style={[edition.leaf, { minHeight: full ? Math.max(320, height - insets.top - insets.bottom - 180) : Math.max(380, cap - 12) }]} {...swipe.panHandlers}>
            <View pointerEvents="none" style={edition.gutter}>
              <Svg width="100%" height="100%" accessible={false}>
                <Defs>
                  <LinearGradient id="paperFold" x1="0%" y1="0%" x2="100%" y2="0%">
                    <Stop offset="0" stopColor="#d9c9a8" stopOpacity={0.66} />
                    <Stop offset="1" stopColor="#fcf9ef" stopOpacity={0} />
                  </LinearGradient>
                </Defs>
                <Rect width="100%" height="100%" fill="url(#paperFold)" />
              </Svg>
            </View>
            <View style={edition.leafBody}>{renderPage(page)}</View>
            {!full && hints && !hasTurned && page === 0 && pages.length > 1 &&
              <View pointerEvents="none" style={edition.swipeCue}>
                <Hand size={16} color="#215c62" /><Text style={edition.swipeText}>Swipe left</Text>
              </View>}
            <Text accessibilityElementsHidden importantForAccessibility="no" style={edition.folio}>{page + 1}</Text>
          </Animated.View>
        </View>
        {(full || controlsVisible) && (
          <View style={edition.pager}>
            {page === 0 && !full ? control("← Close", closeBook, { accessibilityLabel: "Close book" })
              : control("← Previous", () => turn(page - 1), { accessibilityLabel: "Previous page", disabled: page === 0 })}
            <Text accessibilityLiveRegion="polite" style={edition.pageCount}>Page {page + 1} of {pages.length}</Text>
            {control("Next →", () => turn(page + 1), { accessibilityLabel: "Next page", disabled: page === pages.length - 1 })}
          </View>
        )}
        {!full && controlsVisible && (
          <View style={edition.hints}>
            {control(hints ? "Hide hints" : "Show hints", () => setHints(value => !value))}
            {page !== 0 && control("Close book", closeBook)}
          </View>
        )}
        {!full && controlsVisible && hints && <Text style={edition.caption}>Swipe left or right to turn pages. Tap the ribbon to bookmark this page on this device.</Text>}
      </View>
    );
    if (!full) return openBook;
    return <Modal visible animationType={reduced ? "none" : "fade"} onRequestClose={() => { setContents(false); setFull(false); }}>
      <View style={[edition.reading, { paddingTop: insets.top, paddingBottom: insets.bottom, paddingLeft: insets.left, paddingRight: insets.right }]}>
        <View style={edition.readingHeader}>
          <Text accessibilityRole="header" style={edition.readingTitle}>Reading mode</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Exit reading mode"
            onPress={() => { setContents(false); setFull(false); }} style={[edition.button, edition.iconButton]}><X size={19} color="#173e31" /></Pressable>
        </View>
        <ScrollView contentContainerStyle={edition.readingContent}>{openBook}</ScrollView>
      </View>
    </Modal>;
  }

  const book = (
    <View style={styles.book}>
      {leaf === null ? <Animated.View key="cover" exiting={reduced ? undefined : FlipOutYLeft.duration(340)}>
        <Pressable accessibilityRole="button" accessibilityLabel={`Open book: ${title}`} style={styles.cover} onPress={() => turn(0)}>
          <Text style={styles.kicker}>{label}</Text>
          <Text style={styles.title}>{title}</Text>
          <View style={styles.rule} />
          <Text style={styles.kicker}>Open book →</Text>
        </Pressable>
        {resume}
      </Animated.View> : <>
        <View style={styles.toolbar}>
          <Pressable accessibilityRole="button" accessibilityLabel="Previous page" disabled={page === 0}
            style={styles.action} onPress={() => turn(page - 1)}><ChevronLeft color={page ? paper.ink : paper.subtle} /></Pressable>
          <Text style={styles.link} accessibilityLiveRegion="polite">Page {page + 1} of {pages.length}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Next page" disabled={page === pages.length - 1}
            style={styles.action} onPress={() => turn(page + 1)}><ChevronRight color={page + 1 < pages.length ? paper.ink : paper.subtle} /></Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Bookmark page" disabled={loading} accessibilityState={{ selected: isMarked }}
            style={styles.action} onPress={() => void toggleBookmark()}>
            <Bookmark size={20} color={paper.jade[700]} fill={isMarked ? paper.jade[700] : "none"} />
          </Pressable>
        </View>
        <View style={styles.toolbar}>
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: contents }} style={styles.action} onPress={() => setContents(!contents)}>
            <Text style={styles.link}>Contents</Text>
          </Pressable>
          <Pressable accessibilityRole="button" style={styles.action} onPress={() => setFull(!full)}>
            <Text style={styles.link}>{full ? "Exit reading mode" : "Full height"}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" style={styles.action} onPress={() => { setFull(false); setContents(false); setLeaf(null); }}>
            <Text style={styles.link}>Close book</Text>
          </Pressable>
        </View>
        {error && <Text accessibilityLiveRegion="polite" style={styles.error}>Couldn’t save this bookmark on your device.</Text>}
        {resume}
        {contents ? <View style={styles.paper}>
          {[...sections].map(([name, index]) =>
            <Pressable key={name} accessibilityRole="button" accessibilityState={{ selected: (pages[page].section ?? pages[page].title) === name }}
              style={styles.section} onPress={() => turn(index)}>
              <Text style={styles.link}>{name}</Text>
            </Pressable>)}
        </View> : <Animated.View key={pages[page].id} entering={enter} exiting={exit} style={styles.paper} {...swipe.panHandlers}>
          {renderPage(page)}
        </Animated.View>}
      </>}
    </View>
  );
  if (!full) return book;
  return <Modal visible animationType={reduced ? "none" : "fade"} onRequestClose={() => setFull(false)}>
    <View style={[styles.reader, { paddingTop: insets.top, paddingBottom: insets.bottom, paddingLeft: insets.left, paddingRight: insets.right }]}>
      <ScrollView contentContainerStyle={styles.full}>{book}</ScrollView>
    </View>
  </Modal>;
}

const styles = StyleSheet.create({
  reader: { flex: 1, backgroundColor: "#fffaf0" },
  full: { flexGrow: 1 },
  book: { flexGrow: 1, borderRadius: 14, borderWidth: 1, borderColor: "#cdbfa9", backgroundColor: "#fffaf0", overflow: "hidden" },
  cover: { minHeight: 310, padding: 28, gap: 18, justifyContent: "center", backgroundColor: "#174d43", borderLeftWidth: 12,
    borderLeftColor: "#10362e", borderRightWidth: 5, borderRightColor: "#e9e0ce" },
  kicker: { fontFamily: FONTS.monoBold, fontSize: 12, color: "#f5d79d", letterSpacing: 1 },
  title: { fontFamily: FONTS.serif, fontSize: 36, color: "#fffaf0" },
  rule: { width: 68, height: 1, backgroundColor: "#f5d79d" },
  toolbar: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-around", backgroundColor: "#f1e7d5" },
  action: { minHeight: 44, minWidth: 44, alignItems: "center", justifyContent: "center", paddingHorizontal: 8 },
  link: { fontFamily: FONTS.outfitSemiBold, color: paper.jade[700] },
  error: { fontFamily: FONTS.outfit, color: paper.vermilion[700], padding: 12 },
  section: { minHeight: 44, justifyContent: "center", borderBottomWidth: 1, borderBottomColor: paper.border },
  paper: { flexGrow: 1, padding: 16, gap: 9, minHeight: 310, backgroundColor: "#fffaf0" },
});


const edition = StyleSheet.create({
  volume: { maxWidth: 576, width: "100%", alignSelf: "center", marginTop: 16, marginBottom: 12 },
  coverShadow: { borderTopLeftRadius: 7, borderBottomLeftRadius: 7, borderTopRightRadius: 16, borderBottomRightRadius: 16,
    backgroundColor: "#236775", shadowColor: "#201b15", shadowOpacity: 0.26, shadowOffset: { width: 4, height: 7 }, shadowRadius: 12, elevation: 6 },
  cover: { justifyContent: "center", alignItems: "center", gap: 19, paddingLeft: 38, paddingRight: 25, paddingVertical: 28, overflow: "hidden",
    borderWidth: 1, borderColor: "#103e49", borderTopLeftRadius: 7, borderBottomLeftRadius: 7, borderTopRightRadius: 16, borderBottomRightRadius: 16 },
  outerRule: { position: "absolute", top: 16, bottom: 16, left: 24, right: 14, borderWidth: 1, borderColor: "#ead8a870", borderTopRightRadius: 12, borderBottomRightRadius: 12 },
  innerRule: { position: "absolute", top: 21, bottom: 21, left: 29, right: 19, borderWidth: 1, borderColor: "#ead8a84d", borderTopRightRadius: 9, borderBottomRightRadius: 9 },
  coverLabel: { color: "#ead8a8", textAlign: "center", fontSize: 11, letterSpacing: 2, fontWeight: "600", textTransform: "uppercase" },
  coverTitle: { fontFamily: Platform?.OS === "android" ? "serif" : "Georgia", color: "#ead8a8", fontSize: 25, textAlign: "center" },
  coverRule: { width: 56, height: 1, backgroundColor: "#ead8a880" },
  openBook: { gap: 10, marginTop: 4 },
  openTools: { gap: 8, marginBottom: 9 },
  tools: { flexDirection: "row", flexWrap: "wrap", justifyContent: "flex-end", gap: 7, alignItems: "center" },
  button: { minHeight: 44, justifyContent: "center", alignItems: "center", paddingHorizontal: 9, paddingVertical: 5, borderWidth: 1,
    borderColor: "#cdbfa9", borderRadius: 8, backgroundColor: "#fffaf0", maxWidth: "100%" },
  redButton: { backgroundColor: "#b23121", borderColor: "#b23121" },
  buttonText: { color: "#173e31", fontSize: 13, fontWeight: "600", flexShrink: 1 },
  buttonLight: { color: "#fffaf0" },
  iconButton: { minWidth: 44 },
  disabled: { opacity: 0.45 },
  caption: { color: "#615c51", fontSize: 12, lineHeight: 18, fontWeight: "500" },
  contentsField: { gap: 4 },
  select: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, minHeight: 44,
    borderWidth: 1, borderColor: "#cdbfa9", backgroundColor: "#fffbf3", borderRadius: 6, paddingHorizontal: 12, paddingVertical: 5 },
  contentsMenu: { maxHeight: 260, borderWidth: 1, borderColor: "#cdbfa9", borderRadius: 8, backgroundColor: "#fffaf0" },
  section: { minHeight: 44, paddingVertical: 8, paddingHorizontal: 12, justifyContent: "center", borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: "#d9ccb5" },
  activeSection: { backgroundColor: "#e3efeb" },
  spread: { position: "relative", backgroundColor: "#236775", borderWidth: 1, borderColor: "#103e49",
    borderTopLeftRadius: 6, borderBottomLeftRadius: 6, borderTopRightRadius: 17, borderBottomRightRadius: 17,
    paddingTop: 5, paddingLeft: 15, paddingRight: 6, paddingBottom: 7, marginBottom: 6,
    shadowColor: "#201b15", shadowRadius: 8, shadowOpacity: 0.19, shadowOffset: { width: 3, height: 5 }, elevation: 4 },
  pageStack: { position: "absolute", top: 7, left: 15, right: -3, bottom: 1, backgroundColor: "#f0e6d4", borderWidth: 1, borderColor: "#cbbb9e",
    borderTopLeftRadius: 3, borderBottomLeftRadius: 3, borderTopRightRadius: 15, borderBottomRightRadius: 15 },
  stackLower: { right: -6, bottom: -3, top: 10 },
  stitch: { position: "absolute", top: 13, bottom: 9, left: 6, borderLeftWidth: 1, borderColor: "#74a19d", borderStyle: "dashed" },
  ribbon: { position: "absolute", top: -8, right: 22, zIndex: 6, minWidth: 44, minHeight: 44, alignItems: "center" },
  leaf: { overflow: "hidden", paddingTop: 29, paddingBottom: 15, paddingLeft: 18, paddingRight: 15,
    borderWidth: 1, borderColor: "#d9ccb5", borderTopLeftRadius: 3, borderBottomLeftRadius: 3,
    borderTopRightRadius: 14, borderBottomRightRadius: 14, backgroundColor: "#fcf9ef" },
  gutter: { position: "absolute", top: 0, bottom: 0, left: 0, width: 24 },
  leafBody: { flexGrow: 1, gap: 12 },
  swipeCue: { flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: 8, marginVertical: 10 },
  swipeText: { color: "#215c62", fontSize: 12, fontWeight: "600" },
  folio: { color: "#71717a", textAlign: "center", fontSize: 13, borderTopColor: "#d9ccb5", borderTopWidth: 1, paddingTop: 13, marginTop: 18 },
  pager: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", justifyContent: "space-between", gap: 6 },
  pageCount: { fontSize: 13, fontWeight: "700", color: "#173e31", textAlign: "center" },
  hints: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  reading: { flex: 1, backgroundColor: "#faf7f2" },
  readingHeader: { paddingHorizontal: 16, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  readingTitle: { color: "#18181b", fontSize: 19, fontWeight: "700" },
  readingContent: { paddingHorizontal: 15, paddingTop: 6, paddingBottom: 20 },
});
