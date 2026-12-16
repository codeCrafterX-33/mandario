import React, { useEffect, useRef, useState } from "react";
import { useIsFocused } from "@react-navigation/native";
import { Image } from "expo-image";
import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Check, Minus, Pause, Play, Plus, Share2 } from "lucide-react-native";
import { findNodeHandle, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, useWindowDimensions, View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { assetUrl } from "@/api/client";
import { useMandarioAuth } from "@/auth/AuthProvider";
import { withLearningAccess } from "@/auth/withLearningAccess";
import { StudioHeader } from "@/components/StudioHeader";
import { SkeletonBar } from "@/components/ScreenSkeleton";
import { prepareStrokeGif, type StrokeGifFile } from "@/features/characters/worksheetFile";
import { FONTS, HEADER_TARGET, PAPER_THEME as paper, RADII, SPACING as gap } from "@/theme/tokens";
import { parseWorksheetCharacters, strokeGifGroups, strokeGifSpeeds } from "../../../../lib/worksheet-input";

export default withLearningAccess(StrokeGifRoute);

function StrokeGifRoute() {
  const { characters } = useLocalSearchParams<{characters?:string | string[]}>();
  const { characters: glyphs } = parseWorksheetCharacters(characters);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  // Android's Share API doesn't support file URLs. Keep its existing web entry.
  if (Platform.OS !== "ios") return <Redirect href="/learn/characters" />;
  return <View style={s.screen}>
    <StatusBar style="dark" />
    <Image accessible={false} style={s.painting} contentFit="cover" contentPosition={{left:"84%", top:"60%"}}
      source={{uri:assetUrl("/character-lab/quiet-strokes.webp")}} />
    <StudioHeader title="Stroke order GIF" transparent backTarget={{
      routeName:"learn/characters", label:"Character Lab", goBack:() => {
        if (router.canGoBack()) router.back();
        else router.replace("/learn/characters");
      },
    }} />
    <ScrollView contentContainerStyle={{paddingTop:gap.lg,paddingLeft:(insets.left ?? 0)+gap.lg,
      paddingRight:(insets.right ?? 0)+gap.lg,paddingBottom:insets.bottom+gap.xxl}}>
      {glyphs ? <GifEditor key={glyphs.join("")} groups={strokeGifGroups(glyphs)} /> :
        <View style={s.body}>
          <Text accessibilityRole="alert" style={s.label}>Choose characters in Character Lab or a handwriting worksheet first.</Text>
          <Pressable accessibilityRole="link" style={s.action} onPress={()=>router.replace("/learn/characters")}>
            <Text style={s.actionText}>Open Character Lab</Text>
          </Pressable>
        </View>}
    </ScrollView>
  </View>;
}

function GifEditor({groups}: {groups:string[]}) {
  const [part, setPart] = useState(0);
  const [speedIndex, setSpeedIndex] = useState(strokeGifSpeeds.indexOf("1"));
  const [grid, setGrid] = useState(true);
  const reduced = useReducedMotion();
  const [playing, setPlaying] = useState(!reduced);
  const { width, fontScale = 1 } = useWindowDimensions();
  const wide = width >= 760 && fontScale <= 1.3;
  const speed = strokeGifSpeeds[speedIndex];
  const glyphs = groups[part];
  return <View style={[s.body, wide && s.wide]}>
    {groups.length === 1 ? <Text style={s.glyphs} accessibilityLanguage="zh-CN">{glyphs}</Text> :
      <View style={s.sets}>
        <Text style={s.note}>Choose a set. Each GIF shows up to six characters.</Text>
        <View style={s.choices}>
          {groups.map((group,index)=><Pressable key={index} accessibilityRole="button" accessibilityLabel={`Set ${index+1}: ${group}`}
            accessibilityState={{selected:index===part}} onPress={()=>setPart(index)}
            style={({pressed})=>[s.choice, index===part && s.selected, pressed && s.pressed]}>
            <Text accessibilityLanguage="zh-CN" style={s.choiceText}>{group}</Text>
            {index===part && <Check accessible={false} color={paper.jade[700]} size={16} />}
          </Pressable>)}
        </View>
      </View>}
    <GifPreview key={glyphs + ":" + speed + ":" + grid} glyphs={glyphs} speed={speed} grid={grid}
      playing={playing} toggle={()=>setPlaying(value=>!value)} wide={wide}>
      <View style={s.setting}>
        <Text style={s.label}>Playback speed</Text>
        <View style={s.stepper}>
          {[-1,1].map(direction=>{
            const Icon = direction === -1 ? Minus : Plus;
            const next = speedIndex+direction;
            const disabled = next < 0 || next >= strokeGifSpeeds.length;
            return <React.Fragment key={direction}>
              {direction === 1 && <Text style={s.number} accessibilityLiveRegion="polite">{speed}×</Text>}
              <Pressable accessibilityRole="button" accessibilityLabel={direction === -1 ? "Decrease playback speed" : "Increase playback speed"}
                accessibilityState={{disabled}} disabled={disabled} onPress={()=>setSpeedIndex(next)}
                style={({pressed})=>[s.step,pressed && s.pressed]}>
                <Icon accessible={false} color={disabled ? paper.subtle : paper.jade[700]} size={19} />
              </Pressable>
            </React.Fragment>;
          })}
        </View>
      </View>
      <View style={s.setting}>
        <Text style={s.label}>Writing grid</Text>
        <Switch accessibilityLabel="Writing grid" value={grid} onValueChange={setGrid}
          trackColor={{false:paper.borderStrong,true:paper.jade[600]}} />
      </View>
    </GifPreview>
  </View>;
}

function GifPreview({glyphs,speed,grid,playing,toggle,wide,children}: {
  glyphs:string; speed:string; grid:boolean; playing:boolean; toggle:()=>void; wide:boolean; children:React.ReactNode;
}) {
  const { getToken } = useMandarioAuth();
  const [file, setFile] = useState<StrokeGifFile | null>(null);
  const [decoded, setDecoded] = useState(false);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [sharing, setSharing] = useState(false);
  const [shareFailed, setShareFailed] = useState(false);
  const anchor = useRef<View>(null);
  const image = useRef<React.ComponentRef<typeof Image>>(null);
  const focused = useIsFocused();
  const animate = focused && playing;
  const ready = file && decoded && !error;
  const token = useRef(getToken);
  useEffect(()=>{token.current=getToken;},[getToken]);

  // This component is keyed by the full selection. Changing an option removes
  // the old preview and its Share action synchronously, even before cleanup.
  useEffect(()=>{
    const controller = new AbortController();
    let local: StrokeGifFile | undefined;
    const timer = setTimeout(async()=>{
      try {
        local = await prepareStrokeGif(glyphs,speed,grid,token.current,controller.signal);
        if (controller.signal.aborted) await local.discard();
        else setFile(local);
      } catch (cause) {
        if (!controller.signal.aborted) setError(cause instanceof Error && cause.message.startsWith("Sign in")
          ? cause.message : "Couldn’t prepare this animation. Try again.");
      }
    },220);
    return ()=>{
      clearTimeout(timer);
      controller.abort();
      void local?.discard();
    };
  },[glyphs,speed,grid,retry]);

  useEffect(()=>{
    if (!ready || !image.current) return;
    const action = animate ? image.current.startAnimating() : image.current.stopAnimating();
    void action.catch(()=>setError("Couldn’t play this animation. Try again."));
  },[ready,animate]);

  async function share() {
    if (!ready || sharing) return;
    setSharing(true);
    setShareFailed(false);
    try {
      await file.share(findNodeHandle(anchor.current) ?? undefined);
    } catch {
      setShareFailed(true);
    } finally { setSharing(false); }
  }

  return <View style={[s.content,wide && s.columns]}>
    <View style={s.preview}>
      <View style={s.square}>
        {file && !error && <Image ref={image} source={{uri:file.uri}} accessible accessibilityLabel={"Stroke order for " + glyphs}
          style={StyleSheet.absoluteFill} cachePolicy="none" contentFit="contain" autoplay={animate}
          onError={()=>setError("Couldn’t display this GIF. Try again.")}
          onLoad={event=>{
            if (event.source.isAnimated === false) setError("Couldn’t display this animation. Try again.");
            else setDecoded(true);
          }} />}
        {error ? <View style={s.problem}>
          <Text accessibilityRole="alert" style={s.error}>{error}</Text>
          <Pressable accessibilityRole="button" style={s.secondary} onPress={()=>{
            setFile(null); setDecoded(false); setError(""); setShareFailed(false); setRetry(n=>n+1);
          }}><Text style={s.link}>Try again</Text></Pressable>
        </View> : !ready && <View accessible accessibilityRole="progressbar" accessibilityState={{busy:true}}
          accessibilityLabel="Preparing GIF" style={s.loading}>
          <Text style={s.outline} allowFontScaling={false}>{Array.from(glyphs)[0]}</Text>
          <SkeletonBar w="35%" h={6} color={paper.jade[100]} />
        </View>}
      </View>
      {ready ? <Pressable accessibilityRole="button" accessibilityLabel={playing ? "Pause preview" : "Play preview"}
        style={({pressed})=>[s.secondary,pressed && s.pressed]} onPress={toggle}>
        {playing ? <Pause accessible={false} size={17} color={paper.jade[700]} /> : <Play accessible={false} size={17} color={paper.jade[700]} />}
        <Text style={s.link}>{playing ? "Pause preview" : "Play preview"}</Text>
      </Pressable> : <Text style={s.status}>{error ? "" : "Preparing GIF…"}</Text>}
    </View>
    <View style={s.options}>
      {children}
      <Pressable ref={anchor} accessibilityRole="button" accessibilityLabel="Share GIF"
        accessibilityHint="Choose Save to Files, or send the animation." accessibilityState={{disabled:!ready || sharing,busy:sharing}}
        disabled={!ready || sharing} style={({pressed})=>[s.action,!ready && s.inactive,pressed && s.pressed]} onPress={()=>void share()}>
        <Share2 accessible={false} color={ready ? paper.cardSolid : paper.muted} size={18} />
        <Text style={[s.actionText,!ready && s.dimmed]}>Share GIF</Text>
      </Pressable>
      {shareFailed ? <Text accessibilityRole="alert" style={s.error}>Couldn’t share this GIF. Try sharing again.</Text>
        : ready && <Text style={s.note}>{Math.ceil(file.size/1024)} KB · Choose Save to Files to keep a copy.</Text>}
    </View>
  </View>;
}

const s = StyleSheet.create({
  screen:{flex:1,backgroundColor:paper.bg},
  painting:{...StyleSheet.absoluteFillObject,opacity:.3},
  body:{width:"100%",maxWidth:480,alignSelf:"center",gap:gap.lg},
  wide:{maxWidth:880},
  glyphs:{fontSize:25,textAlign:"center",color:paper.ink},
  sets:{gap:gap.sm},
  note:{fontFamily:FONTS.outfit,fontSize:15,textAlign:"center",color:paper.muted},
  choices:{flexDirection:"row",gap:gap.sm,flexWrap:"wrap"},
  choice:{flex:1,flexBasis:166,minHeight:HEADER_TARGET,padding:gap.sm,flexDirection:"row",gap:gap.xs,alignItems:"center",
    justifyContent:"center",borderColor:paper.borderStrong,borderWidth:1,borderRadius:RADII.sm,backgroundColor:paper.card},
  selected:{borderColor:paper.jade[700],backgroundColor:paper.jade[50]},
  choiceText:{flexShrink:1,fontSize:18,color:paper.jade[700]},
  content:{gap:gap.md},
  columns:{flexDirection:"row",alignItems:"center",gap:gap.xxl},
  preview:{flexGrow:1,flexShrink:1,alignItems:"center",gap:gap.xs},
  square:{width:"100%",maxWidth:280,aspectRatio:1,justifyContent:"center",borderWidth:1,
    borderColor:paper.borderStrong,backgroundColor:paper.bg},
  loading:{...StyleSheet.absoluteFillObject,backgroundColor:paper.bg,justifyContent:"center",alignItems:"center",gap:gap.md},
  outline:{fontSize:132,color:paper.borderStrong},
  secondary:{minHeight:HEADER_TARGET,flexDirection:"row",alignItems:"center",justifyContent:"center",gap:gap.sm},
  link:{fontFamily:FONTS.outfitSemiBold,fontSize:16,color:paper.jade[700],flexShrink:1},
  status:{minHeight:HEADER_TARGET,paddingVertical:gap.md,fontFamily:FONTS.outfit,fontSize:16,color:paper.muted},
  options:{flexGrow:1,flexShrink:1,gap:gap.md},
  setting:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",flexWrap:"wrap",gap:gap.sm,
    minHeight:HEADER_TARGET,paddingTop:gap.sm,borderTopWidth:1,borderColor:paper.borderStrong},
  label:{fontFamily:FONTS.outfitSemiBold,fontSize:17,color:paper.ink,flexShrink:1},
  stepper:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",gap:gap.sm,maxWidth:"100%"},
  step:{width:HEADER_TARGET,height:HEADER_TARGET,alignItems:"center",justifyContent:"center",backgroundColor:paper.card,
    borderColor:paper.borderStrong,borderRadius:RADII.sm,borderWidth:1},
  number:{minWidth:56,flexShrink:1,textAlign:"center",fontFamily:FONTS.outfitSemiBold,fontSize:17,
    color:paper.ink,fontVariant:["tabular-nums"]},
  action:{minHeight:HEADER_TARGET,backgroundColor:paper.jade[700],flexDirection:"row",gap:gap.sm,alignItems:"center",
    justifyContent:"center",padding:gap.md,borderRadius:RADII.sm},
  actionText:{fontFamily:FONTS.outfitSemiBold,fontSize:17,flexShrink:1,color:paper.cardSolid},
  pressed:{opacity:.76},
  inactive:{backgroundColor:paper.jade[100]},
  dimmed:{color:paper.muted},
  problem:{padding:gap.md,gap:gap.sm},
  error:{fontFamily:FONTS.outfit,fontSize:16,color:paper.vermilion[700],textAlign:"center"},
});
