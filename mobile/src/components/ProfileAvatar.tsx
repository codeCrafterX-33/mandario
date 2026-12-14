import React, { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { User } from "lucide-react-native";
import { PAPER_THEME } from "@/theme/tokens";

type Props = { avatarUrl?: string; size: number; color?: string };

// Remount the image and its failure state together when the account changes.
export function ProfileAvatar(props: Props) {
  return <Portrait key={props.avatarUrl} {...props} />;
}

function Portrait({ avatarUrl, size, color }: Props) {
  const [status, setStatus] = useState<"pending" | "ready" | "failed">("pending");
  return (
    <View pointerEvents="none" accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      style={[styles.frame, { width: size, height: size, borderRadius: size / 2 }, !color && styles.paper]}>
      {status !== "ready" && <User size={color ? size : size * 0.5} color={color ?? PAPER_THEME.vermilion[600]} />}
      {avatarUrl && status !== "failed" && (
        <Image testID="profile-photo" source={{ uri: avatarUrl }} style={StyleSheet.absoluteFillObject}
          cachePolicy="memory" contentFit="cover" accessible={false}
          onLoad={() => setStatus("ready")} onError={() => setStatus("failed")} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { alignItems: "center", justifyContent: "center", overflow: "hidden" },
  paper: { backgroundColor: PAPER_THEME.vermilion[50] },
});
