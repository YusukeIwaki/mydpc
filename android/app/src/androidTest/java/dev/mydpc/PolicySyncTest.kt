package dev.mydpc

import android.app.admin.DevicePolicyManager
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertThrows
import org.junit.Assume.assumeTrue
import org.junit.Test

class PolicySyncTest {
    private val context = InstrumentationRegistry.getInstrumentation().targetContext

    @Test fun onlyHttpsAndNoCodeInUrl() {
        val code = "0123456789abcdef0123"
        val request = policyRequest("https://example.org:8080/#$code")!!
        assertEquals("https://example.org:8080/policy", request.url.toString())
        assertEquals("Bearer $code", request.header("Authorization"))
        assertNull(policyRequest("http://example.org/#$code"))
        assertNull(policyRequest("https://user@example.org/#$code"))
        assertNull(policyRequest("https://example.org/?q=1#$code"))
        assertNull(policyRequest("https://example.org/#short"))
    }

    @Test fun parsesOnlyTheFixedShape() {
        assertEquals(
            SecurityPolicy(disableCamera = true, passwordComplexity = "medium"),
            parsePolicy("""{"disableCamera":true,"passwordComplexity":"medium"}"""),
        )
        for (bad in listOf(
            "{",
            """{"disableCamera":"yes","passwordComplexity":"medium"}""",
            """{"disableCamera":true,"passwordComplexity":"strong"}""",
            """{"disableCamera":true,"passwordComplexity":"medium","extra":1}""",
            """{"disableCamera":true}""",
        )) {
            assertThrows(bad, Exception::class.java) { parsePolicy(bad) }
        }
    }

    @Test fun complexityNamesRoundTrip() {
        for (name in complexityNames) assertEquals(name, complexityName(complexityValue(name)))
    }

    @Test fun nonOwnerCannotApply() {
        val dpm = context.getSystemService(DevicePolicyManager::class.java)
        assumeTrue(!dpm.isDeviceOwnerApp(context.packageName))
        assertThrows(IllegalStateException::class.java) {
            DevicePolicyApplier(context).applyPolicy(
                SecurityPolicy(disableCamera = true, passwordComplexity = "medium"),
            )
        }
    }
}
