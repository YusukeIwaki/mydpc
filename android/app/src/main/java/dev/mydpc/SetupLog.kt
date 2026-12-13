package dev.mydpc

import android.content.Context
import android.util.Log
import java.time.LocalTime
import java.time.format.DateTimeFormatter

internal enum class Step(val title: Int) {
    MODE(R.string.mode),
    ADMIN(R.string.admin),
    COMPLIANCE(R.string.compliance),
    COMPLETE(R.string.complete),
}

internal val Context.setupLog get() = getSharedPreferences("setup", Context.MODE_PRIVATE)

internal fun Context.record(step: Step, ok: Boolean = true) {
    val time = LocalTime.now().format(DateTimeFormatter.ofPattern("HH:mm:ss"))
    val status = getString(if (ok) R.string.event_ok else R.string.event_cancel)
    setupLog.edit().putString(step.name, getString(R.string.event_format, time, status)).apply()
    Log.i("MyDPC", "${step.name} ok=$ok")
}
