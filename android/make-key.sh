#!/usr/bin/env bash
# Run once, on your computer: makes the key that signs the Android app and gives it to GitHub Actions.
# The key and its password stay in ~/.fretwise-android (keep a copy somewhere safe: without them a new
# version can't be installed over the old one). Nothing is written in the repository.
set -euo pipefail
repo=RiccardoTancredi/Fretwise
dir="$HOME/.fretwise-android"
p12="$dir/fretwise.p12"
command -v gh >/dev/null || { echo "Install GitHub's command line first: brew install gh"; exit 1; }
gh auth status -h github.com >/dev/null 2>&1 || { echo "Sign in to GitHub first: gh auth login -h github.com"; exit 1; }

if [ ! -f "$p12" ]; then
  umask 077
  mkdir -p "$dir"
  openssl rand -hex 24 > "$dir/password.txt"
  openssl req -x509 -newkey rsa:3072 -sha256 -days 10950 -nodes -subj "/CN=Fretwise" -keyout "$dir/key.pem" -out "$dir/cert.pem" 2>/dev/null
  openssl pkcs12 -export -name fretwise -inkey "$dir/key.pem" -in "$dir/cert.pem" -out "$p12" -passout "file:$dir/password.txt"
  rm "$dir/key.pem"
  echo "Key made in $dir"
else
  echo "Using the key already in $dir"
fi

base64 < "$p12" | tr -d '\n' | gh secret set KEYSTORE_B64 -R "$repo"
tr -d '\n' < "$dir/password.txt" | gh secret set KEYSTORE_PASSWORD -R "$repo"

echo
echo "Done. In Firebase, add an Android app with:"
echo "  Package name  it.fretwise.app"
echo "  $(openssl x509 -in "$dir/cert.pem" -noout -fingerprint -sha1 | sed 's/.*=/SHA-1         /')"
