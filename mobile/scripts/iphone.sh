#!/bin/sh
set -eu

host=$(ipconfig getifaddr "${MANDARIO_INTERFACE:-en0}" || true)
if [ -z "$host" ]; then
  echo "Connect the Mac to Wi-Fi or set MANDARIO_INTERFACE to the active network interface." >&2
  exit 1
fi

export REACT_NATIVE_PACKAGER_HOSTNAME="$host"
# Keep the simulator's Metro session on 8081 independent.
if [ "$1" = install ]; then
  if [ ! -d ios/Mandario.xcworkspace ]; then
    expo prebuild --platform ios
  else
    (cd ios && pod install)
  fi
  open ios/Mandario.xcworkspace
  echo "Select your iPhone in Xcode and press Command-R to install Mandario."
fi
exec node scripts/web-env.cjs
