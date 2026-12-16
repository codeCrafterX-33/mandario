import React, { useEffect, useRef, useState } from "react";
import { Image } from "expo-image";
import { StatusBar } from "expo-status-bar";
import { useLocalSearchParams, useRouter, type Href } from "expo-router";
import { Check, ChevronLeft, ChevronRight, Download, Plus, Search, Share2 } from "lucide-react-native";
import {
  Keyboard, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View, findNodeHandle, useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { assetUrl } from "@/api/client";
import { useMandarioAuth } from "@/auth/AuthProvider";
import { withLearningAccess } from "@/auth/withLearningAccess";
import { SkeletonBar } from "@/components/ScreenSkeleton";
import { StudioHeader } from "@/components/StudioHeader";
import { shareWorksheetPdf } from "@/features/characters/worksheetFile";
import { useWorksheetRead } from "@/features/characters/useWorksheetRead";
import { FONTS, HEADER_TARGET, PAPER_THEME as paper, RADII, SPACING as gap } from "@/theme/tokens";
import { drillHref, parseDrill } from "../../../../lib/character-drill";
import {
  appendWorksheetCharacters, parseWorksheetCharacters, strokeGifHref, worksheetCharacterLimit, worksheetLocalDay, worksheetSearchLimit,
  worksheetSize, worksheetTextLimit, type PaperSize,
} from "../../../../lib/worksheet-input";
import { worksheetApiHref, worksheetApiPath, type WorksheetRequest, type NativeWorksheetReady } from "../../../../lib/worksheet-request";
import type { WorksheetSearchResult } from "../../../../lib/worksheet-character-search";

type Params = {
  characters?: string | string[]; lesson?: string | string[]; drill?: string | string[];
  size?: string | string[]; pinyin?: string | string[]; art?: string | string[];
};

export default withLearningAccess(WorksheetRoute);

function WorksheetRoute() {
  const params = useLocalSearchParams<Params>();
  const lesson = parseDrill(params);
  const raw = lesson?.drill.split(".")[3] ?? params.characters;
  const initial = typeof raw === "string" ? raw.slice(0, worksheetTextLimit) : "";
  const characters = lesson?.word ? [...new Set(initial)].join("") : initial;
  return <WorksheetDesk key={JSON.stringify([lesson?.lesson, lesson?.drill, characters, params.size, params.pinyin, params.art])}
    lesson={lesson} characters={characters} initialSize={worksheetSize(params.size)}
    initialPinyin={lesson ? params.pinyin !== "0" : params.pinyin === "1"} initialArt={params.art === "1"} />;
}

function WorksheetDesk({characters, lesson, initialSize, initialArt, initialPinyin}: {
  characters: string; lesson: ReturnType<typeof parseDrill>; initialSize:PaperSize; initialPinyin:boolean; initialArt:boolean;
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, fontScale = 1 } = useWindowDimensions();
  const { getToken } = useMandarioAuth();
  const [draft, setDraft] = useState(characters);
  const [term, setTerm] = useState("");
  const [size, setSize] = useState(initialSize);
  const [pinyin, setPinyin] = useState(initialPinyin);
  const [art, setArt] = useState(initialArt);
  const [page, setPage] = useState(1);
  const [day] = useState(worksheetLocalDay);
  const [delay, setDelay] = useState(80);
  const [sharing, setSharing] = useState(false);
  const [shareError, setShareError] = useState("");
  const [failedImage, setFailedImage] = useState<string | null>(null);
  const exportTask = useRef<AbortController | null>(null);
  const shareAnchor = useRef<View>(null);

  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; exportTask.current?.abort(); };
  }, []);
  const parsed = parseWorksheetCharacters(draft);
  const count = Array.from(draft.replace(/\s/g,"")).length;
  const lessonSource = lesson && parsed.characters?.join("") === characters ? lesson : null;
  const request: WorksheetRequest | null = parsed.characters ? {
    source: lessonSource ? {kind:"lesson",lesson:lessonSource} : {kind:"custom",characters:parsed.characters},
    size, pinyin, art, day, page,
  } : null;
  const wide = width >= 860 && fontScale <= 1.2;
  const stacked = width < 360 || fontScale > 1.3;
  const previewPath = request ? worksheetApiHref("preview",request) : null;
  const preview = useWorksheetRead<NativeWorksheetReady>(previewPath, delay, "Couldn’t load the preview. Try again.");
  const query = term.trim();
  const search = useWorksheetRead<WorksheetSearchResult[]>(query ? worksheetApiPath + "/search?" + new URLSearchParams({q:query}) : null,
    230, "Couldn’t search characters. Try again.");
  const results = search.status === "ready" && Array.isArray(search.value) ? search.value : [];
  const ready = preview.status === "ready" && preview.value?.status === "ready" &&
    /^data:image\/png;base64,/.test(preview.value.image) && preview.value.image !== failedImage &&
    Array.isArray(preview.value.rows) && preview.value.width > 0 && preview.value.height > 0 ? preview.value : null;
  const invalid = parsed.error === "invalid" ? "Use Chinese characters and spaces only." :
    parsed.error === "limit" ? "Use up to twelve characters per worksheet." : "";
  const previewError = preview.status === "error" ? preview.message : preview.status === "ready" && !ready
    ? "Couldn’t display this sheet. Try again." : "";
  const allowRetry = preview.status !== "error" || ![400,422].includes(preview.code ?? 0);
  const canShare = Boolean(ready && request && !sharing);

  function change(fast: boolean, apply: () => void, reset = true) {
    exportTask.current?.abort();
    setShareError("");
    setFailedImage(null);
    setDelay(fast ? 80 : 280);
    if (reset) setPage(1);
    apply();
  }

  async function share() {
    if (!ready || !request || !canShare || exportTask.current) return;
    const controller = new AbortController();
    exportTask.current = controller;
    setSharing(true);
    setShareError("");
    Keyboard.dismiss();
    try {
      await shareWorksheetPdf(worksheetApiHref("pdf",request),size,getToken,controller.signal,
        findNodeHandle(shareAnchor.current) ?? undefined);
    } catch (error) {
      if (!controller.signal.aborted) setShareError(error instanceof Error && /^Sign in/.test(error.message)
        ? error.message : "Couldn’t prepare the PDF. Try sharing again.");
    } finally {
      exportTask.current = null;
      if (mounted.current) setSharing(false);
    }
  }

  return (
    <View style={s.screen}>
      <StatusBar style="dark" />
      <Image accessible={false} style={s.painting} contentFit="cover" contentPosition={{ left:"84%", top:"60%" }}
        source={{uri:assetUrl("/character-lab/quiet-strokes.webp")}} />
      <StudioHeader title="Character Lab" transparent backTarget={{
        routeName:"learn/characters", label:"Character Lab", goBack:() => {
          if (router.canGoBack()) router.back();
          else router.replace((lesson ? drillHref(lesson) : "/learn/characters") as Href);
        },
      }} />
      <ScrollView automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
        contentContainerStyle={[s.gutters,{paddingLeft:(insets.left ?? 0)+gap.lg, paddingRight:(insets.right ?? 0)+gap.lg, paddingBottom:insets.bottom+gap.xxxl}]}>
        <View style={s.body}>
          <View style={s.masthead}>
            <Text accessibilityRole="header" style={s.title}>Handwriting worksheet</Text>
            <Text style={s.copy}>{lessonSource
              ? ready?.title ?? "From your lesson. Edit the characters to make your own sheet."
              : "Choose characters for stroke-order, tracing and recall practice on paper."}</Text>
          </View>
          <View style={[s.workbench,wide && s.columns]}>
            <View style={s.editor}>
              <View style={s.entry}>
                <Text style={s.fieldLabel}>Characters</Text>
                <TextInput accessibilityLabel="Worksheet characters" multiline autoCapitalize="none" autoCorrect={false}
                  maxLength={worksheetTextLimit} placeholder="For example: 你 好 学" placeholderTextColor={paper.subtle}
                  value={draft} onChangeText={value=>change(false,()=>setDraft(value))} style={s.hanziInput} />
                <Text accessibilityLiveRegion="polite" style={invalid ? s.error : s.small}>
                  {invalid || `${count} of ${worksheetCharacterLimit} characters · Keep repeats to practise again.`}
                </Text>
              </View>
              <View style={s.entry}>
                <Text style={s.fieldLabel}>Find a character</Text>
                <View style={s.searchBox}>
                  <Search accessible={false} size={18} color={paper.muted} />
                  <TextInput accessibilityLabel="Find a character" autoCapitalize="none" autoCorrect={false}
                    returnKeyType="search" maxLength={worksheetSearchLimit} placeholder="Hanzi, Pinyin, or English"
                    placeholderTextColor={paper.subtle} style={s.searchInput} value={term} onChangeText={setTerm} />
                </View>
                {search.status === "pending" ? <View accessible accessibilityLabel="Searching characters" accessibilityRole="progressbar"
                  accessibilityState={{busy:true}} style={s.searchPlaceholder}><SkeletonBar w="48%" /></View> : null}
                {search.status === "error" ? <View style={s.entry}>
                  <Text accessibilityRole="alert" style={s.error}>{search.message}</Text>
                  <Pressable accessibilityRole="button" style={s.tap} onPress={search.retry}><Text style={s.link}>Retry search</Text></Pressable>
                </View> : null}
                {search.status === "ready" && !results.length ? <Text style={s.small} accessibilityLiveRegion="polite">
                  No matching characters with a stroke model.
                </Text> : null}
                {results.length ? <View style={s.resultList}>
                  {results.map(({hanzi,pinyin:reading,meaning,traditional}) => {
                    const add = appendWorksheetCharacters(draft,hanzi);
                    return <Pressable key={hanzi} accessibilityRole="button" accessibilityLabel={`Add ${hanzi}, ${reading}, ${meaning}`}
                      accessibilityState={{disabled:add===null}} disabled={add===null}
                      onPress={() => add !== null && change(true,()=>setDraft(add))}
                      style={({pressed})=>[s.result,add===null && s.dimmed,pressed && s.pressed]}>
                      <Text accessibilityLanguage={traditional ? "zh-TW" : "zh-CN"} style={s.resultGlyph}>{hanzi}</Text>
                      <View style={s.grow}>
                        <Text style={s.reading}>{reading}</Text>
                        <Text style={s.small}>{meaning}{traditional ? " · Traditional" : ""}</Text>
                      </View>
                      <Plus accessible={false} size={19} color={paper.jade[700]} />
                    </Pressable>;
                  })}
                </View> : null}
                {query && results.length && count >= worksheetCharacterLimit ? <Text style={s.small}>Remove a character above to add another.</Text> : null}
              </View>
              <View style={s.settings}>
                <Text style={s.fieldLabel}>Paper size</Text>
                <View style={[s.sheetSizes,stacked && s.sheetSizesStack]}>
                  {(["a4","letter"] as const).map(option => (
                    <Pressable key={option} accessibilityRole="button" accessibilityState={{selected:size===option}}
                      style={({pressed})=>[s.sizeButton,size===option && s.selected,pressed && s.pressed]}
                      onPress={() => size!==option && change(true,()=>setSize(option))}>
                      <Text style={s.sizeLabel}>{option==="a4" ? "A4" : "US Letter"}</Text>
                      {size===option ? <Check accessible={false} size={16} color={paper.jade[700]} /> : null}
                    </Pressable>
                  ))}
                </View>
                <Option label="Pinyin" note={lessonSource ? "Use the readings from your lesson." : "Show an unambiguous reading when available."}
                  selected={pinyin} set={value=>change(true,()=>setPinyin(value))} />
                <Option label="Mandario artwork" note="A light bamboo painting above the writing grids." selected={art}
                  set={value=>change(true,()=>setArt(value))} />
              </View>
            </View>
            <View style={s.previewColumn}>
              <View style={[s.previewHeading,stacked && s.previewHeadingStack]}>
                <View style={s.grow}>
                  <Text accessibilityRole="header" style={s.sectionTitle}>Preview</Text>
                  <Text style={s.small}>{ready ? `Page ${ready.page} of ${ready.pages} · ${size==="a4" ? "A4" : "US Letter"}` :
                    size==="a4" ? "A4" : "US Letter"}</Text>
                </View>
                <Pressable ref={shareAnchor} accessibilityRole="button" accessibilityLabel={sharing ? "Preparing PDF" : "Share PDF"}
                  accessibilityHint="Opens the share sheet. Choose Save to Files or Print."
                  accessibilityState={{disabled:!canShare,busy:sharing}} disabled={!canShare}
                  onPress={() => void share()} style={({pressed})=>[s.primary,!canShare && s.inactive,pressed && s.pressed]}>
                  <Share2 accessible={false} size={18} color={canShare ? paper.cardSolid : paper.muted} />
                  <Text style={[s.primaryText,!canShare && s.inactiveText]}>{sharing ? "Preparing PDF…" : "Share PDF"}</Text>
                </Pressable>
              </View>
              {Platform.OS === "ios" && <Pressable accessibilityRole="link" accessibilityLabel="Download animated GIF"
                accessibilityHint="Preview stroke order and choose the speed and writing grid."
                disabled={!canShare} accessibilityState={{disabled:!canShare}}
                style={({pressed})=>[s.gifAction,pressed && s.pressed]}
                onPress={() => { Keyboard.dismiss(); router.push(strokeGifHref(draft) as Href); }}>
                <Download accessible={false} size={17} color={canShare ? paper.jade[700] : paper.muted} />
                <Text style={[s.link,!canShare && s.inactiveText]}>Download animated GIF</Text>
              </Pressable>}
              {shareError ? <Text accessibilityRole="alert" style={s.error}>{shareError}</Text> : null}
              {ready ? <View>
                <Image accessibilityLabel={`Worksheet page ${ready.page} for ${ready.rows.map(row=>row.hanzi).join("、")}`}
                  accessible source={{uri:ready.image}} cachePolicy="none" contentFit="contain"
                  onError={()=>setFailedImage(ready.image)} style={[s.sheet,{aspectRatio:ready.width/ready.height}]} />
                {ready.pages > 1 ? <View style={s.pagination}>
                  <Pressable accessibilityRole="button" accessibilityState={{disabled:ready.page===1}} disabled={ready.page===1}
                    onPress={()=>change(true,()=>setPage(ready.page-1),false)} style={s.tap}>
                    <ChevronLeft accessible={false} size={20} color={paper.jade[700]} /><Text style={s.link}>Previous page</Text>
                  </Pressable>
                  <Pressable accessibilityRole="button" accessibilityState={{disabled:ready.page===ready.pages}} disabled={ready.page===ready.pages}
                    onPress={()=>change(true,()=>setPage(ready.page+1),false)} style={s.tap}>
                    <Text style={s.link}>Next page</Text><ChevronRight accessible={false} size={20} color={paper.jade[700]} />
                  </Pressable>
                </View> : null}
              </View> : preview.status === "pending" ? <PaperPlaceholder size={size}/> : (
                <View style={s.blank}>
                  <Text accessibilityRole={previewError ? "alert" : undefined} style={previewError ? s.error : s.copy}>
                    {previewError || (invalid ? "Fix your characters to see the preview." : "Add characters to see the sheet.")}
                  </Text>
                  {previewError && allowRetry ? <Pressable accessibilityRole="button" style={s.tap}
                    onPress={()=>{setFailedImage(null);preview.retry();}}><Text style={s.link}>Retry preview</Text></Pressable> : null}
                </View>
              )}
            </View>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

function Option({label,note,selected,set}: {label:string;note:string;selected:boolean;set:(value:boolean)=>void}) {
  return <View style={s.option}>
    <View style={s.grow}><Text style={s.fieldLabel}>{label}</Text><Text style={s.small}>{note}</Text></View>
    <Switch accessibilityLabel={label} accessibilityHint={note} value={selected} onValueChange={set}
      trackColor={{false:paper.borderStrong,true:paper.jade[600]}} />
  </View>;
}

function PaperPlaceholder({size}: {size: PaperSize}) {
  return (
    <View accessible accessibilityRole="progressbar" accessibilityState={{busy:true}} accessibilityLabel="Preparing worksheet preview"
      style={[s.sheet,s.placeholder,{aspectRatio:size==="a4" ? 595.28/841.89 : 612/792}]}>
      <SkeletonBar w="32%" h={12} /><SkeletonBar w="54%" h={16} />
      {[1,2,3].map(index=><View key={index} style={s.gridPlaceholder}>
        <SkeletonBar w="28%" color={paper.jade[100]} />
        <View style={s.paperLines}>{[1,2,3,4,5,6].map(box=><View key={box} style={s.box}/>)}</View>
      </View>)}
    </View>
  );
}

const s = StyleSheet.create({
  screen:{flex:1,backgroundColor:paper.bg},
  painting:{...StyleSheet.absoluteFillObject,opacity:.3},
  gutters:{paddingTop:gap.lg},
  body:{width:"100%",maxWidth:1000,alignSelf:"center",gap:gap.xl},
  masthead:{gap:gap.xs},
  title:{fontFamily:FONTS.serif,fontSize:42,color:paper.ink},
  copy:{fontFamily:FONTS.outfit,fontSize:16,color:paper.muted},
  small:{fontFamily:FONTS.outfit,fontSize:14,color:paper.muted},
  workbench:{gap:gap.xxl},
  columns:{flexDirection:"row",alignItems:"flex-start"},
  editor:{flex:1,gap:gap.xl,minWidth:0},
  entry:{gap:gap.sm},
  fieldLabel:{fontFamily:FONTS.outfitSemiBold,fontSize:17,color:paper.ink},
  hanziInput:{fontSize:25,color:paper.ink,minHeight:62,padding:gap.md,backgroundColor:paper.cardSolid,
    borderRadius:RADII.sm,borderColor:paper.borderStrong,borderWidth:1},
  searchBox:{flexDirection:"row",alignItems:"center",gap:gap.sm,minHeight:HEADER_TARGET,paddingHorizontal:gap.md,
    backgroundColor:paper.cardSolid,borderWidth:1,borderRadius:RADII.sm,borderColor:paper.borderStrong},
  searchInput:{flex:1,minHeight:HEADER_TARGET,color:paper.ink,fontFamily:FONTS.outfit,fontSize:16},
  searchPlaceholder:{padding:gap.md,borderBottomWidth:1,borderColor:paper.border},
  resultList:{borderBottomWidth:1,borderColor:paper.borderStrong},
  result:{flexDirection:"row",alignItems:"center",minHeight:HEADER_TARGET,borderTopWidth:1,borderColor:paper.border,
    backgroundColor:paper.card,paddingHorizontal:gap.sm,paddingVertical:gap.sm,gap:gap.md},
  resultGlyph:{fontSize:25,color:paper.vermilion[700]},
  grow:{flex:1,minWidth:0},
  reading:{fontFamily:FONTS.outfitSemiBold,fontSize:16,color:paper.ink},
  dimmed:{opacity:.54},
  settings:{gap:gap.md,borderTopWidth:1,borderColor:paper.borderStrong,paddingTop:gap.lg},
  sheetSizes:{flexDirection:"row",gap:gap.sm},
  sheetSizesStack:{flexWrap:"wrap"},
  sizeButton:{minHeight:HEADER_TARGET,flex:1,flexBasis:104,flexDirection:"row",alignItems:"center",justifyContent:"center",
    gap:gap.sm,padding:gap.sm,borderWidth:1,borderColor:paper.borderStrong,borderRadius:RADII.sm,backgroundColor:paper.card},
  selected:{borderColor:paper.jade[700],backgroundColor:paper.jade[50]},
  sizeLabel:{fontFamily:FONTS.outfitSemiBold,fontSize:16,color:paper.jade[700],flexShrink:1},
  option:{flexDirection:"row",alignItems:"center",gap:gap.md,borderTopWidth:1,borderColor:paper.border,paddingTop:gap.md,
    paddingBottom:gap.xs,minHeight:HEADER_TARGET},
  previewColumn:{flex:1,gap:gap.md,minWidth:0},
  previewHeading:{flexDirection:"row",alignItems:"center",gap:gap.md},
  previewHeadingStack:{flexDirection:"column",alignItems:"stretch"},
  sectionTitle:{fontFamily:FONTS.serif,fontSize:30,color:paper.ink},
  primary:{minHeight:HEADER_TARGET,flexDirection:"row",alignItems:"center",justifyContent:"center",gap:gap.sm,borderRadius:RADII.sm,
    backgroundColor:paper.jade[700],paddingVertical:gap.sm,paddingHorizontal:gap.md,maxWidth:"100%"},
  primaryText:{fontFamily:FONTS.outfitSemiBold,fontSize:16,color:paper.cardSolid,flexShrink:1},
  inactive:{backgroundColor:paper.jade[100]},
  inactiveText:{color:paper.muted},
  pressed:{opacity:.76},
  sheet:{width:"100%",maxWidth:600,alignSelf:"center",borderWidth:1,borderColor:paper.borderStrong,backgroundColor:paper.cardSolid},
  placeholder:{gap:gap.md,padding:gap.md},
  gridPlaceholder:{flex:1,justifyContent:"space-evenly",borderTopWidth:1,borderColor:paper.border,paddingTop:gap.xs},
  paperLines:{gap:gap.xs,flexDirection:"row"},
  box:{flex:1,aspectRatio:1,borderWidth:1,borderColor:paper.border,backgroundColor:paper.bg},
  blank:{backgroundColor:paper.card,borderWidth:1,borderColor:paper.borderStrong,borderStyle:"dashed",padding:gap.lg,gap:gap.sm},
  tap:{minHeight:HEADER_TARGET,alignSelf:"flex-start",flexDirection:"row",alignItems:"center",gap:gap.xs},
  link:{fontFamily:FONTS.outfitSemiBold,fontSize:16,color:paper.jade[700],flexShrink:1},
  error:{fontFamily:FONTS.outfit,fontSize:15,color:paper.vermilion[700]},
  gifAction:{minHeight:HEADER_TARGET,flexDirection:"row",justifyContent:"center",alignItems:"center",gap:gap.sm,
    borderColor:paper.borderStrong,borderWidth:1,borderRadius:RADII.sm,padding:gap.sm,backgroundColor:paper.card},
  pagination:{flexDirection:"row",justifyContent:"space-between",gap:gap.sm,flexWrap:"wrap"},
});
