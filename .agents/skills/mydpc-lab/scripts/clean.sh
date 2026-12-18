#!/usr/bin/env bash
# run.sh と同じ一時領域だけを調べる。通常の AVD や SDK は操作しない。
set -euo pipefail
command -v lsof >/dev/null || { echo "lsof が必要です。" >&2; exit 1; }
adb="${ANDROID_HOME:-$HOME/Library/Android/sdk}/platform-tools/adb"
[[ -x $adb ]] || adb=adb

stop_emulator() {
    local name=$1 serial actual
    command -v "$adb" >/dev/null || return 1
    while read -r serial; do
        actual=$("$adb" -s "$serial" emu avd name 2>/dev/null | tr -d '\r' | head -n 1)
        if [[ $actual = "$name" ]]; then
            "$adb" -s "$serial" emu kill
            return
        fi
    done < <("$adb" devices | awk '$1 ~ /^emulator-[0-9]+$/ {print $1}')
    return 1
}

wait_for_exit() {
    local pid=$1 i
    for ((i=0;i<150;i++)); do
        kill -0 "$pid" 2>/dev/null || return 0
        sleep .1
    done
    echo "終了を確認できません。PID $pid の一時データを残します。" >&2
    return 1
}

clean_lab() {
    local lab=$1 name="MyDPC_Google_16_${1##*.}" pid cmd
    local marker="$lab/.mydpc-run" runner=''
    if [[ -f $marker && ! -L $marker ]]; then
        # 通常は起動スクリプトの EXIT 処理に任せる。
        if read -r pid < "$marker" && [[ $pid =~ ^[1-9][0-9]*$ ]] &&
            lsof -nP -a -p "$pid" -d 9 -t "$marker" 2>/dev/null | grep -Fxq "$pid"; then
            runner=$pid
            kill -USR1 "$runner" 2>/dev/null || true
        fi
    elif [[ ! -f "$lab/avd/$name.ini" || ! -d "$lab/avd/$name.avd" || ! -f "$lab/emu.log" ]]; then
        return 0
    fi
    # 旧版や親プロセスが異常終了した場合。ログの出力先・作業場所とコマンドを照合する。
    if [[ -f "$lab/emu.log" && ! -L "$lab/emu.log" ]]; then
        for pid in $(lsof -nP -a -d 1 -t "$lab/emu.log" 2>/dev/null); do
            cmd=$(ps -ww -p "$pid" -o command=) || continue
            [[ $cmd = *" -avd $name "* ]] || continue
            stop_emulator "$name" || kill "$pid" 2>/dev/null || true
            wait_for_exit "$pid" || return 1
        done
    fi
    if [[ -n $runner ]]; then wait_for_exit "$runner" || return 1; fi
    if [[ -d $lab ]]; then
        for pid in $(lsof -nP -a -d cwd -t "$lab" 2>/dev/null); do
            cmd=$(ps -ww -p "$pid" -o command=) || continue
            [[ $cmd = *"bun "*"/mydpc-lab/scripts/relay.ts" ]] || continue
            kill "$pid" 2>/dev/null || true
            wait_for_exit "$pid" || return 1
        done
        rm -rf -- "$lab" || return 1
    fi
    echo "削除しました  $name"
    count=$((count+1))
}

count=0
status=0
for lab in "${TMPDIR:-/tmp}"/mydpc-avd.????????; do
    [[ -d $lab && -O $lab && ! -L $lab && ! -L $lab/avd ]] || continue
    clean_lab "$lab" || status=1
done
echo "MyDPC の一時 AVD を $count 件削除しました。"
exit "$status"
