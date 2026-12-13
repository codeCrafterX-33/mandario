import React, { useEffect, useState } from "react";
import { Pressable, Text } from "react-native";
import { Image } from "expo-image";
import { assetUrl } from "@/api/client";
import { useMandarioAuth } from "@/auth/AuthProvider";
import { FONTS, PAPER_THEME } from "@/theme/tokens";

export function QuestionPicture({ url, label, height = 220 }: { url: string; label: string; height?: number }) {
  const { getToken } = useMandarioAuth();
  const protectedMedia = url.startsWith("/api/exam-media/");
  const [headers, setHeaders] = useState<Record<string, string>>();
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!protectedMedia) return;
    let active = true;
    void getToken().then(token => {
      if (!active) return;
      if (token) setHeaders({ Authorization: `Bearer ${token}` });
      else setFailed(true);
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [getToken, protectedMedia, retry]);
  if (failed) {
    return (
      <Pressable accessibilityRole="button" onPress={() => {
        setHeaders(undefined); setFailed(false); setRetry(n => n + 1);
      }}>
        <Text style={{ fontFamily: FONTS.outfit, color: PAPER_THEME.ink }}>Couldn’t load the picture. Try again</Text>
      </Pressable>
    );
  }
  if (protectedMedia && !headers) return <Text style={{ fontFamily: FONTS.outfit, color: PAPER_THEME.ink }}>Loading picture…</Text>;
  return <Image accessibilityLabel={label} contentFit="contain" style={{ width: "100%", height }}
    source={{ uri: assetUrl(url), headers: protectedMedia ? headers : undefined }} onError={() => setFailed(true)} />;
}
