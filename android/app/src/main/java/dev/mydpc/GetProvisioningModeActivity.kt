package dev.mydpc

import android.app.Activity
import android.app.admin.DevicePolicyManager.*
import android.content.Intent
import android.os.Bundle

class GetProvisioningModeActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val allowed = intent.getIntegerArrayListExtra(EXTRA_PROVISIONING_ALLOWED_PROVISIONING_MODES)
        val mode = PROVISIONING_MODE_FULLY_MANAGED_DEVICE
        val accepted = intent.action == ACTION_GET_PROVISIONING_MODE && mode in allowed.orEmpty()

        if (accepted) {
            setResult(RESULT_OK, Intent().putExtra(EXTRA_PROVISIONING_MODE, mode))
        } else {
            // 仕事用プロファイルしか選べない場合も、別のモードに切り替えない。
            setResult(RESULT_CANCELED)
        }
        record(Step.MODE, accepted)
        finish()
    }
}
