# run.sh から読み込む。配布物や鍵はリポジトリに置かない。
prepare_gapps() {
    local release=MindTheGapps-16.0.0-arm64-20261023_034858
    local digest=6929593937cd85541228e4e5db9cbb5455338bf33c75eabf610de632ac155810
    local cache="$HOME/Library/Caches/mydpc"
    local archive="$cache/$release.zip"
    mkdir -p "$cache"
    if [[ ! -f "$archive" ]]; then
        curl -fL --retry 2 "https://github.com/MindTheGapps/16.0.0-arm64/releases/download/$release/$release.zip" -o "$lab/download.zip"
        echo "$digest  $lab/download.zip" | shasum -a 256 -c -
        mv "$lab/download.zip" "$archive"
    fi
    echo "$digest  $archive" | shasum -a 256 -c -
    # AVD の overlay は約 238 MiB。端末用インストーラーは実行しない。
    unzip -q "$archive" -d "$lab" \
        'system/system_ext/*' 'system/product/etc/permissions/privapp*' \
        'system/product/etc/sysconfig/google*' 'system/product/etc/default-permissions/*' \
        'system/product/priv-app/GmsCore/*' 'system/product/priv-app/GooglePartnerSetup/*' \
        'system/product/priv-app/GoogleRestore/*' 'system/product/priv-app/Phonesky/*'
    chmod -R a+rX "$lab/system"
}

install_gapps() {
    # SETUP_WIZARD が複数あると NETWORK_SETUP_WIZARD 権限が付かない。
    device shell mv /system_ext/priv-app/SdkSetup/SdkSetup.apk /system_ext/SdkSetup.apk.bak
    # overlay の空きは約 14 MiB。Phonesky は一時 AVD の /data に置く。
    device shell 'set -e
        mkdir -p /data/local/tmp/Phonesky /product/priv-app/Phonesky
        mount --bind /data/local/tmp/Phonesky /product/priv-app/Phonesky'
    device push "$lab/system/product/." /product/
    device shell chmod 755 /product/priv-app/Phonesky
    device shell chmod 644 /product/priv-app/Phonesky/Phonesky.apk /product/overlay/MyDpcRequiredApps.apk
    device push "$lab/system/system_ext/." /system_ext/
    device shell restorecon -R /product/overlay/MyDpcRequiredApps.apk /product/priv-app /system_ext/priv-app /product/etc /system_ext/etc
}

# 完全管理端末の登録時に、Google の初期設定に必要な 2 パッケージを残す。
build_required_apps_overlay() {
    local src="$scripts/overlay"
    local output="$lab/system/product/overlay"
    mkdir -p "$output"
    "$tools/aapt2" compile --dir "$src/res" -o "$lab/overlay.zip"
    "$tools/aapt2" link -I "$platform" --manifest "$src/AndroidManifest.xml" \
        --min-sdk-version 36 --target-sdk-version 36 --no-resource-deduping \
        --no-resource-removal -o "$lab/overlay.apk" "$lab/overlay.zip"
    # DPC のビルド前でも起動できるよう、この AVD 専用の鍵で署名する。
    keytool -genkeypair -alias overlay -keyalg RSA -keystore "$lab/overlay.p12" \
        -storepass android -dname CN=MyDPC -validity 2
    "$tools/apksigner" sign --ks "$lab/overlay.p12" --ks-pass pass:android \
        --out "$lab/required-apps.apk" "$lab/overlay.apk"
    install -m 644 "$lab/required-apps.apk" "$output/MyDpcRequiredApps.apk"
}

check_required_apps_overlay() {
    # APK の配置だけでなく、DevicePolicyManager が読み取ったリストを確認する。
    local required package
    required=$(device shell dumpsys device_policy | tr -d '\r' | awk '
        $1 == "vendor_required_apps_managed_device:" { in_list=1; next }
        in_list && $1 !~ /^[0-9]+:$/ { in_list=0 }
        in_list { print $2 }
    ')
    for package in com.google.android.gms com.android.vending; do
        if ! grep -Fxq "$package" <<< "$required"; then
            echo "完全管理端末の必須アプリに $package が含まれていません。" >&2
            return 1
        fi
    done
}
