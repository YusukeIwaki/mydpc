package dev.mydpc

import android.app.Activity
import android.app.admin.DevicePolicyManager
import android.app.admin.DevicePolicyManager.ACTION_ADMIN_POLICY_COMPLIANCE
import android.content.ComponentName
import android.os.Bundle

class PolicyComplianceActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        // この教材では追加の必須ポリシーはない。端末全体の管理者であることを確認する。
        val dpm = getSystemService(DevicePolicyManager::class.java)
        val admin = ComponentName(this, AdminReceiver::class.java)
        val ready = intent.action == ACTION_ADMIN_POLICY_COMPLIANCE &&
            dpm.isDeviceOwnerApp(packageName) && dpm.isAdminActive(admin)
        record(Step.COMPLIANCE, ready)
        setResult(if (ready) RESULT_OK else RESULT_CANCELED)
        finish()
    }
}
