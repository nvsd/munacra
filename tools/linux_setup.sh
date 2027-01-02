#!/bin/bash
# Sets up a Linux machine (tested on Ubuntu 24.04; run as root or with sudo) to build, screenshot and make art
# for munacra. Installs Blood, Sculta, wgpu-native and a software Vulkan driver; no screen or GPU needed.
# Every download is pinned and checked. Safe to run again. Then, from the repo root:
#   blood check && blood test
#   blood build pkg/native -o /tmp/munacra
#   /tmp/munacra --click 11,3 --ticks 40 --screenshot /tmp/shot.png     (clicks are tiles: x,y)
#   tools/sprite_kits/build.sh && python3 tools/sprite_kits/install.py  (after changing a kit)
set -euo pipefail

BLOOD=0.0.28   # keep in step with `toolchain` in workspace.blood
SCULTA=0.6.0
WGPU=29.0.0.0
case "$(uname -m)" in
  x86_64)
    blood_arch=x86_64 arch=x86_64
    blood_sum=6722f48ec0407017595c0539682077132385607710f1657e3766884a6483365b
    sculta_sum=60230f20dfc6f1474a45084d6529aa972d3f99ad74d78e13446e5ce0f9fa7345
    wgpu_sum=cf614af80f23c6364a13f6569e7ae4ca7367ebf6062e3d3d6e80e205264636b4 ;;
  aarch64|arm64)
    blood_arch=arm64 arch=aarch64
    blood_sum=657610f36a2c0b04148a651f2f1308f58ef304e11f2991a4b7e0ad2207db1bce
    sculta_sum=2edbd316c7a6b708b5ac2cd50cb06b39f0a119665d3c587fabc2d779fdab9ecf
    wgpu_sum=d763c855a15ab77d43638769514e4cb24b2ab025928160ffbd8b791b1d5a083f ;;
  *) echo "unsupported machine: $(uname -m)" >&2; exit 1 ;;
esac
sudo=; [ "$(id -u)" = 0 ] || sudo=sudo
opt=/opt/munacra
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT

$sudo apt-get update -qq
$sudo env DEBIAN_FRONTEND=noninteractive apt-get install -y -qq --no-install-recommends \
  ca-certificates curl git unzip pkg-config clang-19 lld-19 llvm-19 libc6-dev python3 python3-pil mesa-vulkan-drivers libvulkan1 \
  libwayland-dev libfreetype-dev libharfbuzz-dev libfontconfig-dev libxkbcommon-dev libxcb1-dev fonts-dejavu-core >/dev/null

fetch() { # url sha256 file
  curl -fsSL --retry 3 -o "$tmp/$3" "$1"
  echo "$2  $tmp/$3" | sha256sum -c --quiet -
}
gh=https://github.com
fetch $gh/anomalyco/blood/releases/download/v$BLOOD/blood-$BLOOD-linux-$blood_arch.tar.gz $blood_sum blood.tgz &
p1=$!
fetch $gh/wrong-nebula/sculta/releases/download/v$SCULTA/sculta-linux-$arch-musl.tar.gz $sculta_sum sculta.tgz &
p2=$!
fetch $gh/gfx-rs/wgpu-native/releases/download/v$WGPU/wgpu-linux-$arch-release.zip $wgpu_sum wgpu.zip &
p3=$!
wait $p1; wait $p2; wait $p3

$sudo rm -rf $opt; $sudo mkdir -p $opt/blood $opt/sculta $opt/wgpu
$sudo tar -xzf "$tmp/blood.tgz" -C $opt/blood
$sudo tar -xzf "$tmp/sculta.tgz" -C $opt/sculta
$sudo unzip -q "$tmp/wgpu.zip" -d $opt/wgpu

# Blood only lets its `ui` package use headers from system folders, and it looks for wgpu-native in /usr/local.
$sudo mkdir -p /usr/local/include /usr/local/lib
$sudo cp -R $opt/wgpu/include/webgpu /usr/local/include/
$sudo cp $opt/wgpu/lib/libwgpu_native.so /usr/local/lib/

# Ubuntu calls it clang-19; Blood wants `clang`.
$sudo tee /usr/local/bin/blood >/dev/null <<SH
#!/bin/sh
PATH=/usr/lib/llvm-19/bin:\$PATH exec $opt/blood/blood "\$@"
SH
$sudo chmod +x /usr/local/bin/blood
$sudo ln -sf $opt/sculta/sculta /usr/local/bin/sculta

blood --version; sculta --version
