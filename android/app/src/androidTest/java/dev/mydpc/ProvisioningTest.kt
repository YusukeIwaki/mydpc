package dev.mydpc

import android.app.Activity
import android.app.admin.DevicePolicyManager
import android.app.admin.DevicePolicyManager.*
import android.content.ComponentName
import android.content.Intent
import androidx.test.core.app.ActivityScenario
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class ProvisioningTest {
    private val context = InstrumentationRegistry.getInstrumentation().targetContext

    // 同じアプリ内から起動する。実機の登録状態は変更しない。
    private fun launch(action: String, modes: ArrayList<Int>? = null) =
        ActivityScenario.launchActivityForResult<Activity>(
            Intent(action).setPackage(context.packageName).apply {
                if (modes != null) putIntegerArrayListExtra(EXTRA_PROVISIONING_ALLOWED_PROVISIONING_MODES, modes)
            }
        ).use { it.result }

    @Test fun selectsFullyManagedWhenAllowed() {
        val result = launch(ACTION_GET_PROVISIONING_MODE, arrayListOf(
            PROVISIONING_MODE_MANAGED_PROFILE, PROVISIONING_MODE_FULLY_MANAGED_DEVICE
        ))
        assertEquals(Activity.RESULT_OK, result.resultCode)
        assertEquals(PROVISIONING_MODE_FULLY_MANAGED_DEVICE, result.resultData!!.getIntExtra(EXTRA_PROVISIONING_MODE, -1))
    }

    @Test fun refusesProfileOnly() {
        val result = launch(ACTION_GET_PROVISIONING_MODE, arrayListOf(PROVISIONING_MODE_MANAGED_PROFILE))
        assertEquals(Activity.RESULT_CANCELED, result.resultCode)
        assertNull(result.resultData)
    }

    @Test fun refusesMissingModes() {
        assertEquals(Activity.RESULT_CANCELED, launch(ACTION_GET_PROVISIONING_MODE).resultCode)
    }

    @Test fun complianceReflectsActualOwner() {
        val dpm = context.getSystemService(DevicePolicyManager::class.java)
        val admin = ComponentName(context, AdminReceiver::class.java)
        val owner = dpm.isDeviceOwnerApp(context.packageName) && dpm.isAdminActive(admin)
        val result = launch(ACTION_ADMIN_POLICY_COMPLIANCE)
        assertEquals(if (owner) Activity.RESULT_OK else Activity.RESULT_CANCELED, result.resultCode)
    }
}
