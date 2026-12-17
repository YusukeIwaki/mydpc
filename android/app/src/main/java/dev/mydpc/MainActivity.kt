package dev.mydpc

import android.app.admin.DevicePolicyManager
import android.content.ComponentName
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.material3.SnackbarHostState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.lifecycleScope
import dev.mydpc.ui.MyDpcTheme
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {
    private var state by mutableStateOf<DeviceState?>(null)
    private val snackbar = SnackbarHostState()
    private val dpm by lazy { getSystemService(DevicePolicyManager::class.java) }
    private val admin by lazy { ComponentName(this, AdminReceiver::class.java) }
    private val policySync by lazy { PolicySyncer(DevicePolicyApplier(applicationContext)) }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            MyDpcTheme {
                state?.let { DeviceScreen(it, snackbar, policySync, ::setLockMessage) }
            }
        }
    }

    override fun onResume() {
        super.onResume()
        refresh()
    }

    private fun refresh() {
        val owner = dpm.isDeviceOwnerApp(packageName)
        val active = dpm.isAdminActive(admin)
        state = DeviceState(
            owner = owner,
            active = active,
            showingMessage = owner && active &&
                dpm.deviceOwnerLockScreenInfo?.toString() == getString(R.string.lock_text),
            events = Step.entries.associateWith { setupLog.getString(it.name, null) },
        )
    }

    private fun setLockMessage(show: Boolean) {
        try {
            dpm.setDeviceOwnerLockScreenInfo(admin, if (show) getString(R.string.lock_text) else null)
        } catch (_: SecurityException) {
            lifecycleScope.launch { snackbar.showSnackbar(getString(R.string.policy_error)) }
        }
        // 設定後も、端末が実際に返した値を表示する。
        refresh()
    }
}
