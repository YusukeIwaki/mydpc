#!/usr/bin/env bash
# macOS / ARM64。毎回新しい AVD を作り、そのプロセスだけを後片付けする。
set -euo pipefail
umask 077
scripts=$(cd "$(dirname "$0")" && pwd)
project=$(cd "${1:-$PWD}" && pwd)
qr=false
if [[ -n ${1:-} || -f "$project/server/qr.ts" ]]; then
    [[ -f "$project/server/qr.ts" && -f "$project/server/apk.ts" ]] || {
        echo "2.3 節で作った server/qr.ts と server/apk.ts がある実習ルートを指定してください。" >&2
        exit 1
    }
    qr=true
    command -v nc >/dev/null || { echo "nc が必要です。" >&2; exit 1; }
    command -v ffmpeg >/dev/null || { echo "QR の表示には FFmpeg が必要です。" >&2; exit 1; }
fi
if [[ -z ${JAVA_HOME:-} && -x /opt/homebrew/opt/openjdk@17/bin/javac ]]; then
    export JAVA_HOME=/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home
fi
if [[ -n ${JAVA_HOME:-} ]]; then export PATH="$JAVA_HOME/bin:$PATH"; fi
if [[ -z ${ANDROID_HOME:-} && -d "$HOME/Library/Android/sdk" ]]; then
    export ANDROID_HOME="$HOME/Library/Android/sdk"
fi
sdk=${ANDROID_HOME:?Android SDK の場所を ANDROID_HOME に設定してください}
tools="$sdk/build-tools/36.0.0"
platform="$sdk/platforms/android-36/android.jar"
image='system-images;android-36;default;arm64-v8a'
manager="${AVDMANAGER:-$sdk/cmdline-tools/20.0/bin/avdmanager}"
[[ -x $manager ]] || manager="$sdk/cmdline-tools/latest/bin/avdmanager"
emulator="${EMULATOR_BIN:-$sdk/emulator/emulator}"
adb="$sdk/platform-tools/adb"
for tool in "$adb" "$manager" "$emulator" "$tools/d8" "$tools/aapt2" "$tools/apksigner" openssl javac keytool bun curl; do
    command -v "$tool" >/dev/null || { echo "見つかりません  $tool" >&2; exit 1; }
done
if [[ ! -f "$sdk/system-images/android-36/default/arm64-v8a/system.img" ]]; then
    echo "先に android sdk install '$image' を実行してください。" >&2
    exit 1
fi
lab=$(mktemp -d "${TMPDIR:-/tmp}/mydpc-avd.XXXXXXXX")
export ANDROID_AVD_HOME="$lab/avd" MYDPC_LAB_DIR="$lab"
mkdir -p "$ANDROID_AVD_HOME"
setup=com.google.android.setupwizard
name="MyDPC_Google_16_${lab##*.}"
echo "Android 16 の実習用エミュレーターを準備しています。初回はダウンロードに時間がかかります。"
exec 3>&1 4>&2 >"$lab/setup.log" 2>&1
cleanup() {
    local status=$?
    if [[ $status != 0 && $status != 130 && -f "$lab/setup.log" ]]; then
        tail -20 "$lab/setup.log" >&4
    fi
    if [[ -n ${emu_pid:-} ]]; then
        kill "$emu_pid" 2>/dev/null || true
        wait "$emu_pid" 2>/dev/null || true
    fi
    if [[ -n ${server_pid:-} ]]; then
        kill "$server_pid" 2>/dev/null || true
        wait "$server_pid" 2>/dev/null || true
    fi
    if [[ -n ${apk_pid:-} ]]; then
        kill "$apk_pid" 2>/dev/null || true
        wait "$apk_pid" 2>/dev/null || true
    fi
    rm -rf -- "$lab"
}
trap cleanup EXIT
trap 'echo "準備中に停止しました (run.sh $LINENO 行目)" >&2' ERR
trap 'exit 130' INT TERM
trap 'exit 0' USR1
# avd:clean が PID の再利用を見分けられるよう、実行中はファイルを開いておく。
exec 9>"$lab/.mydpc-run"
echo "$$" >&9
source "$scripts/mindthegapps.sh"

