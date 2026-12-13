package dev.mydpc.avdlab

import android.os.SystemClock
import android.view.TextureView
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import dev.mydpc.ui.R as UiR

internal sealed interface SetupPage {
    data object Welcome : SetupPage
    data object Scanning : SetupPage
    data object Waiting : SetupPage
    data object Registered : SetupPage
    data class Error(val message: String) : SetupPage
}

@Composable
internal fun SetupScreen(
    page: SetupPage,
    scan: () -> Unit,
    attachCamera: (TextureView) -> Unit,
    finalizeOwner: () -> Unit,
    welcome: () -> Unit,
) {
    BackHandler(enabled = page is SetupPage.Error || page == SetupPage.Scanning, onBack = welcome)
    Scaffold(topBar = { CenterAlignedTopAppBar(title = { Text(stringResource(R.string.setup)) }) }) { insets ->
        Box(Modifier.padding(insets).fillMaxSize(), contentAlignment = Alignment.Center) {
            Column(
                Modifier.widthIn(max = 480.dp).fillMaxSize()
                    .verticalScroll(rememberScrollState()).padding(24.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(24.dp, Alignment.CenterVertically),
            ) {
                when (page) {
                    SetupPage.Welcome -> Welcome(scan)
                    SetupPage.Scanning -> {
                        Text(stringResource(R.string.scanning), style = MaterialTheme.typography.headlineSmall)
                        AndroidView(
                            factory = { TextureView(it).also(attachCamera) },
                            modifier = Modifier.fillMaxWidth().aspectRatio(16f / 9f),
                        )
                        Explanation(stringResource(R.string.camera_hint))
                        OutlinedButton(onClick = welcome) { Text(stringResource(android.R.string.cancel)) }
                    }
                    SetupPage.Waiting -> CircularProgressIndicator()
                    SetupPage.Registered -> {
                        Icon(painterResource(UiR.drawable.ic_verified_user), null,
                            Modifier.size(64.dp), tint = MaterialTheme.colorScheme.primary)
                        Text(stringResource(R.string.registered), style = MaterialTheme.typography.headlineLarge)
                        Explanation(stringResource(R.string.registered_summary))
                        Button(onClick = finalizeOwner) { Text(stringResource(R.string.finish_setup)) }
                    }
                    is SetupPage.Error -> {
                        Icon(painterResource(UiR.drawable.ic_error), null,
                            Modifier.size(48.dp), tint = MaterialTheme.colorScheme.error)
                        Text(stringResource(R.string.interrupted), style = MaterialTheme.typography.headlineSmall)
                        Explanation(page.message)
                        Button(onClick = welcome) { Text(stringResource(R.string.retry)) }
                    }
                }
            }
        }
    }
}

@Composable
private fun ColumnScope.Welcome(scan: () -> Unit) {
    val taps = remember { WelcomeTaps() }
    Spacer(Modifier.weight(1f))
    Icon(
        painterResource(UiR.drawable.ic_verified_user), null,
        Modifier.size(80.dp), tint = MaterialTheme.colorScheme.primary,
    )
    Text(
        stringResource(R.string.welcome),
        modifier = Modifier.semantics { heading() }.clickable { if (taps.isSixthTap()) scan() },
        style = MaterialTheme.typography.displayMedium,
    )
    Explanation(stringResource(R.string.welcome_summary))
    Spacer(Modifier.weight(1f))
    Text(
        stringResource(R.string.tap_hint),
        style = MaterialTheme.typography.bodySmall,
        textAlign = TextAlign.Center,
        color = MaterialTheme.colorScheme.onSurfaceVariant,
    )
    val height = ButtonDefaults.MediumContainerHeight
    Button(
        onClick = scan,
        modifier = Modifier.fillMaxWidth().heightIn(min = height),
        shapes = ButtonDefaults.shapesFor(height),
        contentPadding = ButtonDefaults.contentPaddingFor(height, hasStartIcon = true),
    ) {
        Icon(painterResource(UiR.drawable.ic_qr_code_scanner), null, Modifier.size(ButtonDefaults.iconSizeFor(height)))
        Spacer(Modifier.width(ButtonDefaults.iconSpacingFor(height)))
        Text(stringResource(R.string.scan), style = ButtonDefaults.textStyleFor(height))
    }
}

@Composable
private fun Explanation(text: String) {
    Text(
        text, style = MaterialTheme.typography.bodyLarge, textAlign = TextAlign.Center,
        color = MaterialTheme.colorScheme.onSurfaceVariant,
    )
}

private class WelcomeTaps {
    private var last = 0L
    private var count = 0

    fun isSixthTap(): Boolean {
        val now = SystemClock.elapsedRealtime()
        count = if (now - last < 1100) count + 1 else 1
        last = now
        if (count < 6) return false
        count = 0
        return true
    }
}
