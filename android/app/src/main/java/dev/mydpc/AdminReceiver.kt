package dev.mydpc

import android.app.admin.DeviceAdminReceiver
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