# ローカルの一時 CA はこの AVD だけで使い、PC のキーチェーンには追加しない。
cd "$lab"
printf '%s\n' '[req]' 'distinguished_name=dn' 'x509_extensions=ca' '[dn]' '[ca]' \
    'basicConstraints=critical,CA:TRUE' 'keyUsage=critical,keyCertSign,cRLSign' > ca.cnf
openssl req -new -x509 -newkey rsa:2048 -nodes -config ca.cnf -days 2 \
    -keyout ca.key -out ca.pem -subj "/CN=$name" 2>ca.log
openssl req -new -newkey rsa:2048 -nodes -keyout server.key -out server.csr \
    -subj /CN=10.0.2.2 2>server.log
printf 'subjectAltName=IP:10.0.2.2\nextendedKeyUsage=serverAuth\n' > ext
openssl x509 -req -in server.csr -CA ca.pem -CAkey ca.key -CAcreateserial \
    -days 1 -sha256 -extfile ext -out server.pem
rm ca.key
cert=$(openssl x509 -in ca.pem -subject_hash_old -noout).0
bun "$scripts/relay.ts" &
server_pid=$!
for ((i=0;i<150;i++)); do
    [[ -s ready ]] && break
    kill -0 "$server_pid" || exit 1
    sleep .1
done
[[ -s ready ]] || { echo "HTTPS 中継を起動できませんでした。" >&2; exit 1; }
origin=$(cat ready)
camera=emulated
if $qr; then
    if [[ ! -f "$project/android/app/build/outputs/apk/debug/app-debug.apk" ]]; then
        (cd "$project/android" && ./gradlew --quiet :app:assembleDebug)
    fi
    # 課題 2 で起動したサーバーがあれば再利用する。自分で起動したものだけを終了する。
    if ! nc -z 127.0.0.1 3132 2>/dev/null; then
        (cd "$project" && exec bun server/apk.ts) &
        apk_pid=$!
        for ((i=0;i<100;i++)); do
            kill -0 "$apk_pid" || exit 1
            if nc -z 127.0.0.1 3132 2>/dev/null; then break; fi
            sleep .1
        done
    fi
    curl -fsS --noproxy '*' --cacert ca.pem --connect-to 10.0.2.2::127.0.0.1: \
        "$origin/mydpc.apk" -o "$lab/download.apk" || { echo "bun apk.ts の起動を確認してください。" >&2; exit 1; }
    (cd "$project/server" && bun qr.ts "$origin" "$lab/download.apk" "$lab/qr.png")
    # QrScanXActivity のプレビューは 1280x960、解析用は 640x480。
    video='scale=462:462:flags=neighbor,pad=1280:960:170:249:white'
    ffmpeg -nostdin -v error -loop 1 -i qr.png -vf "format=rgb24,$video,format=yuv420p" \
        -r 30 -t 24 -c:v libx264 -crf 7 -preset veryfast camera.mp4
    camera="videofile:$lab/camera.mp4"
fi
prepare_gapps
build_required_apps_overlay
javac --release 11 -cp "$platform" -d "$lab" "$scripts/SyncSetupState.java"
"$tools/d8" --lib "$platform" --min-api 36 --output "$lab/sync.jar" "$lab/SyncSetupState.class"
echo no | "$manager" create avd -n "$name" -k "$image" -d pixel_6
"$emulator" -avd "$name" -writable-system -no-snapshot -no-audio -no-boot-anim \
    -camera-back "$camera" -gpu swiftshader -memory 3072 >"$lab/emu.log" 2>&1 &
emu_pid=$!
echo "起動中  $name" >&3
# 物理端末や既存の AVD には接続しない。新しい AVD のシリアル番号を名前で引く。
serial=''
for ((i=0;i<150;i++)); do
    kill -0 "$emu_pid" || { tail "$lab/emu.log"; exit 1; }
    while read -r candidate; do
        if [[ $("$adb" -s "$candidate" emu avd name 2>/dev/null | tr -d '\r' | head -n 1) = "$name" ]]; then
            serial=$candidate
            break 2
        fi
    done < <("$adb" devices | awk '$1 ~ /^emulator-[0-9]+$/ && $2=="device" {print $1}')
    sleep 1
