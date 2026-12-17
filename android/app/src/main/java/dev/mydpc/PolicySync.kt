package dev.mydpc

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull
import okhttp3.OkHttpClient
import okhttp3.Request
import org.json.JSONObject
import java.io.IOException

// サーバーが返す固定のセキュリティポリシー。項目はこの 2 つだけ。
internal data class SecurityPolicy(
    val disableCamera: Boolean,
    val passwordComplexity: String,
)

internal val complexityNames = setOf("none", "low", "medium", "high")

// 型や項目が想定と少しでも違えば、全体を拒否する。一部だけ適用はしない。
internal fun parsePolicy(text: String): SecurityPolicy {
    val json = JSONObject(text)
    require(json.length() == 2 && json.has("disableCamera") && json.has("passwordComplexity"))
    val disableCamera = json.opt("disableCamera") as? Boolean
        ?: throw IllegalArgumentException("disableCamera must be a boolean")
    val complexity = json.opt("passwordComplexity") as? String
        ?: throw IllegalArgumentException("passwordComplexity must be a string")
    require(complexity in complexityNames)
    return SecurityPolicy(disableCamera, complexity)
}

internal enum class PolicyError { Url, Network, Server, Invalid, Owner }

private val client by lazy { OkHttpClient.Builder().followRedirects(false).build() }

// 入力例 https://host:port#接続コード。コードは URL から外し、TLS 内のヘッダーで渡す。
internal fun policyRequest(input: String): Request? {
    val url = input.trim().toHttpUrlOrNull() ?: return null
    val code = url.fragment ?: return null
    if (!url.isHttps || url.username.isNotEmpty() || url.password.isNotEmpty() ||
        url.encodedPath != "/" || url.query != null || !code.matches(Regex("[0-9a-f]{20}"))) return null
    return Request.Builder().url(url.newBuilder().fragment(null).encodedPath("/policy").build())
        .header("Authorization", "Bearer $code").build()
}

internal class PolicySyncer(private val policyApplier: DevicePolicyApplier) {
    var syncing by mutableStateOf(false)
        private set
    var applied by mutableStateOf<AppliedPolicy?>(null)
        private set
    var error by mutableStateOf<PolicyError?>(null)
        private set
    var httpCode by mutableStateOf<Int?>(null)
        private set

    suspend fun sync(input: String) {
        if (syncing) return
        val request = policyRequest(input)
        if (request == null) {
            error = PolicyError.Url
            return
        }
        syncing = true
        error = null
        httpCode = null
        try {
            val text = fetchWithRetry(request)
            val policy = parsePolicy(text)
            applied = policyApplier.applyPolicy(policy)
        } catch (e: PolicyHttpException) {
            error = PolicyError.Server
            httpCode = e.code
        } catch (_: IOException) {
            error = PolicyError.Network
        } catch (_: IllegalStateException) {
            error = PolicyError.Owner
        } catch (_: SecurityException) {
            error = PolicyError.Owner
        } catch (_: Exception) {
            // JSON の解析失敗と項目の検証失敗。
            error = PolicyError.Invalid
        } finally {
            syncing = false
        }
    }

    // 一時的な失敗（通信断と 5xx）だけ、間隔をあけて最大 3 回まで試す。
    // 4xx や内容の不正は、繰り返しても直らないので即座に失敗にする。
    private suspend fun fetchWithRetry(request: Request): String {
        var lastIo: IOException? = null
        for (attempt in 1..3) {
            try {
                val body = withContext(Dispatchers.IO) {
                    client.newCall(request).execute().use { response ->
                        if (response.isSuccessful) {
                            return@use response.body?.string() ?: throw IOException("Empty response body")
                        }
                        throw PolicyHttpException(response.code)
                    }
                }
                return body
            } catch (e: PolicyHttpException) {
                if (e.code !in 500..599 || attempt == 3) throw e
            } catch (e: IOException) {
                lastIo = e
                if (attempt == 3) throw e
            }
            delay(500L * attempt)
        }
        throw lastIo ?: IOException("Retry exhausted")
    }
}

private class PolicyHttpException(val code: Int) : Exception("HTTP $code")
