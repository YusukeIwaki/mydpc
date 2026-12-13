package dev.mydpc

import android.app.admin.DeviceAdminReceiver
import android.app.admin.DevicePolicyManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent

class AdminReceiver : DeviceAdminReceiver() {
    override fun onEnabled(context: Context, intent: Intent) {
        context.record(Step.ADMIN)
    }

    // この通知が来ない経路もある。管理状態の判定には使わない。
    override fun onProfileProvisioningComplete(context: Context, intent: Intent) {
        context.record(Step.COMPLETE)
    }
}

internal val Context.dpm get() = getSystemService(DevicePolicyManager::class.java)
internal val Context.admin get() = ComponentName(this, AdminReceiver::class.java)