done
[[ -n "$serial" ]] || { tail "$lab/emu.log"; exit 1; }
device() { "$adb" -s "$serial" "$@"; }
check_device() {
    local actual
    actual=$(device shell 'echo "$(getprop ro.boot.qemu.avd_name) $(getprop ro.build.type) $(getprop ro.hardware) $(getprop ro.product.name) $(getprop ro.build.version.sdk)"' | tr -d '\r')
    [[ "$actual" = "$name userdebug ranchu sdk_phone64_arm64 36" ]] || { echo "対象外  $actual"; exit 1; }
}
boot() {
    for ((i=0;i<150;i++)); do
        kill -0 "$emu_pid" || { tail "$lab/emu.log"; exit 1; }
        if [[ $(device shell getprop sys.boot_completed 2>/dev/null | tr -d '\r') = 1 ]]; then
            check_device
            # adbd は root への切り替え時に一度接続を閉じる。
            if [[ $(device shell id -u 2>/dev/null | tr -d '\r') = 0 ]]; then
                return
            fi
            device root || true
            sleep 2
        fi
        sleep 1
    done
    tail "$lab/emu.log"
    exit 1
}
boot
[[ $(device shell dpm list-owners | tr -d '\r') = "no owners" ]]
[[ $(device shell pm list packages dev.mydpc | tr -d '\r') = "" ]]
device remount
install_gapps
device push "$lab/ca.pem" "/system/etc/security/cacerts/$cert"
device shell chmod 644 "/system/etc/security/cacerts/$cert"
device shell restorecon "/system/etc/security/cacerts/$cert"
device push "$lab/sync.jar" /data/local/tmp/mydpc-sync.jar
check_device
device shell 'set -e
    chmod 444 /data/local/tmp/mydpc-sync.jar
    settings put global device_provisioned 0
    settings put secure user_setup_complete 0
    CLASSPATH=/data/local/tmp/mydpc-sync.jar app_process / SyncSetupState
    rm /data/local/tmp/mydpc-sync.jar
    sync'
# system_server が特権アプリと許可リストを再読込するまで待つ。
device shell 'stop && start'
for ((i=0;i<90;i++)); do
    if device shell pm path "$setup" 2>/dev/null | grep -q /priv-app/; then break; fi
    sleep 1
done
check_device
device shell pm path "$setup" | grep /priv-app/
device shell pm path com.android.vending | grep /product/priv-app/Phonesky/
check_required_apps_overlay
# Android 16 の Conscrypt は APEX 側の CA を参照する。テスト中の名前空間だけに反映。
device shell 'set -e
    for p in $(pidof zygote64 zygote com.android.providers.downloads android.process.media); do
        nsenter -t "$p" -m -- mount --bind /system/etc/security/cacerts /apex/com.android.conscrypt/cacerts
    done'
device shell pm grant "$setup" android.permission.CAMERA
device shell dumpsys package "$setup" | grep 'android.permission.NETWORK_SETUP_WIZARD: granted=true'
device shell svc power stayon true
# 起動中に同じパッケージ内で画面が切り替わるため、歓迎画面まで待つ。
target="$setup.user.WelcomeActivity"
for ((i=0;i<90;i++)); do
    focus=$(device shell dumpsys window 2>/dev/null | grep mCurrentFocus || true)
    if [[ $focus = *"$target"* ]]; then break; fi
    sleep 1
done
echo "$focus"
[[ $focus = *"$target"* ]] || { echo "$target が表示されませんでした。" >&2; exit 1; }
device shell 'cmd package resolve-activity --brief -a android.intent.action.MAIN -c android.intent.category.HOME'
[[ $(device shell settings get secure user_setup_complete | tr -d '\r') = 0 ]]
# 再起動直後は「Hi there」の表示より AndroidWifi への再接続が遅れる場合がある。
for ((i=0;i<45;i++)); do
    if device shell ip route get 10.0.2.2 >/dev/null 2>&1; then break; fi
    sleep 1
done
if ! device shell ip route get 10.0.2.2 >/dev/null 2>&1; then
    echo "配信元への経路がありません。仮想端末の AndroidWifi 接続を確認してください。" >&4
fi
exec 1>&3 2>&4
echo "準備完了  $serial"
if $qr; then
    echo "「Hi there」を 6 回タップしてください。"
else
    echo "初期設定画面を開きました。QR 登録を試すときは課題 1〜3 を終えた実習フォルダーで起動し直してください。"
fi
echo "第 3 章の中継先  $origin"
echo "確認用  adb -s $serial shell dpm list-owners"
echo "ウィンドウを閉じると、この一時 AVD と中継を終了します。"
wait "$emu_pid"
