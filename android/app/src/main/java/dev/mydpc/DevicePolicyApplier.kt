package dev.mydpc

import android.app.admin.DevicePolicyManager
import android.content.ComponentName
import android.content.Context

// 適用後に Android から読み戻した値。画面にはこの値を出す。
internal data class AppliedPolicy(
    val cameraDisabled: Boolean,
    val requiredPasswordComplexity: String,
)

internal class DevicePolicyApplier(context: Context) {
    private val manager = context.getSystemService(DevicePolicyManager::class.java)
    private val receiver = ComponentName(context, AdminReceiver::class.java)
    private val packageName = context.packageName

    fun applyPolicy(policy: SecurityPolicy): AppliedPolicy {
        check(manager.isDeviceOwnerApp(packageName) && manager.isAdminActive(receiver)) {
            "Active Device Owner required"
        }
        val complexity = complexityValue(policy.passwordComplexity)
        manager.setCameraDisabled(receiver, policy.disableCamera)
        manager.setRequiredPasswordComplexity(complexity)
        return AppliedPolicy(
            cameraDisabled = manager.getCameraDisabled(receiver),
            requiredPasswordComplexity = complexityName(manager.getRequiredPasswordComplexity()),
        )
    }
}

internal fun complexityValue(name: String): Int = when (name) {
    "none" -> DevicePolicyManager.PASSWORD_COMPLEXITY_NONE
    "low" -> DevicePolicyManager.PASSWORD_COMPLEXITY_LOW
    "medium" -> DevicePolicyManager.PASSWORD_COMPLEXITY_MEDIUM
    "high" -> DevicePolicyManager.PASSWORD_COMPLEXITY_HIGH
    else -> throw IllegalArgumentException("Unknown passwordComplexity: $name")
}

internal fun complexityName(value: Int): String = when (value) {
    DevicePolicyManager.PASSWORD_COMPLEXITY_NONE -> "none"
    DevicePolicyManager.PASSWORD_COMPLEXITY_LOW -> "low"
    DevicePolicyManager.PASSWORD_COMPLEXITY_MEDIUM -> "medium"
    DevicePolicyManager.PASSWORD_COMPLEXITY_HIGH -> "high"
    else -> "unknown"
}
